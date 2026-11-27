import * as THREE from 'three';

export interface ArenaBoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ArenaRampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  lowCoord: number;
  highCoord: number;
  lowY: number;
  highY: number;
}

export interface ArenaJumpPad {
  x: number;
  z: number;
  y: number;
  radius: number;
  boostVelY: number;
  ringMesh: THREE.Mesh;
}

export interface BattleArenaWorld {
  group: THREE.Group;
  arenaHalfExtent: number;
  boxes: ArenaBoxCollider[];
  ramps: ArenaRampZone[];
  jumpPads: ArenaJumpPad[];
  botSpawnPoints: THREE.Vector3[];
  getGroundHeightAt: (x: number, z: number, currentY: number) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number, playerHeight: number) => void;
  raycastWorldDistance: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number) => number;
  update: (time: number) => void;
  dispose: () => void;
}

function createArenaFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b2230';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  for (let y = 0; y < size; y += 128) {
    for (let x = 0; x < size; x += 128) {
      ctx.fillRect(x + 6, y + 6, 6, 6);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(38, 38);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createCoverPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#242d3f';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#38465f';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 236);

  // Inner architectural panel bevel lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 204, 170);

  // Diagonal hazard accent stripe near base
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(14, 214, 228, 12);
  ctx.fillStyle = '#0f172a';
  for (let x = 22; x < 236; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 214);
    ctx.lineTo(x + 12, 214);
    ctx.lineTo(x + 6, 226);
    ctx.lineTo(x - 6, 226);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an EXPANDED 210x210 multi-zone Roblox-style PvP Battle Ground Arena:
 *  - Zone 1: Central Command Citadel (y = 3.2) with 4 wide walkable/slideable ramps
 *  - Zone 2: Twin Long-Range Sniper Towers (y = 7.4) with 170+ unit cross-map sightlines
 *  - Zone 3: CQB Scissors Killhouse (SW quadrant) with tight corridors, doorways & ambush crates
 *  - Zone 4: Kinetic Slide & Movement Park (NE quadrant) with speed ramps, catwalks & jump chains
 *  - Zone 5: Open Ability & Duel Courtyards (North & South plazas) with cyber gate arches
 *  - 8 Glowing Jump Pads, 18 Bot Spawn Points, rocky canyon perimeter & distant cyber monoliths
 */
export function buildBattleArenaWorld(maxAnisotropy = 4): BattleArenaWorld {
  const group = new THREE.Group();
  group.name = 'BattleGroundArenaWorld';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const floorTex = createArenaFloorTexture(maxAnisotropy);
  const coverTex = createCoverPanelTexture(maxAnisotropy);
  texs.push(floorTex, coverTex);

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.78,
      metalness: 0.14,
    }),
  );
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101622,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  const structureMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a3447,
      map: coverTex,
      roughness: 0.62,
      metalness: 0.25,
    }),
  );
  const cqbContainerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263248,
      map: coverTex,
      roughness: 0.56,
      metalness: 0.34,
    }),
  );
  const trimSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.3,
      metalness: 0.82,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151b26,
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2232,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const cyanNeonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const amberNeonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  const roseNeonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  const energyBarrierMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // MASSIVELY EXPANDED ARENA: 210 x 210 units (nearly 6x previous floor area!)
  const arenaHalfExtent = 105;
  const boxes: ArenaBoxCollider[] = [];
  const ramps: ArenaRampZone[] = [];
  const jumpPads: ArenaJumpPad[] = [];

  const addSolidStructure = (
    cx: number,
    cyBase: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    accentColor: 'cyan' | 'amber' | 'rose' | 'none' = 'cyan',
    useCqbMat = false,
  ) => {
    const holder = new THREE.Group();
    holder.position.set(cx, cyBase, cz);

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, d)),
      useCqbMat ? cqbContainerMat : structureMat,
    );
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    holder.add(body);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.16, d + 0.14)), trimSteelMat);
    cap.position.y = h - 0.05;
    cap.receiveShadow = true;
    holder.add(cap);

    if (accentColor !== 'none') {
      const mat =
        accentColor === 'cyan'
          ? cyanNeonMat
          : accentColor === 'rose'
            ? roseNeonMat
            : amberNeonMat;
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.18, 0.09, d + 0.18)), mat);
      strip.position.y = h - 0.18;
      holder.add(strip);
    }

    group.add(holder);
    boxes.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: cyBase,
      maxY: cyBase + h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  const addRamp = (
    cx: number,
    cz: number,
    width: number,
    length: number,
    lowY: number,
    highY: number,
    dir: '+z' | '-z' | '+x' | '-x',
  ) => {
    const height = highY - lowY;
    const shape = new THREE.Shape();
    shape.moveTo(-length * 0.5, 0);
    shape.lineTo(length * 0.5, 0);
    shape.lineTo(length * 0.5, height);
    shape.closePath();

    const geo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: width,
        bevelEnabled: false,
      }),
    );
    geo.translate(0, 0, -width * 0.5);

    const mesh = new THREE.Mesh(geo, darkMetalMat);
    mesh.position.set(cx, lowY, cz);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    if (dir === '+x') mesh.rotation.y = 0;
    else if (dir === '-x') mesh.rotation.y = Math.PI;
    else if (dir === '-z') mesh.rotation.y = Math.PI / 2;
    else if (dir === '+z') mesh.rotation.y = -Math.PI / 2;

    group.add(mesh);

    if (dir === '+x' || dir === '-x') {
      ramps.push({
        minX: cx - length * 0.5,
        maxX: cx + length * 0.5,
        minZ: cz - width * 0.5,
        maxZ: cz + width * 0.5,
        axis: 'x',
        lowCoord: dir === '+x' ? cx - length * 0.5 : cx + length * 0.5,
        highCoord: dir === '+x' ? cx + length * 0.5 : cx - length * 0.5,
        lowY,
        highY,
      });
    } else {
      ramps.push({
        minX: cx - width * 0.5,
        maxX: cx + width * 0.5,
        minZ: cz - length * 0.5,
        maxZ: cz + length * 0.5,
        axis: 'z',
        lowCoord: dir === '+z' ? cz - length * 0.5 : cz + length * 0.5,
        highCoord: dir === '+z' ? cz + length * 0.5 : cz - length * 0.5,
        lowY,
        highY,
      });
    }
  };

  // Visual cyber gate arch framing major lanes (decorative overhead beam + solid side pillars)
  const addCyberGate = (cx: number, cz: number, span: number, height: number, rotateY: number, accent: 'cyan' | 'amber' | 'rose') => {
    const halfSpan = span * 0.5;
    const isZ = Math.abs(Math.sin(rotateY)) > 0.5;
    const p1x = isZ ? cx : cx - halfSpan;
    const p1z = isZ ? cz - halfSpan : cz;
    const p2x = isZ ? cx : cx + halfSpan;
    const p2z = isZ ? cz + halfSpan : cz;

    addSolidStructure(p1x, 0, p1z, 2.2, height, 2.2, accent);
    addSolidStructure(p2x, 0, p2z, 2.2, height, 2.2, accent);

    const beamW = isZ ? 2.4 : span + 2.4;
    const beamD = isZ ? span + 2.4 : 2.4;
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(beamW, 1.3, beamD)), darkMetalMat);
    lintel.position.set(cx, height + 0.65, cz);
    lintel.castShadow = true;
    group.add(lintel);

    const glowMat = accent === 'cyan' ? cyanNeonMat : accent === 'rose' ? roseNeonMat : amberNeonMat;
    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isZ ? 2.52 : span, 0.24, isZ ? span : 2.52)),
      glowMat,
    );
    strip.position.set(cx, height + 0.25, cz);
    group.add(strip);
  };

  // =========================================================================
  // 1. EXPANDED OUTDOOR HORIZON & 210x210 PLAYABLE DECK
  // =========================================================================
  const horizonFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(720, 720)), outerGroundMat);
  horizonFloor.rotation.x = -Math.PI / 2;
  horizonFloor.position.y = -0.14;
  group.add(horizonFloor);

  const arenaDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(arenaHalfExtent * 2, 0.28, arenaHalfExtent * 2)),
    floorMat,
  );
  arenaDeck.position.y = -0.14;
  arenaDeck.receiveShadow = true;
  group.add(arenaDeck);

  // Subtle glowing tactical rings & lane strips on ground (offset +0.03 to prevent Z-fighting)
  const addFloorRing = (cx: number, cz: number, innerR: number, outerR: number, colorHex: number, opacity = 0.4) => {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(innerR, outerR, 64)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.03, cz);
    group.add(ring);
  };

  addFloorRing(0, 0, 17.6, 18.2, 0x38bdf8, 0.45);
  addFloorRing(0, 0, 44.5, 45.2, 0x38bdf8, 0.22);
  addFloorRing(0, 62, 13.5, 14.0, 0xf59e0b, 0.35); // South Ability Testing Courtyard ring
  addFloorRing(0, -62, 13.5, 14.0, 0xf59e0b, 0.35); // North Ability Testing Courtyard ring
  addFloorRing(-58, 48, 18.5, 19.0, 0xf43f5e, 0.28); // CQB Killhouse ring
  addFloorRing(58, -48, 18.5, 19.0, 0x22d3ee, 0.28); // Kinetic Slide Park ring

  // =========================================================================
  // 2. ZONE 1: CENTRAL COMMAND CITADEL (y = 3.2) + 4 WIDE SLIDEABLE RAMPS
  // =========================================================================
  addSolidStructure(0, 0, 0, 18, 3.2, 18, 'cyan');
  addRamp(0, 13.5, 7.2, 9.0, 0, 3.2, '-z');
  addRamp(0, -13.5, 7.2, 9.0, 0, 3.2, '+z');
  addRamp(13.5, 0, 7.2, 9.0, 0, 3.2, '-x');
  addRamp(-13.5, 0, 7.2, 9.0, 0, 3.2, '+x');

  // Waist-high tactical cover shields atop the Central Citadel
  addSolidStructure(-5.8, 3.2, -5.8, 3.8, 1.9, 1.0, 'amber');
  addSolidStructure(5.8, 3.2, 5.8, 3.8, 1.9, 1.0, 'amber');
  addSolidStructure(-5.8, 3.2, 5.8, 1.0, 1.9, 3.8, 'cyan');
  addSolidStructure(5.8, 3.2, -5.8, 1.0, 1.9, 3.8, 'cyan');

  // =========================================================================
  // 3. ZONE 2: TWIN LONG-RANGE SNIPER TOWERS (y = 7.4, 175-unit sightlines!)
  // =========================================================================
  // North-West Sniper Bastion
  addSolidStructure(-68, 0, -60, 16, 7.4, 14, 'amber');
  addSolidStructure(-50, 0, -60, 10, 3.7, 8, 'cyan'); // Mid-tier landing
  addRamp(-57.5, -60, 5.4, 5.0, 3.7, 7.4, '-x');
  addRamp(-39.0, -60, 5.4, 12.0, 0, 3.7, '-x');
  // Sniper peek cover & range railing
  addSolidStructure(-62.5, 7.4, -53.5, 4.6, 1.85, 0.85, 'cyan');
  addSolidStructure(-73.5, 7.4, -53.5, 3.6, 1.85, 0.85, 'cyan');

  // South-East Sniper Bastion (opposite diagonal across entire 210x210 arena!)
  addSolidStructure(68, 0, 60, 16, 7.4, 14, 'amber');
  addSolidStructure(50, 0, 60, 10, 3.7, 8, 'cyan');
  addRamp(57.5, 60, 5.4, 5.0, 3.7, 7.4, '+x');
  addRamp(39.0, 60, 5.4, 12.0, 0, 3.7, '+x');
  addSolidStructure(62.5, 7.4, 53.5, 4.6, 1.85, 0.85, 'cyan');
  addSolidStructure(73.5, 7.4, 53.5, 3.6, 1.85, 0.85, 'cyan');

  // =========================================================================
  // 4. ZONE 3: CQB SCISSORS KILLHOUSE (SW Quadrant around -58, +48)
  //    Tight urban tactical corridors, crates & blind corners for melee combat
  // =========================================================================
  const cqbBlocks: Array<[number, number, number, number, number, 'rose' | 'cyan' | 'amber']> = [
    // Perimeter killhouse walls with wide entry doors
    [-76, 48, 2.2, 5.4, 24, 'rose'],
    [-40, 38, 2.2, 5.4, 14, 'rose'],
    [-40, 60, 2.2, 5.4, 12, 'rose'],
    [-58, 30, 22, 5.4, 2.2, 'cyan'],
    [-58, 66, 22, 5.4, 2.2, 'cyan'],
    // Interior ambush partitions & tactical containers
    [-64, 44, 9.0, 4.2, 2.6, 'amber'],
    [-52, 53, 9.0, 4.2, 2.6, 'amber'],
    [-63, 56, 4.2, 3.2, 4.2, 'rose'],
    [-51, 40, 4.2, 3.2, 4.2, 'cyan'],
    [-58, 48, 3.4, 2.2, 3.4, 'amber'], // Center CQB vault crate
  ];
  for (const [cx, cz, w, h, d, col] of cqbBlocks) {
    addSolidStructure(cx, 0, cz, w, h, d, col, true);
  }
  addCyberGate(-40, 49, 10, 7.5, Math.PI / 2, 'rose');

  // =========================================================================
  // 5. ZONE 4: KINETIC SLIDE & MOVEMENT PARK (NE Quadrant around +58, -48)
  //    Long slide lanes, elevated speed-catwalks & dual boost ramps
  // =========================================================================
  // Elevated central slide-park bridge deck (y = 4.2) with long smooth run-up ramps!
  addSolidStructure(58, 0, -48, 18, 4.2, 10, 'cyan');
  addRamp(58, -36.5, 7.4, 13.0, 0, 4.2, '-z');
  addRamp(58, -59.5, 7.4, 13.0, 0, 4.2, '+z');
  addRamp(43.5, -48, 6.2, 11.0, 0, 4.2, '+x');

  // Flanking slide-peek speed barriers along kinetic lanes
  addSolidStructure(36, 0, -30, 8.5, 2.3, 1.5, 'cyan');
  addSolidStructure(76, 0, -32, 8.5, 2.3, 1.5, 'amber');
  addSolidStructure(78, 0, -64, 9.5, 3.8, 3.2, 'cyan');
  addSolidStructure(36, 0, -68, 9.5, 3.8, 3.2, 'amber');
  addCyberGate(58, -22, 14, 8.2, 0, 'cyan');

  // =========================================================================
  // 6. ZONE 5: MID-FIELD TACTICAL COVER, LONG-RANGE SNIPER LANES & COURTYARDS
  // =========================================================================
  // Iconic North & South Courtyard Cyber Gates
  addCyberGate(0, 42, 16, 8.8, 0, 'cyan');
  addCyberGate(0, -42, 16, 8.8, 0, 'amber');

  const midFieldCovers: Array<[number, number, number, number, number, 'cyan' | 'amber' | 'rose']> = [
    // Mid-lane waist-high slide-peek barriers
    [-26, 22, 8.0, 2.3, 1.6, 'cyan'],
    [26, -22, 8.0, 2.3, 1.6, 'cyan'],
    [-26, -22, 1.6, 3.6, 8.0, 'amber'],
    [26, 22, 1.6, 3.6, 8.0, 'amber'],

    // Tall flank bunkers breaking long cross-map sightlines cleanly
    [-44, 0, 5.5, 5.6, 12.0, 'cyan'],
    [44, 0, 5.5, 5.6, 12.0, 'cyan'],
    [-76, -8, 12.0, 4.4, 4.8, 'amber'],
    [76, 8, 12.0, 4.4, 4.8, 'amber'],

    // South Courtyard tactical cover islands (around player starting zone z = +56)
    [-22, 62, 7.5, 2.6, 2.2, 'cyan'],
    [22, 62, 7.5, 2.6, 2.2, 'cyan'],
    [0, 82, 16.0, 4.0, 2.8, 'amber'],

    // North Courtyard tactical cover islands
    [-22, -62, 7.5, 2.6, 2.2, 'amber'],
    [22, -62, 7.5, 2.6, 2.2, 'amber'],
    [0, -82, 16.0, 4.0, 2.8, 'cyan'],

    // Tactical crate clusters along far flanks
    [-82, 18, 5.2, 3.2, 5.2, 'rose'],
    [82, -18, 5.2, 3.2, 5.2, 'cyan'],
    [-28, 80, 5.5, 3.6, 5.5, 'cyan'],
    [28, -80, 5.5, 3.6, 5.5, 'amber'],
  ];
  for (const [cx, cz, w, h, d, col] of midFieldCovers) {
    addSolidStructure(cx, 0, cz, w, h, d, col);
  }

  // =========================================================================
  // 7. EIGHT GLOWING CYAN JUMP PADS (for huge aerial trick shots & rotations!)
  // =========================================================================
  const padCoords: Array<[number, number]> = [
    [-30, 0],
    [30, 0],
    [0, -30],
    [0, 30],
    [-68, -36], // Fast jump launch to NW Sniper Tower!
    [68, 36],   // Fast jump launch to SE Sniper Tower!
    [-34, 62],  // CQB flank exit boost
    [76, -48],  // Slide Park super-boost
  ];
  const padBaseGeo = trackGeo(new THREE.CylinderGeometry(2.2, 2.55, 0.3, 24));
  const padRingGeo = trackGeo(new THREE.TorusGeometry(1.9, 0.09, 10, 32));
  padRingGeo.rotateX(Math.PI / 2);
  const padHoloGeo = trackGeo(new THREE.CylinderGeometry(1.65, 1.65, 0.05, 24));
  const padHoloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  for (const [px, pz] of padCoords) {
    const padGroup = new THREE.Group();
    padGroup.position.set(px, 0, pz);

    const base = new THREE.Mesh(padBaseGeo, darkMetalMat);
    base.position.y = 0.15;
    base.receiveShadow = true;
    padGroup.add(base);

    const glowDisk = new THREE.Mesh(padHoloGeo, padHoloMat);
    glowDisk.position.y = 0.32;
    padGroup.add(glowDisk);

    const ringMesh = new THREE.Mesh(padRingGeo, cyanNeonMat);
    ringMesh.position.y = 0.46;
    padGroup.add(ringMesh);

    group.add(padGroup);
    jumpPads.push({
      x: px,
      z: pz,
      y: 0,
      radius: 2.35,
      boostVelY: 25.0,
      ringMesh,
    });
  }

  // =========================================================================
  // 8. EXPANDED OUTDOOR PERIMETER: Energy Pylons + Canyon Crags + Monoliths
  // =========================================================================
  const pylonGeo = trackGeo(new THREE.BoxGeometry(1.6, 8.4, 1.6));
  const pylonLightGeo = trackGeo(new THREE.BoxGeometry(0.42, 7.4, 0.42));
  const barrierPanelGeo = trackGeo(new THREE.PlaneGeometry(arenaHalfExtent * 2, 3.2));

  for (let side = 0; side < 4; side++) {
    const isX = side < 2;
    const sign = side % 2 === 0 ? 1 : -1;

    const fence = new THREE.Mesh(barrierPanelGeo, energyBarrierMat);
    if (isX) {
      fence.position.set(sign * arenaHalfExtent, 1.6, 0);
      fence.rotation.y = Math.PI / 2;
    } else {
      fence.position.set(0, 1.6, sign * arenaHalfExtent);
    }
    group.add(fence);

    for (let i = -5; i <= 5; i++) {
      const coord = i * 20.5;
      const px = isX ? sign * (arenaHalfExtent + 0.8) : coord;
      const pz = isX ? coord : sign * (arenaHalfExtent + 0.8);
      const pylon = new THREE.Mesh(pylonGeo, darkMetalMat);
      pylon.position.set(px, 4.2, pz);
      group.add(pylon);

      const core = new THREE.Mesh(pylonLightGeo, i === 0 ? amberNeonMat : cyanNeonMat);
      core.position.set(px, 4.3, pz);
      group.add(core);
    }
  }

  // Sculpted outer canyon rock crags surrounding the expanded plateau
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1, 0));
  const spireGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const rockCount = 56;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.05;
    const dist = 124 + (i % 6) * 14;
    const sx = 8.5 + (i % 4) * 3.8;
    const sy = 6.5 + (i % 5) * 4.8;
    const sz = 8.0 + ((i + 2) % 4) * 3.5;
    dummy.position.set(Math.cos(angle) * dist, sy * 0.35 - 0.5, Math.sin(angle) * dist);
    dummy.rotation.set((i % 3) * 0.25, angle, (i % 2) * 0.2);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // 18 Towering distant cyber monolith spires framing the horizon
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + 0.18;
    const dist = 175 + (i % 3) * 28;
    const h = 42 + (i % 4) * 22;
    const w = 6.5 + (i % 3) * 2.8;
    const spire = new THREE.Mesh(spireGeo, darkMetalMat);
    spire.scale.set(w, h, w);
    spire.position.set(Math.cos(angle) * dist, h * 0.5 - 0.2, Math.sin(angle) * dist);
    group.add(spire);

    const beacon = new THREE.Mesh(spireGeo, i % 3 === 0 ? amberNeonMat : cyanNeonMat);
    beacon.scale.set(w * 0.25, h * 0.76, w + 0.3);
    beacon.position.set(Math.cos(angle) * dist, h * 0.52, Math.sin(angle) * dist);
    group.add(beacon);
  }

  // 18 Diverse Bot Spawn Points across every combat zone
  const botSpawnPoints = [
    new THREE.Vector3(0, 3.2, 0),       // Central Citadel
    new THREE.Vector3(-22, 0, 14),      // Mid-West Lane
    new THREE.Vector3(22, 0, 14),       // Mid-East Lane
    new THREE.Vector3(-22, 0, -18),     // North-West Lane
    new THREE.Vector3(22, 0, -18),      // North-East Lane
    new THREE.Vector3(0, 0, -48),       // North Courtyard
    new THREE.Vector3(-34, 0, 48),      // CQB Killhouse Gate
    new THREE.Vector3(-58, 0, 48),      // Inside CQB Killhouse
    new THREE.Vector3(-66, 0, 62),      // CQB South Flank
    new THREE.Vector3(58, 4.2, -48),    // Slide Park Bridge
    new THREE.Vector3(44, 0, -32),      // Slide Park Entrance
    new THREE.Vector3(72, 0, -44),      // Slide Park Outer Lane
    new THREE.Vector3(-68, 7.4, -60),   // NW Sniper Tower
    new THREE.Vector3(68, 7.4, 60),     // SE Sniper Tower
    new THREE.Vector3(-56, 0, -12),     // West Flank
    new THREE.Vector3(56, 0, 12),       // East Flank
    new THREE.Vector3(-18, 0, 72),      // South Courtyard West
    new THREE.Vector3(18, 0, 72),       // South Courtyard East
  ];

  // Ground height lookup (platforms + smooth walkable/slideable ramps)
  const getGroundHeightAt = (x: number, z: number, currentY: number): number => {
    let bestY = 0;
    const stepAllowance = 1.25;

    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      if (x >= r.minX - 0.35 && x <= r.maxX + 0.35 && z >= r.minZ - 0.35 && z <= r.maxZ + 0.35) {
        const coord = r.axis === 'x' ? x : z;
        const t = THREE.MathUtils.clamp((coord - r.lowCoord) / (r.highCoord - r.lowCoord), 0, 1);
        const rampY = THREE.MathUtils.lerp(r.lowY, r.highY, t);
        if (rampY <= currentY + stepAllowance && rampY > bestY) {
          bestY = rampY;
        }
      }
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (x >= b.minX - 0.35 && x <= b.maxX + 0.35 && z >= b.minZ - 0.35 && z <= b.maxZ + 0.35) {
        if (b.maxY <= currentY + stepAllowance && b.maxY > bestY) {
          bestY = b.maxY;
        }
      }
    }

    return bestY;
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number, playerHeight: number) => {
    const limit = arenaHalfExtent - radius - 0.4;
    pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
    pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (pos.y >= b.maxY - 0.6 || pos.y + playerHeight <= b.minY + 0.1) continue;

      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(pos.x - b.minX);
          const dRight = Math.abs(b.maxX - pos.x);
          const dFront = Math.abs(pos.z - b.minZ);
          const dBack = Math.abs(b.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dFront, dBack);
          if (m === dLeft) pos.x = b.minX - radius;
          else if (m === dRight) pos.x = b.maxX + radius;
          else if (m === dFront) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  };

  const raycastWorldDistance = (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number => {
    let closest = maxDist;

    if (dir.y < -0.0001) {
      const tFloor = -origin.y / dir.y;
      if (tFloor > 0 && tFloor < closest) {
        closest = tFloor;
      }
    }

    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (b.minY - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin > 0.05 && tmin < closest) {
        closest = tmin;
      }
    }
    return closest;
  };

  return {
    group,
    arenaHalfExtent,
    boxes,
    ramps,
    jumpPads,
    botSpawnPoints,
    getGroundHeightAt,
    resolveHorizontalCollision,
    raycastWorldDistance,
    update(time: number) {
      for (let i = 0; i < jumpPads.length; i++) {
        const pad = jumpPads[i];
        pad.ringMesh.position.y = 0.46 + Math.sin(time * 4.2 + i * 1.1) * 0.16;
        const s = 0.96 + Math.sin(time * 4.2 + i * 1.1) * 0.08;
        pad.ringMesh.scale.set(s, s, 1);
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
