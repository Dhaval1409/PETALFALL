import * as THREE from 'three';
import type { ArenaWeaponId } from '../types/arena';
import type { AnimationName } from '../types/rig';
import { getBatSwingPhase, getGunShotPhase, type PropHandle } from './robloxProps';

export interface WeaponLiveState {
  time: number;
  recoil: number; // 0..1 kickback impulse
  flash: number; // 0..1 muzzle flash glow
  reloadProgress: number; // 0..1 when reloading, 0 otherwise
  isReloading: boolean;
  meleeSwingProgress: number; // 0..1 during scissor snip-slash
  meleeComboIndex: number; // 0, 1, 2
  isHeavyMelee: boolean;
}

export interface ArenaWeaponModelHandle {
  id: ArenaWeaponId;
  group: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  foregripAnchor?: THREE.Object3D;
  updateLive: (state: WeaponLiveState) => void;
  dispose: () => void;
}

/**
 * Procedural canvas texture for the AR's transparent 30 mL syringe barrel graduations
 * (crisp black ticks + 0 mL .. 30 mL labels mirrored cleanly on both left & right flanks).
 */
function createArSyringeScaleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // CylinderGeometry rotated X by +PI/2 maps:
  //   V (0..1 -> canvas y = height..0) along cylinder length (-Z -> +Z)
  //   U (0..1 -> canvas x = 0..width) around circumference:
  //     top (+Y) ~ 0.0 / 1.0, right (+X) ~ 0.25, bottom (-Y) ~ 0.5, left (-X) ~ 0.75
  // Draw crisp graduation ladder along BOTH visible side flanks (upper-right & upper-left)!
  const drawScaleBand = (xCenter: number, flipText: boolean) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 20, 28, 0.94)';
    ctx.fillStyle = 'rgba(15, 20, 28, 0.96)';

    // Barrel length spans from rear flange (y=512) to front nozzle (y=0).
    // 0 mL sits near rear-mid (y=366), 30 mL sits near front (y=36).
    const y0 = 366;
    const y30 = 36;
    const totalSpan = y0 - y30;

    // Fine 0.5 mL / 1 mL / 5 mL tick marks
    for (let i = 0; i <= 60; i++) {
      const ml = i * 0.5;
      const y = y0 - (ml / 30) * totalSpan;
      const isMajor = i % 10 === 0; // 0, 5, 10, 15, 20, 25, 30
      const isMid = !isMajor && i % 2 === 0; // 1 mL ticks

      const len = isMajor ? 58 : isMid ? 34 : 18;
      ctx.lineWidth = isMajor ? 4.2 : isMid ? 2.4 : 1.5;

      ctx.beginPath();
      if (!flipText) {
        ctx.moveTo(xCenter - 36, y);
        ctx.lineTo(xCenter - 36 + len, y);
      } else {
        ctx.moveTo(xCenter + 36, y);
        ctx.lineTo(xCenter + 36 - len, y);
      }
      ctx.stroke();
    }

    // Bold medical mL numerals matching the reference photo
    const labels: Array<{ ml: number; text: string }> = [
      { ml: 0, text: '0 mL' },
      { ml: 5, text: '5 mL' },
      { ml: 10, text: '10 mL' },
      { ml: 15, text: '15 mL' },
      { ml: 20, text: '20 mL' },
      { ml: 25, text: '25 mL' },
      { ml: 30, text: '30 mL' },
    ];

    ctx.font = '700 22px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const lbl of labels) {
      const y = y0 - (lbl.ml / 30) * totalSpan;
      const tx = flipText ? xCenter - 46 : xCenter + 46;
      ctx.save();
      ctx.translate(tx, y);
      ctx.rotate(flipText ? Math.PI / 2 : -Math.PI / 2);
      ctx.fillText(lbl.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  };

  drawScaleBand(228, false); // Right visible flank
  drawScaleBand(796, true); // Left visible flank

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural canvas texture for the AR's transparent curved MED-50 liquid magazine
 * (crisp royal-blue vertical MED-50 + sterile lot/expiration markings).
 */
function createMed50MagTexture(mirrored = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.save();
  if (mirrored) {
    ctx.translate(512, 0);
    ctx.scale(-1, 1);
  }

  // Subtle glossy clear-acrylic vertical highlight bars
  const gloss = ctx.createLinearGradient(0, 0, 512, 0);
  gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
  gloss.addColorStop(0.22, 'rgba(255,255,255,0.03)');
  gloss.addColorStop(0.75, 'rgba(220,235,250,0.05)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.25)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp vertical medical blue label printed on the clear acrylic magazine flank
  ctx.translate(256, 260);
  ctx.rotate(Math.PI / 2);

  ctx.fillStyle = '#1453b8';
  ctx.font = '900 78px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MED-50', 0, -26);

  ctx.fillStyle = '#1e40af';
  ctx.font = '700 22px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Sterile  |  50 mg/mL  |  Single Use', 0, 34);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('LOT# M24087   |   EXP 2026-08', 0, 62);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural diamond-stippled matte clinical white AR pistol grip texture.
 */
function createWhiteGripTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, 256, 256);

  // Recessed diamond checkering grip panel
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 208, 208);

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.24)';
  ctx.lineWidth = 1.4;
  for (let i = -256; i < 512; i += 14) {
    ctx.beginPath();
    ctx.moveTo(Math.max(26, i), 26);
    ctx.lineTo(Math.min(230, i + 204), 230);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(Math.max(26, i), 230);
    ctx.lineTo(Math.min(230, i + 204), 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural canvas texture for the Sniper's long transparent 60 mL syringe barrel
 * (crisp black graduation ladder: 0 mL, 10, 20, 30, 40, 50, 60, 0 mL on both flanks).
 */
function createSniperSyringeScaleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  const drawScaleBand = (xCenter: number, flipText: boolean) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(12, 16, 24, 0.96)';
    ctx.fillStyle = 'rgba(12, 16, 24, 0.98)';

    const y0 = 935; // Rear (0 mL at rubber stopper)
    const y60 = 96; // Front (60 mL near steel brake)
    const span = y0 - y60;

    // 60 fine ticks (1 mL steps), emphasized every 5 mL and 10 mL
    for (let ml = 0; ml <= 60; ml++) {
      const y = y0 - (ml / 60) * span;
      const is10 = ml % 10 === 0;
      const is5 = !is10 && ml % 5 === 0;
      const halfLen = is10 ? 52 : is5 ? 36 : 22;
      ctx.lineWidth = is10 ? 4.4 : is5 ? 3.0 : 2.0;

      ctx.beginPath();
      ctx.moveTo(xCenter - halfLen, y);
      ctx.lineTo(xCenter + halfLen, y);
      ctx.stroke();
    }

    // Sharp black graduation numerals matching Image 2 (0 mL, 10..60, 0 mL)
    ctx.font = '800 30px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const marks: Array<{ ml: number; text: string }> = [
      { ml: 0, text: '0 mL' },
      { ml: 10, text: '10' },
      { ml: 20, text: '20' },
      { ml: 30, text: '30' },
      { ml: 40, text: '40' },
      { ml: 50, text: '50' },
      { ml: 60, text: '60' },
    ];

    for (const m of marks) {
      const y = y0 - (m.ml / 60) * span;
      const tx = flipText ? xCenter + 78 : xCenter - 78;
      ctx.save();
      ctx.translate(tx, y);
      ctx.rotate(flipText ? Math.PI / 2 : -Math.PI / 2);
      ctx.fillText(m.text, 0, 0);
      ctx.restore();
    }

    // Secondary front "0 mL" stamp near the front shoulder just like the reference image
    ctx.save();
    ctx.translate(flipText ? xCenter - 74 : xCenter + 74, y60);
    ctx.rotate(flipText ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = '800 26px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('0 mL', 0, 0);
    ctx.restore();

    ctx.restore();
  };

  drawScaleBand(256, false);
  drawScaleBand(768, true);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Matte charcoal-black aluminum baseplate label for the sniper magazine ("AMP-10 / 5mL").
 */
function createAmp10BaseTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle horizontal anodized brushing lines
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#e5e7eb';
  ctx.font = '700 56px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AMP-10', 256, 102);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 40px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('5mL', 256, 166);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Matte-black scope ocular zoom sleeve texture with crisp "10-40×60" marking.
 */
function createScopeOcularTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#17191e';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 32px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const cx of [128, 384]) {
    ctx.save();
    ctx.translate(cx, 128);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('10-40×60', 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * WEAPON 1: MED-50 SYRINGE ASSAULT RIFLE (Surge Gun)
 * Faithfully modeled after the user's clinical white & crystal-clear medical syringe AR:
 *  - Cruciform matte-white syringe plunger stock with flat circular thumb-press buttpad
 *  - Clear circular finger flange collar & crystal-clear 30 mL graduated glass syringe barrel
 *  - Animated internal plunger stopper reciprocating on recoil & reload cycles
 *  - Pure matte-white AR lower receiver, diamond-stippled white pistol grip & black trigger
 *  - Full-length matte-black top Picatinny rail + compact Aimpoint-style red-dot reflex sight
 *  - Curved clear acrylic MED-50 liquid magazine with sterile saline meniscus (detaches on reload!)
 *  - Clear tapered Luer-lock needle collar + gleaming beveled stainless-steel hypodermic needle
 * Oriented along +Z (barrel forward) with grip at (0, 0, 0).
 */
export function createSurgeGunModel(): ArenaWeaponModelHandle {
  const group = new THREE.Group();
  group.name = 'Weapon_SurgeGun';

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

  const scaleTex = createArSyringeScaleTexture();
  const magTexR = createMed50MagTexture(false);
  const magTexL = createMed50MagTexture(true);
  const gripTex = createWhiteGripTexture();
  texs.push(scaleTex, magTexR, magTexL, gripTex);

  // Materials matching the reference image's clinical white polymer, glass, steel & tactical black
  const clinicalWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f6f9,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
    }),
  );
  const whiteGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6f8fb,
      map: gripTex,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const stopperGreyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.72,
      metalness: 0.06,
    }),
  );
  const tacticalBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161920,
      roughness: 0.36,
      metalness: 0.58,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35,
    }),
  );
  const clearGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeef6ff,
      roughness: 0.06,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassRimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
  );
  const scaleDecalMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    }),
  );
  const salineLiquidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8ecff,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const meniscusMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  const magLabelRMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: magTexR,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      side: THREE.DoubleSide,
    }),
  );
  const magLabelLMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: magTexL,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      side: THREE.DoubleSide,
    }),
  );
  const luerHubMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const stainlessSteelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.96,
      clearcoat: 0.5,
    }),
  );
  const opticLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.08,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const opticTubeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161920,
      roughness: 0.36,
      metalness: 0.58,
      clearcoat: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  const redDotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff2a4b,
    }),
  );
  const coreGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
    }),
  );
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Recoil & reload inner carrier
  const body = new THREE.Group();
  group.add(body);

  // =========================================================================
  // 1. PURE MATTE-WHITE AR LOWER RECEIVER, TEXTURED PISTOL GRIP & TRIGGER
  // =========================================================================
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.145)), whiteGripMat);
  grip.position.set(0, -0.08, -0.01);
  grip.rotation.x = 0.28;
  grip.castShadow = true;
  body.add(grip);

  // Grip base lip
  const gripCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.118, 0.032, 0.155)), clinicalWhiteMat);
  gripCap.position.set(0, -0.24, -0.055);
  gripCap.rotation.x = 0.28;
  body.add(gripCap);

  // Sculpted white lower receiver block
  const lowerReceiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.155, 0.18, 0.58)), clinicalWhiteMat);
  lowerReceiver.position.set(0, 0.10, 0.20);
  lowerReceiver.castShadow = true;
  body.add(lowerReceiver);

  // Beveled white magwell collar
  const magwell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.168, 0.12, 0.23)), clinicalWhiteMat);
  magwell.position.set(0, 0.03, 0.39);
  body.add(magwell);

  // Matte black tactical receiver pins & selector switch
  const pinGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.172, 12));
  pinGeo.rotateZ(Math.PI / 2);
  for (const [py, pz] of [
    [0.14, 0.02],
    [0.14, 0.45],
    [0.09, 0.14],
  ]) {
    const pin = new THREE.Mesh(pinGeo, tacticalBlackMat);
    pin.position.set(0, py, pz);
    body.add(pin);
  }

  // White trigger guard & curved matte-black trigger
  const guardBottom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.024, 0.19)), clinicalWhiteMat);
  guardBottom.position.set(0, -0.055, 0.17);
  body.add(guardBottom);

  const guardFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.085, 0.024)), clinicalWhiteMat);
  guardFront.position.set(0, -0.015, 0.26);
  body.add(guardFront);

  const trigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.088, 0.024)), tacticalBlackMat);
  trigger.position.set(0, 0.005, 0.16);
  trigger.rotation.x = -0.32;
  body.add(trigger);

  // =========================================================================
  // 2. ANIMATED WHITE CRUCIFORM SYRINGE PLUNGER STOCK & RUBBER STOPPER
  // =========================================================================
  const plungerGroup = new THREE.Group();
  plungerGroup.position.set(0, 0.235, 0);
  body.add(plungerGroup);

  // Cruciform (+) plunger rod extending from inside glass barrel all the way back to thumb disc
  const plungerHoriz = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.138, 0.028, 1.24)), clinicalWhiteMat);
  plungerHoriz.position.set(0, 0, -0.17);
  plungerHoriz.castShadow = true;
  plungerGroup.add(plungerHoriz);

  const plungerVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.138, 1.24)), clinicalWhiteMat);
  plungerVert.position.set(0, 0, -0.17);
  plungerVert.castShadow = true;
  plungerGroup.add(plungerVert);

  // Flat circular white thumb-press buttpad disc at the rear
  const buttDiscGeo = trackGeo(new THREE.CylinderGeometry(0.178, 0.172, 0.044, 28));
  buttDiscGeo.rotateX(Math.PI / 2);
  const buttDisc = new THREE.Mesh(buttDiscGeo, clinicalWhiteMat);
  buttDisc.position.set(0, 0, -0.80);
  buttDisc.castShadow = true;
  plungerGroup.add(buttDisc);

  const buttNeckGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.068, 0.055, 20));
  buttNeckGeo.rotateX(Math.PI / 2);
  const buttNeck = new THREE.Mesh(buttNeckGeo, clinicalWhiteMat);
  buttNeck.position.set(0, 0, -0.76);
  plungerGroup.add(buttNeck);

  // Sculpted grey-white conical rubber syringe plunger stopper inside glass cylinder (at 0 mL!)
  const stopperBaseGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.095, 24));
  stopperBaseGeo.rotateX(Math.PI / 2);
  const stopperBase = new THREE.Mesh(stopperBaseGeo, stopperGreyMat);
  stopperBase.position.set(0, 0, 0.44);
  plungerGroup.add(stopperBase);

  const stopperConeGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.132, 0.072, 24));
  stopperConeGeo.rotateX(Math.PI / 2);
  const stopperCone = new THREE.Mesh(stopperConeGeo, stopperGreyMat);
  stopperCone.position.set(0, 0, 0.522);
  plungerGroup.add(stopperCone);

  const stopperRibGeo = trackGeo(new THREE.TorusGeometry(0.131, 0.011, 8, 26));
  for (const rz of [0.405, 0.478]) {
    const rib = new THREE.Mesh(stopperRibGeo, clinicalWhiteMat);
    rib.position.set(0, 0, rz);
    plungerGroup.add(rib);
  }

  // =========================================================================
  // 3. CRYSTAL-CLEAR 30 mL GLASS SYRINGE BARREL & GRADUATION MARKINGS
  // =========================================================================
  // Rear transparent circular finger-flange collar
  const flangeGeo = trackGeo(new THREE.CylinderGeometry(0.192, 0.192, 0.036, 30));
  flangeGeo.rotateX(Math.PI / 2);
  const flange = new THREE.Mesh(flangeGeo, glassRimMat);
  flange.position.set(0, 0.235, -0.075);
  flange.renderOrder = 2;
  body.add(flange);

  const flangeRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.014, 10, 30)), glassRimMat);
  flangeRim.position.set(0, 0.235, -0.075);
  body.add(flangeRim);

  // Main crystal-clear transparent syringe tube (z=-0.06..1.34)
  const barrelGlassGeo = trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 1.40, 28, 1, true));
  barrelGlassGeo.rotateX(Math.PI / 2);
  const barrelGlass = new THREE.Mesh(barrelGlassGeo, clearGlassMat);
  barrelGlass.position.set(0, 0.235, 0.64);
  barrelGlass.renderOrder = 2;
  body.add(barrelGlass);

  // Front rounded glass shoulder collar & end cap
  const frontShoulderGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.142, 0.085, 28));
  frontShoulderGeo.rotateX(Math.PI / 2);
  const frontShoulder = new THREE.Mesh(frontShoulderGeo, glassRimMat);
  frontShoulder.position.set(0, 0.235, 1.38);
  frontShoulder.renderOrder = 2;
  body.add(frontShoulder);

  const barrelFrontRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.011, 8, 28)), glassRimMat);
  barrelFrontRing.position.set(0, 0.235, 1.34);
  body.add(barrelFrontRing);

  // Crisp black 0 mL .. 30 mL graduation decal sleeve snugly wrapping the clear barrel
  const scaleSleeveGeo = trackGeo(new THREE.CylinderGeometry(0.1445, 0.1445, 1.40, 28, 1, true));
  scaleSleeveGeo.rotateX(Math.PI / 2);
  const scaleSleeve = new THREE.Mesh(scaleSleeveGeo, scaleDecalMat);
  scaleSleeve.position.set(0, 0.235, 0.64);
  scaleSleeve.renderOrder = 4;
  body.add(scaleSleeve);

  // Subtle internal sterile saline pressure chamber sheen ahead of the stopper
  const chamberFluidGeo = trackGeo(new THREE.CylinderGeometry(0.128, 0.128, 0.78, 20));
  chamberFluidGeo.rotateX(Math.PI / 2);
  const chamberFluid = new THREE.Mesh(chamberFluidGeo, salineLiquidMat);
  chamberFluid.position.set(0, 0.235, 0.94);
  chamberFluid.renderOrder = 1;
  body.add(chamberFluid);

  // =========================================================================
  // 4. FULL-LENGTH MATTE-BLACK PICATINNY RAIL & COMPACT RED-DOT OPTIC
  // =========================================================================
  const railSpine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.032, 1.24)), tacticalBlackMat);
  railSpine.position.set(0, 0.39, 0.68);
  railSpine.castShadow = true;
  body.add(railSpine);

  const toothGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.022, 0.026));
  for (let i = 0; i < 23; i++) {
    const tooth = new THREE.Mesh(toothGeo, tacticalBlackMat);
    tooth.position.set(0, 0.412, 0.10 + i * 0.052);
    body.add(tooth);
  }

  // Compact Aimpoint-style matte-black red-dot reflex sight atop rail
  const opticGroup = new THREE.Group();
  opticGroup.position.set(0, 0.495, 0.26);
  body.add(opticGroup);

  const opticMount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.078, 0.145)), tacticalBlackMat);
  opticMount.position.set(0, -0.048, 0);
  opticGroup.add(opticMount);

  // Hollow open-ended optic tube so you can see straight through ("aar-paar")!
  const opticTubeGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.19, 20, 1, true));
  opticTubeGeo.rotateX(Math.PI / 2);
  const opticTube = new THREE.Mesh(opticTubeGeo, opticTubeMat);
  opticTube.castShadow = true;
  opticGroup.add(opticTube);

  const bezelGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.01, 8, 20));
  for (const bz of [-0.092, 0.092]) {
    const bezel = new THREE.Mesh(bezelGeo, tacticalBlackMat);
    bezel.position.z = bz;
    opticGroup.add(bezel);
  }

  // Dual top adjustment turrets on red-dot optic
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.032, 12));
  for (const cz of [-0.042, 0.038]) {
    const cap = new THREE.Mesh(capGeo, tacticalBlackMat);
    cap.position.set(0, 0.068, cz);
    opticGroup.add(cap);
  }

  const frontLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.052, 16)), opticLensMat);
  frontLens.position.z = 0.092;
  frontLens.renderOrder = 3;
  opticGroup.add(frontLens);

  const redDot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.006, 8, 8)), redDotMat);
  opticGroup.add(redDot);

  // =========================================================================
  // 5. TRANSPARENT LUER-LOCK NEEDLE HUB & GLEAMING HYPODERMIC NEEDLE BARREL
  // =========================================================================
  const luerBaseGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.062, 0.11, 16));
  luerBaseGeo.rotateX(Math.PI / 2);
  const luerBase = new THREE.Mesh(luerBaseGeo, luerHubMat);
  luerBase.position.set(0, 0.235, 1.47);
  luerBase.renderOrder = 2;
  body.add(luerBase);

  const luerCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.066, 0.015, 8, 18)), luerHubMat);
  luerCollar.position.set(0, 0.235, 1.44);
  body.add(luerCollar);

  const luerConeGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.048, 0.16, 12));
  luerConeGeo.rotateX(Math.PI / 2);
  const luerCone = new THREE.Mesh(luerConeGeo, luerHubMat);
  luerCone.position.set(0, 0.235, 1.60);
  luerCone.renderOrder = 2;
  body.add(luerCone);

  const needleFerruleGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.065, 14));
  needleFerruleGeo.rotateX(Math.PI / 2);
  const needleFerrule = new THREE.Mesh(needleFerruleGeo, stainlessSteelMat);
  needleFerrule.position.set(0, 0.235, 1.71);
  body.add(needleFerrule);

  // Gleaming stainless-steel hollow hypodermic needle extending forward
  const needleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.0085, 0.0105, 0.36, 12));
  needleShaftGeo.rotateX(Math.PI / 2);
  const needleShaft = new THREE.Mesh(needleShaftGeo, stainlessSteelMat);
  needleShaft.position.set(0, 0.235, 1.91);
  needleShaft.castShadow = true;
  body.add(needleShaft);

  // Surgical beveled sharp tip
  const needleTipGeo = trackGeo(new THREE.ConeGeometry(0.0085, 0.055, 8));
  needleTipGeo.rotateX(Math.PI / 2);
  const needleTip = new THREE.Mesh(needleTipGeo, stainlessSteelMat);
  needleTip.position.set(0, 0.235, 2.115);
  body.add(needleTip);

  // =========================================================================
  // 6. DETACHABLE CURVED TRANSPARENT "MED-50" STERILE LIQUID MAGAZINE
  // =========================================================================
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.02, 0.38);
  body.add(magGroup);

  // Curved acrylic AR magazine profile in YZ plane (extruded along X)
  const magShape = new THREE.Shape();
  magShape.moveTo(-0.085, 0.06);
  magShape.lineTo(0.095, 0.06);
  magShape.quadraticCurveTo(0.125, -0.22, 0.235, -0.45);
  magShape.lineTo(0.085, -0.52);
  magShape.quadraticCurveTo(-0.025, -0.26, -0.085, 0.06);
  magShape.closePath();

  const magShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(magShape, {
      depth: 0.116,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  magShellGeo.rotateY(-Math.PI / 2);
  magShellGeo.translate(0.058, 0, 0);
  const magShell = new THREE.Mesh(magShellGeo, clearGlassMat);
  magShell.renderOrder = 2;
  magGroup.add(magShell);

  // Inner pale ice-blue sterile saline liquid filling the lower 78% of the curved magazine
  const liqShape = new THREE.Shape();
  liqShape.moveTo(-0.055, -0.08);
  liqShape.lineTo(0.095, -0.08);
  liqShape.quadraticCurveTo(0.122, -0.25, 0.212, -0.44);
  liqShape.lineTo(0.092, -0.495);
  liqShape.quadraticCurveTo(-0.002, -0.28, -0.055, -0.08);
  liqShape.closePath();

  const liqGeo = trackGeo(
    new THREE.ExtrudeGeometry(liqShape, {
      depth: 0.088,
      bevelEnabled: false,
    }),
  );
  liqGeo.rotateY(-Math.PI / 2);
  liqGeo.translate(0.044, 0, 0);
  const magLiquid = new THREE.Mesh(liqGeo, salineLiquidMat);
  magLiquid.renderOrder = 1;
  magGroup.add(magLiquid);

  // Visible shimmering top liquid meniscus line inside the curved magazine
  const meniscus = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.012, 0.145)), meniscusMat);
  meniscus.position.set(0, -0.08, 0.02);
  magGroup.add(meniscus);

  // Molded clear acrylic magazine base floorplate lip
  const magBaseLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.132, 0.032, 0.195)), glassRimMat);
  magBaseLip.position.set(0, -0.485, 0.16);
  magBaseLip.rotation.x = -0.42;
  magGroup.add(magBaseLip);

  // Crisp blue "MED-50" sterile label planes hugging both flanks of the curved magazine
  const labelGeo = trackGeo(new THREE.PlaneGeometry(0.24, 0.34));
  const labelRight = new THREE.Mesh(labelGeo, magLabelRMat);
  labelRight.position.set(0.068, -0.25, 0.065);
  labelRight.rotation.y = Math.PI / 2;
  labelRight.rotation.x = -0.34;
  labelRight.renderOrder = 4;
  magGroup.add(labelRight);

  const labelLeft = new THREE.Mesh(labelGeo, magLabelLMat);
  labelLeft.position.set(-0.068, -0.25, 0.065);
  labelLeft.rotation.y = -Math.PI / 2;
  labelLeft.rotation.x = -0.34;
  labelLeft.renderOrder = 4;
  magGroup.add(labelLeft);

  // =========================================================================
  // 7. FOREGRIP IK ANCHOR & MUZZLE FLASH ANCHOR (AT NEEDLE TIP!)
  // =========================================================================
  const foregripAnchor = new THREE.Object3D();
  foregripAnchor.name = 'ForegripAnchor_SurgeGun';
  foregripAnchor.position.set(0, 0.09, 0.66);
  body.add(foregripAnchor);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.235, 2.14);
  body.add(muzzleAnchor);

  const flashGroup = new THREE.Group();
  flashGroup.visible = false;
  muzzleAnchor.add(flashGroup);

  const flashPlaneGeo = trackGeo(new THREE.PlaneGeometry(0.52, 0.20));
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(flashPlaneGeo, flashMat);
    p.rotation.z = (i * Math.PI) / 3;
    p.rotation.y = Math.PI / 2;
    p.position.z = 0.22;
    flashGroup.add(p);
  }
  const flashCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 10, 8)), coreGlowMat);
  flashGroup.add(flashCore);

  return {
    id: 'surgeGun',
    group,
    muzzleAnchor,
    foregripAnchor,
    updateLive(st) {
      // Smooth recoil kick + pitch climb
      body.position.z = -st.recoil * 0.16;
      body.rotation.x = -st.recoil * 0.10;

      // Animated syringe plunger stroke (pushes forward on shot like injecting pressurized surge dose!)
      let plungerPush = st.recoil * 0.18;
      let magBumpY = 0;

      // 4-Stage Tactical Reload Animation:
      //  0.00..0.22 Cant rifle -> 0.22..0.50 Eject MED-50 mag -> 0.50..0.76 Insert fresh mag -> 0.76..1.00 Prime syringe plunger!
      if (st.isReloading) {
        const p = st.reloadProgress;
        const cant = p < 0.2 ? p / 0.2 : p > 0.86 ? (1 - p) / 0.14 : 1;
        const smoothCant = cant * cant * (3 - 2 * cant);

        body.rotation.z = smoothCant * 0.62;
        body.rotation.x = smoothCant * 0.18;

        if (p < 0.22) {
          magGroup.position.y = -0.02;
          magGroup.visible = true;
        } else if (p < 0.50) {
          const u = (p - 0.22) / 0.28;
          magGroup.position.y = -0.02 - u * u * 0.92;
          magGroup.visible = u < 0.92;
        } else if (p < 0.76) {
          const u = (p - 0.50) / 0.26;
          const ease = 1 - (1 - u) * (1 - u);
          magGroup.visible = u > 0.08;
          magGroup.position.y = -0.94 + ease * 0.92;
        } else {
          magGroup.position.y = -0.02;
          magGroup.visible = true;
        }

        if (p >= 0.72 && p <= 0.82) {
          magBumpY = Math.sin(((p - 0.72) / 0.10) * Math.PI) * 0.085;
          body.rotation.x -= magBumpY * 1.1;
        }

        // Prime / draw back the syringe plunger right after fresh MED-50 magazine locks in
        if (p >= 0.82 && p <= 0.96) {
          const rack = Math.sin(((p - 0.82) / 0.14) * Math.PI);
          plungerPush = -rack * 0.22;
          body.position.z -= rack * 0.07;
        }
      } else {
        body.rotation.z = 0;
        magGroup.position.y = -0.02;
        magGroup.visible = true;
      }

      body.position.y = magBumpY;
      plungerGroup.position.z = plungerPush;

      if (st.flash > 0.05) {
        flashGroup.visible = true;
        const s = 0.72 + st.flash * 0.85;
        flashGroup.scale.set(s, s, s * 1.25);
        flashGroup.rotation.z = st.time * 41;
        flashMat.opacity = st.flash;
      } else {
        flashGroup.visible = false;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

/**
 * WEAPON 2: AMP-10 60mL MEDICAL SYRINGE SNIPER RIFLE (Big Surge Blaster)
 * Faithfully modeled after the user's long-range matte-black & crystal-clear syringe sniper:
 *  - Long white ribbed cruciform syringe plunger stock with large circular thumb-press buttpad
 *  - Matte charcoal-black bolt-action sniper chassis, finger-grooved grip & animated bolt handle
 *  - Clear acrylic AMP-10 5mL box magazine housing 3 vertical glass medical ampoules/vials inside
 *  - Precision 10-40x60 long-range matte-black optical sniper scope with twin mount rings & turrets
 *  - Extended crystal-clear 60 mL glass syringe barrel with black rubber dual-rib plunger stopper
 *    and crisp 0 mL .. 60 mL graduations on both sides
 *  - Under-barrel folded matte-black tactical bipod with diagonal steel coil tension springs
 *  - Machined brushed stainless-steel ported/vented needle brake + long surgical sniper needle
 */
export function createBigSurgeBlasterModel(): ArenaWeaponModelHandle {
  const group = new THREE.Group();
  group.name = 'Weapon_BigSurgeBlaster';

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

  const scaleTex = createSniperSyringeScaleTexture();
  const ampBaseTex = createAmp10BaseTexture();
  const ocularTex = createScopeOcularTexture();
  texs.push(scaleTex, ampBaseTex, ocularTex);

  // Materials matching the reference sniper photo
  const matteBlackAlloyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b1e24,
      roughness: 0.42,
      metalness: 0.62,
      clearcoat: 0.22,
      clearcoatRoughness: 0.4,
    }),
  );
  const deepRubberBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.74,
      metalness: 0.14,
    }),
  );
  const scopeAnodizedMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x181b21,
      roughness: 0.3,
      metalness: 0.72,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    }),
  );
  const scopeOcularMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ocularTex,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  const ampBaseLabelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ampBaseTex,
      roughness: 0.42,
      metalness: 0.52,
    }),
  );
  const plungerWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f3f6,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.22,
      clearcoatRoughness: 0.45,
    }),
  );
  const brushedSteelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbe2ea,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 0.45,
    }),
  );
  const needleSteelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeef2f7,
      roughness: 0.12,
      metalness: 0.98,
    }),
  );
  const clearGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f7ff,
      roughness: 0.05,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassRimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2ecfa,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const ampouleSerumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe3ff,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  const scaleDecalMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    }),
  );
  const lensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c4a6e,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.04,
      metalness: 0.2,
      clearcoat: 1.0,
    }),
  );
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const body = new THREE.Group();
  group.add(body);

  // =========================================================================
  // 1. LONG WHITE RIBBED CRUCIFORM SYRINGE PLUNGER STOCK & THUMB-PRESS DISC
  // =========================================================================
  const stockGroup = new THREE.Group();
  stockGroup.position.set(0, 0.215, 0);
  body.add(stockGroup);

  const rodHoriz = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.082, 0.022, 1.12)), plungerWhiteMat);
  rodHoriz.position.set(0, 0, -0.62);
  rodHoriz.castShadow = true;
  stockGroup.add(rodHoriz);

  const rodVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.084, 1.12)), plungerWhiteMat);
  rodVert.position.set(0, 0, -0.62);
  rodVert.castShadow = true;
  stockGroup.add(rodVert);

  // Molded gripping ribs along the middle of the white plunger shaft (matching Image 2!)
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.092, 0.092, 0.022));
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(ribGeo, plungerWhiteMat);
    rib.position.set(0, 0, -0.44 - i * 0.044);
    stockGroup.add(rib);
  }

  // Large circular flat white syringe thumb-press buttpad disc
  const buttDiscGeo = trackGeo(new THREE.CylinderGeometry(0.195, 0.188, 0.042, 30));
  buttDiscGeo.rotateX(Math.PI / 2);
  const buttDisc = new THREE.Mesh(buttDiscGeo, plungerWhiteMat);
  buttDisc.position.set(0, 0, -1.19);
  buttDisc.castShadow = true;
  stockGroup.add(buttDisc);

  const buttFilletGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.052, 0.06, 18));
  buttFilletGeo.rotateX(Math.PI / 2);
  const buttFillet = new THREE.Mesh(buttFilletGeo, plungerWhiteMat);
  buttFillet.position.set(0, 0, -1.15);
  stockGroup.add(buttFillet);

  // =========================================================================
  // 2. MATTE-BLACK PRECISION BOLT-ACTION SNIPER RECEIVER & ERGONOMIC GRIP
  // =========================================================================
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.36, 0.155)), deepRubberBlackMat);
  grip.position.set(0, -0.09, -0.02);
  grip.rotation.x = 0.28;
  grip.castShadow = true;
  body.add(grip);

  // Subtle ergonomic finger grooves along front face of pistol grip
  const grooveGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.115, 10));
  grooveGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Mesh(grooveGeo, deepRubberBlackMat);
    g.position.set(0, -0.03 - i * 0.07, 0.062 - i * 0.02);
    body.add(g);
  }

  // Main matte-black tactical sniper chassis hull
  const receiverUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.20, 0.18, 0.84)), matteBlackAlloyMat);
  receiverUpper.position.set(0, 0.24, 0.38);
  receiverUpper.castShadow = true;
  body.add(receiverUpper);

  const receiverLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.185, 0.14, 0.90)), matteBlackAlloyMat);
  receiverLower.position.set(0, 0.10, 0.34);
  receiverLower.castShadow = true;
  body.add(receiverLower);

  // Machined side ejection port recess & polished steel internal bolt body
  const ejPort = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.212, 0.072, 0.32)), brushedSteelMat);
  ejPort.position.set(0, 0.245, 0.42);
  body.add(ejPort);

  // Top Picatinny scope rail atop black receiver
  const scopeRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.032, 0.78)), deepRubberBlackMat);
  scopeRail.position.set(0, 0.345, 0.38);
  body.add(scopeRail);

  // Trigger guard & matte-black curved trigger
  const guardBottom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.024, 0.20)), matteBlackAlloyMat);
  guardBottom.position.set(0, -0.055, 0.16);
  body.add(guardBottom);

  const guardFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.09, 0.026)), matteBlackAlloyMat);
  guardFront.position.set(0, -0.01, 0.26);
  body.add(guardFront);

  const trigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.088, 0.024)), brushedSteelMat);
  trigger.position.set(0, 0.005, 0.16);
  trigger.rotation.x = -0.32;
  body.add(trigger);

  // Animated Matte-Black Sniper Bolt Handle + Spherical Bolt Knob on right flank!
  const boltHandleGroup = new THREE.Group();
  boltHandleGroup.position.set(0.105, 0.21, 0.10);
  body.add(boltHandleGroup);

  const boltStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10)), deepRubberBlackMat);
  boltStem.rotation.z = -Math.PI * 0.36;
  boltStem.position.set(0.055, -0.03, 0);
  const boltKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 12, 10)), deepRubberBlackMat);
  boltKnob.position.set(0.115, -0.06, 0);
  boltHandleGroup.add(boltStem, boltKnob);

  // =========================================================================
  // 3. DETACHABLE TRANSPARENT "AMP-10 5mL" 3-AMPOULE SNIPER MAGAZINE
  // =========================================================================
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.10, 0.46);
  body.add(magGroup);

  // Clear transparent upper box housing revealing the 3 glass vials
  const magGlassBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.142, 0.23, 0.32)), clearGlassMat);
  magGlassBox.position.set(0, 0.04, 0);
  magGlassBox.renderOrder = 2;
  magGroup.add(magGlassBox);

  // Thin dark side structural magazine rails front & back
  for (const mz of [-0.156, 0.156]) {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.148, 0.24, 0.018)), matteBlackAlloyMat);
    pillar.position.set(0, 0.04, mz);
    magGroup.add(pillar);
  }

  // 3 Gleaming Glass Medical Ampoules / Vials lined up inside the transparent magazine!
  const vialBodyGeo = trackGeo(new THREE.CylinderGeometry(0.040, 0.040, 0.145, 14));
  const vialLiquidGeo = trackGeo(new THREE.CylinderGeometry(0.033, 0.033, 0.105, 12));
  const vialNeckGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.036, 0.042, 12));
  const vialTipGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.028, 12));

  for (const vz of [-0.095, 0, 0.095]) {
    const vialBody = new THREE.Mesh(vialBodyGeo, glassRimMat);
    vialBody.position.set(0, 0.015, vz);
    vialBody.renderOrder = 2;
    magGroup.add(vialBody);

    const vialLiquid = new THREE.Mesh(vialLiquidGeo, ampouleSerumMat);
    vialLiquid.position.set(0, -0.005, vz);
    vialLiquid.renderOrder = 1;
    magGroup.add(vialLiquid);

    const vialNeck = new THREE.Mesh(vialNeckGeo, glassRimMat);
    vialNeck.position.set(0, 0.105, vz);
    magGroup.add(vialNeck);

    const vialCap = new THREE.Mesh(vialTipGeo, brushedSteelMat);
    vialCap.position.set(0, 0.135, vz);
    magGroup.add(vialCap);
  }

  // Matte-black aluminum lower magazine baseplate with crisp white "AMP-10 / 5mL" on both flanks
  const baseMats = [
    ampBaseLabelMat, // +X right flank
    ampBaseLabelMat, // -X left flank
    matteBlackAlloyMat, // +Y
    matteBlackAlloyMat, // -Y
    matteBlackAlloyMat, // +Z
    matteBlackAlloyMat, // -Z
  ];
  const magBasePlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.158, 0.115, 0.345)), baseMats);
  magBasePlate.position.set(0, -0.115, 0);
  magBasePlate.rotation.x = 0.06;
  magGroup.add(magBasePlate);

  // =========================================================================
  // 4. LONG-RANGE MATTE-BLACK 10-40x60 OPTICAL SNIPER SCOPE
  // =========================================================================
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(0, 0.495, 0.44);
  body.add(scopeGroup);

  // Twin bolted matte-black scope mount rings
  for (const sz of [-0.18, 0.18]) {
    const riser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.15, 0.072)), matteBlackAlloyMat);
    riser.position.set(0, -0.08, sz);
    scopeGroup.add(riser);

    const clampRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.062, 0.016, 10, 20)), matteBlackAlloyMat);
    clampRing.position.set(0, 0, sz);
    scopeGroup.add(clampRing);
  }

  // Main 30mm anodized scope tube
  const scopeTubeGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.88, 18));
  scopeTubeGeo.rotateX(Math.PI / 2);
  const scopeTube = new THREE.Mesh(scopeTubeGeo, scopeAnodizedMat);
  scopeTube.castShadow = true;
  scopeGroup.add(scopeTube);

  // Ocular eyepiece with "10-40×60" magnification marking & knurled power ring
  const ocularGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.068, 0.24, 20));
  ocularGeo.rotateX(Math.PI / 2);
  const ocular = new THREE.Mesh(ocularGeo, scopeOcularMat);
  ocular.position.z = -0.52;
  scopeGroup.add(ocular);

  const zoomRingGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.07, 20));
  zoomRingGeo.rotateX(Math.PI / 2);
  const zoomRing = new THREE.Mesh(zoomRingGeo, deepRubberBlackMat);
  zoomRing.position.z = -0.37;
  scopeGroup.add(zoomRing);

  // Central turret saddle + tall knurled elevation & windage turrets
  const turretSaddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.125, 0.15)), scopeAnodizedMat);
  scopeGroup.add(turretSaddle);

  const topTurret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.105, 16)), deepRubberBlackMat);
  topTurret.position.set(0, 0.095, 0);
  scopeGroup.add(topTurret);

  const sideTurret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.095, 16)), deepRubberBlackMat);
  sideTurret.rotation.z = Math.PI / 2;
  sideTurret.position.set(0.09, 0, 0);
  scopeGroup.add(sideTurret);

  // Large smoothly flared 60mm front objective bell + sunshade hood + sapphire anti-reflective lens
  const objFlareGeo = trackGeo(new THREE.CylinderGeometry(0.112, 0.058, 0.34, 22));
  objFlareGeo.rotateX(Math.PI / 2);
  const objFlare = new THREE.Mesh(objFlareGeo, scopeAnodizedMat);
  objFlare.position.z = 0.56;
  scopeGroup.add(objFlare);

  const objHoodGeo = trackGeo(new THREE.CylinderGeometry(0.114, 0.112, 0.14, 22));
  objHoodGeo.rotateX(Math.PI / 2);
  const objHood = new THREE.Mesh(objHoodGeo, scopeAnodizedMat);
  objHood.position.z = 0.79;
  scopeGroup.add(objHood);

  const objLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.102, 20)), lensMat);
  objLens.position.z = 0.858;
  scopeGroup.add(objLens);

  // =========================================================================
  // 5. LONG 60 mL CRYSTAL-CLEAR GLASS SYRINGE BARREL & BLACK RUBBER STOPPER
  // =========================================================================
  // Clear circular finger flange collar right at front of black sniper receiver
  const flangeGeo = trackGeo(new THREE.CylinderGeometry(0.172, 0.172, 0.036, 28));
  flangeGeo.rotateX(Math.PI / 2);
  const flange = new THREE.Mesh(flangeGeo, glassRimMat);
  flange.position.set(0, 0.215, 0.81);
  flange.renderOrder = 2;
  body.add(flange);

  // Long transparent 60 mL glass syringe cylinder (z=0.81..2.67)
  const syringeBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.122, 0.122, 1.86, 28, 1, true));
  syringeBarrelGeo.rotateX(Math.PI / 2);
  const syringeBarrel = new THREE.Mesh(syringeBarrelGeo, clearGlassMat);
  syringeBarrel.position.set(0, 0.215, 1.74);
  syringeBarrel.renderOrder = 2;
  body.add(syringeBarrel);

  // Front rounded glass shoulder collar
  const barrelFrontShoulderGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.122, 0.075, 24));
  barrelFrontShoulderGeo.rotateX(Math.PI / 2);
  const barrelFrontShoulder = new THREE.Mesh(barrelFrontShoulderGeo, glassRimMat);
  barrelFrontShoulder.position.set(0, 0.215, 2.70);
  barrelFrontShoulder.renderOrder = 2;
  body.add(barrelFrontShoulder);

  const barrelTipRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.01, 8, 28)), glassRimMat);
  barrelTipRing.position.set(0, 0.215, 2.665);
  body.add(barrelTipRing);

  // Crisp 0 mL .. 60 mL black medical graduation sleeve wrapping the long clear barrel
  const scaleSleeveGeo = trackGeo(new THREE.CylinderGeometry(0.1245, 0.1245, 1.84, 28, 1, true));
  scaleSleeveGeo.rotateX(Math.PI / 2);
  const scaleSleeve = new THREE.Mesh(scaleSleeveGeo, scaleDecalMat);
  scaleSleeve.position.set(0, 0.215, 1.74);
  scaleSleeve.renderOrder = 4;
  body.add(scaleSleeve);

  // Animated Matte-Black Dual-Rib Rubber Syringe Stopper inside rear of 60 mL barrel (at 0 mL!)
  const rubberStopperGroup = new THREE.Group();
  rubberStopperGroup.position.set(0, 0.215, 0.94);
  body.add(rubberStopperGroup);

  const stopperCoreGeo = trackGeo(new THREE.CylinderGeometry(0.112, 0.112, 0.135, 24));
  stopperCoreGeo.rotateX(Math.PI / 2);
  const stopperCore = new THREE.Mesh(stopperCoreGeo, deepRubberBlackMat);
  rubberStopperGroup.add(stopperCore);

  const stopperSealGeo = trackGeo(new THREE.TorusGeometry(0.114, 0.013, 8, 24));
  for (const rz of [-0.045, 0.045]) {
    const seal = new THREE.Mesh(stopperSealGeo, deepRubberBlackMat);
    seal.position.z = rz;
    rubberStopperGroup.add(seal);
  }

  // =========================================================================
  // 6. UNDER-BARREL FOLDED MATTE-BLACK SPRING-LOADED TACTICAL BIPOD
  // =========================================================================
  const bipodGroup = new THREE.Group();
  bipodGroup.position.set(0, 0.068, 1.66);
  body.add(bipodGroup);

  // Under-barrel mounting rail & pivot block
  const bipodRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.036, 0.56)), matteBlackAlloyMat);
  bipodRail.position.set(0, 0.02, 0.12);
  bipodGroup.add(bipodRail);

  const bipodPivot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.095, 0.12)), matteBlackAlloyMat);
  bipodPivot.position.set(0, -0.04, 0.30);
  bipodGroup.add(bipodPivot);

  // Twin folded telescopic bipod legs + rubber feet + diagonal brushed-steel tension springs
  const bipodLegGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.019, 0.72, 10));
  bipodLegGeo.rotateX(Math.PI / 2);
  const bipodFootGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.034, 0.042, 12));
  bipodFootGeo.rotateX(Math.PI / 2);
  const springGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 8));
  springGeo.rotateX(Math.PI / 2);

  for (const sx of [-0.062, 0.062]) {
    const leg = new THREE.Mesh(bipodLegGeo, deepRubberBlackMat);
    leg.position.set(sx, -0.085, -0.04);
    leg.castShadow = true;
    bipodGroup.add(leg);

    const foot = new THREE.Mesh(bipodFootGeo, deepRubberBlackMat);
    foot.position.set(sx, -0.085, -0.41);
    bipodGroup.add(foot);

    const spring = new THREE.Mesh(springGeo, brushedSteelMat);
    spring.position.set(sx * 0.92, -0.042, 0.08);
    spring.rotation.x = 0.22;
    bipodGroup.add(spring);
  }

  // =========================================================================
  // 7. MACHINED STAINLESS PORTED NEEDLE MUZZLE BRAKE & LONG SURGICAL NEEDLE
  // =========================================================================
  const brakeHubGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.078, 0.38, 18));
  brakeHubGeo.rotateX(Math.PI / 2);
  const brakeHub = new THREE.Mesh(brakeHubGeo, brushedSteelMat);
  brakeHub.position.set(0, 0.215, 2.91);
  brakeHub.castShadow = true;
  body.add(brakeHub);

  // Dark recessed machined gas venting port slots wrapped around the stainless muzzle brake
  const portGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.056, 0.068));
  for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
    const pz = 2.84 + ringIdx * 0.13;
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const port = new THREE.Mesh(portGeo, deepRubberBlackMat);
      port.position.set(Math.cos(ang) * 0.068, 0.215 + Math.sin(ang) * 0.068, pz);
      port.rotation.z = ang;
      body.add(port);
    }
  }

  // Stepped brushed-steel needle ferrule collet
  const colletGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.062, 0.20, 16));
  colletGeo.rotateX(Math.PI / 2);
  const collet = new THREE.Mesh(colletGeo, brushedSteelMat);
  collet.position.set(0, 0.215, 3.20);
  body.add(collet);

  const collarRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.075, 0.012, 8, 20)), brushedSteelMat);
  collarRing.position.set(0, 0.215, 2.74);
  body.add(collarRing);

  // Long gleaming stainless-steel precision sniper hypodermic needle!
  const sniperNeedleGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.014, 0.56, 12));
  sniperNeedleGeo.rotateX(Math.PI / 2);
  const sniperNeedle = new THREE.Mesh(sniperNeedleGeo, needleSteelMat);
  sniperNeedle.position.set(0, 0.215, 3.58);
  sniperNeedle.castShadow = true;
  body.add(sniperNeedle);

  const sniperTipGeo = trackGeo(new THREE.ConeGeometry(0.008, 0.075, 8));
  sniperTipGeo.rotateX(Math.PI / 2);
  const sniperTip = new THREE.Mesh(sniperTipGeo, needleSteelMat);
  sniperTip.position.set(0, 0.215, 3.895);
  body.add(sniperTip);

  // =========================================================================
  // 8. FOREGRIP IK ANCHOR & MUZZLE FLASH ANCHOR (AT NEEDLE TIP!)
  // =========================================================================
  const foregripAnchor = new THREE.Object3D();
  foregripAnchor.name = 'ForegripAnchor_BigSurgeBlaster';
  foregripAnchor.position.set(0, 0.05, 0.68);
  body.add(foregripAnchor);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.215, 3.94);
  body.add(muzzleAnchor);

  const flashGroup = new THREE.Group();
  flashGroup.visible = false;
  muzzleAnchor.add(flashGroup);

  const flashStarGeo = trackGeo(new THREE.PlaneGeometry(1.06, 0.36));
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(flashStarGeo, flashMat);
    p.rotation.z = (i * Math.PI) / 3;
    p.rotation.y = Math.PI / 2;
    p.position.z = 0.38;
    flashGroup.add(p);
  }
  const shockRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.036, 8, 24)), flashMat);
  shockRing.position.z = 0.16;
  flashGroup.add(shockRing);

  return {
    id: 'surgeBlaster',
    group,
    muzzleAnchor,
    foregripAnchor,
    updateLive(st) {
      // Heavy sniper kickback & barrel climb
      body.position.z = -st.recoil * 0.28;
      body.rotation.x = -st.recoil * 0.16;

      let boltCycle = st.recoil * 0.22;
      let stopperStroke = st.recoil * 0.24;
      let magBumpY = 0;

      // 4-Stage Heavy Sniper Reload Animation (cant -> drop AMP-10 ampoule mag -> slam fresh vial mag -> cycle bolt & stopper!)
      if (st.isReloading) {
        const p = st.reloadProgress;
        const cant = p < 0.2 ? p / 0.2 : p > 0.86 ? (1 - p) / 0.14 : 1;
        const smoothCant = cant * cant * (3 - 2 * cant);

        body.rotation.z = smoothCant * 0.56;
        body.rotation.x = smoothCant * 0.16;

        if (p < 0.22) {
          magGroup.position.y = -0.10;
          magGroup.visible = true;
        } else if (p < 0.50) {
          const u = (p - 0.22) / 0.28;
          magGroup.position.y = -0.10 - u * u * 1.05;
          magGroup.visible = u < 0.92;
        } else if (p < 0.76) {
          const u = (p - 0.50) / 0.26;
          const ease = 1 - (1 - u) * (1 - u);
          magGroup.visible = u > 0.08;
          magGroup.position.y = -1.12 + ease * 1.02;
        } else {
          magGroup.position.y = -0.10;
          magGroup.visible = true;
        }

        if (p >= 0.72 && p <= 0.82) {
          magBumpY = Math.sin(((p - 0.72) / 0.10) * Math.PI) * 0.11;
          body.rotation.x -= magBumpY * 0.95;
        }

        if (p >= 0.82 && p <= 0.96) {
          const rack = Math.sin(((p - 0.82) / 0.14) * Math.PI);
          boltCycle = Math.max(boltCycle, rack * 0.34);
          stopperStroke = -rack * 0.10;
          boltHandleGroup.rotation.z = rack * 0.78;
          body.position.z -= rack * 0.10;
        } else {
          boltHandleGroup.rotation.z = 0;
        }
      } else {
        body.rotation.z = 0;
        magGroup.position.y = -0.10;
        magGroup.visible = true;
        boltHandleGroup.rotation.z = st.recoil * 0.42;
      }

      body.position.y = magBumpY;
      boltHandleGroup.position.z = 0.10 - boltCycle;
      rubberStopperGroup.position.z = 0.94 + stopperStroke;
      stockGroup.position.z = stopperStroke * 0.45;

      if (st.flash > 0.04) {
        flashGroup.visible = true;
        const s = 0.82 + st.flash * 1.2;
        flashGroup.scale.set(s, s, s * 1.38);
        flashGroup.rotation.z = st.time * 33;
        flashMat.opacity = st.flash;
      } else {
        flashGroup.visible = false;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

/**
 * WEAPON 3: SURGE COMBAT SCISSORS (Stylish Close-Range Melee Weapon)
 * Oversized anime/Roblox-style futuristic Twin-Blade Combat Scissors!
 * Features two articulated razor blades pivoting around a glowing central fulcrum core,
 * chamfered chrome-steel blade flats with luminous cyan plasma cutting edges,
 * sculpted ergonomic finger-ring handles, and a sweeping cyan crescent slash trail arc!
 */
export function createCombatScissorsModel(): ArenaWeaponModelHandle {
  const group = new THREE.Group();
  group.name = 'Weapon_CombatScissors';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const bladeSteelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.85,
    }),
  );
  const darkSpineMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.75,
      roughness: 0.26,
      clearcoat: 0.7,
    }),
  );
  const edgeGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.9,
      roughness: 0.12,
      metalness: 0.25,
    }),
  );
  const coreWhiteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
    }),
  );
  const slashArcMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const swingGroup = new THREE.Group();
  group.add(swingGroup);

  // Fulcrum center sits forward of grip so the two sculpted finger-rings sit naturally in hand
  const fulcrumPivot = new THREE.Group();
  fulcrumPivot.position.set(0, 0.08, 0.36);
  swingGroup.add(fulcrumPivot);

  // Ornate Glowing Fulcrum Pin & Ring Collar connecting both scissor blades
  const pinGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 16));
  pinGeo.rotateZ(Math.PI / 2);
  const fulcrumPin = new THREE.Mesh(pinGeo, darkSpineMat);
  fulcrumPivot.add(fulcrumPin);

  const coreGemGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.155, 14));
  coreGemGeo.rotateZ(Math.PI / 2);
  const fulcrumCore = new THREE.Mesh(coreGemGeo, edgeGlowMat);
  fulcrumPivot.add(fulcrumCore);

  // Helper to build one sculpted asymmetric half of the Combat Scissors (blade + handle ring)
  const buildHalf = (dir: 1 | -1): THREE.Group => {
    const half = new THREE.Group();
    half.position.x = dir * 0.022;

    // Sculpted swept razor blade shape extending forward along +Z (in local YZ plane)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.08, 0);
    bladeShape.lineTo(1.22, dir * 0.02); // Wicked razor tip!
    bladeShape.quadraticCurveTo(0.86, dir * 0.22, 0.16, dir * 0.16);
    bladeShape.lineTo(-0.18, dir * 0.09);
    bladeShape.closePath();

    const bladeGeo = trackGeo(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
    );
    bladeGeo.rotateY(-Math.PI / 2);
    bladeGeo.translate(0.012, 0, 0);
    const bladeMesh = new THREE.Mesh(bladeGeo, bladeSteelMat);
    bladeMesh.castShadow = true;
    half.add(bladeMesh);

    // Dark obsidian structural spine inlay on outer back edge of blade
    const spineBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.055, 0.96)), darkSpineMat);
    spineBar.position.set(0, dir * 0.115, 0.44);
    spineBar.rotation.x = -dir * 0.06;
    half.add(spineBar);

    // Luminous cyan plasma cutting edge running straight down the inner shear line!
    const plasmaEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.024, 1.18)), edgeGlowMat);
    plasmaEdge.position.set(-dir * 0.006, dir * 0.016, 0.56);
    half.add(plasmaEdge);

    // Handle tang extending rearward toward hand grip
    const tang = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.06, 0.36)), darkSpineMat);
    tang.position.set(0, -dir * 0.07, -0.18);
    tang.rotation.x = dir * 0.24;
    half.add(tang);

    // Stylized sculpted oval Finger-Ring Loop (iconic Scissors silhouette!)
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(dir === 1 ? 0.135 : 0.155, 0.026, 10, 24)),
      darkSpineMat,
    );
    ring.rotation.y = Math.PI / 2;
    ring.scale.set(1.22, 0.88, 1);
    ring.position.set(0, -dir * 0.16, -0.44);
    half.add(ring);

    // Glowing electric-blue trim ring inside each finger loop
    const trimRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(dir === 1 ? 0.115 : 0.135, 0.009, 6, 22)),
      coreWhiteMat,
    );
    trimRing.rotation.y = Math.PI / 2;
    trimRing.scale.set(1.22, 0.88, 1);
    trimRing.position.set(0, -dir * 0.16, -0.44);
    half.add(trimRing);

    return half;
  };

  const upperHalf = buildHalf(1);
  const lowerHalf = buildHalf(-1);
  fulcrumPivot.add(upperHalf, lowerHalf);

  // Sweeping glowing cyan crescent slash trail arc shown during melee attacks
  const slashGeo = trackGeo(new THREE.RingGeometry(0.85, 1.85, 22, 1, -Math.PI * 0.42, Math.PI * 0.84));
  slashGeo.rotateX(-Math.PI / 2);
  const slashArc = new THREE.Mesh(slashGeo, slashArcMat);
  slashArc.position.set(0, 0.1, 0.65);
  swingGroup.add(slashArc);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.08, 1.55);
  swingGroup.add(muzzleAnchor);

  return {
    id: 'scissors',
    group,
    muzzleAnchor,
    updateLive(st) {
      // Idle scissor blades rest slightly parted in a menacing ready V-angle,
      // then snap WIDE OPEN on wind-up and CLAMP SHUT violently on the strike!
      let scissorOpen = 0.24 + Math.sin(st.time * 3.0) * 0.03;

      if (st.meleeSwingProgress > 0) {
        const p = st.meleeSwingProgress;
        if (p < 0.34) {
          // Wind-up: blades open wide to prepare the snip!
          const u = p / 0.34;
          scissorOpen = THREE.MathUtils.lerp(0.24, st.isHeavyMelee ? 0.78 : 0.64, u);
        } else if (p < 0.56) {
          // Strike: SNAP SHUT razor-fast!
          const u = (p - 0.34) / 0.22;
          scissorOpen = THREE.MathUtils.lerp(st.isHeavyMelee ? 0.78 : 0.64, 0.02, u * u);
        } else {
          // Follow-through reopen to ready pose
          const u = (p - 0.56) / 0.44;
          scissorOpen = THREE.MathUtils.lerp(0.02, 0.24, u);
        }

        // Dynamic 3-hit combo slash twist + forward lunge
        const strikeEnv = p >= 0.28 && p <= 0.68 ? Math.sin(((p - 0.28) / 0.4) * Math.PI) : 0;
        const slashDir = st.meleeComboIndex % 2 === 0 ? 1 : -1;
        swingGroup.position.z = strikeEnv * (st.isHeavyMelee ? 0.48 : 0.32);
        swingGroup.rotation.z = st.isHeavyMelee ? 0 : slashDir * 0.68 * strikeEnv;
        swingGroup.rotation.y = slashDir * (0.45 - p * 1.1) * strikeEnv;

        slashArc.visible = strikeEnv > 0.08;
        slashArc.rotation.z = st.isHeavyMelee ? 0 : slashDir * 0.48;
        slashArc.scale.setScalar(st.isHeavyMelee ? 1.32 : 1.0);
        slashArcMat.opacity = strikeEnv * 0.78;
        edgeGlowMat.emissiveIntensity = 1.9 + strikeEnv * 2.6;
      } else {
        swingGroup.position.set(0, 0, 0);
        swingGroup.rotation.set(0, 0, 0);
        slashArc.visible = false;
        slashArcMat.opacity = 0;
        edgeGlowMat.emissiveIntensity = 1.7 + Math.sin(st.time * 4.5) * 0.25;
      }

      upperHalf.rotation.x = -scissorOpen;
      lowerHalf.rotation.x = scissorOpen;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * VX-9 RAPID SMG — Compact high-RPM tactical submachine gun
 * Composite 3D assembly: folded stock, matte charcoal receiver, extended curved stick mag,
 * vertical foregrip, suppressor barrel, micro reflex red-dot optic & amber charge strips.
 */
function createSurgeSmgModel(): ArenaWeaponModelHandle {
  const root = new THREE.Group();
  root.name = 'VX9_RapidSmg';
  const body = new THREE.Group();
  root.add(body);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const polymerMat = mat(new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.56, metalness: 0.22 }));
  const gunmetalMat = mat(new THREE.MeshStandardMaterial({ color: 0x2f3744, roughness: 0.34, metalness: 0.72 }));
  const barrelMat = mat(new THREE.MeshStandardMaterial({ color: 0x13171e, roughness: 0.28, metalness: 0.84 }));
  const accentMat = mat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.45, emissive: 0x78350f, emissiveIntensity: 0.55 }));
  const opticGlowMat = mat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  const flashMat = mat(new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));

  // Compact receiver
  const receiver = new THREE.Mesh(geo(new THREE.BoxGeometry(0.21, 0.25, 0.96)), polymerMat);
  receiver.position.set(0, 0.14, 0.22);
  body.add(receiver);

  // Upper metal slide / top rail
  const upper = new THREE.Mesh(geo(new THREE.BoxGeometry(0.19, 0.08, 0.98)), gunmetalMat);
  upper.position.set(0, 0.29, 0.23);
  body.add(upper);

  // Side amber tactical stripes
  const stripeGeo = geo(new THREE.BoxGeometry(0.02, 0.04, 0.58));
  const stripeL = new THREE.Mesh(stripeGeo, accentMat);
  stripeL.position.set(-0.106, 0.19, 0.28);
  const stripeR = new THREE.Mesh(stripeGeo, accentMat);
  stripeR.position.set(0.106, 0.19, 0.28);
  body.add(stripeL, stripeR);

  // Compact skeleton stock
  const stockBar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.06, 0.52)), gunmetalMat);
  stockBar.position.set(0, 0.16, -0.46);
  const stockPad = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.26, 0.08)), polymerMat);
  stockPad.position.set(0, 0.10, -0.72);
  body.add(stockBar, stockPad);

  // Ergonomic pistol grip
  const grip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.13, 0.34, 0.17)), polymerMat);
  grip.position.set(0, -0.07, -0.06);
  grip.rotation.x = 0.24;
  body.add(grip);

  // Short vertical foregrip
  const foregrip = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.045, 0.052, 0.26, 10)), polymerMat);
  foregrip.position.set(0, -0.05, 0.64);
  body.add(foregrip);

  // Animated extended stick magazine
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.14, 0.34);
  const magMesh = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.56, 0.15)), gunmetalMat);
  magMesh.position.set(0, -0.16, 0.02);
  magMesh.rotation.x = 0.14;
  const magBase = new THREE.Mesh(geo(new THREE.BoxGeometry(0.13, 0.06, 0.17)), accentMat);
  magBase.position.set(0, -0.44, 0.06);
  magGroup.add(magMesh, magBase);
  body.add(magGroup);

  // Suppressor barrel + shrouded handguard
  const suppressor = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.068, 0.072, 0.62, 12)), barrelMat);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.18, 0.98);
  body.add(suppressor);

  // Micro reflex red-dot optic
  const opticHousing = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, 0.12, 0.22)), gunmetalMat);
  opticHousing.position.set(0, 0.39, 0.24);
  const opticDot = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.05, 0.02)), opticGlowMat);
  opticDot.position.set(0, 0.39, 0.24);
  body.add(opticHousing, opticDot);

  // Animated charging bolt
  const bolt = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.04, 0.14)), gunmetalMat);
  bolt.position.set(-0.12, 0.27, 0.42);
  body.add(bolt);

  // Muzzle anchor & flash
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.18, 1.34);
  body.add(muzzleAnchor);

  const flashGroup = new THREE.Group();
  flashGroup.position.copy(muzzleAnchor.position);
  const flashSpike = new THREE.Mesh(geo(new THREE.ConeGeometry(0.16, 0.55, 6)), flashMat);
  flashSpike.rotation.x = Math.PI / 2;
  flashSpike.position.z = 0.22;
  const flashCross = new THREE.Mesh(geo(new THREE.BoxGeometry(0.38, 0.07, 0.07)), flashMat);
  const flashCrossV = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.38, 0.07)), flashMat);
  flashGroup.add(flashSpike, flashCross, flashCrossV);
  body.add(flashGroup);

  return {
    id: 'surgeSmg',
    group: root,
    muzzleAnchor,
    updateLive(state: WeaponLiveState) {
      const k = state.recoil;
      body.position.set(0, k * 0.03, -k * 0.12);
      body.rotation.set(-k * 0.11, 0, Math.sin(state.time * 48) * k * 0.025);
      bolt.position.z = 0.42 - k * 0.16;

      if (state.isReloading) {
        const p = state.reloadProgress;
        if (p < 0.45) {
          const u = p / 0.45;
          magGroup.position.y = -0.14 - u * u * 0.85;
        } else if (p < 0.78) {
          const u = (p - 0.45) / 0.33;
          magGroup.position.y = -0.99 + u * 0.85;
        } else {
          magGroup.position.y = -0.14;
          const rack = Math.sin(((p - 0.78) / 0.22) * Math.PI);
          bolt.position.z = 0.42 - rack * 0.24;
        }
      } else {
        magGroup.position.y = -0.14;
      }

      flashMat.opacity = state.flash > 0.05 ? Math.min(0.95, state.flash) : 0;
      flashGroup.visible = state.flash > 0.05;
      flashGroup.rotation.z = state.time * 28;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * M12 TRENCH SHOTGUN — Heavy 12-gauge pump-action close-quarters destroyer
 * Composite 3D assembly: reinforced buttstock, heavy dark steel receiver with crimson
 * 4-shell side saddle, twin barrel + under-barrel shell tube, animated reciprocating pump forend.
 */
function createSurgeShotgunModel(): ArenaWeaponModelHandle {
  const root = new THREE.Group();
  root.name = 'M12_TrenchShotgun';
  const body = new THREE.Group();
  root.add(body);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const steelMat = mat(new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.34, metalness: 0.78 }));
  const darkMetalMat = mat(new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.28, metalness: 0.85 }));
  const stockMat = mat(new THREE.MeshStandardMaterial({ color: 0x2c221d, roughness: 0.72, metalness: 0.08 }));
  const shellRedMat = mat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.18 }));
  const brassMat = mat(new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.3, metalness: 0.85 }));
  const flashMat = mat(new THREE.MeshBasicMaterial({ color: 0xff9f43, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));

  // Heavy receiver
  const receiver = new THREE.Mesh(geo(new THREE.BoxGeometry(0.22, 0.26, 0.82)), steelMat);
  receiver.position.set(0, 0.14, 0.24);
  body.add(receiver);

  // Side saddle with 4 red 12-gauge shells
  const shellGeo = geo(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8));
  const brassGeo = geo(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 8));
  for (let i = 0; i < 4; i++) {
    const sz = 0.05 + i * 0.11;
    const s = new THREE.Mesh(shellGeo, shellRedMat);
    s.position.set(-0.125, 0.16, sz);
    const b = new THREE.Mesh(brassGeo, brassMat);
    b.position.set(-0.125, 0.23, sz);
    body.add(s, b);
  }

  // Tactical stock + angled grip neck
  const stockNeck = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, 0.20, 0.32)), stockMat);
  stockNeck.position.set(0, 0.02, -0.24);
  stockNeck.rotation.x = 0.26;
  const buttstock = new THREE.Mesh(geo(new THREE.BoxGeometry(0.16, 0.32, 0.56)), stockMat);
  buttstock.position.set(0, 0.02, -0.62);
  const recoilPad = new THREE.Mesh(geo(new THREE.BoxGeometry(0.17, 0.33, 0.06)), darkMetalMat);
  recoilPad.position.set(0, 0.02, -0.92);
  body.add(stockNeck, buttstock, recoilPad);

  // Heavy top 12-gauge barrel + perforated heatshield
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.058, 0.064, 1.38, 12)), darkMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.21, 1.28);
  const heatShield = new THREE.Mesh(geo(new THREE.BoxGeometry(0.15, 0.09, 0.88)), steelMat);
  heatShield.position.set(0, 0.24, 1.12);
  body.add(barrel, heatShield);

  // Under-barrel tubular magazine
  const magTube = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 1.22, 10)), steelMat);
  magTube.rotation.x = Math.PI / 2;
  magTube.position.set(0, 0.09, 1.20);
  body.add(magTube);

  // Reciprocating ribbed pump forend (slides back & forth after shot!)
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(0, 0.08, 1.12);
  const pumpCore = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.088, 0.088, 0.52, 10)), stockMat);
  pumpCore.rotation.x = Math.PI / 2;
  pumpGroup.add(pumpCore);
  body.add(pumpGroup);

  // Ghost-ring rear & front glowing bead sight
  const frontBead = new THREE.Mesh(geo(new THREE.BoxGeometry(0.04, 0.06, 0.05)), shellRedMat);
  frontBead.position.set(0, 0.29, 1.92);
  body.add(frontBead);

  // Muzzle anchor & wide shotgun blast flash
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.21, 2.02);
  body.add(muzzleAnchor);

  const flashGroup = new THREE.Group();
  flashGroup.position.copy(muzzleAnchor.position);
  const flashCone = new THREE.Mesh(geo(new THREE.ConeGeometry(0.32, 0.72, 7)), flashMat);
  flashCone.rotation.x = Math.PI / 2;
  flashCone.position.z = 0.28;
  const flashStarH = new THREE.Mesh(geo(new THREE.BoxGeometry(0.68, 0.11, 0.11)), flashMat);
  const flashStarV = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.68, 0.11)), flashMat);
  flashGroup.add(flashCone, flashStarH, flashStarV);
  body.add(flashGroup);

  return {
    id: 'surgeShotgun',
    group: root,
    muzzleAnchor,
    updateLive(state: WeaponLiveState) {
      const k = state.recoil;
      body.position.set(0, k * 0.06, -k * 0.24);
      body.rotation.set(-k * 0.22, 0, 0);

      // Pump action cycles crisply as recoil settles or during reload end
      let pumpBack = 0;
      if (state.isReloading) {
        const p = state.reloadProgress;
        if (p > 0.75) {
          pumpBack = Math.sin(((p - 0.75) / 0.25) * Math.PI) * 0.26;
        }
      } else if (k > 0.06 && k < 0.68) {
        pumpBack = Math.sin(((k - 0.06) / 0.62) * Math.PI) * 0.24;
      }
      pumpGroup.position.z = 1.12 - pumpBack;

      flashMat.opacity = state.flash > 0.05 ? Math.min(0.98, state.flash) : 0;
      flashGroup.visible = state.flash > 0.05;
      flashGroup.rotation.z = state.time * 22;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export interface FragGrenadeModelHandle {
  group: THREE.Group;
  blinkMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * M67 / PINEAPPLE FRAG GRENADE — Composite 3D throwable explosive with segmented
 * olive-drab iron body, brass fuse collar, steel safety spoon, pull ring & pulsing red fuse LED.
 */
export function createFragGrenadeModel(): FragGrenadeModelHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const oliveMat = mat(new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.62, metalness: 0.28 }));
  const darkIronMat = mat(new THREE.MeshStandardMaterial({ color: 0x1d2419, roughness: 0.48, metalness: 0.55 }));
  const brassMat = mat(new THREE.MeshStandardMaterial({ color: 0xc99c3c, roughness: 0.35, metalness: 0.82 }));
  const steelMat = mat(new THREE.MeshStandardMaterial({ color: 0x7b8494, roughness: 0.3, metalness: 0.85 }));
  const blinkMat = mat(new THREE.MeshBasicMaterial({ color: 0xff2a2a }));

  // Segmented cast-iron body
  const body = new THREE.Mesh(geo(new THREE.SphereGeometry(0.145, 10, 8)), oliveMat);
  body.scale.set(0.92, 1.16, 0.92);
  group.add(body);

  // Waffle equator band + vertical ribs
  const band = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.142, 0.142, 0.045, 10)), darkIronMat);
  group.add(band);

  // Brass fuse neck collar
  const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.052, 0.062, 0.095, 8)), brassMat);
  neck.position.y = 0.18;
  group.add(neck);

  // Steel safety spoon lever
  const spoon = new THREE.Mesh(geo(new THREE.BoxGeometry(0.04, 0.19, 0.03)), steelMat);
  spoon.position.set(0.11, 0.11, 0);
  spoon.rotation.z = -0.24;
  group.add(spoon);

  // Pull ring
  const ring = new THREE.Mesh(geo(new THREE.TorusGeometry(0.045, 0.01, 6, 12)), steelMat);
  ring.position.set(-0.08, 0.2, 0);
  group.add(ring);

  // Glowing pulsing red fuse indicator cap (makes live thrown grenades easy to track in dark hospital!)
  const led = new THREE.Mesh(geo(new THREE.SphereGeometry(0.042, 8, 6)), blinkMat);
  led.position.y = 0.24;
  group.add(led);

  return {
    group,
    blinkMat,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createArenaWeaponModel(id: ArenaWeaponId): ArenaWeaponModelHandle {
  if (id === 'surgeGun') return createSurgeGunModel();
  if (id === 'surgeBlaster') return createBigSurgeBlasterModel();
  if (id === 'surgeSmg') return createSurgeSmgModel();
  if (id === 'surgeShotgun') return createSurgeShotgunModel();
  return createCombatScissorsModel();
}

/**
 * Adapter so the 3 futuristic Battle Arena weapons also work seamlessly as
 * Character Studio hand props (`createEquippedProp` in `robloxProps.ts`).
 */
export function createArenaWeaponPropAdapter(id: ArenaWeaponId): PropHandle {
  const handle = createArenaWeaponModel(id);
  const state: WeaponLiveState = {
    time: 0,
    recoil: 0,
    flash: 0,
    reloadProgress: 0,
    isReloading: false,
    meleeSwingProgress: 0,
    meleeComboIndex: 0,
    isHeavyMelee: false,
  };

  return {
    group: handle.group,
    updateEffects(animation: AnimationName, animTime: number, isPlaying: boolean) {
      state.time = animTime;
      if (id === 'scissors') {
        if ((animation === 'batSwing' || animation === 'gunShoot') && isPlaying) {
          const { cycle } = getBatSwingPhase(animTime);
          state.meleeSwingProgress = cycle;
          state.meleeComboIndex = Math.floor(animTime * 0.82) % 3;
          state.isHeavyMelee = state.meleeComboIndex === 2;
        } else {
          state.meleeSwingProgress = 0;
        }
        state.recoil = 0;
        state.flash = 0;
      } else if (animation === 'gunShoot' && isPlaying) {
        const { flash, recoil } = getGunShotPhase(animTime);
        state.recoil = recoil;
        state.flash = flash;
        state.meleeSwingProgress = 0;
      } else {
        state.recoil = 0;
        state.flash = 0;
        state.meleeSwingProgress = 0;
      }
      handle.updateLive(state);
    },
    dispose() {
      handle.dispose();
    },
  };
}

export interface FppViewmodelUpdate {
  weapon: ArenaWeaponId;
  time: number;
  delta: number;
  moveSpeedNorm: number; // 0..1
  isAirborne: boolean;
  isSliding: boolean;
  aimBlend: number; // 0..1
  scopeBlend: number; // 0..1
  combatReady?: number; // 0..1 (1 when aiming or actively firing, 0 during free two-handed sprint)
  recoil: number;
  flash: number;
  isReloading: boolean;
  reloadProgress: number;
  equipProgress: number; // 0..1 two-phase holster (0..0.38) -> draw (0.38..1)
  isSwitching?: boolean;
  meleeSwingProgress: number;
  meleeComboIndex: number;
  isHeavyMelee: boolean;
  visible: boolean;
}

/**
 * Dedicated First-Person Perspective (FPP) TWO-HANDED Weapon + Gloved Hands Viewmodel Rig
 * attached directly to the active PerspectiveCamera with animated left support hand
 * (grips forend while firing, detaches to swap glowing magazine & rack bolt on reload!),
 * plus smooth 2-phase weapon switch holster/draw animations!
 */
export class FirstPersonWeaponRig {
  public readonly root = new THREE.Group();
  private readonly swayGroup = new THREE.Group();
  private readonly weapons: Record<ArenaWeaponId, ArenaWeaponModelHandle>;
  private readonly rightHandGroup: THREE.Group;
  private readonly leftHandGroup: THREE.Group;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];

  private curX = 0.28;
  private curY = -0.26;
  private curZ = -0.56;
  private curRoll = 0;
  private curPitch = 0;
  private curYaw = 0;

  constructor() {
    this.root.name = 'FPP_WeaponViewmodel';
    this.root.add(this.swayGroup);

    // Weapon models point along +Z by default, while camera looks down -Z,
    // so rotate viewmodel inner carrier 180 deg around Y!
    const orientCarrier = new THREE.Group();
    orientCarrier.rotation.y = Math.PI;
    orientCarrier.scale.setScalar(0.34);
    this.swayGroup.add(orientCarrier);

    this.weapons = {
      surgeGun: createSurgeGunModel(),
      surgeBlaster: createBigSurgeBlasterModel(),
      surgeSmg: createSurgeSmgModel(),
      surgeShotgun: createSurgeShotgunModel(),
      scissors: createCombatScissorsModel(),
    };
    orientCarrier.add(
      this.weapons.surgeGun.group,
      this.weapons.surgeBlaster.group,
      this.weapons.surgeSmg.group,
      this.weapons.surgeShotgun.group,
      this.weapons.scissors.group,
    );

    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f131d, roughness: 0.55, metalness: 0.15 });
    const cuffGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.ownedMats.push(gloveMat, cuffGlowMat);

    const armGeo = new THREE.BoxGeometry(0.24, 0.22, 0.74);
    const handGeo = new THREE.BoxGeometry(0.22, 0.20, 0.24);
    const cuffGeo = new THREE.BoxGeometry(0.26, 0.24, 0.06);
    this.ownedGeos.push(armGeo, handGeo, cuffGeo);

    // Right trigger forearm & gloved grip hand
    this.rightHandGroup = new THREE.Group();
    const rightForearm = new THREE.Mesh(armGeo, gloveMat);
    rightForearm.position.set(0.08, -0.24, -0.36);
    rightForearm.rotation.set(0.22, -0.14, 0);
    const rightCuff = new THREE.Mesh(cuffGeo, cuffGlowMat);
    rightCuff.position.set(0.08, -0.22, -0.18);
    this.rightHandGroup.add(rightForearm, rightCuff);
    orientCarrier.add(this.rightHandGroup);

    // Left support forearm & gloved hand (cradles the forward handguard on Surge Gun & Sniper!)
    this.leftHandGroup = new THREE.Group();
    const leftForearm = new THREE.Mesh(armGeo, gloveMat);
    leftForearm.position.set(0.32, -0.26, -0.30);
    leftForearm.rotation.set(0.24, -0.58, -0.18);
    const leftGlove = new THREE.Mesh(handGeo, gloveMat);
    leftGlove.position.set(0.06, -0.02, 0.02);
    const leftCuff = new THREE.Mesh(cuffGeo, cuffGlowMat);
    leftCuff.position.set(0.22, -0.18, -0.16);
    leftCuff.rotation.y = -0.55;
    this.leftHandGroup.add(leftForearm, leftGlove, leftCuff);
    orientCarrier.add(this.leftHandGroup);
  }

  public getActiveMuzzleWorldPos(weapon: ArenaWeaponId, out: THREE.Vector3): THREE.Vector3 {
    this.weapons[weapon].muzzleAnchor.getWorldPosition(out);
    return out;
  }

  public update(params: FppViewmodelUpdate) {
    const hideForScope =
      (params.weapon === 'surgeBlaster' && params.scopeBlend > 0.65) ||
      (params.weapon === 'surgeGun' && params.scopeBlend > 0.32);
    this.root.visible = params.visible && !hideForScope;
    if (!this.root.visible) return;

    this.weapons.surgeGun.group.visible = params.weapon === 'surgeGun';
    this.weapons.surgeBlaster.group.visible = params.weapon === 'surgeBlaster';
    this.weapons.surgeSmg.group.visible = params.weapon === 'surgeSmg';
    this.weapons.surgeShotgun.group.visible = params.weapon === 'surgeShotgun';
    this.weapons.scissors.group.visible = params.weapon === 'scissors';

    // Show left support hand for all two-handed firearms (AR, Sniper, SMG, Shotgun)
    const isTwoHandGun = params.weapon !== 'scissors';
    this.leftHandGroup.visible = isTwoHandGun;

    // Animate left support hand (forend hold -> reload mag eject/insert/bolt rack!)
    if (isTwoHandGun) {
      const baseZ =
        params.weapon === 'surgeBlaster'
          ? 0.84
          : params.weapon === 'surgeShotgun'
            ? 0.92
            : params.weapon === 'surgeSmg'
              ? 0.56
              : 0.70;
      const baseY = params.weapon === 'surgeBlaster' || params.weapon === 'surgeShotgun' ? 0.05 : 0.08;
      let lx = 0.08;
      let ly = baseY;
      let lz = baseZ - params.recoil * (params.weapon === 'surgeBlaster' || params.weapon === 'surgeShotgun' ? 0.24 : 0.14);

      if (params.isReloading) {
        const p = params.reloadProgress;
        if (p < 0.22) {
          const u = p / 0.22;
          ly = THREE.MathUtils.lerp(baseY, -0.16, u);
          lz = THREE.MathUtils.lerp(baseZ, 0.48, u);
        } else if (p < 0.50) {
          const u = (p - 0.22) / 0.28;
          ly = -0.16 - u * u * 0.92;
          lz = 0.48;
          lx = 0.14;
        } else if (p < 0.76) {
          const u = (p - 0.50) / 0.26;
          const ease = 1 - (1 - u) * (1 - u);
          ly = -1.08 + ease * 0.96;
          lz = 0.48;
          lx = 0.14;
        } else {
          // Reach up to pull bolt/charging handle back and snap forward!
          const u = (p - 0.76) / 0.24;
          const rack = Math.sin(u * Math.PI);
          ly = THREE.MathUtils.lerp(-0.12, baseY + 0.18, rack);
          lz = THREE.MathUtils.lerp(0.48, 0.14, rack);
          lx = 0.18;
        }
      }
      this.leftHandGroup.position.set(lx, ly, lz);
    }

    // Target hip vs ADS viewmodel placement (scaled cleanly for the larger real-life Sniper!)
    let tx = params.weapon === 'scissors' ? 0.30 : params.weapon === 'surgeBlaster' ? 0.31 : 0.29;
    let ty = params.weapon === 'surgeBlaster' ? -0.27 : -0.26;
    let tz = params.weapon === 'surgeBlaster' ? -0.46 : -0.58;
    let tRoll = 0;
    let tPitch = 0;
    let tYaw = 0;

    // Two-Handed Tactical Sprint Carry in FPP (tilts gun cleanly across chest while BOTH hands hold it!)
    const combatReady = params.combatReady ?? (params.aimBlend > 0.1 || params.recoil > 0.03 ? 1 : 0);
    const sprintCarry =
      isTwoHandGun && !params.isReloading && !params.isSliding && !params.isAirborne && !params.isSwitching
        ? Math.max(0, (params.moveSpeedNorm - 0.14) / 0.86) * (1 - combatReady) * (1 - params.aimBlend)
        : 0;

    if (sprintCarry > 0.01) {
      tx -= 0.095 * sprintCarry;
      ty -= 0.055 * sprintCarry;
      tz += 0.03 * sprintCarry;
      tYaw += 0.42 * sprintCarry;
      tPitch -= 0.15 * sprintCarry;
      tRoll += 0.22 * sprintCarry;
    }

    // Crisp Two-Handed Firing Kickback & Muzzle Climb in FPP (synced across gun + both gloved hands!)
    if (isTwoHandGun && params.recoil > 0.005) {
      const kick = params.recoil * (params.weapon === 'surgeBlaster' ? 1.0 : 0.55);
      tz += kick * 0.075 * (1 - params.aimBlend * 0.45);
      ty += kick * 0.014;
      tPitch += kick * 0.085 * (1 - params.aimBlend * 0.42);
      tRoll += Math.sin(params.time * 42) * kick * 0.025;
    }

    if (params.aimBlend > 0.01 && params.weapon !== 'scissors') {
      const a = params.aimBlend;
      tx = THREE.MathUtils.lerp(tx, 0.0, a);
      ty = THREE.MathUtils.lerp(ty, params.weapon === 'surgeBlaster' ? -0.168 : -0.168, a);
      tz = THREE.MathUtils.lerp(tz, params.weapon === 'surgeBlaster' ? -0.34 : -0.44, a);
    }

    // Tactical Slide Weapon Cant
    if (params.isSliding) {
      tRoll = 0.34 * (1 - params.aimBlend * 0.72);
      ty -= 0.045;
      tx -= 0.035;
    }

    // Airborne dip
    if (params.isAirborne) {
      ty -= 0.03;
      tPitch -= 0.06;
    }

    // 2-Phase Smooth Weapon Switch Animation (0..0.38 Holster Dip -> 0.38..1.00 Draw & Rack Flourish!)
    if (params.isSwitching && params.equipProgress < 1) {
      const sp = params.equipProgress;
      const dip =
        sp < 0.38
          ? (sp / 0.38) * (sp / 0.38) * (3 - 2 * (sp / 0.38))
          : 1 - ((sp - 0.38) / 0.62) * ((sp - 0.38) / 0.62) * (3 - 2 * ((sp - 0.38) / 0.62));
      ty -= dip * 0.56;
      tx += dip * 0.14;
      tPitch -= dip * 0.85;
      tRoll -= dip * 0.42;

      // Crisp draw-rack settle right at end of weapon draw
      if (sp >= 0.72 && sp <= 0.96) {
        const snap = Math.sin(((sp - 0.72) / 0.24) * Math.PI);
        tz += snap * 0.04;
        tRoll += snap * 0.12;
      }
    } else if (params.equipProgress < 1) {
      const inv = 1 - params.equipProgress;
      ty -= inv * inv * 0.36;
      tPitch -= inv * 0.55;
    }

    // Smooth energetic figure-8 sprint bob & walk sway (scales cleanly into sprint carry!)
    const bobAmp =
      (1 - params.aimBlend * 0.78) * (params.isSliding || params.isAirborne ? 0.15 : params.moveSpeedNorm);
    const bobFreq = sprintCarry > 0.2 ? 11.4 : 9.5;
    const bobX = Math.cos(params.time * bobFreq) * (0.016 + sprintCarry * 0.022) * bobAmp;
    const bobY = Math.abs(Math.sin(params.time * bobFreq)) * (0.016 + sprintCarry * 0.018) * bobAmp;

    // Scissors melee slash sweep right across FPP screen!
    if (params.weapon === 'scissors' && params.meleeSwingProgress > 0) {
      const p = params.meleeSwingProgress;
      const slashWave = p >= 0.25 && p <= 0.72 ? Math.sin(((p - 0.25) / 0.47) * Math.PI) : 0;
      const dir = params.meleeComboIndex % 2 === 0 ? 1 : -1;
      if (params.isHeavyMelee) {
        tx = THREE.MathUtils.lerp(tx, 0.02, slashWave);
        tz = THREE.MathUtils.lerp(tz, -0.78, slashWave);
        tPitch += slashWave * 0.22;
      } else {
        tx += -dir * slashWave * 0.34;
        ty += slashWave * 0.06;
        tz -= slashWave * 0.16;
        tYaw += dir * slashWave * 0.65;
        tRoll += dir * slashWave * 0.52;
      }
    }

    const dt = Math.min(params.delta, 0.05);
    this.curX = THREE.MathUtils.damp(this.curX, tx + bobX, 16, dt);
    this.curY = THREE.MathUtils.damp(this.curY, ty - bobY, 16, dt);
    this.curZ = THREE.MathUtils.damp(this.curZ, tz, 16, dt);
    this.curRoll = THREE.MathUtils.damp(this.curRoll, tRoll, 14, dt);
    this.curPitch = THREE.MathUtils.damp(this.curPitch, tPitch, 14, dt);
    this.curYaw = THREE.MathUtils.damp(this.curYaw, tYaw, 14, dt);

    this.swayGroup.position.set(this.curX, this.curY, this.curZ);
    this.swayGroup.rotation.set(this.curPitch, this.curYaw, this.curRoll);

    this.weapons[params.weapon].updateLive({
      time: params.time,
      recoil: params.recoil,
      flash: params.flash,
      reloadProgress: params.reloadProgress,
      isReloading: params.isReloading,
      meleeSwingProgress: params.meleeSwingProgress,
      meleeComboIndex: params.meleeComboIndex,
      isHeavyMelee: params.isHeavyMelee,
    });
  }

  public dispose() {
    this.weapons.surgeGun.dispose();
    this.weapons.surgeBlaster.dispose();
    this.weapons.surgeSmg.dispose();
    this.weapons.surgeShotgun.dispose();
    this.weapons.scissors.dispose();
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
  }
}
