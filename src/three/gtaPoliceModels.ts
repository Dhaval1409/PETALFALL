import * as THREE from 'three';
import type { RobloxCharacterRig } from './robloxRig';

/**
 * Procedural 3D Asset Library for Sakura City GTA Mode:
 * - Tokyo Metropolitan Police (警視庁) 3D Tactical Gear for R15 Officer Rigs
 *   (Peaked officer visor cap with gold chrysanthemum emblem, 3D Kevlar vest with
 *   警視庁/POLICE patch, pouches, shoulder radio + antenna, utility belt & sidearm)
 * - Japanese Black-and-White Crown Patrol Car (パトカー) with 警視庁 / POLICE livery,
 *   東京800 license plate, gold hood emblem, twin LED headlights & boomerang red lightbar
 * - Japanese Metropolitan Police Helicopter (警視庁 POLICE) with panda black/white fuselage,
 *   Japanese National Flag on tail fin, dual nose searchlights, spinning 4-blade rotor & rocket pods
 * - Detailed Street Bicycle & Neon Scooter meshes for NPC riders
 */

export interface PoliceAssetMaterials {
  glossWhite: THREE.MeshPhysicalMaterial;
  glossBlack: THREE.MeshPhysicalMaterial;
  matteBlack: THREE.MeshStandardMaterial;
  navyFabric: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  goldEmblem: THREE.MeshStandardMaterial;
  tintedGlass: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  alloyRim: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshBasicMaterial;
  taillightGlow: THREE.MeshBasicMaterial;
  carSideLeftMat: THREE.MeshPhysicalMaterial;
  carSideRightMat: THREE.MeshPhysicalMaterial;
  licensePlateMat: THREE.MeshStandardMaterial;
  heliSideLeftMat: THREE.MeshPhysicalMaterial;
  heliSideRightMat: THREE.MeshPhysicalMaterial;
  japanFlagMat: THREE.MeshStandardMaterial;
  vestPatchMat: THREE.MeshStandardMaterial;
  goldCrestBadgeMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  rotorBlurMat: THREE.MeshBasicMaterial;
  planeGeo: THREE.PlaneGeometry;
  circleGeo: THREE.CircleGeometry;
  ownedTextures: THREE.Texture[];
  ownedMaterials: THREE.Material[];
  ownedGeometries: THREE.BufferGeometry[];
}

export interface PoliceCarHandle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  leftLightbar: THREE.Mesh;
  centerLightbar: THREE.Mesh;
  rightLightbar: THREE.Mesh;
  leftLightMat: THREE.MeshBasicMaterial;
  rightLightMat: THREE.MeshBasicMaterial;
}

export interface PoliceHeliHandle {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
  redBeaconMat: THREE.MeshBasicMaterial;
  blueBeaconMat: THREE.MeshBasicMaterial;
}

function drawChrysanthemumCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
) {
  // Subtle outer dark ring
  ctx.save();
  ctx.fillStyle = '#0a0d14';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.06, 0, Math.PI * 2);
  ctx.fill();

  // 16 golden sun-rays / chrysanthemum petals (旭日章)
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.55, '#eab308');
    grad.addColorStop(1, '#a16207');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 0.13) * radius * 0.84, cy + Math.sin(a - 0.13) * radius * 0.84);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.lineTo(cx + Math.cos(a + 0.13) * radius * 0.84, cy + Math.sin(a + 0.13) * radius * 0.84);
    ctx.closePath();
    ctx.fill();
  }

  // Center embossed gold disc
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = Math.max(1.5, radius * 0.08);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.08, cy - radius * 0.08, radius * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  transparent = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (!transparent) {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, w, h);
  }
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createPoliceAssetMaterials(): PoliceAssetMaterials {
  const ownedTextures: THREE.Texture[] = [];
  const ownedMaterials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture) => {
    ownedTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  // 1. Japanese Crown Police Patrol Car Door Livery (Upper White 警視庁 / Lower Black POLICE + Gold Crest)
  const buildCarSideTex = (isRightSide: boolean) =>
    trackTex(
      makeCanvasTex(512, 256, (ctx, w, h) => {
        // Upper white panda body
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, 120);
        // Lower glossy black panda skirt
        ctx.fillStyle = '#090b10';
        ctx.fillRect(0, 120, w, h - 120);
        // Crisp beltline separation trim
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 118, w, 5);

        // Door vertical seam lines
        ctx.strokeStyle = 'rgba(15,23,42,0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h);
        ctx.stroke();

        // Door handles
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(isRightSide ? 115 : 195, 76, 36, 11);
        ctx.fillRect(isRightSide ? 320 : 390, 76, 36, 11);

        // Gold Chrysanthemum Crest near the front door (front of car is right on left-side, left on right-side)
        const crestX = isRightSide ? 112 : 400;
        const textCenterX = isRightSide ? 316 : 204;

        drawChrysanthemumCrest(ctx, crestX, 174, 42);

        // Upper white band: Bold Japanese "警 視 庁"
        ctx.fillStyle = '#090b10';
        ctx.font = '900 56px "Noto Sans JP", "Hiragino Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('警 視 庁', textCenterX, 66);

        // Lower black band: Bold white "POLICE"
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 62px system-ui, -apple-system, sans-serif';
        ctx.fillText('POLICE', textCenterX, 182);
      }),
    );

  // 2. Japanese License Plate ("東京 800 / せ 11-84")
  const plateTex = trackTex(
    makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      // Corner mounting bolts
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(44, 22, 5, 0, Math.PI * 2);
      ctx.arc(w - 44, 22, 5, 0, Math.PI * 2);
      ctx.fill();
      // Top green Tokyo registration
      ctx.fillStyle = '#14532d';
      ctx.font = 'bold 28px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('東京 800', w * 0.5, 42);
      // Bottom hiragana + plate digits
      ctx.font = 'bold 28px "Noto Sans JP", sans-serif';
      ctx.fillText('せ', 34, 98);
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillText('11-84', w * 0.57, 102);
    }),
  );

  // 3. Police Helicopter Cabin Side Livery (White cabin with bold "POLICE" + subtle "警視庁")
  const buildHeliSideTex = (isRightSide: boolean) =>
    trackTex(
      makeCanvasTex(512, 256, (ctx, w, h) => {
        // White upper cabin panel
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, 195);
        // Gloss black lower belly sweep
        ctx.fillStyle = '#090b10';
        ctx.fillRect(0, 195, w, h - 195);
        // Sleek dark accent stripe
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 182, w, 14);

        // Cabin side rear window
        const winX = isRightSide ? 30 : 340;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(winX, 24, 138, 86);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 5;
        ctx.strokeRect(winX, 24, 138, 86);

        // Bold "POLICE" lettering on white sliding door
        const tx = isRightSide ? 316 : 196;
        ctx.fillStyle = '#0b0e14';
        ctx.font = '900 72px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('POLICE', tx, 128);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 26px "Noto Sans JP", sans-serif';
        ctx.fillText('警視庁', tx, 64);
      }),
    );

  // 4. Japanese National Flag Tail Fin Texture
  const flagTex = trackTex(
    makeCanvasTex(256, 256, (ctx, w, h) => {
      // Matte black tail fin background
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(0, 0, w, h);
      // Crisp Japanese National Flag rectangle in center
      const fw = 166;
      const fh = 110;
      const fx = (w - fw) * 0.5;
      const fy = (h - fh) * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(fx, fy, fw, fh);
      // Hinomaru Crimson Sun Disc
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 34, 0, Math.PI * 2);
      ctx.fill();
    }),
  );

  // 5. Officer Vest Chest Patch ("警視庁 / POLICE")
  const vestPatchTex = trackTex(
    makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0c0f17';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 44px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('警視庁', w * 0.5, 44);
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText('POLICE', w * 0.5, 92);
    }),
  );

  // 6. Gold Chrysanthemum Badge (Cap & Car Hood)
  const crestTex = trackTex(
    makeCanvasTex(
      128,
      128,
      (ctx, w, h) => {
        drawChrysanthemumCrest(ctx, w * 0.5, h * 0.5, 56);
      },
      true,
    ),
  );

  // 7. Soft Contact Shadow Texture
  const shadowTex = trackTex(
    makeCanvasTex(
      128,
      128,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, 62);
        g.addColorStop(0, 'rgba(0,0,0,0.62)');
        g.addColorStop(0.65, 'rgba(0,0,0,0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      true,
    ),
  );

  // 8. Rotor Motion Blur Disc Texture
  const rotorBlurTex = trackTex(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, 124);
        g.addColorStop(0, 'rgba(15,23,42,0.35)');
        g.addColorStop(0.7, 'rgba(30,41,59,0.22)');
        g.addColorStop(0.92, 'rgba(226,232,240,0.28)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      true,
    ),
  );

  const glossWhite = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    }),
  );
  const glossBlack = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0e14,
      roughness: 0.18,
      metalness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    }),
  );
  const matteBlack = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141822,
      roughness: 0.82,
      metalness: 0.1,
    }),
  );
  const navyFabric = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x131d38,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const darkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263042,
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  const chrome = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.92,
    }),
  );
  const goldEmblem = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.24,
      metalness: 0.86,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
    }),
  );
  const tintedGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x111a2b,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const tireRubber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const alloyRim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.32,
      metalness: 0.82,
    }),
  );
  const headlightGlow = trackMat(new THREE.MeshBasicMaterial({ color: 0xfefce8 }));
  const taillightGlow = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  const carSideLeftMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: buildCarSideTex(false),
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const carSideRightMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: buildCarSideTex(true),
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const licensePlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.35,
      metalness: 0.1,
    }),
  );
  const heliSideLeftMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: buildHeliSideTex(false),
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const heliSideRightMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: buildHeliSideTex(true),
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const japanFlagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.35,
      metalness: 0.12,
    }),
  );
  const vestPatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: vestPatchTex,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const goldCrestBadgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: crestTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.25,
      metalness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    }),
  );
  const rotorBlurMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: rotorBlurTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.72,
    }),
  );

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const circleGeo = new THREE.CircleGeometry(1, 28);
  const ownedGeometries: THREE.BufferGeometry[] = [planeGeo, circleGeo];

  return {
    glossWhite,
    glossBlack,
    matteBlack,
    navyFabric,
    darkSteel,
    chrome,
    goldEmblem,
    tintedGlass,
    tireRubber,
    alloyRim,
    headlightGlow,
    taillightGlow,
    carSideLeftMat,
    carSideRightMat,
    licensePlateMat,
    heliSideLeftMat,
    heliSideRightMat,
    japanFlagMat,
    vestPatchMat,
    goldCrestBadgeMat,
    contactShadowMat,
    rotorBlurMat,
    planeGeo,
    circleGeo,
    ownedTextures,
    ownedMaterials,
    ownedGeometries,
  };
}

/**
 * Attaches authentic Japanese Metropolitan Police (警視庁) 3D gear directly onto an R15 RobloxCharacterRig:
 * - Navy Peaked Visor Cap with Gold Chrysanthemum Emblem (sits cleanly over spiky black anime hair)
 * - 3D Tactical Kevlar Vest with Front Mag Pouches, Shoulder Radio + Antenna, and 警視庁/POLICE Chest Patch
 * - Utility Belt with Steel Buckle & Hip Holsters
 * - Compact Police Service Sidearm in Right Hand
 */
export function attachTokyoPoliceGear(
  rig: RobloxCharacterRig,
  mats: PoliceAssetMaterials,
  sharedBox: THREE.BoxGeometry,
  sharedCyl: THREE.CylinderGeometry,
): void {
  // -------------------------------------------------------------------------
  // 1. JAPANESE POLICE PEAKED VISOR CAP (mounted on rig.joints.head)
  // -------------------------------------------------------------------------
  const capGroup = new THREE.Group();
  capGroup.name = 'TokyoPoliceCap';
  capGroup.position.set(0, 1.06, 0.02);
  capGroup.rotation.x = -0.07;

  // Lower cap band (dark matte)
  const capBand = new THREE.Mesh(sharedCyl, mats.matteBlack);
  capBand.scale.set(1.36, 0.24, 1.38);
  capBand.position.set(0, 0.06, 0);
  capGroup.add(capBand);

  // Flared peaked navy crown (wider top)
  const capCrown = new THREE.Mesh(sharedCyl, mats.navyFabric);
  capCrown.scale.set(1.66, 0.34, 1.72);
  capCrown.position.set(0, 0.32, -0.04);
  capCrown.rotation.x = -0.06;
  capGroup.add(capCrown);

  // Crown top subtle rim
  const capTop = new THREE.Mesh(sharedCyl, mats.navyFabric);
  capTop.scale.set(1.72, 0.08, 1.78);
  capTop.position.set(0, 0.48, -0.05);
  capTop.rotation.x = -0.06;
  capGroup.add(capTop);

  // Glossy black patent visor brim projecting forward (+Z)
  const visor = new THREE.Mesh(sharedCyl, mats.glossBlack);
  visor.scale.set(1.34, 0.065, 1.12);
  visor.position.set(0, 0.01, 0.44);
  visor.rotation.x = 0.2;
  capGroup.add(visor);

  // Gold officer braid cord across front brim
  const goldBraid = new THREE.Mesh(sharedBox, mats.goldEmblem);
  goldBraid.scale.set(1.24, 0.055, 0.08);
  goldBraid.position.set(0, 0.07, 0.67);
  capGroup.add(goldBraid);

  // Gold Chrysanthemum Cap Emblem (旭日章) centered on front crown
  const capBadgeDisc = new THREE.Mesh(sharedCyl, mats.goldEmblem);
  capBadgeDisc.rotation.x = Math.PI / 2;
  capBadgeDisc.scale.set(0.36, 0.08, 0.36);
  capBadgeDisc.position.set(0, 0.28, 0.78);
  capGroup.add(capBadgeDisc);

  const capBadgeFace = new THREE.Mesh(mats.planeGeo, mats.goldCrestBadgeMat);
  capBadgeFace.scale.set(0.38, 0.38, 1);
  capBadgeFace.position.set(0, 0.28, 0.83);
  capGroup.add(capBadgeFace);

  rig.joints.head.add(capGroup);

  // -------------------------------------------------------------------------
  // 2. 3D TACTICAL KEVLAR POLICE VEST + RADIO + POUCHES (mounted on rig.joints.waist)
  // -------------------------------------------------------------------------
  const vestGroup = new THREE.Group();
  vestGroup.name = 'TokyoPoliceVest';

  // Main front & back armored plate carrier (tight around R15 upper torso: width ~2.0, y ∈ [0..1.5], depth ~1.0)
  const frontPlate = new THREE.Mesh(sharedBox, mats.matteBlack);
  frontPlate.scale.set(1.78, 1.18, 0.2);
  frontPlate.position.set(0, 0.62, 0.48);
  vestGroup.add(frontPlate);

  const backPlate = new THREE.Mesh(sharedBox, mats.matteBlack);
  backPlate.scale.set(1.76, 1.24, 0.18);
  backPlate.position.set(0, 0.68, -0.48);
  vestGroup.add(backPlate);

  // Side cummerbund straps
  for (const sx of [-0.94, 0.94]) {
    const side = new THREE.Mesh(sharedBox, mats.matteBlack);
    side.scale.set(0.14, 0.72, 1.02);
    side.position.set(sx, 0.45, 0);
    vestGroup.add(side);
  }

  // Twin armored shoulder straps
  for (const sx of [-0.64, 0.64]) {
    const strap = new THREE.Mesh(sharedBox, mats.matteBlack);
    strap.scale.set(0.34, 0.34, 1.12);
    strap.position.set(sx, 1.38, 0);
    vestGroup.add(strap);
  }

  // Crisp "警視庁 / POLICE" Chest Patch on front left-chest
  const chestPatch = new THREE.Mesh(mats.planeGeo, mats.vestPatchMat);
  chestPatch.scale.set(0.72, 0.36, 1);
  chestPatch.position.set(0.34, 0.88, 0.60);
  vestGroup.add(chestPatch);

  // 3 Front Tactical Mag / Equipment Pouches
  for (const px of [-0.52, 0.0, 0.52]) {
    const pouch = new THREE.Mesh(sharedBox, mats.darkSteel);
    pouch.scale.set(0.42, 0.44, 0.22);
    pouch.position.set(px, 0.32, 0.62);
    vestGroup.add(pouch);
  }

  // Left-Shoulder Police Radio Transceiver + Whip Antenna (exact match to reference image!)
  const radioBody = new THREE.Mesh(sharedBox, mats.matteBlack);
  radioBody.scale.set(0.26, 0.46, 0.22);
  radioBody.position.set(0.72, 1.18, 0.55);
  vestGroup.add(radioBody);

  const radioAntenna = new THREE.Mesh(sharedCyl, mats.matteBlack);
  radioAntenna.scale.set(0.05, 0.82, 0.05);
  radioAntenna.position.set(0.78, 1.72, 0.54);
  radioAntenna.rotation.z = -0.14;
  vestGroup.add(radioAntenna);

  rig.joints.waist.add(vestGroup);

  // -------------------------------------------------------------------------
  // 3. TACTICAL DUTY BELT + BUCKLE + HIP HOLSTERS (mounted on rig.joints.pelvis)
  // -------------------------------------------------------------------------
  const beltGroup = new THREE.Group();
  const beltBand = new THREE.Mesh(sharedBox, mats.matteBlack);
  beltBand.scale.set(2.14, 0.28, 1.18);
  beltBand.position.set(0, 0.14, 0);
  beltGroup.add(beltBand);

  const buckle = new THREE.Mesh(sharedBox, mats.darkSteel);
  buckle.scale.set(0.38, 0.3, 0.16);
  buckle.position.set(0, 0.14, 0.58);
  beltGroup.add(buckle);

  for (const hx of [-1.08, 1.08]) {
    const holster = new THREE.Mesh(sharedBox, mats.matteBlack);
    holster.scale.set(0.24, 0.42, 0.38);
    holster.position.set(hx, 0.02, 0.06);
    beltGroup.add(holster);
  }
  rig.joints.pelvis.add(beltGroup);

  // -------------------------------------------------------------------------
  // 4. COMPACT SERVICE PISTOL (mounted on right wrist)
  // -------------------------------------------------------------------------
  const pistolGroup = new THREE.Group();
  pistolGroup.position.set(0, -0.44, 0.26);
  const slide = new THREE.Mesh(sharedBox, mats.darkSteel);
  slide.scale.set(0.18, 0.22, 0.78);
  slide.position.set(0, 0.06, 0.22);
  pistolGroup.add(slide);

  const grip = new THREE.Mesh(sharedBox, mats.matteBlack);
  grip.scale.set(0.16, 0.42, 0.24);
  grip.position.set(0, -0.16, -0.02);
  grip.rotation.x = 0.24;
  pistolGroup.add(grip);
  rig.joints.rightWrist.add(pistolGroup);
}

/**
 * Builds an authentic Japanese Black-and-White Crown Police Patrol Car (警視庁 パトカー):
 * Gloss Pearl White upper body + Gloss Jet Black lower body, 警視庁 / POLICE door livery,
 * 東京800 せ 11-84 Japanese plates, gold hood crest, glowing white twin LED headlights &
 * boomerang red roof LED lightbar.
 */
export function buildJapanesePoliceCar(
  mats: PoliceAssetMaterials,
  sharedBox: THREE.BoxGeometry,
  sharedCyl: THREE.CylinderGeometry,
): PoliceCarHandle {
  const group = new THREE.Group();
  group.name = 'JapanesePoliceCar';

  // Soft contact shadow directly on ground
  const shadowPlane = new THREE.Mesh(mats.planeGeo, mats.contactShadowMat);
  shadowPlane.scale.set(3.1, 5.4, 1);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // Lower glossy black body tub (bumpers + lower doors + skirts)
  const lowerBody = new THREE.Mesh(sharedBox, mats.glossBlack);
  lowerBody.scale.set(2.14, 0.52, 4.66);
  lowerBody.position.set(0, 0.56, 0);
  group.add(lowerBody);

  // Sculpted front & rear bumper lips
  const frontBumper = new THREE.Mesh(sharedBox, mats.glossBlack);
  frontBumper.scale.set(2.18, 0.34, 0.42);
  frontBumper.position.set(0, 0.42, 2.26);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(sharedBox, mats.glossBlack);
  rearBumper.scale.set(2.18, 0.34, 0.38);
  rearBumper.position.set(0, 0.44, -2.24);
  group.add(rearBumper);

  // Upper glossy white body beltline (hood, upper doors, trunk)
  const upperBody = new THREE.Mesh(sharedBox, mats.glossWhite);
  upperBody.scale.set(2.08, 0.42, 4.46);
  upperBody.position.set(0, 0.96, -0.02);
  group.add(upperBody);

  // Tapered front hood panel (slightly sloped forward)
  const hood = new THREE.Mesh(sharedBox, mats.glossWhite);
  hood.scale.set(1.98, 0.14, 1.48);
  hood.position.set(0, 1.15, 1.46);
  hood.rotation.x = 0.06;
  group.add(hood);

  // Gold Chrysanthemum Hood Crest
  const hoodCrest = new THREE.Mesh(mats.planeGeo, mats.goldCrestBadgeMat);
  hoodCrest.scale.set(0.32, 0.32, 1);
  hoodCrest.rotation.x = -Math.PI / 2 + 0.08;
  hoodCrest.position.set(0, 1.24, 1.98);
  group.add(hoodCrest);

  // Sculpted White Sedan Cabin Roof & Pillars
  const cabinCore = new THREE.Mesh(sharedBox, mats.glossWhite);
  cabinCore.scale.set(1.86, 0.64, 2.18);
  cabinCore.position.set(0, 1.46, -0.22);
  group.add(cabinCore);

  // Smoked Tinted Windshield (sloped front)
  const frontWindshield = new THREE.Mesh(sharedBox, mats.tintedGlass);
  frontWindshield.scale.set(1.78, 0.64, 0.08);
  frontWindshield.position.set(0, 1.42, 0.96);
  frontWindshield.rotation.x = -0.44;
  group.add(frontWindshield);

  // Smoked Rear Window (sloped rear)
  const rearWindshield = new THREE.Mesh(sharedBox, mats.tintedGlass);
  rearWindshield.scale.set(1.76, 0.6, 0.08);
  rearWindshield.position.set(0, 1.42, -1.4);
  rearWindshield.rotation.x = 0.42;
  group.add(rearWindshield);

  // Smoked Side Windows
  const sideGlass = new THREE.Mesh(sharedBox, mats.tintedGlass);
  sideGlass.scale.set(1.9, 0.48, 1.92);
  sideGlass.position.set(0, 1.45, -0.22);
  group.add(sideGlass);

  // Side Door Livery Panels ("警視庁 / POLICE" + Gold Chrysanthemum Crest)
  const leftDoorLivery = new THREE.Mesh(mats.planeGeo, mats.carSideLeftMat);
  leftDoorLivery.scale.set(2.42, 0.88, 1);
  leftDoorLivery.rotation.y = Math.PI / 2;
  leftDoorLivery.position.set(1.08, 0.78, 0.02);
  group.add(leftDoorLivery);

  const rightDoorLivery = new THREE.Mesh(mats.planeGeo, mats.carSideRightMat);
  rightDoorLivery.scale.set(2.42, 0.88, 1);
  rightDoorLivery.rotation.y = -Math.PI / 2;
  rightDoorLivery.position.set(-1.08, 0.78, 0.02);
  group.add(rightDoorLivery);

  // Side Wing Mirrors (Black)
  for (const sx of [-1.08, 1.08]) {
    const mirror = new THREE.Mesh(sharedBox, mats.glossBlack);
    mirror.scale.set(0.24, 0.14, 0.18);
    mirror.position.set(sx, 1.24, 0.68);
    group.add(mirror);
  }

  // Front Crown Slatted Grille + Chrome Frame
  const grille = new THREE.Mesh(sharedBox, mats.matteBlack);
  grille.scale.set(1.02, 0.34, 0.12);
  grille.position.set(0, 0.86, 2.26);
  group.add(grille);

  const grilleChrome = new THREE.Mesh(sharedBox, mats.chrome);
  grilleChrome.scale.set(1.06, 0.04, 0.14);
  grilleChrome.position.set(0, 1.03, 2.27);
  group.add(grilleChrome);

  // Front & Rear Japanese License Plates ("東京 800 せ 11-84")
  const frontPlate = new THREE.Mesh(mats.planeGeo, mats.licensePlateMat);
  frontPlate.scale.set(0.54, 0.27, 1);
  frontPlate.position.set(0, 0.46, 2.48);
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(mats.planeGeo, mats.licensePlateMat);
  rearPlate.scale.set(0.54, 0.27, 1);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.66, -2.44);
  group.add(rearPlate);

  // Dual Bright White Rectangular LED Headlights
  for (const sx of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(sharedBox, mats.headlightGlow);
    hl.scale.set(0.44, 0.18, 0.12);
    hl.position.set(sx, 0.88, 2.27);
    group.add(hl);

    // Crimson LED Taillights
    const tl = new THREE.Mesh(sharedBox, mats.taillightGlow);
    tl.scale.set(0.48, 0.18, 0.1);
    tl.position.set(sx, 0.92, -2.26);
    group.add(tl);
  }

  // Iconic Japanese Boomerang Red Roof LED Lightbar
  const lightbarRiser = new THREE.Mesh(sharedBox, mats.glossWhite);
  lightbarRiser.scale.set(1.18, 0.14, 0.32);
  lightbarRiser.position.set(0, 1.82, -0.05);
  group.add(lightbarRiser);

  const leftLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const rightLightMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  const leftLightbar = new THREE.Mesh(sharedBox, leftLightMat);
  leftLightbar.scale.set(0.58, 0.16, 0.26);
  leftLightbar.position.set(-0.46, 1.94, 0.0);
  leftLightbar.rotation.y = 0.16;
  group.add(leftLightbar);

  const centerLightbar = new THREE.Mesh(sharedBox, mats.headlightGlow);
  centerLightbar.scale.set(0.28, 0.15, 0.22);
  centerLightbar.position.set(0, 1.94, 0.04);
  group.add(centerLightbar);

  const rightLightbar = new THREE.Mesh(sharedBox, rightLightMat);
  rightLightbar.scale.set(0.58, 0.16, 0.26);
  rightLightbar.position.set(0.46, 1.94, 0.0);
  rightLightbar.rotation.y = -0.16;
  group.add(rightLightbar);

  // 4 Sport Black Alloy Wheels (rotating hubs)
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-1.08, 1.38],
    [1.08, 1.38],
    [-1.08, -1.36],
    [1.08, -1.36],
  ];
  for (const [wx, wz] of wheelCoords) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.38, wz);

    const tire = new THREE.Mesh(sharedCyl, mats.tireRubber);
    tire.rotation.z = Math.PI / 2;
    tire.scale.set(0.76, 0.32, 0.76);
    wGroup.add(tire);

    const rim = new THREE.Mesh(sharedCyl, mats.alloyRim);
    rim.rotation.z = Math.PI / 2;
    rim.scale.set(0.5, 0.34, 0.5);
    wGroup.add(rim);

    const spoke = new THREE.Mesh(sharedBox, mats.chrome);
    spoke.scale.set(0.36, 0.44, 0.08);
    wGroup.add(spoke);

    group.add(wGroup);
    wheels.push(wGroup);
  }

  return {
    group,
    wheels,
    leftLightbar,
    centerLightbar,
    rightLightbar,
    leftLightMat,
    rightLightMat,
  };
}

/**
 * Builds an authentic Japanese Metropolitan Police Helicopter (警視庁 POLICE):
 * Sleek aerodynamic white/black panda fuselage, bold "POLICE" cabin doors, Japanese National Flag
 * on the vertical tail fin, twin white nose searchlights, tubular landing skids, spinning 4-blade
 * main rotor with translucent motion blur disc, spinning tail rotor, and twin side rocket pods.
 */
export function buildJapanesePoliceHelicopter(
  mats: PoliceAssetMaterials,
  sharedBox: THREE.BoxGeometry,
  sharedCyl: THREE.CylinderGeometry,
): PoliceHeliHandle {
  const group = new THREE.Group();
  group.name = 'JapanesePoliceHelicopter';

  // Main upper white cabin body
  const cabinWhite = new THREE.Mesh(sharedBox, mats.glossWhite);
  cabinWhite.scale.set(2.35, 1.48, 4.4);
  cabinWhite.position.set(0, 0.14, 0.15);
  group.add(cabinWhite);

  // Gloss black lower aerodynamic belly
  const bellyBlack = new THREE.Mesh(sharedBox, mats.glossBlack);
  bellyBlack.scale.set(2.26, 0.56, 4.7);
  bellyBlack.position.set(0, -0.76, 0.25);
  group.add(bellyBlack);

  // Side Cabin Livery Panels ("POLICE" + "警視庁")
  const leftSide = new THREE.Mesh(mats.planeGeo, mats.heliSideLeftMat);
  leftSide.scale.set(3.45, 1.48, 1);
  leftSide.rotation.y = Math.PI / 2;
  leftSide.position.set(1.19, -0.02, -0.15);
  group.add(leftSide);

  const rightSide = new THREE.Mesh(mats.planeGeo, mats.heliSideRightMat);
  rightSide.scale.set(3.45, 1.48, 1);
  rightSide.rotation.y = -Math.PI / 2;
  rightSide.position.set(-1.19, -0.02, -0.15);
  group.add(rightSide);

  // Aerodynamic Sloped Nose Cone (white top + black lower chin)
  const noseUpper = new THREE.Mesh(sharedBox, mats.glossWhite);
  noseUpper.scale.set(1.96, 0.84, 1.85);
  noseUpper.position.set(0, -0.36, 3.05);
  noseUpper.rotation.x = 0.28;
  group.add(noseUpper);

  const noseChin = new THREE.Mesh(sharedBox, mats.glossBlack);
  noseChin.scale.set(1.86, 0.42, 1.5);
  noseChin.position.set(0, -0.74, 3.05);
  noseChin.rotation.x = 0.14;
  group.add(noseChin);

  // Swept Dark Smoked Panoramic Cockpit Windshield
  const windshield = new THREE.Mesh(sharedBox, mats.tintedGlass);
  windshield.scale.set(2.08, 1.18, 1.92);
  windshield.position.set(0, 0.28, 2.38);
  windshield.rotation.x = 0.42;
  group.add(windshield);

  // White central cockpit divider strut
  const cockpitPillar = new THREE.Mesh(sharedBox, mats.glossWhite);
  cockpitPillar.scale.set(0.14, 1.16, 0.14);
  cockpitPillar.position.set(0, 0.34, 3.06);
  cockpitPillar.rotation.x = 0.42;
  group.add(cockpitPillar);

  // Top Jet Turbine Cowling (gloss black) + twin exhaust ports
  const cowling = new THREE.Mesh(sharedBox, mats.glossBlack);
  cowling.scale.set(1.66, 0.62, 3.6);
  cowling.position.set(0, 1.08, -0.3);
  group.add(cowling);

  for (const ex of [-0.52, 0.52]) {
    const exhaust = new THREE.Mesh(sharedCyl, mats.darkSteel);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.scale.set(0.32, 0.55, 0.32);
    exhaust.position.set(ex, 1.06, -2.25);
    group.add(exhaust);
  }

  // Twin Bright White Nose Searchlights (exact match to photo!)
  for (const lx of [-0.36, 0.36]) {
    const housing = new THREE.Mesh(sharedCyl, mats.darkSteel);
    housing.rotation.x = Math.PI / 2;
    housing.scale.set(0.28, 0.26, 0.28);
    housing.position.set(lx, -0.94, 3.32);
    group.add(housing);

    const lens = new THREE.Mesh(sharedCyl, mats.headlightGlow);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(0.24, 0.08, 0.24);
    lens.position.set(lx, -0.94, 3.46);
    group.add(lens);
  }

  // Tapered Gloss Black Tail Boom
  const tailBoom = new THREE.Mesh(sharedBox, mats.glossBlack);
  tailBoom.scale.set(0.68, 0.72, 5.2);
  tailBoom.position.set(0, 0.24, -4.45);
  group.add(tailBoom);

  // Horizontal Tailplane + Endplate Winglets
  const hStab = new THREE.Mesh(sharedBox, mats.glossBlack);
  hStab.scale.set(2.35, 0.12, 0.68);
  hStab.position.set(0, 0.22, -5.6);
  group.add(hStab);

  for (const wx of [-1.18, 1.18]) {
    const winglet = new THREE.Mesh(sharedBox, mats.glossBlack);
    winglet.scale.set(0.1, 0.58, 0.64);
    winglet.position.set(wx, 0.32, -5.6);
    group.add(winglet);
  }

  // Swept Vertical Tail Fin with Japanese National Flag (🇯🇵) on BOTH sides!
  const tailFin = new THREE.Mesh(sharedBox, mats.glossBlack);
  tailFin.scale.set(0.22, 2.15, 1.15);
  tailFin.position.set(0, 0.92, -6.9);
  tailFin.rotation.x = -0.22;
  group.add(tailFin);

  const flagLeft = new THREE.Mesh(mats.planeGeo, mats.japanFlagMat);
  flagLeft.scale.set(0.92, 0.92, 1);
  flagLeft.rotation.y = Math.PI / 2;
  flagLeft.position.set(0.12, 1.02, -6.92);
  group.add(flagLeft);

  const flagRight = new THREE.Mesh(mats.planeGeo, mats.japanFlagMat);
  flagRight.scale.set(0.92, 0.92, 1);
  flagRight.rotation.y = -Math.PI / 2;
  flagRight.position.set(-0.12, 1.02, -6.92);
  group.add(flagRight);

  // Tubular Dark Steel Landing Skids + Angled Cross-Struts
  for (const sx of [-1.32, 1.32]) {
    const skid = new THREE.Mesh(sharedCyl, mats.darkSteel);
    skid.rotation.x = Math.PI / 2;
    skid.scale.set(0.16, 4.8, 0.16);
    skid.position.set(sx, -1.68, 0.45);
    group.add(skid);

    for (const sz of [-0.9, 1.55]) {
      const strut = new THREE.Mesh(sharedCyl, mats.darkSteel);
      strut.scale.set(0.12, 0.96, 0.12);
      strut.position.set(sx * 0.84, -1.24, sz);
      strut.rotation.z = sx > 0 ? -0.24 : 0.24;
      group.add(strut);
    }
  }

  // Low-profile Side Stub Pylons + Dual Rocket Pods (for 5★ Heli Rocket Strikes)
  for (const sx of [-1.62, 1.62]) {
    const pylon = new THREE.Mesh(sharedBox, mats.matteBlack);
    pylon.scale.set(0.68, 0.14, 0.56);
    pylon.position.set(sx * 0.82, -0.56, 0.6);
    group.add(pylon);

    const pod = new THREE.Mesh(sharedCyl, mats.darkSteel);
    pod.rotation.x = Math.PI / 2;
    pod.scale.set(0.48, 1.55, 0.48);
    pod.position.set(sx, -0.58, 0.65);
    group.add(pod);
  }

  // Central Rotor Mast + 4-Blade Main Rotor + Subtle Spinning Motion Blur Disc
  const mast = new THREE.Mesh(sharedCyl, mats.darkSteel);
  mast.scale.set(0.32, 0.55, 0.32);
  mast.position.set(0, 1.56, 0.0);
  group.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.82, 0.0);

  const hub = new THREE.Mesh(sharedCyl, mats.matteBlack);
  hub.scale.set(0.54, 0.18, 0.54);
  mainRotor.add(hub);

  const bladeA = new THREE.Mesh(sharedBox, mats.matteBlack);
  bladeA.scale.set(11.6, 0.06, 0.34);
  mainRotor.add(bladeA);

  const bladeB = new THREE.Mesh(sharedBox, mats.matteBlack);
  bladeB.scale.set(0.34, 0.06, 11.6);
  mainRotor.add(bladeB);

  const blurDisc = new THREE.Mesh(mats.circleGeo, mats.rotorBlurMat);
  blurDisc.scale.setScalar(5.7);
  blurDisc.rotation.x = -Math.PI / 2;
  blurDisc.position.y = -0.02;
  mainRotor.add(blurDisc);
  group.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.28, 1.05, -7.1);
  const tBladeA = new THREE.Mesh(sharedBox, mats.glossWhite);
  tBladeA.scale.set(0.06, 2.0, 0.18);
  tailRotor.add(tBladeA);
  const tBladeB = new THREE.Mesh(sharedBox, mats.glossWhite);
  tBladeB.scale.set(0.06, 0.18, 2.0);
  tailRotor.add(tBladeB);
  group.add(tailRotor);

  // Red Top Anti-Collision Beacon + Belly Strobe Beacon
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const redBeacon = new THREE.Mesh(sharedCyl, redBeaconMat);
  redBeacon.scale.set(0.28, 0.24, 0.28);
  redBeacon.position.set(0, 2.08, -7.1);
  group.add(redBeacon);

  const blueBeacon = new THREE.Mesh(sharedCyl, blueBeaconMat);
  blueBeacon.scale.set(0.32, 0.22, 0.32);
  blueBeacon.position.set(0, 1.44, 1.45);
  group.add(blueBeacon);

  return {
    group,
    mainRotor,
    tailRotor,
    redBeacon,
    blueBeacon,
    redBeaconMat,
    blueBeaconMat,
  };
}
