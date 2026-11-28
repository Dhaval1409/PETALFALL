import * as THREE from 'three';
import type { AnimationName, EquippedItem } from '../types/rig';
import { createArenaWeaponPropAdapter } from './arenaWeapons';

export interface PropHandle {
  group: THREE.Group;
  updateEffects: (animation: AnimationName, animTime: number, isPlaying: boolean) => void;
  dispose: () => void;
}

/**
 * Computes the rhythmic gunshot cycle pulse (0..1) synchronized with the
 * `gunShoot` animation so recoil, muzzle flash, slide blowback, and tracer bolt
 * fire in lockstep.
 */
export function getGunShotPhase(animTime: number): { cycle: number; flash: number; recoil: number; tracerT: number } {
  const rate = 2.6; // Shots per second
  const cycle = ((animTime * rate) % 1 + 1) % 1;
  const flash = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) : 0;
  const recoil = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : Math.max(0, 1 - (cycle - 0.22) * 3.5) * 0.12;
  const tracerT = cycle < 0.34 ? cycle / 0.34 : -1;
  return { cycle, flash, recoil, tracerT };
}

/**
 * Computes the baseball bat swing cycle (0..1) synchronized with `batSwing`.
 * 0.00..0.38 = wind-up coil, 0.38..0.58 = strike sweep, 0.58..1.00 = follow-through & reset.
 */
export function getBatSwingPhase(animTime: number): { cycle: number; trailIntensity: number } {
  const rate = 0.82; // Swings per second
  const cycle = ((animTime * rate) % 1 + 1) % 1;
  let trailIntensity = 0;
  if (cycle >= 0.36 && cycle <= 0.62) {
    const t = (cycle - 0.36) / 0.26;
    trailIntensity = Math.sin(t * Math.PI);
  }
  return { cycle, trailIntensity };
}

/**
 * Computes the rhythmic eating cycle (0..1) synchronized with `eat`:
 * 0.00..0.24 = raise burger to mouth
 * 0.24..0.44 = take bite (peak at 0.34)
 * 0.44..0.88 = lower slightly & happily chew
 * 0.88..1.00 = reset for next bite
 */
export function getEatBitePhase(animTime: number): {
  cycle: number;
  raise: number;
  bite: number;
  chew: number;
  crumbT: number;
} {
  const rate = 0.52;
  const cycle = ((animTime * rate) % 1 + 1) % 1;

  const smooth = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  let raise = 0;
  if (cycle < 0.24) {
    raise = smooth(cycle / 0.24);
  } else if (cycle < 0.44) {
    raise = 1;
  } else if (cycle < 0.62) {
    raise = 1 - smooth((cycle - 0.44) / 0.18) * 0.62;
  } else if (cycle < 0.88) {
    raise = 0.38;
  } else {
    raise = 0.38 * (1 - smooth((cycle - 0.88) / 0.12));
  }

  let bite = 0;
  if (cycle >= 0.26 && cycle <= 0.44) {
    bite = Math.sin(((cycle - 0.26) / 0.18) * Math.PI);
  }

  let chew = 0;
  if (cycle >= 0.45 && cycle <= 0.88) {
    const u = (cycle - 0.45) / 0.43;
    const env = Math.sin(u * Math.PI);
    chew = Math.sin(u * Math.PI * 6) * env;
  }

  const crumbT = cycle >= 0.34 && cycle <= 0.64 ? (cycle - 0.34) / 0.3 : -1;
  return { cycle, raise, bite, chew, crumbT };
}

function createWoodGrainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c89b63';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(92, 56, 24, 0.24)' : 'rgba(245, 214, 168, 0.16)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 8, 85, x - Math.cos(i) * 8, 170, x, 256);
    ctx.stroke();
  }

  // Painted dark barrel branding band
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 146, 256, 26);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 144, 256, 3);
  ctx.fillRect(0, 172, 256, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a multi-part wooden Baseball Bat with turned LatheGeometry barrel,
 * leather grip tape rings, metallic collar, pommel knob, and dynamic swing swoosh arc.
 * Oriented so the grip sits at (0, 0, 0) in the character's hand and the barrel extends along +Z/+Y.
 */
function createBaseballBatProp(): PropHandle {
  const root = new THREE.Group();
  root.name = 'Prop_BaseballBat';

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

  const woodTex = createWoodGrainTexture();
  texs.push(woodTex);

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.36,
      metalness: 0.04,
    }),
  );
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#181a20',
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const accentCollarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.25,
      metalness: 0.78,
    }),
  );

  // Turned wooden bat profile along +Y (handle grip centered around y = 0, barrel up to y = 2.35)
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.115, -0.34), // Pommel knob
    new THREE.Vector2(0.125, -0.29),
    new THREE.Vector2(0.072, -0.22), // Grip neck
    new THREE.Vector2(0.072, 0.36),  // Grip top
    new THREE.Vector2(0.088, 0.72),  // Taper
    new THREE.Vector2(0.132, 1.25),  // Sweet spot swell
    new THREE.Vector2(0.168, 1.85),  // Barrel peak
    new THREE.Vector2(0.162, 2.26),  // End cap shoulder
    new THREE.Vector2(0.115, 2.34),
    new THREE.Vector2(0.001, 2.35),
  ];

  // Orient bat forward-upward out of the hand grip
  const batPivot = new THREE.Group();
  batPivot.rotation.set(Math.PI * 0.44, 0, 0);
  root.add(batPivot);

  const batBody = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lathePts, 24)), woodMat);
  batBody.castShadow = true;
  batBody.receiveShadow = true;
  batPivot.add(batBody);

  // Leather wrap grip sleeve
  const gripSleeve = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.62, 18)),
    gripMat,
  );
  gripSleeve.position.y = 0.08;
  gripSleeve.castShadow = true;
  batPivot.add(gripSleeve);

  // Ribbed tape rings on grip
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.08, 0.01, 8, 18)),
      gripMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.16 + i * 0.12;
    batPivot.add(ring);
  }

  // Machined metallic grip collar
  const collar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.084, 0.082, 0.06, 18)),
    accentCollarMat,
  );
  collar.position.y = 0.41;
  batPivot.add(collar);

  // Translucent swing motion-blur swoosh ribbon behind the bat barrel
  const trailMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const trailGeo = trackGeo(new THREE.RingGeometry(0.85, 2.32, 24, 1, -0.35, 1.15));
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.rotation.y = Math.PI / 2;
  trailMesh.position.set(0, 0.1, 0);
  trailMesh.visible = false;
  batPivot.add(trailMesh);

  return {
    group: root,
    updateEffects(animation, animTime, isPlaying) {
      if (animation === 'batSwing' && isPlaying) {
        const { trailIntensity } = getBatSwingPhase(animTime);
        trailMesh.visible = trailIntensity > 0.03;
        trailMat.opacity = trailIntensity * 0.42;
      } else {
        trailMesh.visible = false;
        trailMat.opacity = 0;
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
 * Creates a reusable 3D multi-plane muzzle flash star + fast tracer bolt group.
 */
function createMuzzleEffectGroup(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): {
  muzzleGroup: THREE.Group;
  flashGroup: THREE.Group;
  tracerMesh: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  tracerMat: THREE.MeshBasicMaterial;
} {
  const muzzleGroup = new THREE.Group();

  const flashGroup = new THREE.Group();
  flashGroup.visible = false;
  muzzleGroup.add(flashGroup);

  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const coreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fffbeb',
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    }),
  );

  // Star-burst 3-fin cone petals
  const petalGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.62, 4));
  petalGeo.rotateX(Math.PI / 2);
  petalGeo.translate(0, 0, 0.31);

  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(petalGeo, flashMat);
    fin.rotation.z = (i * Math.PI) / 3;
    flashGroup.add(fin);
  }
  const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), coreMat);
  core.position.z = 0.08;
  flashGroup.add(core);

  // Luminous tracer bolt streaking outward along +Z
  const tracerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  const tracerGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 8));
  tracerGeo.rotateX(Math.PI / 2);
  const tracerMesh = new THREE.Mesh(tracerGeo, tracerMat);
  tracerMesh.visible = false;
  muzzleGroup.add(tracerMesh);

  return { muzzleGroup, flashGroup, tracerMesh, flashMat, coreMat, tracerMat };
}

/**
 * Builds a composite multi-part Tactical Pistol with animated blowback slide,
 * glowing iron sights, magazine baseplate, muzzle flash, and tracer streak.
 * Grip sits at (0, 0, 0) in hand; barrel points along +Z.
 */
function createPistolProp(): PropHandle {
  const root = new THREE.Group();
  root.name = 'Prop_TacticalPistol';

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

  const polymerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e2430', roughness: 0.72, metalness: 0.14 }),
  );
  const slideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.28, metalness: 0.82 }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.22, metalness: 0.9 }),
  );
  const sightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
  );

  // Pistol frame group
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, 0.02, 0.05);
  root.add(gunGroup);

  // Ergonomic angled grip
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.46, 0.22)), polymerMat);
  grip.position.set(0, -0.06, -0.04);
  grip.rotation.x = 0.22;
  grip.castShadow = true;
  gunGroup.add(grip);

  // Magazine baseplate
  const magPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.25)), slideMat);
  magPlate.position.set(0, -0.3, -0.09);
  magPlate.rotation.x = 0.22;
  gunGroup.add(magPlate);

  // Lower receiver rail
  const lowerFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.13, 0.84)), polymerMat);
  lowerFrame.position.set(0, 0.16, 0.26);
  lowerFrame.castShadow = true;
  gunGroup.add(lowerFrame);

  // Trigger guard + trigger
  const guardBottom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.035, 0.24)), polymerMat);
  guardBottom.position.set(0, 0.01, 0.18);
  gunGroup.add(guardBottom);

  const guardFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.035)), polymerMat);
  guardFront.position.set(0, 0.08, 0.29);
  gunGroup.add(guardFront);

  const trigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.1, 0.03)), steelMat);
  trigger.position.set(0, 0.07, 0.16);
  trigger.rotation.x = -0.35;
  gunGroup.add(trigger);

  // Animated metallic top slide (kicks backward on each shot!)
  const slideGroup = new THREE.Group();
  slideGroup.position.set(0, 0.27, 0.25);
  gunGroup.add(slideGroup);

  const slideBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.14, 0.88)), slideMat);
  slideBody.castShadow = true;
  slideGroup.add(slideBody);

  // Glowing front & rear tritium sights
  const frontSight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.04)), sightMat);
  frontSight.position.set(0, 0.085, 0.39);
  slideGroup.add(frontSight);

  const rearSightL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.04, 0.04)), sightMat);
  rearSightL.position.set(-0.055, 0.085, -0.39);
  slideGroup.add(rearSightL);

  const rearSightR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.04, 0.04)), sightMat);
  rearSightR.position.set(0.055, 0.085, -0.39);
  slideGroup.add(rearSightR);

  // Precision steel barrel + muzzle crown
  const barrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.22, 14)),
    steelMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.26, 0.72);
  gunGroup.add(barrel);

  // Muzzle flash & tracer bolt
  const fx = createMuzzleEffectGroup(trackGeo, trackMat);
  fx.muzzleGroup.position.set(0, 0.26, 0.84);
  gunGroup.add(fx.muzzleGroup);

  return {
    group: root,
    updateEffects(animation, animTime, isPlaying) {
      if (animation === 'gunShoot' && isPlaying) {
        const { flash, recoil, tracerT } = getGunShotPhase(animTime);
        slideGroup.position.z = 0.25 - recoil * 0.16;
        fx.flashGroup.visible = flash > 0.05;
        fx.flashGroup.scale.setScalar(0.6 + flash * 0.75);
        fx.flashGroup.rotation.z = animTime * 27;
        fx.flashMat.opacity = flash * 0.92;
        fx.coreMat.opacity = flash;

        if (tracerT >= 0) {
          fx.tracerMesh.visible = true;
          fx.tracerMesh.position.z = 0.6 + tracerT * 7.5;
          fx.tracerMat.opacity = (1 - tracerT) * 0.95;
        } else {
          fx.tracerMesh.visible = false;
        }
      } else {
        slideGroup.position.z = 0.25;
        fx.flashGroup.visible = false;
        fx.tracerMesh.visible = false;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds a composite multi-part Tactical Rifle / Carbine with stock, curved magazine,
 * rail handguard, red-dot optic, animated bolt kickback, muzzle flash, and tracer.
 */
function createRifleProp(): PropHandle {
  const root = new THREE.Group();
  root.name = 'Prop_TacticalRifle';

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

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#272c36', roughness: 0.56, metalness: 0.35 }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#14171f', roughness: 0.42, metalness: 0.72 }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.65 }),
  );
  const opticGlassMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 }),
  );

  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(0, 0.04, 0.1);
  root.add(rifleGroup);

  // Pistol grip
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.44, 0.2)), darkMetalMat);
  grip.position.set(0, -0.06, -0.04);
  grip.rotation.x = 0.24;
  grip.castShadow = true;
  rifleGroup.add(grip);

  // Main upper/lower receiver
  const receiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.92)), chassisMat);
  receiver.position.set(0, 0.22, 0.22);
  receiver.castShadow = true;
  rifleGroup.add(receiver);

  // Tactical buttstock extending backward
  const stockBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.62)), darkMetalMat);
  stockBar.position.set(0, 0.22, -0.52);
  rifleGroup.add(stockBar);

  const stockPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.38, 0.14)), chassisMat);
  stockPad.position.set(0, 0.14, -0.82);
  stockPad.castShadow = true;
  rifleGroup.add(stockPad);

  // Curved magazine
  const mag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.54, 0.22)), darkMetalMat);
  mag.position.set(0, -0.1, 0.46);
  mag.rotation.x = -0.18;
  mag.castShadow = true;
  rifleGroup.add(mag);

  // Handguard + amber accent rail stripe
  const handguard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.22, 0.86)), darkMetalMat);
  handguard.position.set(0, 0.23, 1.05);
  handguard.castShadow = true;
  rifleGroup.add(handguard);

  const railAccent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.68)), accentMat);
  railAccent.position.set(0, 0.23, 1.04);
  rifleGroup.add(railAccent);

  // Extended barrel + muzzle brake
  const barrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.052, 0.52, 14)),
    darkMetalMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.24, 1.66);
  rifleGroup.add(barrel);

  const brake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.18)), chassisMat);
  brake.position.set(0, 0.24, 1.92);
  rifleGroup.add(brake);

  // Reflex red-dot optic on top rail
  const opticBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.32)), darkMetalMat);
  opticBase.position.set(0, 0.43, 0.26);
  rifleGroup.add(opticBase);

  const opticLens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.33)), opticGlassMat);
  opticLens.position.set(0, 0.44, 0.26);
  rifleGroup.add(opticLens);

  // Muzzle flash & tracer bolt
  const fx = createMuzzleEffectGroup(trackGeo, trackMat);
  fx.muzzleGroup.position.set(0, 0.24, 2.04);
  rifleGroup.add(fx.muzzleGroup);

  return {
    group: root,
    updateEffects(animation, animTime, isPlaying) {
      if (animation === 'gunShoot' && isPlaying) {
        const { flash, recoil, tracerT } = getGunShotPhase(animTime);
        rifleGroup.position.z = 0.1 - recoil * 0.14;
        fx.flashGroup.visible = flash > 0.05;
        fx.flashGroup.scale.setScalar(0.8 + flash * 0.9);
        fx.flashGroup.rotation.z = animTime * 31;
        fx.flashMat.opacity = flash * 0.95;
        fx.coreMat.opacity = flash;

        if (tracerT >= 0) {
          fx.tracerMesh.visible = true;
          fx.tracerMesh.position.z = 0.65 + tracerT * 8.5;
          fx.tracerMat.opacity = (1 - tracerT) * 0.95;
        } else {
          fx.tracerMesh.visible = false;
        }
      } else {
        rifleGroup.position.z = 0.1;
        fx.flashGroup.visible = false;
        fx.tracerMesh.visible = false;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds a multi-layer 3D Gourmet Burger prop (toasted sesame dome top bun,
 * melted cheddar cheese, seared beef patty, crisp wavy lettuce, tomato slice,
 * bottom bun) plus animated flying crumb specks triggered on each bite.
 */
function createBurgerProp(): PropHandle {
  const root = new THREE.Group();
  root.name = 'Prop_Burger';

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

  const bunMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd98a36,
      roughness: 0.52,
      metalness: 0.02,
    }),
  );
  const bunBottomMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc97b2c,
      roughness: 0.65,
      metalness: 0.01,
    }),
  );
  const pattyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b2416,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const cheeseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.36,
      metalness: 0.04,
    }),
  );
  const lettuceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.58,
      metalness: 0.02,
    }),
  );
  const tomatoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.32,
      metalness: 0.02,
    }),
  );
  const sesameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.45,
      metalness: 0.0,
    }),
  );
  const crumbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6a149,
      roughness: 0.7,
      transparent: true,
      opacity: 0.95,
    }),
  );

  // Position cleanly in front of the palm when raised to the mouth
  const burgerGroup = new THREE.Group();
  burgerGroup.position.set(0, 0.14, 0.14);
  burgerGroup.rotation.x = -0.35;
  root.add(burgerGroup);

  // Bottom toasted bun
  const bottomBun = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 20)),
    bunBottomMat,
  );
  bottomBun.position.y = -0.14;
  bottomBun.castShadow = true;
  burgerGroup.add(bottomBun);

  // Crisp ruffled lettuce layer
  const lettuceRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.18, 0.055, 8, 18)),
    lettuceMat,
  );
  lettuceRing.rotation.x = Math.PI / 2;
  lettuceRing.scale.set(1.18, 1.18, 0.42);
  lettuceRing.position.y = -0.08;
  burgerGroup.add(lettuceRing);

  // Thick seared beef patty
  const patty = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.245, 0.245, 0.1, 20)),
    pattyMat,
  );
  patty.position.y = -0.02;
  patty.castShadow = true;
  burgerGroup.add(patty);

  // Melted cheddar cheese slice with corner overhang
  const cheese = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.39, 0.026, 0.39)),
    cheeseMat,
  );
  cheese.position.y = 0.04;
  cheese.rotation.y = Math.PI / 4;
  burgerGroup.add(cheese);

  // Juicy tomato slice
  const tomato = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.036, 18)),
    tomatoMat,
  );
  tomato.position.y = 0.072;
  burgerGroup.add(tomato);

  // Glossy golden dome top bun
  const topBunGeo = trackGeo(new THREE.SphereGeometry(0.245, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const topBun = new THREE.Mesh(topBunGeo, bunMat);
  topBun.scale.set(1, 0.72, 1);
  topBun.position.y = 0.085;
  topBun.castShadow = true;
  burgerGroup.add(topBun);

  // Sesame seeds scattered across the top bun dome
  const seedGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 5));
  const seedCoords: Array<[number, number, number]> = [
    [0, 0.258, 0.02],
    [0.08, 0.242, 0.06],
    [-0.08, 0.242, 0.05],
    [0.06, 0.238, -0.08],
    [-0.07, 0.236, -0.07],
    [0.14, 0.205, 0.0],
    [-0.14, 0.205, 0.02],
    [0.02, 0.212, 0.14],
    [-0.03, 0.21, -0.14],
    [0.11, 0.206, -0.09],
    [-0.11, 0.206, 0.1],
    [0.1, 0.208, 0.11],
  ];
  for (const [sx, sy, sz] of seedCoords) {
    const seed = new THREE.Mesh(seedGeo, sesameMat);
    seed.position.set(sx, sy, sz);
    seed.scale.set(1.4, 0.55, 0.85);
    burgerGroup.add(seed);
  }

  // Animated crumb specks that pop briefly on each bite
  const crumbsGroup = new THREE.Group();
  crumbsGroup.visible = false;
  burgerGroup.add(crumbsGroup);

  const crumbGeo = trackGeo(new THREE.DodecahedronGeometry(0.022, 0));
  const crumbs: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(crumbGeo, crumbMat);
    crumbsGroup.add(m);
    const a = (i / 6) * Math.PI * 2 + 0.4;
    crumbs.push({
      mesh: m,
      vx: Math.cos(a) * (0.14 + (i % 3) * 0.04),
      vy: 0.09 + (i % 2) * 0.06,
      vz: Math.sin(a) * (0.14 + ((i + 1) % 3) * 0.04),
    });
  }

  return {
    group: root,
    updateEffects(animation, animTime, isPlaying) {
      if (animation === 'eat' && isPlaying) {
        const { bite, crumbT } = getEatBitePhase(animTime);
        // Subtle squish/nibble pulse on bite moment
        const nibble = 1 - bite * 0.09;
        burgerGroup.scale.set(1 + bite * 0.04, nibble, 1 + bite * 0.04);

        if (crumbT >= 0) {
          crumbsGroup.visible = true;
          crumbMat.opacity = (1 - crumbT) * 0.95;
          for (const c of crumbs) {
            c.mesh.position.set(
              c.vx * crumbT * 1.4,
              0.08 + c.vy * crumbT - 0.34 * crumbT * crumbT,
              c.vz * crumbT * 1.4,
            );
            c.mesh.scale.setScalar(1 - crumbT * 0.55);
          }
        } else {
          crumbsGroup.visible = false;
        }
      } else {
        burgerGroup.scale.setScalar(1);
        crumbsGroup.visible = false;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function createGiantSyringeProp(): PropHandle {
  const group = new THREE.Group();
  group.name = 'Prop_GiantBlueSyringe';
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

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.42,
    }),
  );
  const serumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.1,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.16,
    }),
  );
  const darkRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.15,
    }),
  );
  const bubbleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
    }),
  );

  const holder = new THREE.Group();
  // Held upright/angled forward like the Hospital Chase Doctor raising the syringe
  holder.position.set(0, -0.05, 0.28);
  holder.rotation.set(Math.PI * 0.42, 0, 0);
  group.add(holder);

  // Main transparent barrel
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.38, 20)), glassMat);
  barrel.position.y = 0.28;
  holder.add(barrel);

  // Glowing electric-blue serum inside barrel
  const serum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.205, 0.205, 1.06, 18)), serumMat);
  serum.position.y = 0.4;
  holder.add(serum);

  // Floating bubbles inside serum
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
  const bubbleSpecs: Array<[number, number, number, number]> = [
    [0.08, 0.22, 0.09, 1.1],
    [-0.09, 0.48, -0.06, 0.85],
    [0.05, 0.68, -0.08, 0.7],
    [-0.06, 0.12, 0.08, 0.65],
  ];
  for (const [bx, by, bz, bs] of bubbleSpecs) {
    const b = new THREE.Mesh(bubbleGeo, bubbleMat);
    b.position.set(bx, by, bz);
    b.scale.setScalar(bs);
    holder.add(b);
  }

  // White measurement rings along glass barrel
  const tickMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  for (let i = 0; i < 6; i++) {
    const tick = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.018, 0.015)), tickMat);
    tick.position.set(0, -0.18 + i * 0.18, 0.242);
    holder.add(tick);
  }

  // Black rubber plunger stopper
  const stopper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.14, 18)), darkRubberMat);
  stopper.position.y = -0.18;
  holder.add(stopper);

  // Finger flange grip wings
  const flange = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.075, 0.34)), chromeMat);
  flange.position.y = -0.42;
  holder.add(flange);

  // Plunger rod + T-handle cap
  const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 12)), chromeMat);
  rod.position.y = -0.72;
  holder.add(rod);

  const thumbCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18)), chromeMat);
  thumbCap.position.y = -1.04;
  holder.add(thumbCap);

  // Front chrome nozzle collar + tapered Luer cone
  const frontCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 18)), chromeMat);
  frontCap.position.y = 0.99;
  holder.add(frontCap);

  const nozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.16, 0.24, 16)), darkRubberMat);
  nozzle.position.y = 1.14;
  holder.add(nozzle);

  // Long gleaming needle + glowing blue serum droplet at tip
  const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.032, 0.88, 10)), chromeMat);
  needle.position.y = 1.66;
  holder.add(needle);

  const droplet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 8)), serumMat);
  droplet.position.y = 2.11;
  droplet.scale.set(0.85, 1.35, 0.85);
  holder.add(droplet);

  return {
    group,
    updateEffects(_animation, animTime, _isPlaying) {
      const pulse = 0.92 + Math.sin(animTime * 6.5) * 0.22;
      droplet.scale.set(0.85 * pulse, 1.35 * pulse, 0.85 * pulse);
      serumMat.emissiveIntensity = 1.05 + Math.sin(animTime * 4.2) * 0.28;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function createMagicWandProp(): PropHandle {
  const group = new THREE.Group();
  group.name = 'Prop_MagicWand';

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

  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.58, metalness: 0.06 }));
  const handleWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x26140a, roughness: 0.65, metalness: 0.08 }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.86 }));
  const spellGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const holder = new THREE.Group();
  holder.rotation.x = Math.PI * 0.42;
  holder.position.set(0, -0.02, 0.2);
  group.add(holder);

  // Carved walnut wand handle with ergonomic grip ridges
  const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.44, 12)), handleWoodMat);
  handle.position.y = -0.14;
  holder.add(handle);

  for (const ry of [-0.28, -0.14, 0.0]) {
    const ridge = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.054, 0.012, 8, 16)), bronzeMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = ry;
    holder.add(ridge);
  }

  // Tapered wooden wand shaft
  const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.044, 1.38, 12)), darkWoodMat);
  shaft.position.y = 0.76;
  holder.add(shaft);

  // Glowing Lumos golden magic tip orb + orbiting mini sparkles
  const tipOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), spellGlowMat);
  tipOrb.position.y = 1.48;
  holder.add(tipOrb);

  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(sparkGeo, spellGlowMat);
    holder.add(sp);
    sparks.push(sp);
  }

  return {
    group,
    updateEffects(_animation, animTime) {
      const pulse = 0.85 + Math.sin(animTime * 6.5) * 0.25;
      tipOrb.scale.setScalar(pulse);
      for (let i = 0; i < sparks.length; i++) {
        const a = animTime * 3.4 + (i / sparks.length) * Math.PI * 2;
        sparks[i].position.set(Math.cos(a) * 0.14, 1.48 + Math.sin(animTime * 4.5 + i) * 0.08, Math.sin(a) * 0.14);
        sparks[i].rotation.y = animTime * 4;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createEquippedProp(item: EquippedItem): PropHandle | null {
  if (item === 'bat') return createBaseballBatProp();
  if (item === 'pistol') return createPistolProp();
  if (item === 'rifle') return createRifleProp();
  if (item === 'burger') return createBurgerProp();
  if (item === 'giantSyringe') return createGiantSyringeProp();
  if (item === 'magicWand') return createMagicWandProp();
  if (item === 'surgeGun' || item === 'surgeBlaster' || item === 'scissors') {
    return createArenaWeaponPropAdapter(item);
  }
  return null;
}
