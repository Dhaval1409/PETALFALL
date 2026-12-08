import * as THREE from 'three';

/**
 * TEMPORARY SEASONAL EVENT SWITCH
 * ---------------------------------------------------------------------------
 * Set `SAKURA_CHRISTMAS_EVENT_ACTIVE = false` (or remove the 3 hook lines in
 * `src/three/sakuraWorld.ts`) once the Christmas month ends to cleanly revert
 * Sakura City back to its regular spring/sakura look.
 */
export const SAKURA_CHRISTMAS_EVENT_ACTIVE = true;

export interface SakuraChristmasEventHandle {
  group: THREE.Group;
  treePosition: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    camX: number,
    camZ: number,
    dayFactor: number,
    animLevel?: 'minimal' | 'normal' | 'full',
  ) => void;
  dispose: () => void;
}

/**
 * Generates a crisp procedural winter snow ground texture so the entire
 * Sakura Village terrain is blanketed under fresh sparkling snow.
 */
export function createSakuraSnowGroundTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Soft cool-white fresh snow base
  ctx.fillStyle = '#e6eff9';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wind-swept snow drift undulations
  let seed = 20251225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 42; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const rx = 24 + rand() * 54;
    const ry = 10 + rand() * 24;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    const bright = rand() > 0.45;
    g.addColorStop(0, bright ? 'rgba(255, 255, 255, 0.45)' : 'rgba(196, 216, 240, 0.34)');
    g.addColorStop(1, 'rgba(230, 239, 249, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine frosty snow crystal speckles
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = rand();
    ctx.fillStyle =
      r < 0.5
        ? 'rgba(255, 255, 255, 0.65)'
        : r < 0.85
          ? 'rgba(186, 208, 235, 0.32)'
          : 'rgba(220, 238, 255, 0.5)';
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.14, 0.14);
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the temporary Sakura City Christmas Event overlay:
 *  - Falling snowflakes across the player's entire surrounding area
 *  - Giant 15m Lit Christmas Tree with Golden Star, Twinkling Fairy Lights,
 *    Ornaments, Snow-Dusted Boughs & 18 Wrapped Presents in Village Plaza
 *  - Festive Candy-Cane Lamps, Cheerful Snowmen & Gentle Snowdrifts
 */
export function buildSakuraChristmasEvent(
  parent: THREE.Group,
  addCircleCollider: (x: number, z: number, radius: number) => void,
): SakuraChristmasEventHandle {
  const group = new THREE.Group();
  group.name = 'SakuraChristmasTemporaryEvent';
  parent.add(group);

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
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // Verified 100% open Village Centre plaza clearing right beside spawn (6, 36)
  // and Village Centre Cycle Stand (-13.8, 45.5), clear of all shops, roads & metro!
  const TREE_X = -26;
  const TREE_Z = 48;

  const treeRoot = new THREE.Group();
  treeRoot.position.set(TREE_X, 0, TREE_Z);
  group.add(treeRoot);

  // Register trunk & gift-ring collision so players can walk right up to the presents cleanly
  addCircleCollider(TREE_X, TREE_Z, 3.6);

  // ---------- 1. Festive Circular Plaza Base + Red Velvet Tree Skirt ----------
  const plazaSnowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef5ff,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const plazaCurbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.55,
      metalness: 0.12,
    }),
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );

  const plazaDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.8, 9.2, 0.12, 32)), plazaSnowMat);
  plazaDisc.position.y = 0.06;
  plazaDisc.receiveShadow = true;
  treeRoot.add(plazaDisc);

  const plazaRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.9, 0.22, 10, 40)), plazaCurbMat);
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.y = 0.16;
  treeRoot.add(plazaRim);

  const plazaGoldRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.9, 0.08, 8, 40)), goldTrimMat);
  plazaGoldRing.rotation.x = Math.PI / 2;
  plazaGoldRing.position.y = 0.34;
  treeRoot.add(plazaGoldRing);

  // Plush crimson velvet Christmas tree skirt under presents
  const skirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82, metalness: 0.05 }),
  );
  const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 4.4, 0.2, 28)), skirtMat);
  skirt.position.y = 0.2;
  skirt.receiveShadow = true;
  treeRoot.add(skirt);

  const skirtGoldEdge = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.36, 0.075, 8, 36)), goldTrimMat);
  skirtGoldEdge.rotation.x = Math.PI / 2;
  skirtGoldEdge.position.y = 0.14;
  treeRoot.add(skirtGoldEdge);

  // ---------- 2. Giant 15m Multi-Tier Evergreen Pine Tree with Frosted Snow Boughs ----------
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.94, metalness: 0.02 }),
  );
  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.88, 3.6, 14)), trunkMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeRoot.add(trunk);

  const pineDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f3d24, roughness: 0.86, metalness: 0.02 }),
  );
  const pineRichMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x165332, roughness: 0.84, metalness: 0.02 }),
  );
  const snowCapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.88, metalness: 0.02 }),
  );

  // 7 lush layered conical evergreen tiers tapering smoothly from y=2.0 up to y=14.6
  const tiers = [
    { y: 3.1, h: 3.4, rBottom: 4.55, rTop: 1.85, segs: 14 },
    { y: 5.1, h: 3.2, rBottom: 3.95, rTop: 1.52, segs: 14 },
    { y: 7.0, h: 2.95, rBottom: 3.35, rTop: 1.24, segs: 12 },
    { y: 8.8, h: 2.7, rBottom: 2.72, rTop: 0.96, segs: 12 },
    { y: 10.45, h: 2.45, rBottom: 2.1, rTop: 0.68, segs: 12 },
    { y: 11.95, h: 2.15, rBottom: 1.5, rTop: 0.36, segs: 10 },
    { y: 13.45, h: 2.2, rBottom: 0.96, rTop: 0.04, segs: 10 },
  ];

  tiers.forEach((tier, idx) => {
    const boughGeo = trackGeo(
      new THREE.CylinderGeometry(tier.rTop, tier.rBottom, tier.h, tier.segs, 1, false),
    );
    const bough = new THREE.Mesh(boughGeo, idx % 2 === 0 ? pineDarkMat : pineRichMat);
    bough.position.y = tier.y;
    bough.rotation.y = idx * 0.42;
    bough.castShadow = true;
    bough.receiveShadow = true;
    treeRoot.add(bough);

    // Sculpted fluffy frosted snow dusting sitting cleanly on the rim of each bough tier!
    const snowTrimGeo = trackGeo(
      new THREE.CylinderGeometry(tier.rTop * 1.03, tier.rBottom * 0.98, tier.h * 0.24, tier.segs),
    );
    const snowTrim = new THREE.Mesh(snowTrimGeo, snowCapMat);
    snowTrim.position.y = tier.y + tier.h * 0.28;
    snowTrim.rotation.y = idx * 0.42 + 0.18;
    treeRoot.add(snowTrim);
  });

  // ---------- 3. Radiant 3D Golden Star Topper + Warm Holiday Point Light ----------
  const starPivot = new THREE.Group();
  starPivot.position.y = 14.95;
  treeRoot.add(starPivot);

  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 2.4,
      roughness: 0.2,
      metalness: 0.65,
    }),
  );
  // Build a crisp 5-point 3D Christmas star from tapered golden spikes + central core
  const starCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 0)), starMat);
  starPivot.add(starCore);
  const starSpikeGeo = trackGeo(new THREE.ConeGeometry(0.24, 1.15, 4));
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(starSpikeGeo, starMat);
    spike.position.set(Math.sin(ang) * 0.56, Math.cos(ang) * 0.56, 0);
    spike.rotation.z = -ang;
    starPivot.add(spike);
  }

  // Single warm holiday glow light (non-shadow-casting to preserve mobile FPS!)
  const treeGlowLight = new THREE.PointLight(0xffd27d, 2.8, 36, 1.45);
  treeGlowLight.position.set(0, 7.5, 0);
  treeRoot.add(treeGlowLight);

  // ---------- 4. Spiraling Multi-Color Twinkling Fairy Lights (InstancedMesh) ----------
  const BULB_COUNT = 210;
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.115, 8, 8));
  const bulbMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    }),
  );
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, BULB_COUNT);
  bulbsInst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const bulbPalette = [
    new THREE.Color(0xffe066), // warm gold
    new THREE.Color(0xff3b5c), // festive crimson
    new THREE.Color(0x34d399), // emerald
    new THREE.Color(0x38bdf8), // winter cyan
    new THREE.Color(0xfff7ed), // crisp warm white
  ];
  const bulbBaseColors: THREE.Color[] = [];
  const bulbPhases = new Float32Array(BULB_COUNT);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < BULB_COUNT; i++) {
    const t = i / (BULB_COUNT - 1); // 0 = bottom, 1 = top
    const y = 1.85 + t * 12.1;
    const radius = THREE.MathUtils.lerp(4.45, 0.42, Math.pow(t, 0.94)) + 0.14;
    const angle = t * Math.PI * 2 * 10.5; // 10.5 lush spiral wraps around the tree
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(i, dummy.matrix);

    const baseCol = bulbPalette[i % bulbPalette.length].clone();
    bulbBaseColors.push(baseCol);
    bulbPhases[i] = (i * 0.73) % (Math.PI * 2);
    bulbsInst.setColorAt(i, baseCol);
  }
  bulbsInst.instanceMatrix.needsUpdate = true;
  if (bulbsInst.instanceColor) bulbsInst.instanceColor.needsUpdate = true;
  bulbsInst.computeBoundingSphere();
  treeRoot.add(bulbsInst);

  // ---------- 5. Glossy Festive Ornaments / Baubles (InstancedMesh) ----------
  const ORNAMENT_COUNT = 88;
  const ornamentGeo = trackGeo(new THREE.SphereGeometry(0.22, 10, 10));
  const ornamentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.78,
    }),
  );
  const ornamentsInst = new THREE.InstancedMesh(ornamentGeo, ornamentMat, ORNAMENT_COUNT);
  const ornamentColors = [
    new THREE.Color(0xdc2626),
    new THREE.Color(0xfacc15),
    new THREE.Color(0xe2e8f0),
    new THREE.Color(0x2563eb),
    new THREE.Color(0xec4899),
  ];
  for (let i = 0; i < ORNAMENT_COUNT; i++) {
    const t = (i + 0.5) / ORNAMENT_COUNT;
    const y = 2.0 + t * 11.4;
    const radius = THREE.MathUtils.lerp(4.32, 0.48, Math.pow(t, 0.95));
    const angle = i * 2.39996; // Golden angle distribution so baubles sit evenly all around
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
    dummy.updateMatrix();
    ornamentsInst.setMatrixAt(i, dummy.matrix);
    ornamentsInst.setColorAt(i, ornamentColors[i % ornamentColors.length]);
  }
  ornamentsInst.instanceMatrix.needsUpdate = true;
  if (ornamentsInst.instanceColor) ornamentsInst.instanceColor.needsUpdate = true;
  ornamentsInst.computeBoundingSphere();
  treeRoot.add(ornamentsInst);

  // ---------- 6. 18 Wrapped Christmas Gift Boxes with Ribbons & Bows Around Tree Base ----------
  const boxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const bowLoopGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.045, 8, 16));
  const giftPalettes: Array<{ box: number; ribbon: number }> = [
    { box: 0xdc2626, ribbon: 0xfacc15 }, // red + gold
    { box: 0x15803d, ribbon: 0xfef2f2 }, // emerald + white
    { box: 0x1d4ed8, ribbon: 0x38bdf8 }, // royal blue + ice
    { box: 0xf59e0b, ribbon: 0xb91c1c }, // gold + crimson
    { box: 0x9333ea, ribbon: 0xfde047 }, // festive purple + gold
    { box: 0xf8fafc, ribbon: 0xdc2626 }, // snow white + red
  ];
  const boxMats = giftPalettes.map((p) =>
    trackMat(new THREE.MeshStandardMaterial({ color: p.box, roughness: 0.46, metalness: 0.08 })),
  );
  const ribMats = giftPalettes.map((p) =>
    trackMat(new THREE.MeshStandardMaterial({ color: p.ribbon, roughness: 0.28, metalness: 0.45 })),
  );

  const giftSpecs: Array<{
    ang: number;
    dist: number;
    w: number;
    h: number;
    d: number;
    ry: number;
    pal: number;
    yOff?: number;
  }> = [
    { ang: 0.15, dist: 2.35, w: 1.25, h: 0.92, d: 1.15, ry: 0.3, pal: 0 },
    { ang: 0.62, dist: 2.85, w: 0.95, h: 1.15, d: 0.95, ry: -0.4, pal: 1 },
    { ang: 1.05, dist: 2.15, w: 1.35, h: 0.8, d: 1.05, ry: 0.7, pal: 2 },
    { ang: 1.52, dist: 2.95, w: 1.05, h: 0.96, d: 1.05, ry: 0.15, pal: 3 },
    { ang: 1.98, dist: 2.35, w: 1.18, h: 1.12, d: 0.95, ry: -0.6, pal: 4 },
    { ang: 2.45, dist: 2.9, w: 0.9, h: 0.75, d: 1.15, ry: 0.5, pal: 5 },
    { ang: 2.88, dist: 2.2, w: 1.3, h: 0.95, d: 1.2, ry: -0.25, pal: 0 },
    { ang: 3.35, dist: 2.85, w: 1.0, h: 1.2, d: 0.9, ry: 0.85, pal: 1 },
    { ang: 3.82, dist: 2.25, w: 1.2, h: 0.82, d: 1.1, ry: -0.5, pal: 3 },
    { ang: 4.28, dist: 2.95, w: 1.1, h: 0.95, d: 0.95, ry: 0.4, pal: 2 },
    { ang: 4.78, dist: 2.3, w: 1.28, h: 1.05, d: 1.12, ry: -0.35, pal: 5 },
    { ang: 5.25, dist: 2.8, w: 0.96, h: 0.86, d: 1.08, ry: 0.6, pal: 4 },
    { ang: 5.75, dist: 2.35, w: 1.12, h: 0.9, d: 0.96, ry: -0.15, pal: 1 },
    // Outer ring smaller gift boxes
    { ang: 0.36, dist: 3.65, w: 0.78, h: 0.68, d: 0.78, ry: 0.45, pal: 5 },
    { ang: 1.74, dist: 3.7, w: 0.84, h: 0.72, d: 0.8, ry: -0.55, pal: 0 },
    { ang: 3.12, dist: 3.68, w: 0.82, h: 0.66, d: 0.82, ry: 0.22, pal: 2 },
    { ang: 4.55, dist: 3.72, w: 0.86, h: 0.74, d: 0.78, ry: -0.32, pal: 3 },
    // Cute stacked gift box perched flush on top of gift #0!
    { ang: 0.15, dist: 2.35, w: 0.66, h: 0.56, d: 0.66, ry: 0.82, pal: 5, yOff: 0.92 },
  ];

  giftSpecs.forEach((g) => {
    const giftGroup = new THREE.Group();
    const baseY = 0.22 + (g.yOff ?? 0);
    giftGroup.position.set(Math.cos(g.ang) * g.dist, baseY, Math.sin(g.ang) * g.dist);
    giftGroup.rotation.y = g.ry;

    const bm = boxMats[g.pal % boxMats.length];
    const rm = ribMats[g.pal % ribMats.length];

    const body = new THREE.Mesh(boxGeo, bm);
    body.scale.set(g.w, g.h, g.d);
    body.position.y = g.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    giftGroup.add(body);

    // Crossed ribbon straps wrapping cleanly around all 4 sides & top
    const ribA = new THREE.Mesh(boxGeo, rm);
    ribA.scale.set(g.w + 0.03, g.h + 0.03, Math.min(g.w, g.d) * 0.18);
    ribA.position.y = g.h / 2;
    giftGroup.add(ribA);

    const ribB = new THREE.Mesh(boxGeo, rm);
    ribB.scale.set(Math.min(g.w, g.d) * 0.18, g.h + 0.03, g.d + 0.03);
    ribB.position.y = g.h / 2;
    giftGroup.add(ribB);

    // Sculpted ribbon bow loops on top
    for (const ang of [0.35, -0.35, Math.PI / 2 + 0.35, Math.PI / 2 - 0.35]) {
      const loop = new THREE.Mesh(bowLoopGeo, rm);
      loop.position.set(0, g.h + 0.08, 0);
      loop.rotation.y = ang;
      loop.rotation.x = 0.42;
      giftGroup.add(loop);
    }

    treeRoot.add(giftGroup);
  });

  // ---------- 7. 4 Festive Candy-Cane Pillars + 2 Cozy Welcome Snowmen ----------
  const candyWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.05 }),
  );
  const candyRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.08 }),
  );
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.9,
      roughness: 0.25,
    }),
  );

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const caneGroup = new THREE.Group();
    caneGroup.position.set(Math.cos(a) * 8.15, 0.1, Math.sin(a) * 8.15);
    caneGroup.rotation.y = -a + Math.PI / 2;

    // Alternating red/white candy cane stripes
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 10)),
        s % 2 === 0 ? candyWhiteMat : candyRedMat,
      );
      seg.position.y = 0.28 + s * 0.56;
      caneGroup.add(seg);
    }
    const hook = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.38, 0.14, 10, 18, Math.PI)),
      candyRedMat,
    );
    hook.position.set(0.38, 3.36, 0);
    caneGroup.add(hook);

    // Warm hanging lantern orb beneath the candy-cane hook
    const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 10)), lampGlowMat);
    lantern.position.set(0.76, 3.05, 0);
    caneGroup.add(lantern);

    treeRoot.add(caneGroup);
  }

  // 2 Cheerful Snowmen greeting visitors on the plaza edge facing Village Centre!
  const coalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.85 }));
  const carrotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 }));
  const buildSnowman = (sx: number, sz: number, yaw: number) => {
    const sm = new THREE.Group();
    sm.position.set(sx, 0.12, sz);
    sm.rotation.y = yaw;

    const bot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.72, 14, 12)), snowCapMat);
    bot.position.y = 0.62;
    sm.add(bot);
    const mid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 14, 12)), snowCapMat);
    mid.position.y = 1.54;
    sm.add(mid);
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 14, 12)), snowCapMat);
    head.position.y = 2.24;
    sm.add(head);

    // Cozy crimson scarf around neck
    const scarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.34, 0.09, 8, 20)), candyRedMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.94;
    sm.add(scarf);
    const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.42, 0.08)), candyRedMat);
    scarfTail.position.set(0.22, 1.72, 0.3);
    scarfTail.rotation.z = -0.22;
    sm.add(scarfTail);

    // Carrot nose + coal eyes & buttons
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.34, 8)), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.24, 0.44);
    sm.add(nose);

    const dotGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
    for (const ex of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(dotGeo, coalMat);
      eye.position.set(ex, 2.34, 0.31);
      sm.add(eye);
    }
    for (const by of [1.35, 1.54, 1.72]) {
      const btn = new THREE.Mesh(dotGeo, coalMat);
      btn.position.set(0, by, 0.49);
      sm.add(btn);
    }

    // Classic black top hat with crimson ribbon band
    const hatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 16)), coalMat);
    hatBrim.position.y = 2.54;
    sm.add(hatBrim);
    const hatCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.29, 0.44, 16)), coalMat);
    hatCrown.position.y = 2.78;
    sm.add(hatCrown);
    const hatBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.295, 0.295, 0.08, 16)), candyRedMat);
    hatBand.position.y = 2.61;
    sm.add(hatBand);

    treeRoot.add(sm);
  };
  buildSnowman(6.9, -4.4, 0.9);
  buildSnowman(-6.9, -4.4, -0.6);

  // ---------- 8. Soft Sculpted Snowdrifts Across Sakura Village Lawns & Park ----------
  const driftGeo = trackGeo(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const driftSpots: Array<[number, number, number, number, number]> = [
    [-20, 40, 3.8, 0.42, 2.6],
    [-34, 42, 4.4, 0.55, 3.2],
    [-35, 53, 4.8, 0.52, 3.4],
    [13, 39, 2.8, 0.34, 2.2],
    [-12, 39, 3.0, 0.36, 2.4],
    [-68, -26, 6.2, 0.62, 4.8],
    [-82, -38, 5.8, 0.58, 4.2],
    [-70, -45, 5.2, 0.5, 3.9],
    [94, 62, 4.8, 0.48, 3.6],
    [116, 60, 5.2, 0.52, 4.0],
    [-124, -220, 5.5, 0.5, 4.0],
    [68, -32, 5.6, 0.54, 4.2],
  ];
  const driftsInst = new THREE.InstancedMesh(driftGeo, snowCapMat, driftSpots.length);
  driftsInst.receiveShadow = true;
  driftSpots.forEach(([dx, dz, sx, sy, sz], i) => {
    dummy.position.set(dx, 0.01, dz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    driftsInst.setMatrixAt(i, dummy.matrix);
  });
  driftsInst.instanceMatrix.needsUpdate = true;
  driftsInst.computeBoundingSphere();
  group.add(driftsInst);

  // ---------- 9. Live Falling Snow Particle Field (Centered Around Player / Camera) ----------
  const SNOW_COUNT = 1100;
  const SNOW_SPAN = 96;
  const SNOW_HALF = SNOW_SPAN * 0.5;
  const SNOW_HEIGHT = 34;

  // Soft glowing circular snowflake sprite texture (100% procedural)
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 64;
  flakeCanvas.height = 64;
  const fctx = flakeCanvas.getContext('2d')!;
  const fg = fctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fg.addColorStop(0.45, 'rgba(240, 248, 255, 0.92)');
  fg.addColorStop(0.8, 'rgba(210, 232, 255, 0.35)');
  fg.addColorStop(1, 'rgba(210, 232, 255, 0)');
  fctx.fillStyle = fg;
  fctx.fillRect(0, 0, 64, 64);

  const flakeTex = trackTex(new THREE.CanvasTexture(flakeCanvas));
  flakeTex.colorSpace = THREE.SRGBColorSpace;

  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowSpeed = new Float32Array(SNOW_COUNT);
  const snowDrift = new Float32Array(SNOW_COUNT);

  let sSeed = 12252026;
  const srand = () => {
    sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };

  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (srand() - 0.5) * SNOW_SPAN;
    snowPos[i * 3 + 1] = srand() * SNOW_HEIGHT;
    snowPos[i * 3 + 2] = (srand() - 0.5) * SNOW_SPAN;
    snowSpeed[i] = 1.6 + srand() * 2.1;
    snowDrift[i] = srand() * Math.PI * 2;
  }

  const snowGeo = trackGeo(new THREE.BufferGeometry());
  const snowAttr = new THREE.BufferAttribute(snowPos, 3);
  snowAttr.setUsage(THREE.DynamicDrawUsage);
  snowGeo.setAttribute('position', snowAttr);

  const snowMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xffffff,
      map: flakeTex,
      size: 0.42,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: true,
    }),
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  snowPoints.renderOrder = 4;
  group.add(snowPoints);

  // Reusable scratch Color (zero per-frame allocations!)
  const tmpColor = new THREE.Color();
  let twinkleAccum = 0;

  return {
    group,
    treePosition: { x: TREE_X, z: TREE_Z },
    update(dt, elapsed, camX, camZ, dayFactor, animLevel = 'full') {
      const clampedDt = Math.min(dt, 0.05);

      // Gentle star rotation & radiant pulse
      starPivot.rotation.y = elapsed * 0.85;
      starMat.emissiveIntensity = 1.9 + Math.sin(elapsed * 3.2) * 0.55;
      treeGlowLight.intensity = THREE.MathUtils.lerp(3.1, 1.4, dayFactor);

      // Smooth twinkling fairy lights (throttled lightly so CPU impact is negligible)
      twinkleAccum += clampedDt;
      const twinkleStep = animLevel === 'minimal' ? 0.22 : 0.075;
      if (twinkleAccum >= twinkleStep) {
        twinkleAccum = 0;
        for (let i = 0; i < BULB_COUNT; i++) {
          const wave = 0.55 + 0.45 * Math.sin(elapsed * 4.2 + bulbPhases[i]);
          tmpColor.copy(bulbBaseColors[i]).multiplyScalar(wave);
          bulbsInst.setColorAt(i, tmpColor);
        }
        if (bulbsInst.instanceColor) bulbsInst.instanceColor.needsUpdate = true;
      }

      // Live falling snow wrapped seamlessly around the camera/player area
      const activeFlakes = animLevel === 'minimal' ? 420 : SNOW_COUNT;
      snowGeo.setDrawRange(0, activeFlakes);
      for (let i = 0; i < activeFlakes; i++) {
        const i3 = i * 3;
        const phase = snowDrift[i];
        let x = snowPos[i3] + Math.sin(elapsed * 0.9 + phase) * 0.72 * clampedDt;
        let y = snowPos[i3 + 1] - snowSpeed[i] * clampedDt;
        let z = snowPos[i3 + 2] + Math.cos(elapsed * 0.75 + phase * 1.3) * 0.62 * clampedDt;

        if (y < 0.15) y += SNOW_HEIGHT;
        // Wrap horizontally around camera so snowfall follows the player everywhere in Sakura City!
        let dx = x - camX;
        if (dx > SNOW_HALF) x -= SNOW_SPAN;
        else if (dx < -SNOW_HALF) x += SNOW_SPAN;

        let dz = z - camZ;
        if (dz > SNOW_HALF) z -= SNOW_SPAN;
        else if (dz < -SNOW_HALF) z += SNOW_SPAN;

        snowPos[i3] = x;
        snowPos[i3 + 1] = y;
        snowPos[i3 + 2] = z;
      }
      snowAttr.needsUpdate = true;
    },
    dispose() {
      parent.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
