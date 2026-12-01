import * as THREE from 'three';
import type { ArenaWeaponId } from '../types/arena';

/**
 * ============================================================================
 * CLOUDINARY TEXTURE CONFIG — PASTE YOUR CLOUDINARY IMAGE URLS HERE!
 * ============================================================================
 * Leave any entry as '' (empty string) to use the built-in procedural dark
 * horror hospital textures. As soon as you paste your Cloudinary URL (e.g.
 * 'https://res.cloudinary.com/<cloud>/image/upload/v.../bloody-wall.jpg'),
 * it automatically loads onto the broken hospital walls, floors, posters,
 * blood stains, rubble, and rusted hospital props!
 */
export const DEAD_HOSPITAL_TEXTURES = {
  /** Cracked, peeling, blood-grimed concrete hospital walls */
  wall: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788415/dead_hospital_wall.png',
  /** Dirty cracked hospital floor tiles with grime & blood */
  floor: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788459/dead_hospital_floor.png',
  /** Water-stained, moldy collapsed ceiling slabs */
  ceiling: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788460/dead_hospital_ceiling.png',
  /** Shattered concrete rubble piles & broken cinderblocks */
  rubble: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788519/dead_hospital_rubbl.png',
  /** Rusted hospital beds, gurneys, wheelchairs, rebar */
  rustMetal: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788509/dead_hospital_rust_metal.png',
  /** Floor/wall blood smear & handprint horror decals (transparent PNG works best!) */
  bloodDecal: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788519/dead_hospital_blood_decal.png',
  /** Prominent horror wall poster / mural #1 (Main Atrium & West ICU) */
  poster1: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788518/dead_hospital_poster1.png',
  /** Prominent horror wall poster / mural #2 (East Surgery & South Morgue) */
  poster2: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788530/dead_hospital_poster2.png',
  /** Quarantine / Dead Ward 4 corridor warning signage */
  hazardSign: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795788541/dead_hospital_hazard_sign.png',
} as const;

export const DEAD_ARENA_HALF_X = 43;
export const DEAD_ARENA_HALF_Z = 56;

interface SolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

interface FlickerFixture {
  tubeMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight | null;
  baseIntensity: number;
  seed: number;
  speed: number;
  isRedBeacon: boolean;
}

export interface DeadArmoryTableSlot {
  id: string;
  kind: 'weapon' | 'grenade';
  weapon?: ArenaWeaponId;
  label: string;
  pos: THREE.Vector3;
  accentHex: number;
}

export interface DeadHospitalWorldHandle {
  group: THREE.Group;
  blueSpawns: THREE.Vector3[];
  redSpawns: THREE.Vector3[];
  patrolNodes: THREE.Vector3[];
  armoryTableSlots: DeadArmoryTableSlot[];
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number, entityHeight?: number) => void;
  raycastWorldDistance: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number) => number;
  update: (dt: number, elapsed: number, onLightningFlash?: () => void) => void;
  dispose: () => void;
}

// ============================================================================
// PROCEDURAL HORROR FALLBACK TEXTURES + CLOUDINARY AUTO-LOADER
// ============================================================================

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBrokenWallTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rnd = seededRandom(4041);
      // Moldy decayed hospital plaster base
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1e2422');
      grad.addColorStop(0.55, '#2b322f');
      grad.addColorStop(0.62, '#1d2624');
      grad.addColorStop(1, '#151817');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Old hospital dado rail stripe (peeling dirty teal)
      ctx.fillStyle = 'rgba(28, 52, 48, 0.58)';
      ctx.fillRect(0, h * 0.58, w, h * 0.045);

      // Grime, damp mold & peeling plaster blotches
      for (let i = 0; i < 180; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 8 + rnd() * 48;
        ctx.fillStyle =
          rnd() > 0.35
            ? `rgba(10, 14, 12, ${0.08 + rnd() * 0.16})`
            : `rgba(54, 58, 50, ${0.06 + rnd() * 0.1})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dripping moisture & rust streaks from top
      for (let i = 0; i < 42; i++) {
        const x = rnd() * w;
        const len = 70 + rnd() * 280;
        ctx.fillStyle = `rgba(12, 10, 8, ${0.15 + rnd() * 0.25})`;
        ctx.fillRect(x, 0, 2 + rnd() * 5, len);
      }

      // Deep concrete cracks
      ctx.strokeStyle = 'rgba(5, 6, 7, 0.85)';
      for (let c = 0; c < 14; c++) {
        let cx = rnd() * w;
        let cy = rnd() * h;
        ctx.lineWidth = 1.2 + rnd() * 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 7; s++) {
          cx += (rnd() - 0.5) * 44;
          cy += (rnd() - 0.3) * 42;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }

      // Subtle dried blood splatter patches
      for (let b = 0; b < 5; b++) {
        const bx = rnd() * w;
        const by = h * 0.35 + rnd() * h * 0.5;
        ctx.fillStyle = `rgba(88, 12, 16, ${0.28 + rnd() * 0.25})`;
        ctx.beginPath();
        ctx.arc(bx, by, 10 + rnd() * 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(bx - 3, by, 5, 35 + rnd() * 80);
      }
    },
    3,
    1.5,
  );
}

function createGrimyFloorTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rnd = seededRandom(9001);
      ctx.fillStyle = '#1b1f20';
      ctx.fillRect(0, 0, w, h);

      const tile = 64;
      for (let y = 0; y < h; y += tile) {
        for (let x = 0; x < w; x += tile) {
          const checker = ((x / tile + y / tile) & 1) === 0;
          const v = checker ? 28 + Math.floor(rnd() * 14) : 21 + Math.floor(rnd() * 12);
          ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 3})`;
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Missing / shattered tile holes
          if (rnd() < 0.14) {
            ctx.fillStyle = '#101213';
            ctx.fillRect(x + 4, y + 4, tile - 8, tile - 8);
          }
        }
      }

      // Grime & soot stains
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = `rgba(6, 7, 8, ${0.12 + rnd() * 0.22})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 10 + rnd() * 44, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cracks & dried blood tracks
      ctx.strokeStyle = 'rgba(4, 5, 6, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        let px = rnd() * w;
        let py = rnd() * h;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let k = 0; k < 5; k++) {
          px += (rnd() - 0.5) * 60;
          py += (rnd() - 0.5) * 60;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    },
    14,
    18,
  );
}

function createCeilingTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = seededRandom(7731);
      ctx.fillStyle = '#121617';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#090b0c';
      ctx.lineWidth = 4;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(26, 30, 24, ${0.1 + rnd() * 0.2})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 10 + rnd() * 34, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    6,
    6,
  );
}

function createRubbleTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = seededRandom(5512);
      ctx.fillStyle = '#2a2d2d';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 360; i++) {
        const c = 26 + Math.floor(rnd() * 44);
        ctx.fillStyle = `rgb(${c}, ${c + 1}, ${c})`;
        ctx.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 14, 4 + rnd() * 14);
      }
    },
    2,
    2,
  );
}

function createRustMetalTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = seededRandom(6623);
      ctx.fillStyle = '#31231e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) {
        const rust = rnd() > 0.45;
        ctx.fillStyle = rust
          ? `rgba(${98 + Math.floor(rnd() * 48)}, ${42 + Math.floor(rnd() * 22)}, 22, ${0.22 + rnd() * 0.35})`
          : `rgba(38, 42, 46, ${0.22 + rnd() * 0.3})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 4 + rnd() * 24, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2,
    2,
  );
}

function createBloodDecalTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rnd = seededRandom(1313);
      ctx.clearRect(0, 0, w, h);
      // Center crimson pool
      const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 106);
      grad.addColorStop(0, 'rgba(92, 6, 10, 0.92)');
      grad.addColorStop(0.55, 'rgba(68, 5, 9, 0.72)');
      grad.addColorStop(1, 'rgba(40, 2, 4, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
      ctx.fill();

      // Drag marks & droplets
      for (let i = 0; i < 34; i++) {
        const ang = rnd() * Math.PI * 2;
        const dist = 28 + rnd() * 88;
        ctx.fillStyle = `rgba(110, 8, 12, ${0.4 + rnd() * 0.45})`;
        ctx.beginPath();
        ctx.arc(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, 2 + rnd() * 9, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1,
  );
}

function createHorrorPosterTexture(
  headline: string,
  subline: string,
  accentHex: string,
  seed: number,
): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    320,
    (ctx, w, h) => {
      const rnd = seededRandom(seed);
      ctx.fillStyle = '#121113';
      ctx.fillRect(0, 0, w, h);

      // Torn weathered border
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Grime speckles
      for (let i = 0; i < 95; i++) {
        ctx.fillStyle = `rgba(0, 0, 0, ${0.22 + rnd() * 0.35})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 6 + rnd() * 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Blood drips from top frame
      ctx.fillStyle = 'rgba(135, 14, 20, 0.78)';
      for (let i = 0; i < 12; i++) {
        const x = 34 + rnd() * (w - 68);
        ctx.fillRect(x, 14, 4 + rnd() * 7, 25 + rnd() * 110);
      }

      ctx.fillStyle = accentHex;
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(headline, w / 2, h * 0.44);

      ctx.fillStyle = '#d4d4d8';
      ctx.font = '700 24px monospace';
      ctx.fillText(subline, w / 2, h * 0.68);

      ctx.fillStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.font = '700 16px monospace';
      ctx.fillText('ABANDONED WARD · FIRST TO 40 KILLS', w / 2, h * 0.84);
    },
    1,
    1,
  );
}

function loadCloudinaryOrFallback(
  url: string,
  fallback: THREE.Texture,
  repeatX: number,
  repeatY: number,
  loadedList: THREE.Texture[],
  onLoaded?: (tex: THREE.Texture) => void,
): THREE.Texture {
  const trimmed = url.trim();
  if (!trimmed) {
    loadedList.push(fallback);
    return fallback;
  }
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const wrapMode =
    repeatX === 1 && repeatY === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  const tex = loader.load(
    trimmed,
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.wrapS = wrapMode;
      loaded.wrapT = wrapMode;
      loaded.repeat.set(repeatX, repeatY);
      loaded.anisotropy = 4;
      loaded.needsUpdate = true;
      onLoaded?.(loaded);
    },
    undefined,
    () => {
      // Fallback stays active if remote image fails to load
    },
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapMode;
  tex.wrapT = wrapMode;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  loadedList.push(tex, fallback);
  return tex;
}

// ============================================================================
// MAIN WORLD BUILDER: ABANDONED BROKEN HORROR HOSPITAL (/dead)
// ============================================================================

export function buildDeadHospitalWorld(
  scene: THREE.Scene,
  shadowsEnabled = true,
  isMobileOrLow = false,
): DeadHospitalWorldHandle {
  const group = new THREE.Group();
  group.name = 'DeadAbandonedHospitalWorld';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];
  const solidBoxes: SolidBox[] = [];
  const walkableBoxes: SolidBox[] = [];
  const flickers: FlickerFixture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Eerie horror atmosphere + readable mist fog (spooky without hiding players/textures)
  scene.background = new THREE.Color(0x0d151b);
  scene.fog = new THREE.FogExp2(0x0e171e, 0.0135);

  // Cold pale moonlight + soft eerie hospital fill so walls, posters & enemies stay clearly visible
  const hemi = new THREE.HemisphereLight(0x88b0c6, 0x2b363c, 1.45);
  group.add(hemi);

  const amb = new THREE.AmbientLight(0x526874, 0.58);
  group.add(amb);

  const moonLight = new THREE.DirectionalLight(0xb8dcf0, 1.55);
  moonLight.position.set(28, 56, -24);
  if (shadowsEnabled) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.left = -58;
    moonLight.shadow.camera.right = 58;
    moonLight.shadow.camera.top = 64;
    moonLight.shadow.camera.bottom = -64;
    moonLight.shadow.camera.near = 10;
    moonLight.shadow.camera.far = 140;
    moonLight.shadow.bias = -0.0005;
  }
  group.add(moonLight);

  // Storm lightning directional flash (normally 0 intensity)
  const lightningLight = new THREE.DirectionalLight(0xcfe8ff, 0);
  lightningLight.position.set(-40, 72, 35);
  group.add(lightningLight);

  // Load Cloudinary textures (or instant procedural horror fallbacks when URL is empty)
  const wallTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.wall,
    createBrokenWallTexture(),
    3,
    1.5,
    ownedTexs,
  );
  const floorTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.floor,
    createGrimyFloorTexture(),
    14,
    18,
    ownedTexs,
  );
  const ceilingTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.ceiling,
    createCeilingTexture(),
    6,
    6,
    ownedTexs,
  );
  const rubbleTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.rubble,
    createRubbleTexture(),
    2,
    2,
    ownedTexs,
  );
  const rustTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.rustMetal,
    createRustMetalTexture(),
    2,
    2,
    ownedTexs,
  );
  const bloodTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.bloodDecal,
    createBloodDecalTexture(),
    1,
    1,
    ownedTexs,
  );
  const poster1Tex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.poster1,
    createHorrorPosterTexture('DEAD WARD 4', 'QUARANTINE BREACH · NO SURVIVORS', '#dc2626', 811),
    1,
    1,
    ownedTexs,
  );
  const poster2Tex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.poster2,
    createHorrorPosterTexture('DO NOT ENTER', 'BIO-HAZARD SECTOR · MORGUE WING', '#f59e0b', 922),
    1,
    1,
    ownedTexs,
  );
  const hazardTex = loadCloudinaryOrFallback(
    DEAD_HOSPITAL_TEXTURES.hazardSign,
    createHorrorPosterTexture('LOCKDOWN', 'POWER FAILURE · EMERGENCY ONLY', '#ef4444', 733),
    1,
    1,
    ownedTexs,
  );

  // Shared materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.86,
      metalness: 0.08,
    }),
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const darkWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      color: 0x8e9996,
      roughness: 0.95,
      metalness: 0.05,
    }),
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ceilingTex,
      roughness: 0.94,
      metalness: 0.06,
    }),
  );
  const rubbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rubbleTex,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  const rustMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rustTex,
      roughness: 0.72,
      metalness: 0.58,
    }),
  );
  const mattressMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b473d,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const plywoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4e3925,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const puddleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b151a,
      roughness: 0.09,
      metalness: 0.72,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const bloodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bloodTex,
      transparent: true,
      roughness: 0.35,
      metalness: 0.12,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const poster1Mat = trackMat(
    new THREE.MeshStandardMaterial({
      map: poster1Tex,
      emissive: new THREE.Color(0x3a3a3a),
      emissiveMap: poster1Tex,
      emissiveIntensity: 0.42,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const poster2Mat = trackMat(
    new THREE.MeshStandardMaterial({
      map: poster2Tex,
      emissive: new THREE.Color(0x3a3a3a),
      emissiveMap: poster2Tex,
      emissiveIntensity: 0.42,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      emissive: new THREE.Color(0x454545),
      emissiveMap: hazardTex,
      emissiveIntensity: 0.48,
      roughness: 0.7,
      metalness: 0.08,
    }),
  );
  const cableMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x0b0d0e }),
  );
  const glassShardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c7c88,
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.42,
    }),
  );

  // Reusable box helper (registers collider + optional walkable surface)
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitCylGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 10));
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));

  const addBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    opts?: { collide?: boolean; walkable?: boolean; rotX?: number; rotY?: number; rotZ?: number; castShadow?: boolean },
  ) => {
    const mesh = new THREE.Mesh(unitBoxGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    if (opts?.rotX) mesh.rotation.x = opts.rotX;
    if (opts?.rotY) mesh.rotation.y = opts.rotY;
    if (opts?.rotZ) mesh.rotation.z = opts.rotZ;
    mesh.castShadow = shadowsEnabled && (opts?.castShadow ?? true);
    mesh.receiveShadow = shadowsEnabled;
    group.add(mesh);

    const collide = opts?.collide ?? true;
    if (collide && !opts?.rotX && !opts?.rotZ && !opts?.rotY) {
      const box: SolidBox = {
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      };
      solidBoxes.push(box);
      if (opts?.walkable) walkableBoxes.push(box);
    } else if (collide) {
      // Conservative AABB for rotated rubble / tipped furniture
      const rX = Math.max(w, d) * 0.5;
      const box: SolidBox = {
        minX: x - rX,
        maxX: x + rX,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - rX,
        maxZ: z + rX,
      };
      solidBoxes.push(box);
    }
    return mesh;
  };

  // ============================================================================
  // 1. MAIN CRACKED FLOOR & PERIMETER RUINED HOSPITAL WALLS
  // ============================================================================
  const floorMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(DEAD_ARENA_HALF_X * 2 + 6, DEAD_ARENA_HALF_Z * 2 + 6)),
    floorMat,
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = shadowsEnabled;
  group.add(floorMesh);

  // Outer perimeter walls (8.5m high, jagged broken parapets + exposed rebar)
  const W = DEAD_ARENA_HALF_X;
  const L = DEAD_ARENA_HALF_Z;
  addBox(0, 4.4, -L, W * 2 + 2, 8.8, 2.0, wallMat); // North wall (Blue Wing)
  addBox(0, 4.4, L, W * 2 + 2, 8.8, 2.0, wallMat); // South wall (Red Wing)
  addBox(-W, 4.4, 0, 2.0, 8.8, L * 2 + 2, wallMat); // West wall
  addBox(W, 4.4, 0, 2.0, 8.8, L * 2 + 2, wallMat); // East wall

  // Broken ceiling overhang beams & collapsed roof slabs (leaves eerie night sky fissures)
  const roofBeamsZ = [-46, -30, -14, 0, 14, 30, 46];
  for (const bz of roofBeamsZ) {
    addBox(0, 8.4, bz, W * 2, 0.9, 1.4, ceilingMat, { collide: false });
  }
  // Partial broken ceiling decks over North Ward, South Morgue, West ICU & East Surgery
  addBox(0, 8.7, -45, W * 2, 0.6, 22, ceilingMat, { collide: false });
  addBox(0, 8.7, 45, W * 2, 0.6, 22, ceilingMat, { collide: false });
  addBox(-29, 8.7, 0, 26, 0.6, 68, ceilingMat, { collide: false });
  addBox(29, 8.7, 0, 26, 0.6, 68, ceilingMat, { collide: false });

  // Hanging torn electrical cables batched into 1 InstancedMesh draw call
  const rndCable = seededRandom(2044);
  const cableCount = 28;
  const cableInst = new THREE.InstancedMesh(unitCylGeo, cableMat, cableCount);
  const _instDummy = new THREE.Object3D();
  for (let i = 0; i < cableCount; i++) {
    const cx = (rndCable() - 0.5) * (W * 1.7);
    const cz = (rndCable() - 0.5) * (L * 1.75);
    const h = 1.6 + rndCable() * 3.8;
    _instDummy.position.set(cx, 8.4 - h * 0.5, cz);
    _instDummy.rotation.set(0, 0, (rndCable() - 0.5) * 0.22);
    _instDummy.scale.set(0.045, h, 0.045);
    _instDummy.updateMatrix();
    cableInst.setMatrixAt(i, _instDummy.matrix);
  }
  cableInst.instanceMatrix.needsUpdate = true;
  group.add(cableInst);

  // ============================================================================
  // 2. SPAWN WING COVER WALLS (BLUE NORTH WARD vs RED SOUTH MORGUE)
  // ============================================================================
  // Blue Phantom Wing (North, z around -46..-34)
  addBox(-14, 2.3, -34, 14, 4.6, 1.2, darkWallMat);
  addBox(14, 2.3, -34, 14, 4.6, 1.2, darkWallMat);
  addBox(0, 1.4, -37.5, 8.5, 2.8, 1.0, rubbleMat); // Center spawn blast shield

  // Blue wing eerie cyan emergency strip
  const blueStripMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  addBox(0, 5.8, -L + 1.15, 26, 0.24, 0.14, blueStripMat, { collide: false, castShadow: false });

  // Red Crimson Wing (South, z around +34..+46)
  addBox(-14, 2.3, 34, 14, 4.6, 1.2, darkWallMat);
  addBox(14, 2.3, 34, 14, 4.6, 1.2, darkWallMat);
  addBox(0, 1.4, 37.5, 8.5, 2.8, 1.0, rubbleMat);

  // Red wing crimson emergency strip
  const redStripMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  addBox(0, 5.8, L - 1.15, 26, 0.24, 0.14, redStripMat, { collide: false, castShadow: false });

  // ============================================================================
  // 3. THREE CHAOTIC BROKEN HOSPITAL LANES (SHATTERED WALLS + RUBBLE + MESS)
  // ============================================================================

  // Lane dividers separating Center Atrium from West ICU & East Surgery (with broken blast holes)
  const addBrokenDividerWall = (x: number) => {
    // North half-section
    addBox(x, 2.9, -22, 1.2, 5.8, 11, wallMat);
    // Mid-section with jagged broken gap in middle
    addBox(x, 1.1, -9.5, 1.2, 2.2, 6.5, rubbleMat); // Low blown-out waist wall you can shoot over
    addBox(x, 3.1, 0, 1.2, 6.2, 8.5, wallMat);
    addBox(x, 1.05, 9.5, 1.2, 2.1, 6.5, rubbleMat);
    // South half-section
    addBox(x, 2.9, 22, 1.2, 5.8, 11, wallMat);

    // Protruding rusted rebar rods jutting out of the broken wall edges
    for (const rz of [-12.5, -6.5, 6.5, 12.5]) {
      for (let r = 0; r < 3; r++) {
        const rebar = new THREE.Mesh(unitCylGeo, rustMat);
        rebar.scale.set(0.055, 1.5, 0.055);
        rebar.position.set(x, 2.3 + r * 0.7, rz);
        rebar.rotation.x = Math.PI * 0.45 + (r - 1) * 0.18;
        rebar.rotation.z = (r - 1) * 0.22;
        group.add(rebar);
      }
    }
  };
  addBrokenDividerWall(-17.5);
  addBrokenDividerWall(17.5);

  // Center Shattered Reception Atrium (chaotic broken concrete, tipped reception desk, leaning slab)
  addBox(0, 0.75, 0, 9.2, 1.5, 3.4, darkWallMat, { walkable: true }); // Smashed reception counter
  addBox(-3.6, 1.45, 0.4, 2.4, 0.35, 1.6, plywoodMat, { rotZ: 0.28, collide: false });
  // Collapsed ceiling concrete slab leaning dramatically across center
  addBox(4.8, 2.0, -3.2, 6.8, 0.7, 4.2, ceilingMat, { rotZ: -0.52, rotY: 0.24 });
  addBox(-5.2, 1.7, 4.6, 5.6, 0.65, 3.8, ceilingMat, { rotZ: 0.46, rotY: -0.32 });

  // Crooked damaged structural pillars lining the central hall
  const pillarCoords: Array<[number, number]> = [
    [-9.5, -20],
    [9.5, -20],
    [-9.5, 20],
    [9.5, 20],
    [-9.5, -6],
    [9.5, 6],
  ];
  for (const [px, pz] of pillarCoords) {
    addBox(px, 4.1, pz, 1.55, 8.2, 1.55, darkWallMat);
    // Rubble debris heaped around base of each damaged pillar
    addBox(px + 1.1, 0.42, pz + 0.8, 1.4, 0.84, 1.2, rubbleMat, { rotY: 0.45 });
  }

  // Mid-lane tactical rubble cover blocks & barricaded plywood screens
  const coverBlocks: Array<[number, number, number, number, number, boolean]> = [
    [-6.5, -13.5, 4.2, 1.35, 1.2, false],
    [6.5, 13.5, 4.2, 1.35, 1.2, false],
    [-30, -24, 6.2, 1.5, 1.3, true],
    [-29, 0, 1.4, 2.4, 7.5, false],
    [-30, 24, 6.2, 1.5, 1.3, true],
    [30, -24, 6.2, 1.5, 1.3, true],
    [29, 0, 1.4, 2.4, 7.5, false],
    [30, 24, 6.2, 1.5, 1.3, true],
    [-26, -11, 4.5, 1.3, 1.5, false],
    [26, 11, 4.5, 1.3, 1.5, false],
  ];
  for (const [cx, cz, cw, ch, cd, isWood] of coverBlocks) {
    addBox(cx, ch * 0.5, cz, cw, ch, cd, isWood ? plywoodMat : rubbleMat, { walkable: ch <= 1.5 });
  }

  // ============================================================================
  // 4. HORROR HOSPITAL PROPS: OVERTURNED BEDS, GURNEYS, WHEELCHAIRS, IV STANDS
  // ============================================================================
  const spawnBrokenHospitalBed = (x: number, z: number, yaw: number, tipped = false) => {
    const bed = new THREE.Group();
    bed.position.set(x, tipped ? 0.65 : 0, z);
    bed.rotation.y = yaw;
    if (tipped) {
      bed.rotation.z = 0.92;
      bed.rotation.x = 0.14;
    }

    const frame = new THREE.Mesh(unitBoxGeo, rustMat);
    frame.scale.set(1.25, 0.14, 2.45);
    frame.position.y = 0.68;
    bed.add(frame);

    const headboard = new THREE.Mesh(unitBoxGeo, rustMat);
    headboard.scale.set(1.28, 1.1, 0.1);
    headboard.position.set(0, 0.95, -1.2);
    bed.add(headboard);

    const footboard = new THREE.Mesh(unitBoxGeo, rustMat);
    footboard.scale.set(1.28, 0.78, 0.1);
    footboard.position.set(0, 0.78, 1.2);
    bed.add(footboard);

    for (const [lx, lz] of [
      [-0.56, -1.12],
      [0.56, -1.12],
      [-0.56, 1.12],
      [0.56, 1.12],
    ]) {
      const leg = new THREE.Mesh(unitCylGeo, rustMat);
      leg.scale.set(0.08, 0.68, 0.08);
      leg.position.set(lx, 0.34, lz);
      bed.add(leg);
    }

    // Dirty stained mattress (slightly askew)
    const mattress = new THREE.Mesh(unitBoxGeo, mattressMat);
    mattress.scale.set(1.14, 0.24, 2.28);
    mattress.position.set(0.06, 0.86, 0.04);
    mattress.rotation.y = 0.07;
    bed.add(mattress);

    group.add(bed);

    solidBoxes.push({
      minX: x - 1.15,
      maxX: x + 1.15,
      minY: 0,
      maxY: 1.35,
      minZ: z - 1.25,
      maxZ: z + 1.25,
    });
  };

  // West ICU Ward & East Surgery scattered broken/tipped hospital beds
  spawnBrokenHospitalBed(-34, -15, 0.3, false);
  spawnBrokenHospitalBed(-25, -4, 1.25, true);
  spawnBrokenHospitalBed(-35, 12, -0.45, true);
  spawnBrokenHospitalBed(-24, 18, 0.15, false);
  spawnBrokenHospitalBed(34, -14, -0.35, true);
  spawnBrokenHospitalBed(25, -5, 1.4, false);
  spawnBrokenHospitalBed(35, 14, 0.55, false);
  spawnBrokenHospitalBed(24, 21, -0.9, true);
  spawnBrokenHospitalBed(-5, -27, 0.78, true);
  spawnBrokenHospitalBed(6, 27, -0.64, true);

  // Fallen IV stands & scattered rubble/glass batched into 3 InstancedMesh draw calls (zero FPS overhead!)
  const rndClutter = seededRandom(6661);
  const poleMatrices: THREE.Matrix4[] = [];
  for (let i = 0; i < 24; i++) {
    const cx = (rndClutter() - 0.5) * (W * 1.75);
    const cz = (rndClutter() - 0.5) * (L * 1.65);
    if (Math.abs(cz) > 40 && Math.abs(cx) < 16) continue;
    _instDummy.position.set(cx, 0.14, cz);
    _instDummy.rotation.set(0, rndClutter() * Math.PI * 2, Math.PI * 0.47);
    _instDummy.scale.set(0.06, 2.1, 0.06);
    _instDummy.updateMatrix();
    poleMatrices.push(_instDummy.matrix.clone());
  }
  if (poleMatrices.length > 0) {
    const poleInst = new THREE.InstancedMesh(unitCylGeo, rustMat, poleMatrices.length);
    poleMatrices.forEach((m, idx) => poleInst.setMatrixAt(idx, m));
    poleInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst);
  }

  const glassMatrices: THREE.Matrix4[] = [];
  const rubbleMatrices: THREE.Matrix4[] = [];
  for (let i = 0; i < 48; i++) {
    const rx = (rndClutter() - 0.5) * (W * 1.82);
    const rz = (rndClutter() - 0.5) * (L * 1.82);
    const isGlass = i % 3 === 0;
    const s = isGlass ? 0.35 + rndClutter() * 0.65 : 0.25 + rndClutter() * 0.7;
    _instDummy.position.set(rx, isGlass ? 0.03 : 0.12, rz);
    _instDummy.rotation.set(0, rndClutter() * Math.PI, 0);
    _instDummy.scale.set(s, isGlass ? 0.04 : 0.16 + rndClutter() * 0.32, s * (0.6 + rndClutter() * 0.8));
    _instDummy.updateMatrix();
    if (isGlass) glassMatrices.push(_instDummy.matrix.clone());
    else rubbleMatrices.push(_instDummy.matrix.clone());
  }
  if (glassMatrices.length > 0) {
    const glassInst = new THREE.InstancedMesh(unitBoxGeo, glassShardMat, glassMatrices.length);
    glassMatrices.forEach((m, idx) => glassInst.setMatrixAt(idx, m));
    glassInst.instanceMatrix.needsUpdate = true;
    group.add(glassInst);
  }
  if (rubbleMatrices.length > 0) {
    const rubbleInst = new THREE.InstancedMesh(unitBoxGeo, rubbleMat, rubbleMatrices.length);
    rubbleMatrices.forEach((m, idx) => rubbleInst.setMatrixAt(idx, m));
    rubbleInst.instanceMatrix.needsUpdate = true;
    group.add(rubbleInst);
  }

  // Dark eerie puddles & blood spatter floor decals
  const bloodCoords: Array<[number, number, number]> = [
    [0, -9, 4.2],
    [-4.5, 3.5, 3.6],
    [7.2, -2.0, 3.2],
    [-28, -9, 4.0],
    [-31, 7, 3.4],
    [28, -10, 3.8],
    [32, 6, 4.1],
    [1.5, 22, 3.5],
    [-2.5, -24, 3.7],
    [12, 16, 2.9],
    [-12, -16, 3.0],
  ];
  for (const [bx, bz, size] of bloodCoords) {
    const decal = new THREE.Mesh(unitPlaneGeo, bloodMat);
    decal.rotation.x = -Math.PI / 2;
    decal.rotation.z = rndClutter() * Math.PI * 2;
    decal.scale.set(size, size, 1);
    decal.position.set(bx, 0.025, bz);
    group.add(decal);
  }

  const puddleCoords: Array<[number, number, number, number]> = [
    [-11, 2, 4.5, 2.8],
    [11, -11, 5.2, 3.1],
    [-26, 28, 4.0, 2.4],
    [27, -28, 4.4, 2.9],
    [0, 12, 3.8, 2.2],
  ];
  for (const [px, pz, pw, pd] of puddleCoords) {
    const puddle = new THREE.Mesh(unitPlaneGeo, puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.set(pw, pd, 1);
    puddle.position.set(px, 0.015, pz);
    group.add(puddle);
  }

  // ============================================================================
  // 5. PROMINENT HORROR WALL POSTERS / CLOUDINARY IMAGE FRAMES
  // ============================================================================
  const addWallPoster = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    mat: THREE.Material,
  ) => {
    const mesh = new THREE.Mesh(unitPlaneGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.scale.set(w, h, 1);
    group.add(mesh);
  };

  // Large hero murals & corridor signage (mapped directly to DEAD_HOSPITAL_TEXTURES!)
  addWallPoster(0, 3.6, -L + 1.08, 8.8, 5.0, 0, poster1Mat); // North Blue Ward wall
  addWallPoster(0, 3.6, L - 1.08, 8.8, 5.0, Math.PI, poster2Mat); // South Red Morgue wall
  addWallPoster(-W + 1.08, 3.4, 0, 8.4, 4.8, Math.PI / 2, poster1Mat); // West ICU wall
  addWallPoster(W - 1.08, 3.4, 0, 8.4, 4.8, -Math.PI / 2, poster2Mat); // East Surgery wall

  // Inner corridor hazard / quarantine posters facing central atrium
  addWallPoster(-16.82, 3.1, 0, 5.2, 3.0, Math.PI / 2, hazardMat);
  addWallPoster(16.82, 3.1, 0, 5.2, 3.0, -Math.PI / 2, hazardMat);
  addWallPoster(-14, 2.5, -33.32, 5.4, 3.0, 0, poster2Mat);
  addWallPoster(14, 2.5, 33.32, 5.4, 3.0, Math.PI, poster1Mat);

  // ============================================================================
  // 6. FLICKERING FLUORESCENT CEILING TUBES & RED EMERGENCY HORROR BEACONS
  // ============================================================================
  const addFlickerLight = (
    x: number,
    y: number,
    z: number,
    isRedBeacon: boolean,
    withPointLight: boolean,
    seed: number,
  ) => {
    const color = isRedBeacon ? 0xff2222 : 0xb8ffe8;
    const tubeMat = trackMat(new THREE.MeshBasicMaterial({ color }));
    const fixture = new THREE.Mesh(unitBoxGeo, tubeMat);
    fixture.position.set(x, y, z);
    fixture.scale.set(isRedBeacon ? 0.55 : 2.6, isRedBeacon ? 0.25 : 0.14, isRedBeacon ? 0.55 : 0.24);
    group.add(fixture);

    // Dark ceiling housing bracket
    const housing = new THREE.Mesh(unitBoxGeo, rustMat);
    housing.position.set(x, y + 0.14, z);
    housing.scale.set(isRedBeacon ? 0.72 : 2.85, 0.16, isRedBeacon ? 0.72 : 0.42);
    group.add(housing);

    let light: THREE.PointLight | null = null;
    if (withPointLight) {
      light = new THREE.PointLight(
        isRedBeacon ? 0xff3b3b : 0xbef8eb,
        isRedBeacon ? 32 : 42,
        isRedBeacon ? 40 : 50,
        1.15,
      );
      light.position.set(x, y - 0.5, z);
      group.add(light);
    }

    flickers.push({
      tubeMat,
      light,
      baseIntensity: isRedBeacon ? 32 : 42,
      seed,
      speed: isRedBeacon ? 3.2 : 11.5 + (seed % 7) * 2.1,
      isRedBeacon,
    });
  };

  // Strategic budget: 6 dynamic PointLights on desktop, 3 key lights on mobile for locked 60 FPS!
  addFlickerLight(0, 7.9, -42, false, true, 11); // North Blue Ward fluorescent
  addFlickerLight(0, 7.9, 42, true, true, 23); // South Red Morgue crimson beacon
  addFlickerLight(0, 7.9, 0, false, true, 37); // Center Atrium dying tube
  addFlickerLight(-30, 7.9, -8, true, !isMobileOrLow, 51); // West ICU red emergency strobe
  addFlickerLight(30, 7.9, 8, false, !isMobileOrLow, 67); // East Surgery cold flicker tube
  addFlickerLight(0, 7.9, 19, true, !isMobileOrLow, 83); // South-center red emergency warning

  // Visual-only extra flickering tubes (zero extra GPU light cost)
  addFlickerLight(-30, 7.9, 20, false, false, 95);
  addFlickerLight(30, 7.9, -20, true, false, 109);
  addFlickerLight(-14, 7.9, -18, false, false, 121);
  addFlickerLight(14, 7.9, 18, false, false, 137);

  // ============================================================================
  // 6B. INTERACTIVE ARMORY WEAPON TABLE (NORTH BLUE SPAWN WARD — x=0, z=-39.5)
  // ============================================================================
  const tableX = 0;
  const tableZ = -39.5;
  const tableW = 8.4;
  const tableH = 1.04;
  const tableD = 1.4;

  // Heavy steel armory workbench top + lower shelf + 4 reinforced legs
  const tableTop = new THREE.Mesh(unitBoxGeo, rustMat);
  tableTop.position.set(tableX, tableH - 0.06, tableZ);
  tableTop.scale.set(tableW, 0.12, tableD);
  group.add(tableTop);

  const tableShelf = new THREE.Mesh(unitBoxGeo, rustMat);
  tableShelf.position.set(tableX, 0.34, tableZ);
  tableShelf.scale.set(tableW - 0.35, 0.08, tableD - 0.25);
  group.add(tableShelf);

  const legOffsets: Array<[number, number]> = [
    [-tableW / 2 + 0.18, -tableD / 2 + 0.16],
    [tableW / 2 - 0.18, -tableD / 2 + 0.16],
    [-tableW / 2 + 0.18, tableD / 2 - 0.16],
    [tableW / 2 - 0.18, tableD / 2 - 0.16],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(unitBoxGeo, rustMat);
    leg.position.set(tableX + lx, (tableH - 0.1) / 2, tableZ + lz);
    leg.scale.set(0.14, tableH - 0.1, 0.14);
    group.add(leg);
  }

  // Solid collision box so players walk cleanly right up to the table edge
  solidBoxes.push({
    minX: tableX - tableW / 2,
    maxX: tableX + tableW / 2,
    minY: 0,
    maxY: tableH,
    minZ: tableZ - tableD / 2,
    maxZ: tableZ + tableD / 2,
  });

  // Backboard stencil sign mounted on two steel posts behind the south edge of the table
  const postL = new THREE.Mesh(unitBoxGeo, rustMat);
  postL.position.set(tableX - 2.6, 1.75, tableZ + tableD / 2 - 0.08);
  postL.scale.set(0.09, 1.5, 0.09);
  const postR = new THREE.Mesh(unitBoxGeo, rustMat);
  postR.position.set(tableX + 2.6, 1.75, tableZ + tableD / 2 - 0.08);
  postR.scale.set(0.09, 1.5, 0.09);
  group.add(postL, postR);

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 96;
  const sctx = signCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#0c1218';
    sctx.fillRect(0, 0, 512, 96);
    sctx.strokeStyle = '#38bdf8';
    sctx.lineWidth = 4;
    sctx.strokeRect(4, 4, 504, 88);
    sctx.fillStyle = '#f8fafc';
    sctx.font = 'bold 34px monospace';
    sctx.textAlign = 'center';
    sctx.fillText('WARD 4 ARMORY TABLE', 256, 46);
    sctx.fillStyle = '#fbbf24';
    sctx.font = 'bold 20px monospace';
    sctx.fillText('AR · SMG · SHOTGUN · SNIPER · FRAGS', 256, 78);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  ownedTexs.push(signTex);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
  const signBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.4, 0.92)), signMat);
  signBoard.position.set(tableX, 2.38, tableZ + tableD / 2 - 0.06);
  signBoard.rotation.y = Math.PI; // Faces north toward the Blue Spawn players!
  group.add(signBoard);

  // 5 Glowing Tactical Display Pads across the Blue North table + mirrored Red South table
  const redTableZ = -tableZ;
  const redTableTop = new THREE.Mesh(unitBoxGeo, rustMat);
  redTableTop.position.set(tableX, tableH - 0.06, redTableZ);
  redTableTop.scale.set(tableW, 0.12, tableD);
  group.add(redTableTop);

  const redTableShelf = new THREE.Mesh(unitBoxGeo, rustMat);
  redTableShelf.position.set(tableX, 0.34, redTableZ);
  redTableShelf.scale.set(tableW - 0.35, 0.08, tableD - 0.25);
  group.add(redTableShelf);

  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(unitBoxGeo, rustMat);
    leg.position.set(tableX + lx, (tableH - 0.1) / 2, redTableZ + lz);
    leg.scale.set(0.14, tableH - 0.1, 0.14);
    group.add(leg);
  }
  const redPostL = new THREE.Mesh(unitBoxGeo, rustMat);
  redPostL.position.set(tableX - 2.6, 1.75, redTableZ - tableD / 2 + 0.08);
  redPostL.scale.set(0.09, 1.5, 0.09);
  const redPostR = new THREE.Mesh(unitBoxGeo, rustMat);
  redPostR.position.set(tableX + 2.6, 1.75, redTableZ - tableD / 2 + 0.08);
  redPostR.scale.set(0.09, 1.5, 0.09);
  group.add(redPostL, redPostR);
  const redSignBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.4, 0.92)), signMat);
  redSignBoard.position.set(tableX, 2.38, redTableZ - tableD / 2 + 0.06);
  redSignBoard.rotation.y = 0; // Faces south toward Red Spawn players
  group.add(redSignBoard);
  solidBoxes.push({
    minX: tableX - tableW / 2,
    maxX: tableX + tableW / 2,
    minY: 0,
    maxY: tableH,
    minZ: redTableZ - tableD / 2,
    maxZ: redTableZ + tableD / 2,
  });

  const armoryTableSlots: DeadArmoryTableSlot[] = [
    {
      id: 'table-ar',
      kind: 'weapon',
      weapon: 'surgeGun',
      label: 'MED-50 AR',
      pos: new THREE.Vector3(tableX - 3.2, tableH + 0.34, tableZ),
      accentHex: 0x38bdf8,
    },
    {
      id: 'table-smg',
      kind: 'weapon',
      weapon: 'surgeSmg',
      label: 'VX-9 SMG',
      pos: new THREE.Vector3(tableX - 1.6, tableH + 0.34, tableZ),
      accentHex: 0xf59e0b,
    },
    {
      id: 'table-shotgun',
      kind: 'weapon',
      weapon: 'surgeShotgun',
      label: 'M12 Shotgun',
      pos: new THREE.Vector3(tableX, tableH + 0.34, tableZ),
      accentHex: 0xef4444,
    },
    {
      id: 'table-sniper',
      kind: 'weapon',
      weapon: 'surgeBlaster',
      label: 'AMP-10 Sniper',
      pos: new THREE.Vector3(tableX + 1.6, tableH + 0.34, tableZ),
      accentHex: 0x60a5fa,
    },
    {
      id: 'table-frag',
      kind: 'grenade',
      label: 'Frag Grenades (+2)',
      pos: new THREE.Vector3(tableX + 3.2, tableH + 0.3, tableZ),
      accentHex: 0x84cc16,
    },
    // Red Spawn Mirrored Armory Table
    {
      id: 'red-table-ar',
      kind: 'weapon',
      weapon: 'surgeGun',
      label: 'MED-50 AR',
      pos: new THREE.Vector3(tableX - 3.2, tableH + 0.34, redTableZ),
      accentHex: 0x38bdf8,
    },
    {
      id: 'red-table-smg',
      kind: 'weapon',
      weapon: 'surgeSmg',
      label: 'VX-9 SMG',
      pos: new THREE.Vector3(tableX - 1.6, tableH + 0.34, redTableZ),
      accentHex: 0xf59e0b,
    },
    {
      id: 'red-table-shotgun',
      kind: 'weapon',
      weapon: 'surgeShotgun',
      label: 'M12 Shotgun',
      pos: new THREE.Vector3(tableX, tableH + 0.34, redTableZ),
      accentHex: 0xef4444,
    },
    {
      id: 'red-table-sniper',
      kind: 'weapon',
      weapon: 'surgeBlaster',
      label: 'AMP-10 Sniper',
      pos: new THREE.Vector3(tableX + 1.6, tableH + 0.34, redTableZ),
      accentHex: 0x60a5fa,
    },
    {
      id: 'red-table-frag',
      kind: 'grenade',
      label: 'Frag Grenades (+2)',
      pos: new THREE.Vector3(tableX + 3.2, tableH + 0.3, redTableZ),
      accentHex: 0x84cc16,
    },
  ];

  const padGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.04, 0.88));
  for (const slot of armoryTableSlots) {
    const padMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: slot.accentHex,
        transparent: true,
        opacity: 0.28,
      }),
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(slot.pos.x, tableH + 0.02, slot.pos.z);
    group.add(pad);
  }

  scene.add(group);

  // ============================================================================
  // 7. TEAM SPAWNS & TACTICAL AI PATROL NODES
  // ============================================================================
  const blueSpawns = [
    new THREE.Vector3(-12, 0, -47),
    new THREE.Vector3(-4, 0, -48),
    new THREE.Vector3(4, 0, -48),
    new THREE.Vector3(12, 0, -47),
    new THREE.Vector3(-26, 0, -44),
    new THREE.Vector3(26, 0, -44),
  ];

  const redSpawns = [
    new THREE.Vector3(-12, 0, 47),
    new THREE.Vector3(-4, 0, 48),
    new THREE.Vector3(4, 0, 48),
    new THREE.Vector3(12, 0, 47),
    new THREE.Vector3(-26, 0, 44),
    new THREE.Vector3(26, 0, 44),
  ];

  const patrolNodes = [
    new THREE.Vector3(0, 0, -24),
    new THREE.Vector3(0, 0, -10),
    new THREE.Vector3(-6, 0, 0),
    new THREE.Vector3(6, 0, 0),
    new THREE.Vector3(0, 0, 10),
    new THREE.Vector3(0, 0, 24),
    new THREE.Vector3(-28, 0, -18),
    new THREE.Vector3(-34, 0, 0),
    new THREE.Vector3(-28, 0, 18),
    new THREE.Vector3(28, 0, -18),
    new THREE.Vector3(34, 0, 0),
    new THREE.Vector3(28, 0, 18),
  ];

  // ============================================================================
  // 8. COLLISION, GROUND HEIGHT & ANALYTICAL BOX RAYCAST
  // ============================================================================
  const getGroundHeightAt = (x: number, z: number, currentY = 0): number => {
    let bestY = 0;
    for (let i = 0; i < walkableBoxes.length; i++) {
      const b = walkableBoxes[i];
      if (x >= b.minX - 0.3 && x <= b.maxX + 0.3 && z >= b.minZ - 0.3 && z <= b.maxZ + 0.3) {
        if (currentY + 0.72 >= b.maxY && b.maxY > bestY) {
          bestY = b.maxY;
        }
      }
    }
    return bestY;
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number, entityHeight = 2.0) => {
    // Arena boundary clamp
    const boundX = DEAD_ARENA_HALF_X - 1.15 - radius;
    const boundZ = DEAD_ARENA_HALF_Z - 1.15 - radius;
    if (pos.x < -boundX) pos.x = -boundX;
    if (pos.x > boundX) pos.x = boundX;
    if (pos.z < -boundZ) pos.z = -boundZ;
    if (pos.z > boundZ) pos.z = boundZ;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < solidBoxes.length; i++) {
        const b = solidBoxes[i];
        if (pos.y + entityHeight <= b.minY + 0.05 || pos.y >= b.maxY - 0.08) continue;

        const nearestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const nearestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - nearestX;
        const dz = pos.z - nearestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Center inside box: push out along shallowest horizontal axis
            const penLeft = Math.abs(pos.x - b.minX);
            const penRight = Math.abs(b.maxX - pos.x);
            const penBack = Math.abs(pos.z - b.minZ);
            const penFront = Math.abs(b.maxZ - pos.z);
            const m = Math.min(penLeft, penRight, penBack, penFront);
            if (m === penLeft) pos.x = b.minX - radius;
            else if (m === penRight) pos.x = b.maxX + radius;
            else if (m === penBack) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }
  };

  const raycastWorldDistance = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): number => {
    let closest = maxDist;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    // Ground plane intersection (y = 0)
    if (dir.y < -1e-5 && origin.y > 0) {
      const tg = -origin.y / dir.y;
      if (tg > 0 && tg < closest) closest = tg;
    }

    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      const tx1 = (b.minX - origin.x) * invX;
      const tx2 = (b.maxX - origin.x) * invX;
      let tmin = Math.min(tx1, tx2);
      let tmax = Math.max(tx1, tx2);

      const ty1 = (b.minY - origin.y) * invY;
      const ty2 = (b.maxY - origin.y) * invY;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));

      const tz1 = (b.minZ - origin.z) * invZ;
      const tz2 = (b.maxZ - origin.z) * invZ;
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));

      if (tmax >= Math.max(0, tmin) && tmin > 0 && tmin < closest) {
        closest = tmin;
      }
    }
    return closest;
  };

  // ============================================================================
  // 9. DYNAMIC HORROR LIGHTING (FLICKERING TUBES + RED STROBES + LIGHTNING)
  // ============================================================================
  let nextLightningAt = 9.5;
  let lightningTimer = 0;

  const update = (dt: number, elapsed: number, onLightningFlash?: () => void) => {
    // Flickering fluorescent tubes & pulsing emergency red strobes
    for (let i = 0; i < flickers.length; i++) {
      const f = flickers[i];
      if (f.isRedBeacon) {
        const pulse = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * f.speed + f.seed), 2);
        f.tubeMat.color.setRGB(pulse, pulse * 0.14, pulse * 0.14);
        if (f.light) f.light.intensity = f.baseIntensity * pulse;
      } else {
        // Unstable dying fluorescent tube stutter (stays bright enough to spot enemies clearly)
        const n1 = Math.sin(elapsed * f.speed + f.seed);
        const n2 = Math.sin(elapsed * (f.speed * 2.73) + f.seed * 1.7);
        const drop = n1 * n2 > 0.6 ? 0.42 : 0.88 + 0.12 * Math.sin(elapsed * 42 + f.seed);
        f.tubeMat.color.setRGB(0.76 * drop, 0.98 * drop, 0.92 * drop);
        if (f.light) f.light.intensity = f.baseIntensity * drop;
      }
    }

    // Periodic eerie storm lightning flash through the shattered hospital roof
    if (elapsed >= nextLightningAt) {
      lightningTimer = 0.42;
      nextLightningAt = elapsed + 13 + Math.random() * 14;
      onLightningFlash?.();
    }
    if (lightningTimer > 0) {
      lightningTimer = Math.max(0, lightningTimer - dt);
      const doubleFlicker =
        lightningTimer > 0.26
          ? (lightningTimer - 0.26) / 0.16
          : lightningTimer > 0.12
            ? 0.2
            : lightningTimer / 0.12;
      lightningLight.intensity = doubleFlicker * 3.8;
    } else if (lightningLight.intensity > 0) {
      lightningLight.intensity = 0;
    }
  };

  const dispose = () => {
    scene.remove(group);
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => m.dispose());
    ownedTexs.forEach((t) => t.dispose());
  };

  return {
    group,
    blueSpawns,
    redSpawns,
    patrolNodes,
    armoryTableSlots,
    getGroundHeightAt,
    resolveHorizontalCollision,
    raycastWorldDistance,
    update,
    dispose,
  };
}
