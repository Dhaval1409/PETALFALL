import * as THREE from 'three';
import {
  CAR_SKINS,
  loadSavedCarSkin,
  type CarModelFamily,
  type CarSkinId,
  type SakuraVehicleId,
} from '../types/arena';
import { createZeroPose, type RigPoseMap } from '../types/rig';

/**
 * Optional custom Cloudinary / image wrap URLs for each vehicle's signature body/deck wrap.
 * Leave null to use the built-in procedural neon/metallic liveries, or paste your Cloudinary URLs
 * to wrap them directly onto the 3D models with SRGBColorSpace & anisotropic filtering!
 */
export const SAKURA_VEHICLE_CUSTOM_TEXTURES: Record<SakuraVehicleId, string | null> = {
  cycle: null,
  scooter: null,
  hoverboard: null,
  supercar: null,
};

export interface VehicleRiderPoseResult {
  pose: RigPoseMap;
  rootOffsetY: number;
  rootOffsetX: number;
  rootOffsetZ: number;
  rootPitchX: number;
  rootYawY: number;
  worldOffsetY: number;
  worldOffsetForward: number;
}

interface VehicleModelParts {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  steeringWheel?: THREE.Object3D;
  crankPivot?: THREE.Object3D;
  boostFlames: THREE.Mesh[];
  hoverRings: THREE.Mesh[];
  groundGlow?: THREE.Mesh;
}

function createProceduralLiveryTexture(vehicle: SakuraVehicleId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (vehicle === 'supercar') {
    // Glossy Midnight-Crimson & Sakura-Gold Racing Livery
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#9f1239');
    g.addColorStop(0.45, '#e11d48');
    g.addColorStop(1, '#4c0519');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Twin sleek carbon-black center racing stripes + neon cyan pin-stripes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(204, 0, 44, 512);
    ctx.fillRect(264, 0, 44, 512);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(196, 0, 5, 512);
    ctx.fillRect(311, 0, 5, 512);

    // Subtle geometric cyber vents & sakura petal motif
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 70; y < 440; y += 64) {
      ctx.fillRect(42, y, 88, 12);
      ctx.fillRect(382, y, 88, 12);
    }
    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APEX · 01', 256, 468);
  } else if (vehicle === 'hoverboard') {
    // Cyber Plasma Neon Hoverboard Top Deck Graphic
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.5, '#1e1b4b');
    g.addColorStop(1, '#090d1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Glowing chevron energy rails
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 14;
    ctx.strokeRect(26, 26, 460, 460);

    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 10;
    for (let y = 90; y <= 410; y += 80) {
      ctx.beginPath();
      ctx.moveTo(110, y + 36);
      ctx.lineTo(256, y - 22);
      ctx.lineTo(402, y + 36);
      ctx.stroke();
    }
    // High-grip center footpad hex strips
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fillRect(96, 130, 320, 96);
    ctx.fillRect(96, 290, 320, 96);
  } else if (vehicle === 'scooter') {
    // Neon Drift Scooter Grip Deck & Front Shield Wrap
    ctx.fillStyle = '#11131b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 16;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 10;
    for (let i = -256; i < 768; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 180, 512);
      ctx.stroke();
    }
    ctx.fillStyle = '#090b10';
    ctx.fillRect(92, 180, 328, 150);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT', 256, 272);
  } else {
    // Sakura Street Cycle Metallic Pearl-Pink Frame Accent
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#f43f5e');
    g.addColorStop(0.5, '#fb7185');
    g.addColorStop(1, '#be123c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 210, 512, 46);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createGroundGlowTexture(hexColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, hexColor);
  grad.addColorStop(0.45, hexColor + '88');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCarSkinLiveryTexture(
  skinId: CarSkinId,
  variant: 'top' | 'side',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (skinId === 'skyline_ff_silver_blue') {
    // Iconic Nissan Skyline R34 F&F Metallic Silver + Cobalt Blue Racing Stripes & Side Chevrons
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#dde4ec');
    bg.addColorStop(0.5, '#c2ccd8');
    bg.addColorStop(1, '#9ba8b8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // Metallic sheen highlights
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, 512, 90);

    if (variant === 'top') {
      // Twin bold cobalt-blue F&F hood & roof racing stripes
      ctx.fillStyle = '#1462e8';
      ctx.fillRect(184, 0, 56, 512);
      ctx.fillRect(272, 0, 56, 512);
      // Thin bright cyan-silver edge bevels
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(180, 0, 4, 512);
      ctx.fillRect(328, 0, 4, 512);
      // Subtle hood vents
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.fillRect(72, 136, 74, 18);
      ctx.fillRect(366, 136, 74, 18);
    } else {
      // Iconic jagged diagonal blue side vinyl bars sweeping along lower body & rear fender
      ctx.fillStyle = '#1462e8';
      ctx.fillRect(0, 360, 512, 152);
      for (let i = 0; i < 11; i++) {
        const bx = 26 + i * 44;
        ctx.beginPath();
        ctx.moveTo(bx, 512);
        ctx.lineTo(bx + 26, 512);
        ctx.lineTo(bx - 16, 210 + (i % 2) * 32);
        ctx.lineTo(bx - 38, 210 + (i % 2) * 32);
        ctx.closePath();
        ctx.fill();
      }
      // Upper blue racing flare stripe
      ctx.beginPath();
      ctx.moveTo(0, 330);
      ctx.lineTo(512, 195);
      ctx.lineTo(512, 248);
      ctx.lineTo(0, 382);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId === 'muscle_bumblebee_yellow') {
    // Vibrant Bumblebee Rally Yellow + Twin Matte Black Racing Stripes
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#fbc638');
    bg.addColorStop(0.55, '#f2b01e');
    bg.addColorStop(1, '#d98f0d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    if (variant === 'top') {
      // Twin wide matte-black muscle hood stripes with crisp yellow center gap
      ctx.fillStyle = '#151821';
      ctx.fillRect(154, 0, 88, 512);
      ctx.fillRect(270, 0, 88, 512);
      // Thin matte outer accent borders
      ctx.fillRect(142, 0, 6, 512);
      ctx.fillRect(364, 0, 6, 512);
    } else {
      // Clean muscle yellow flanks with subtle lower rocker shadow & fender badge
      ctx.fillStyle = '#151821';
      ctx.fillRect(0, 444, 512, 68);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 172, 512, 14);
      ctx.fillStyle = '#151821';
      ctx.fillRect(92, 260, 44, 12);
    }
  } else if (skinId === 'muscle_srt_white_red') {
    // Gloss Pearl White + Wide Matte Black Center Band + Crimson Red Center Pinstripe
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.6, '#e8eef5');
    bg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    if (variant === 'top') {
      // Wide matte-black racing band
      ctx.fillStyle = '#10131a';
      ctx.fillRect(166, 0, 180, 512);
      // Signature Crimson Red center stripe
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(240, 0, 32, 512);
      // Crisp outer thin black pinstripes
      ctx.fillStyle = '#10131a';
      ctx.fillRect(152, 0, 7, 512);
      ctx.fillRect(353, 0, 7, 512);
    } else {
      // Lower black + crimson SRT rocker stripe along doors & fenders
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 384, 512, 62);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(0, 446, 512, 22);
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 468, 512, 44);
      // SRT fender emblem accent
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(82, 240, 46, 16);
    }
  } else if (skinId === 'muscle_srt_acid_lime') {
    // Neon Acid-Lime Toxic + Aggressive Black & Dark-Olive Camo Splatter Graphics
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#c8ff00');
    bg.addColorStop(0.55, '#b2eb00');
    bg.addColorStop(1, '#8cc900');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // Deterministic jagged splatter helper (zero random flicker)
    const drawJaggedBlob = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.45, y - h * 0.2);
      ctx.lineTo(x + w, y + h * 0.15);
      ctx.lineTo(x + w * 0.78, y + h * 0.85);
      ctx.lineTo(x + w * 0.2, y + h);
      ctx.lineTo(x - w * 0.12, y + h * 0.52);
      ctx.closePath();
      ctx.fill();
    };

    if (variant === 'top') {
      // Distressed central black & dark-forest camo racing stripe
      ctx.fillStyle = '#1b3609';
      ctx.fillRect(184, 0, 144, 512);
      ctx.fillStyle = '#0d1208';
      ctx.fillRect(204, 0, 104, 512);
      // Acid-lime jagged tear gaps cutting through the center stripe
      for (let i = 0; i < 16; i++) {
        const y = i * 32;
        const shift = ((i * 53) % 48) - 24;
        drawJaggedBlob(232 + shift, y, 42, 18, '#b8f200');
        drawJaggedBlob(164 + ((i * 37) % 30), y + 8, 34, 16, '#0d1208');
        drawJaggedBlob(318 + ((i * 29) % 28), y + 4, 34, 16, '#1c3a0a');
      }
    } else {
      // Aggressive side camo-splatter claws sweeping across doors & rear quarters
      ctx.fillStyle = '#0d1208';
      ctx.fillRect(0, 428, 512, 84);
      for (let i = 0; i < 18; i++) {
        const x = (i * 41) % 470;
        const y = 175 + ((i * 73) % 230);
        const w = 48 + ((i * 23) % 58);
        const h = 24 + ((i * 19) % 36);
        drawJaggedBlob(x, y, w, h, i % 3 === 0 ? '#23470b' : '#0b0f08');
      }
      // Slash streaks from rear quarter toward front wheel arch
      ctx.strokeStyle = '#0b0f08';
      ctx.lineWidth = 14;
      for (let s = 0; s < 5; s++) {
        ctx.beginPath();
        ctx.moveTo(512, 180 + s * 48);
        ctx.lineTo(140 + s * 28, 340 + s * 22);
        ctx.stroke();
      }
    }
  } else {
    // Classic Sakura Apex Midnight-Crimson & Cyan Pinstripe Livery
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#9f1239');
    g.addColorStop(0.45, '#e11d48');
    g.addColorStop(1, '#4c0519');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(204, 0, 44, 512);
    ctx.fillRect(264, 0, 44, 512);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(196, 0, 5, 512);
    ctx.fillRect(311, 0, 5, 512);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 70; y < 440; y += 64) {
      ctx.fillRect(42, y, 88, 12);
      ctx.fillRect(382, y, 88, 12);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

interface CarSkinRigHandles {
  shells: Record<CarModelFamily, THREE.Group>;
  topPaintMats: Record<CarModelFamily, THREE.MeshPhysicalMaterial>;
  sidePaintMats: Record<CarModelFamily, THREE.MeshPhysicalMaterial>;
  rimMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  muscleHaloMat: THREE.MeshStandardMaterial;
  muscleSplitterStruts: THREE.Group;
  muscleSplitterAccent: THREE.Mesh;
  groundGlowMat: THREE.MeshBasicMaterial;
}

export class SakuraVehicleManager {
  public readonly group: THREE.Group;
  private activeId: SakuraVehicleId | null = null;
  private activeCarSkin: CarSkinId = loadSavedCarSkin();
  private readonly models: Record<SakuraVehicleId, VehicleModelParts>;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];
  private readonly customTargetMats: Partial<Record<SakuraVehicleId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>> = {};
  private carSkinHandles: CarSkinRigHandles | null = null;
  private readonly carLiveryCache = new Map<string, THREE.CanvasTexture>();
  private readonly carGlowCache = new Map<string, THREE.CanvasTexture>();

  private wheelSpinRad = 0;
  private crankRad = 0;
  private smoothSteer = 0;
  private smoothRoll = 0;
  private smoothPitch = 0;
  private hoverPhase = 0;
  private readonly poseScratch: RigPoseMap = createZeroPose();

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SakuraVehicleMount';

    this.models = {
      cycle: this.buildCycle(),
      scooter: this.buildNeonScooter(),
      hoverboard: this.buildHoverboard(),
      supercar: this.buildSupercar(),
    };

    (Object.keys(this.models) as SakuraVehicleId[]).forEach((id) => {
      this.models[id].root.visible = false;
      this.group.add(this.models[id].root);
    });

    // Apply initial saved car skin (Skyline R34 / Muscle GT / Apex)
    this.setCarSkin(this.activeCarSkin);

    // Automatically apply any configured custom Cloudinary vehicle livery textures
    this.loadConfiguredCustomTextures();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTexs.push(t);
    return t;
  }

  private loadConfiguredCustomTextures(): void {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    (Object.keys(SAKURA_VEHICLE_CUSTOM_TEXTURES) as SakuraVehicleId[]).forEach((id) => {
      const url = SAKURA_VEHICLE_CUSTOM_TEXTURES[id];
      const mat = this.customTargetMats[id];
      if (!url || !mat) return;
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          tex.needsUpdate = true;
          this.trackTex(tex);
          mat.map = tex;
          mat.color.setHex(0xffffff);
          mat.needsUpdate = true;
        },
        undefined,
        () => {
          // Keep built-in procedural livery on load failure
        },
      );
    });
  }

  // =========================================================================
  // 1. SAKURA STREET CYCLE (Level 1 Starter Ride)
  // =========================================================================
  private buildCycle(): VehicleModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const frameTex = this.trackTex(createProceduralLiveryTexture('cycle'));
    const frameMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: frameTex,
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.45,
        clearcoat: 0.75,
      }),
    );
    this.customTargetMats.cycle = frameMat;

    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.88, metalness: 0.05 }));
    const alloyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.88 }));
    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.65, metalness: 0.2 }));
    const lampMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.5, roughness: 0.2 }),
    );
    const tailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.4, roughness: 0.25 }),
    );

    const makeBikeWheel = () => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.35, 0.048, 10, 26)), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.31, 0.018, 8, 22)), alloyMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12)), alloyMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      const spokeGeo = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.60, 6));
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(spokeGeo, alloyMat);
        spoke.rotation.x = (i / 4) * Math.PI;
        wg.add(spoke);
      }
      return wg;
    };

    const rearWheel = makeBikeWheel();
    rearWheel.position.set(0, 0.36, -0.66);
    chassis.add(rearWheel);

    // Steerable front fork assembly
    const frontForkPivot = new THREE.Group();
    frontForkPivot.position.set(0, 0.88, 0.44);
    chassis.add(frontForkPivot);

    const forkTubeGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.018, 0.62, 10));
    for (const sx of [-0.075, 0.075]) {
      const forkLeg = new THREE.Mesh(forkTubeGeo, frameMat);
      forkLeg.position.set(sx, -0.26, 0.11);
      forkLeg.rotation.x = -0.36;
      frontForkPivot.add(forkLeg);
    }

    const frontWheel = makeBikeWheel();
    frontWheel.position.set(0, -0.52, 0.22);
    frontForkPivot.add(frontWheel);

    // Stem + wide BMX handlebars + grips + LED headlight
    const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.30, 10)), alloyMat);
    stem.position.set(0, 0.14, -0.04);
    stem.rotation.x = -0.25;
    frontForkPivot.add(stem);

    const handlebar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.68, 12)), alloyMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.28, -0.07);
    frontForkPivot.add(handlebar);

    for (const sx of [-0.29, 0.29]) {
      const grip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 10)), darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(sx, 0.28, -0.07);
      frontForkPivot.add(grip);
    }
    const headlamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.052, 0.08, 12)), lampMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.19, 0.04);
    frontForkPivot.add(headlamp);

    // Diamond bicycle frame tubes
    const addTube = (a: [number, number, number], b: [number, number, number], r = 0.028) => {
      const vA = new THREE.Vector3(...a);
      const vB = new THREE.Vector3(...b);
      const dir = vB.clone().sub(vA);
      const len = dir.length();
      const mesh = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(r, r, len, 10)), frameMat);
      mesh.position.copy(vA).add(vB).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = true;
      chassis.add(mesh);
    };
    addTube([0, 0.88, 0.44], [0, 0.78, -0.18], 0.032); // Top tube
    addTube([0, 0.72, 0.41], [0, 0.36, -0.05], 0.034); // Down tube
    addTube([0, 0.86, -0.20], [0, 0.36, -0.05], 0.030); // Seat tube
    addTube([-0.06, 0.76, -0.18], [-0.07, 0.36, -0.66], 0.020); // Left seatstay
    addTube([0.06, 0.76, -0.18], [0.07, 0.36, -0.66], 0.020); // Right seatstay
    addTube([-0.06, 0.36, -0.05], [-0.07, 0.36, -0.66], 0.022); // Left chainstay
    addTube([0.06, 0.36, -0.05], [0.07, 0.36, -0.66], 0.022); // Right chainstay

    // Saddle & rear reflector
    const saddle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.20, 0.075, 0.34)), darkMat);
    saddle.position.set(0, 0.90, -0.22);
    chassis.add(saddle);

    const tailLight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.05, 0.04)), tailMat);
    tailLight.position.set(0, 0.85, -0.40);
    chassis.add(tailLight);

    // Animated crankset + pedals
    const crankPivot = new THREE.Group();
    crankPivot.position.set(0, 0.36, -0.05);
    chassis.add(crankPivot);
    const sprocket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16)), alloyMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.x = 0.06;
    crankPivot.add(sprocket);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.025, 0.17, 0.03)), alloyMat);
      arm.position.set(s * 0.09, s * 0.08, 0);
      crankPivot.add(arm);
      const pedal = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.028, 0.09)), darkMat);
      pedal.position.set(s * 0.16, s * 0.16, 0);
      crankPivot.add(pedal);
    }

    return {
      root,
      chassis,
      wheels: [rearWheel, frontWheel],
      steerPivots: [frontForkPivot],
      crankPivot,
      boostFlames: [],
      hoverRings: [],
    };
  }

  // =========================================================================
  // 2. NEON DRIFT SCOOTER (Level 12 Cyber Street Drifter)
  // =========================================================================
  private buildNeonScooter(): VehicleModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const deckTex = this.trackTex(createProceduralLiveryTexture('scooter'));
    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42, metalness: 0.35 }),
    );
    this.customTargetMats.scooter = deckMat;

    const bodyDarkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.38, metalness: 0.6 }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.85 }));
    const cyanNeonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.9, roughness: 0.18 }),
    );
    const pinkNeonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 1.8, roughness: 0.18 }),
    );
    const flameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    const makeScooterWheel = (neonMat: THREE.Material) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 22)), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      for (const sx of [-0.082, 0.082]) {
        const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.145, 0.018, 8, 20)), neonMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = sx;
        wg.add(ring);
      }
      return wg;
    };

    const rearWheel = makeScooterWheel(pinkNeonMat);
    rearWheel.position.set(0, 0.22, -0.66);
    chassis.add(rearWheel);

    // Wide sculpted footboard deck with glowing neon side rails
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.095, 1.16)), deckMat);
    deck.position.set(0, 0.23, -0.02);
    deck.castShadow = true;
    deck.receiveShadow = true;
    chassis.add(deck);

    for (const sx of [-0.24, 0.24]) {
      const neonRail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.032, 0.045, 1.14)), cyanNeonMat);
      neonRail.position.set(sx, 0.21, -0.02);
      chassis.add(neonRail);
    }

    // Rear angled fender + LED brake bar
    const rearFender = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.26, 0.10, 0.34)), bodyDarkMat);
    rearFender.position.set(0, 0.40, -0.68);
    rearFender.rotation.x = 0.22;
    chassis.add(rearFender);
    const brakeBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.04)), pinkNeonMat);
    brakeBar.position.set(0, 0.39, -0.85);
    chassis.add(brakeBar);

    // Twin rear drift boost flame cones
    const boostFlames: THREE.Mesh[] = [];
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.065, 0.42, 10));
    flameGeo.rotateX(-Math.PI / 2);
    for (const sx of [-0.12, 0.12]) {
      const nozzle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 12)), bodyDarkMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(sx, 0.24, -0.66);
      chassis.add(nozzle);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(sx, 0.24, -0.94);
      flame.visible = false;
      chassis.add(flame);
      boostFlames.push(flame);
    }

    // Steerable front column + cyber shield + wide glowing handlebars
    const frontSteerPivot = new THREE.Group();
    frontSteerPivot.position.set(0, 0.26, 0.62);
    chassis.add(frontSteerPivot);

    const frontWheel = makeScooterWheel(cyanNeonMat);
    frontWheel.position.set(0, -0.04, 0.08);
    frontSteerPivot.add(frontWheel);

    const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.042, 0.052, 1.06, 12)), bodyDarkMat);
    stem.position.set(0, 0.52, -0.10);
    stem.rotation.x = -0.22;
    stem.castShadow = true;
    frontSteerPivot.add(stem);

    // Front cyber fairing shield + twin LED blade headlights
    const shield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.07)), deckMat);
    shield.position.set(0, 0.56, 0.02);
    shield.rotation.x = -0.24;
    frontSteerPivot.add(shield);

    const headLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.055, 0.04)), cyanNeonMat);
    headLed.position.set(0, 0.68, 0.05);
    frontSteerPivot.add(headLed);

    const bar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 12)), bodyDarkMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.02, -0.22);
    frontSteerPivot.add(bar);

    for (const sx of [-0.34, 0.34]) {
      const neonCap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)), pinkNeonMat);
      neonCap.rotation.z = Math.PI / 2;
      neonCap.position.set(sx, 1.02, -0.22);
      frontSteerPivot.add(neonCap);
    }

    // Soft neon underglow puddle projected right onto the street
    const glowTex = this.trackTex(createGroundGlowTexture('#22d3ee'));
    const groundGlow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.15, 1.85)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, 0.025, 0);
    root.add(groundGlow);

    return {
      root,
      chassis,
      wheels: [rearWheel, frontWheel],
      steerPivots: [frontSteerPivot],
      boostFlames,
      hoverRings: [],
      groundGlow,
    };
  }

  // =========================================================================
  // 3. CYBER HOVERBOARD (Level 20 Anti-Gravity Plasma Glider)
  // =========================================================================
  private buildHoverboard(): VehicleModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const boardTex = this.trackTex(createProceduralLiveryTexture('hoverboard'));
    const boardMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: boardTex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.45,
        clearcoat: 0.85,
      }),
    );
    this.customTargetMats.hoverboard = boardMat;

    const carbonMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f121a, roughness: 0.42, metalness: 0.65 }));
    const plasmaCyanMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2, roughness: 0.15 }),
    );
    const plasmaPurpleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd946ef, emissive: 0xa855f7, emissiveIntensity: 2.0, roughness: 0.15 }),
    );
    const flameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    // Sculpted beveled aerospace hoverboard deck (ExtrudeGeometry normalized to clean 0..1 UVs!)
    const boardShape = new THREE.Shape();
    boardShape.moveTo(0, 0.86);
    boardShape.bezierCurveTo(0.24, 0.82, 0.30, 0.42, 0.27, 0);
    boardShape.bezierCurveTo(0.29, -0.45, 0.22, -0.78, 0, -0.84);
    boardShape.bezierCurveTo(-0.22, -0.78, -0.29, -0.45, -0.27, 0);
    boardShape.bezierCurveTo(-0.30, 0.42, -0.24, 0.82, 0, 0.86);

    const boardGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(boardShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.022,
        bevelSegments: 3,
      }),
    );
    boardGeo.rotateX(Math.PI / 2);
    // Normalize top UVs cleanly to [0..1] so custom hoverboard artwork wraps edge-to-edge!
    const pos = boardGeo.attributes.position;
    const uv = boardGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, THREE.MathUtils.clamp(0.5 + pos.getX(i) / 0.64, 0, 1), THREE.MathUtils.clamp(0.5 + pos.getZ(i) / 1.78, 0, 1));
    }
    uv.needsUpdate = true;

    const deckMesh = new THREE.Mesh(boardGeo, boardMat);
    deckMesh.position.y = 0.06;
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    chassis.add(deckMesh);

    // Twin glowing side plasma rail fins
    for (const sx of [-0.285, 0.285]) {
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.026, 0.034, 1.12)), plasmaCyanMat);
      rail.position.set(sx, 0.03, 0);
      chassis.add(rail);
    }

    // Underside twin anti-gravity magnetic thruster rings + pulsing plasma cores
    const hoverRings: THREE.Mesh[] = [];
    for (const tz of [-0.44, 0.44]) {
      const housing = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.20, 0.16, 0.055, 22)), carbonMat);
      housing.position.set(0, -0.02, tz);
      chassis.add(housing);

      const glowRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.16, 0.024, 10, 24)), plasmaPurpleMat);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(0, -0.05, tz);
      chassis.add(glowRing);
      hoverRings.push(glowRing);

      const core = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.13, 18)), plasmaCyanMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, -0.048, tz);
      chassis.add(core);
    }

    // Twin rear vector plasma jet cones
    const boostFlames: THREE.Mesh[] = [];
    const jetGeo = this.trackGeo(new THREE.ConeGeometry(0.085, 0.62, 12));
    jetGeo.rotateX(-Math.PI / 2);
    for (const sx of [-0.14, 0.14]) {
      const jetPod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 12)), carbonMat);
      jetPod.rotation.x = Math.PI / 2;
      jetPod.position.set(sx, 0.02, -0.78);
      chassis.add(jetPod);

      const flame = new THREE.Mesh(jetGeo, flameMat);
      flame.position.set(sx, 0.02, -1.14);
      chassis.add(flame);
      boostFlames.push(flame);
    }

    // Holographic anti-gravity ground projection halo
    const glowTex = this.trackTex(createGroundGlowTexture('#a855f7'));
    const groundGlow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.35, 2.25)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, 0.03, 0);
    root.add(groundGlow);

    return {
      root,
      chassis,
      wheels: [],
      steerPivots: [],
      boostFlames,
      hoverRings,
      groundGlow,
    };
  }

  // =========================================================================
  // 4. MULTI-SKIN CAR GARAGE (SKYLINE R34 GT-R / MUSCLE GT 3 SKINS / APEX V12)
  // =========================================================================
  private buildSupercar(): VehicleModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const makeClearcoatPaint = (initialTex: THREE.CanvasTexture) =>
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          map: initialTex,
          color: 0xffffff,
          roughness: 0.16,
          metalness: 0.42,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        }),
      );

    const apexTopTex = this.getOrCreateCarLivery('apex_crimson', 'top');
    const apexPaintMat = makeClearcoatPaint(apexTopTex);
    this.customTargetMats.supercar = apexPaintMat;

    const skylineTopMat = makeClearcoatPaint(this.getOrCreateCarLivery('skyline_ff_silver_blue', 'top'));
    const skylineSideMat = makeClearcoatPaint(this.getOrCreateCarLivery('skyline_ff_silver_blue', 'side'));

    const muscleTopMat = makeClearcoatPaint(this.getOrCreateCarLivery('muscle_bumblebee_yellow', 'top'));
    const muscleSideMat = makeClearcoatPaint(this.getOrCreateCarLivery('muscle_bumblebee_yellow', 'side'));

    const carbonMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.45, metalness: 0.35 }));
    const grilleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.65, metalness: 0.3 }));
    const chromeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 }));
    const rimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.22, metalness: 0.88 }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.88, metalness: 0.05 }));
    const caliperMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.45 }));
    const whiteWingMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.16, metalness: 0.25, clearcoat: 0.95 }),
    );
    const cobaltBlueMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x1462e8, roughness: 0.18, metalness: 0.38, clearcoat: 0.95 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.46,
        clearcoat: 1.0,
      }),
    );
    const headLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.3, roughness: 0.12 }),
    );
    const skylineHeadLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xdbeafe, emissiveIntensity: 2.5, roughness: 0.1 }),
    );
    const muscleHaloMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3.1, roughness: 0.08 }),
    );
    const tailLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xef4444, emissiveIntensity: 2.4, roughness: 0.14 }),
    );
    const redTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.65, roughness: 0.25 }),
    );
    const flameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    // --- SHARED UNDERBODY, COCKPIT INTERIOR, STEERING WHEEL & EXHAUSTS ---
    const underbody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.04, 0.16, 4.32)), carbonMat);
    underbody.position.set(0, 0.24, 0);
    underbody.castShadow = true;
    underbody.receiveShadow = true;
    chassis.add(underbody);

    const cockpitTub = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.24, 0.12, 1.48)), carbonMat);
    cockpitTub.position.set(0, 0.34, -0.08);
    chassis.add(cockpitTub);

    const dash = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.34, 0.24, 0.32)), carbonMat);
    dash.position.set(0, 0.72, 0.50);
    chassis.add(dash);

    const dashScreen = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.04)), headLightMat);
    dashScreen.position.set(0, 0.77, 0.34);
    chassis.add(dashScreen);

    // Animated sports steering wheel (shared across all car skins)
    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0, 0.78, 0.24);
    steeringWheel.rotation.x = -0.35;
    const swRim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.16, 0.024, 8, 20)), carbonMat);
    steeringWheel.add(swRim);
    const swSpoke = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.035, 0.025)), chromeMat);
    steeringWheel.add(swSpoke);
    const swMark = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.035, 0.032)), tailLightMat);
    swMark.position.y = 0.16;
    steeringWheel.add(swMark);
    chassis.add(steeringWheel);

    // =======================================================================
    // SHELL A: SAKURA APEX V12 (Original Widebody Open-Top Hypercar)
    // =======================================================================
    const apexShell = new THREE.Group();
    apexShell.name = 'CarShell_Apex';
    chassis.add(apexShell);

    const apexSeat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.58, 0.64, 0.12)), carbonMat);
    apexSeat.position.set(0, 0.68, -0.58);
    apexSeat.rotation.x = -0.18;
    apexShell.add(apexSeat);

    const frontHood = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.94, 0.36, 1.56)), apexPaintMat);
    frontHood.position.set(0, 0.50, 1.24);
    frontHood.rotation.x = 0.12;
    frontHood.castShadow = true;
    frontHood.receiveShadow = true;
    apexShell.add(frontHood);

    const noseCap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.92, 0.22, 0.36)), apexPaintMat);
    noseCap.position.set(0, 0.38, 2.02);
    noseCap.rotation.x = 0.22;
    apexShell.add(noseCap);

    for (const sx of [-0.79, 0.79]) {
      const door = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.48, 1.64)), apexPaintMat);
      door.position.set(sx, 0.56, -0.05);
      door.castShadow = true;
      door.receiveShadow = true;
      apexShell.add(door);

      const scoop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.72)), carbonMat);
      scoop.position.set(sx + Math.sign(sx) * 0.19, 0.52, -0.45);
      apexShell.add(scoop);

      const neonSill = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.04, 2.1)), headLightMat);
      neonSill.position.set(sx + Math.sign(sx) * 0.22, 0.18, 0.02);
      apexShell.add(neonSill);
    }

    const rearDeck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.00, 0.56, 1.38)), apexPaintMat);
    rearDeck.position.set(0, 0.62, -1.42);
    rearDeck.castShadow = true;
    rearDeck.receiveShadow = true;
    apexShell.add(rearDeck);

    const engineBay = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 0.08, 0.96)), carbonMat);
    engineBay.position.set(0, 0.90, -1.36);
    apexShell.add(engineBay);
    for (let i = 0; i < 4; i++) {
      const louver = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.84, 0.04, 0.14)), glassMat);
      louver.position.set(0, 0.94, -1.04 - i * 0.22);
      louver.rotation.x = 0.22;
      apexShell.add(louver);
    }

    const apexWindshield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.52, 0.06, 0.78)), glassMat);
    apexWindshield.position.set(0, 0.96, 0.54);
    apexWindshield.rotation.x = -0.62;
    apexShell.add(apexWindshield);

    for (const sx of [-0.75, 0.75]) {
      const pillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.075, 0.075, 0.80)), carbonMat);
      pillar.position.set(sx, 0.96, 0.54);
      pillar.rotation.x = -0.62;
      apexShell.add(pillar);

      const hoop = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.18, 0.036, 8, 16, Math.PI)), chromeMat);
      hoop.position.set(sx * 0.45, 0.92, -0.74);
      apexShell.add(hoop);
    }

    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.44, 0.07, 0.14)), headLightMat);
      hl.position.set(sx, 0.52, 2.02);
      hl.rotation.y = -Math.sign(sx) * 0.18;
      apexShell.add(hl);
    }
    const tailBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.84, 0.09, 0.08)), tailLightMat);
    tailBar.position.set(0, 0.74, -2.11);
    apexShell.add(tailBar);

    const wingBlade = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.06, 0.06, 0.38)), carbonMat);
    wingBlade.position.set(0, 1.24, -1.96);
    wingBlade.rotation.x = 0.12;
    wingBlade.castShadow = true;
    apexShell.add(wingBlade);
    for (const sx of [-1.02, 1.02]) {
      const endplate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.26, 0.44)), apexPaintMat);
      endplate.position.set(sx, 1.22, -1.96);
      apexShell.add(endplate);
    }
    for (const sx of [-0.46, 0.46]) {
      const strut = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 0.38, 0.20)), carbonMat);
      strut.position.set(sx, 1.04, -1.92);
      strut.rotation.x = -0.18;
      apexShell.add(strut);
    }

    // =======================================================================
    // SHELL B: NISSAN SKYLINE R34 GT-R (F&F Silver & Cobalt Blue Stripes)
    // =======================================================================
    const skylineShell = new THREE.Group();
    skylineShell.name = 'CarShell_SkylineR34';
    chassis.add(skylineShell);

    // Cobalt-blue racing bucket seat inside open cockpit (visible just like F&F R34!)
    const r34Seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.60, 0.68, 0.14)), cobaltBlueMat);
    r34Seat.position.set(0, 0.70, -0.56);
    r34Seat.rotation.x = -0.16;
    skylineShell.add(r34Seat);

    // Sculpted R34 flat aggressive hood with twin cobalt-blue stripes
    const r34Hood = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.94, 0.42, 1.56)), skylineTopMat);
    r34Hood.position.set(0, 0.56, 1.28);
    r34Hood.rotation.x = 0.06;
    r34Hood.castShadow = true;
    r34Hood.receiveShadow = true;
    skylineShell.add(r34Hood);

    // R34 C-West aggressive front bumper lip & recessed grille
    const r34Bumper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.00, 0.24, 0.36)), skylineTopMat);
    r34Bumper.position.set(0, 0.32, 2.04);
    skylineShell.add(r34Bumper);

    const r34UpperGrille = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.14, 0.08)), grilleMat);
    r34UpperGrille.position.set(0, 0.62, 2.08);
    skylineShell.add(r34UpperGrille);

    // Exposed silver finned turbo intercooler in lower front bumper
    const intercoolerBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.24, 0.10)), chromeMat);
    intercoolerBox.position.set(0, 0.36, 2.15);
    skylineShell.add(intercoolerBox);
    for (let fin = 0; fin < 4; fin++) {
      const finBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 0.018, 0.11)), grilleMat);
      finBar.position.set(0, 0.29 + fin * 0.052, 2.16);
      skylineShell.add(finBar);
    }

    // Iconic angular R34 dual-housing headlights + lower fog lamps
    for (const sx of [-0.68, 0.68]) {
      const hlBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.12)), grilleMat);
      hlBox.position.set(sx, 0.64, 2.05);
      skylineShell.add(hlBox);
      const hlLens = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.09, 0.08)), skylineHeadLightMat);
      hlLens.position.set(sx, 0.64, 2.09);
      skylineShell.add(hlLens);
      const fog = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.07, 0.06)), skylineHeadLightMat);
      fog.position.set(sx * 1.06, 0.44, 2.16);
      skylineShell.add(fog);
    }

    // Flared JDM side doors & fenders with jagged blue F&F side stripes
    for (const sx of [-0.82, 0.82]) {
      const sideBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 0.56, 1.76)), skylineSideMat);
      sideBody.position.set(sx, 0.58, -0.02);
      sideBody.castShadow = true;
      sideBody.receiveShadow = true;
      skylineShell.add(sideBody);

      // Wide side skirt rocker extension
      const skirt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, 2.38)), cobaltBlueMat);
      skirt.position.set(sx + Math.sign(sx) * 0.17, 0.22, 0.0);
      skylineShell.add(skirt);

      // Wing mirrors
      const mirror = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.12)), skylineTopMat);
      mirror.position.set(sx + Math.sign(sx) * 0.24, 0.90, 0.48);
      skylineShell.add(mirror);
    }

    // Boxy R34 trunk deck & rear quarter haunches
    const r34Rear = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.98, 0.62, 1.38)), skylineTopMat);
    r34Rear.position.set(0, 0.64, -1.46);
    r34Rear.castShadow = true;
    r34Rear.receiveShadow = true;
    skylineShell.add(r34Rear);

    // Sloped R34 windshield + roll-cage rear pillars
    const r34Windshield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.56, 0.06, 0.84)), glassMat);
    r34Windshield.position.set(0, 1.02, 0.50);
    r34Windshield.rotation.x = -0.58;
    skylineShell.add(r34Windshield);
    for (const sx of [-0.78, 0.78]) {
      const aPillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.86)), skylineTopMat);
      aPillar.position.set(sx, 1.02, 0.50);
      aPillar.rotation.x = -0.58;
      skylineShell.add(aPillar);

      const cPillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.10, 0.46, 0.16)), skylineTopMat);
      cPillar.position.set(sx, 1.08, -0.82);
      cPillar.rotation.x = 0.42;
      skylineShell.add(cPillar);
    }

    // Iconic tall WHITE GT Wing with COBALT-BLUE Endplates (exact match to Photo 1!)
    const r34WingBlade = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.14, 0.075, 0.42)), whiteWingMat);
    r34WingBlade.position.set(0, 1.44, -1.94);
    r34WingBlade.rotation.x = 0.10;
    r34WingBlade.castShadow = true;
    skylineShell.add(r34WingBlade);
    for (const sx of [-1.07, 1.07]) {
      const endplate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.055, 0.30, 0.48)), cobaltBlueMat);
      endplate.position.set(sx, 1.43, -1.94);
      skylineShell.add(endplate);
    }
    for (const sx of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.055, 0.50, 0.18)), carbonMat);
      strut.position.set(sx, 1.18, -1.90);
      strut.rotation.x = -0.14;
      skylineShell.add(strut);
    }

    // Iconic Skyline R34 Quad Circular Red Taillights!
    const r34RearPanel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.88, 0.24, 0.08)), grilleMat);
    r34RearPanel.position.set(0, 0.72, -2.14);
    skylineShell.add(r34RearPanel);
    for (const sx of [-0.68, -0.44, 0.44, 0.68]) {
      const isOuter = Math.abs(sx) > 0.55;
      const tailRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(isOuter ? 0.085 : 0.068, 0.022, 8, 16)),
        tailLightMat,
      );
      tailRing.position.set(sx, 0.72, -2.18);
      skylineShell.add(tailRing);
    }

    // =======================================================================
    // SHELL C: MUSCLE GT COUPE (3 Skins: Bumblebee Yellow / White Red SRT / Acid-Lime)
    // =======================================================================
    const muscleShell = new THREE.Group();
    muscleShell.name = 'CarShell_MuscleGT';
    chassis.add(muscleShell);

    const muscleSeat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.60, 0.66, 0.14)), carbonMat);
    muscleSeat.position.set(0, 0.69, -0.56);
    muscleSeat.rotation.x = -0.16;
    muscleShell.add(muscleSeat);

    // Long muscular sculpted hood (higher stance & longer nose than Apex)
    const muscleHood = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.98, 0.46, 1.66)), muscleTopMat);
    muscleHood.position.set(0, 0.58, 1.30);
    muscleHood.rotation.x = 0.04;
    muscleHood.castShadow = true;
    muscleHood.receiveShadow = true;
    muscleShell.add(muscleHood);

    // Raised SRT Ram-Air center hood scoop with dark intake opening
    const hoodScoop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.11, 0.62)), muscleTopMat);
    hoodScoop.position.set(0, 0.83, 1.36);
    muscleShell.add(hoodScoop);
    const hoodIntake = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.075, 0.08)), grilleMat);
    hoodIntake.position.set(0, 0.83, 1.66);
    muscleShell.add(hoodIntake);

    // Wide recessed black muscle front grille fascia
    const muscleGrille = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.86, 0.24, 0.12)), grilleMat);
    muscleGrille.position.set(0, 0.60, 2.11);
    muscleShell.add(muscleGrille);

    // Quad glowing circular HALO headlights (White on Bumblebee, Amber on White SRT, Green on Acid-Lime!)
    for (const sx of [-0.74, -0.52, 0.52, 0.74]) {
      const halo = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.082, 0.019, 8, 18)),
        muscleHaloMat,
      );
      halo.position.set(sx, 0.60, 2.18);
      muscleShell.add(halo);
    }

    // Lower front bumper + aggressive carbon front lip splitter
    const muscleBumper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.00, 0.22, 0.34)), muscleTopMat);
    muscleBumper.position.set(0, 0.35, 2.04);
    muscleShell.add(muscleBumper);

    const lowerAirDam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.32, 0.14, 0.08)), grilleMat);
    lowerAirDam.position.set(0, 0.31, 2.19);
    muscleShell.add(lowerAirDam);

    const muscleSplitter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.12, 0.05, 0.44)), carbonMat);
    muscleSplitter.position.set(0, 0.20, 2.16);
    muscleShell.add(muscleSplitter);

    // Optional Crimson red splitter edge trim (shown on White Red SRT skin!)
    const muscleSplitterAccent = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.14, 0.025, 0.06)),
      redTrimMat,
    );
    muscleSplitterAccent.position.set(0, 0.20, 2.38);
    muscleShell.add(muscleSplitterAccent);

    // Twin chrome front splitter support strut rods (shown on White Red SRT & Acid-Lime SRT!)
    const muscleSplitterStruts = new THREE.Group();
    for (const sx of [-0.42, 0.42]) {
      const rod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8)), chromeMat);
      rod.position.set(sx, 0.30, 2.24);
      rod.rotation.x = 0.28;
      muscleSplitterStruts.add(rod);
    }
    muscleShell.add(muscleSplitterStruts);

    // Broad muscular doors, haunches & wing mirrors
    for (const sx of [-0.82, 0.82]) {
      const sideDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 0.58, 1.78)), muscleSideMat);
      sideDoor.position.set(sx, 0.60, -0.02);
      sideDoor.castShadow = true;
      sideDoor.receiveShadow = true;
      muscleShell.add(sideDoor);

      const mirror = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.12)), muscleTopMat);
      mirror.position.set(sx + Math.sign(sx) * 0.24, 0.92, 0.46);
      muscleShell.add(mirror);
    }

    // Wide fastback muscle rear trunk & matte-black SRT decklid spoiler lip
    const muscleRear = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.02, 0.66, 1.42)), muscleTopMat);
    muscleRear.position.set(0, 0.66, -1.46);
    muscleRear.castShadow = true;
    muscleRear.receiveShadow = true;
    muscleShell.add(muscleRear);

    const muscleSpoiler = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.94, 0.08, 0.24)), carbonMat);
    muscleSpoiler.position.set(0, 1.03, -2.06);
    muscleSpoiler.rotation.x = 0.22;
    muscleShell.add(muscleSpoiler);

    // Muscle coupe sloped windshield & strong fastback C-pillars
    const muscleWindshield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.58, 0.06, 0.82)), glassMat);
    muscleWindshield.position.set(0, 1.04, 0.48);
    muscleWindshield.rotation.x = -0.58;
    muscleShell.add(muscleWindshield);
    for (const sx of [-0.79, 0.79]) {
      const aPillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.84)), muscleTopMat);
      aPillar.position.set(sx, 1.04, 0.48);
      aPillar.rotation.x = -0.58;
      muscleShell.add(aPillar);

      const cPillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.24)), muscleTopMat);
      cPillar.position.set(sx, 1.10, -0.86);
      cPillar.rotation.x = 0.46;
      muscleShell.add(cPillar);
    }

    // Classic wide Dodge/Muscle dual crimson rectangular LED taillights
    const muscleRearPanel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.92, 0.24, 0.08)), grilleMat);
    muscleRearPanel.position.set(0, 0.74, -2.16);
    muscleShell.add(muscleRearPanel);
    for (const sx of [-0.52, 0.52]) {
      const tl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.12, 0.06)), tailLightMat);
      tl.position.set(sx, 0.74, -2.20);
      muscleShell.add(tl);
    }

    // Twin titanium rear exhaust pipes + dynamic nitro boost flame cones (shared)
    const boostFlames: THREE.Mesh[] = [];
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.86, 12));
    flameGeo.rotateX(-Math.PI / 2);
    for (const sx of [-0.46, 0.46]) {
      const pipe = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.072, 0.082, 0.22, 14)), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx, 0.30, -2.18);
      chassis.add(pipe);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(sx, 0.30, -2.66);
      flame.visible = false;
      chassis.add(flame);
      boostFlames.push(flame);
    }

    // 4 Wide Deep-Dish Sports Wheels (front pair steerable, all 4 spinning!)
    const wheels: THREE.Object3D[] = [];
    const steerPivots: THREE.Object3D[] = [];
    const makeCarWheel = () => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.30, 24)), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const outerLip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.31, 18)), chromeMat);
      outerLip.rotation.z = Math.PI / 2;
      wg.add(outerLip);
      const rim = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.318, 16)), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);
      const spokeGeo = this.trackGeo(new THREE.BoxGeometry(0.328, 0.44, 0.052));
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.rotation.x = (i / 5) * Math.PI;
        wg.add(sp);
      }
      const caliper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.18, 0.10)), caliperMat);
      caliper.position.set(0, 0.08, -0.14);
      wg.add(caliper);
      return wg;
    };

    const wheelCoords: Array<{ x: number; z: number; front: boolean }> = [
      { x: -0.97, z: 1.30, front: true },
      { x: 0.97, z: 1.30, front: true },
      { x: -0.99, z: -1.26, front: false },
      { x: 0.99, z: -1.26, front: false },
    ];
    for (const wc of wheelCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, 0.38, wc.z);
      const wheel = makeCarWheel();
      pivot.add(wheel);
      chassis.add(pivot);
      wheels.push(wheel);
      if (wc.front) steerPivots.push(pivot);
    }

    // Wide neon street underglow puddle beneath the car (dynamically recolored per skin)
    const glowTex = this.getOrCreateCarGlow('#2563eb');
    const groundGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const groundGlow = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2.75, 4.9)), groundGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, 0.025, 0);
    root.add(groundGlow);

    this.carSkinHandles = {
      shells: {
        apex: apexShell,
        skyline_r34: skylineShell,
        muscle_gt: muscleShell,
      },
      topPaintMats: {
        apex: apexPaintMat,
        skyline_r34: skylineTopMat,
        muscle_gt: muscleTopMat,
      },
      sidePaintMats: {
        apex: apexPaintMat,
        skyline_r34: skylineSideMat,
        muscle_gt: muscleSideMat,
      },
      rimMat,
      caliperMat,
      muscleHaloMat,
      muscleSplitterStruts,
      muscleSplitterAccent,
      groundGlowMat,
    };

    return {
      root,
      chassis,
      wheels,
      steerPivots,
      steeringWheel,
      boostFlames,
      hoverRings: [],
      groundGlow,
    };
  }

  private getOrCreateCarLivery(skinId: CarSkinId, variant: 'top' | 'side'): THREE.CanvasTexture {
    const key = `${skinId}_${variant}`;
    const existing = this.carLiveryCache.get(key);
    if (existing) return existing;
    const tex = this.trackTex(createCarSkinLiveryTexture(skinId, variant));
    this.carLiveryCache.set(key, tex);
    return tex;
  }

  private getOrCreateCarGlow(hexColor: string): THREE.CanvasTexture {
    const existing = this.carGlowCache.get(hexColor);
    if (existing) return existing;
    const tex = this.trackTex(createGroundGlowTexture(hexColor));
    this.carGlowCache.set(hexColor, tex);
    return tex;
  }

  public setCarSkin(skinId: CarSkinId): void {
    const spec = CAR_SKINS[skinId] ?? CAR_SKINS.skyline_ff_silver_blue;
    this.activeCarSkin = spec.id;
    const handles = this.carSkinHandles;
    if (!handles) return;

    // Show only the selected car family's 3D composite shell
    (Object.keys(handles.shells) as CarModelFamily[]).forEach((fam) => {
      handles.shells[fam].visible = fam === spec.family;
    });

    // Apply matching top & side clearcoat livery textures
    const topTex = this.getOrCreateCarLivery(spec.id, 'top');
    const sideTex = this.getOrCreateCarLivery(spec.id, 'side');
    const topMat = handles.topPaintMats[spec.family];
    const sideMat = handles.sidePaintMats[spec.family];
    if (topMat.map !== topTex) {
      topMat.map = topTex;
      topMat.needsUpdate = true;
    }
    if (sideMat.map !== sideTex) {
      sideMat.map = sideTex;
      sideMat.needsUpdate = true;
    }

    // Update wheel rims, brake calipers, halo headlight glow, splitter struts & underglow
    handles.rimMat.color.set(spec.rimHex);
    handles.caliperMat.color.set(spec.caliperHex);
    handles.muscleHaloMat.color.set(spec.headlightHex);
    handles.muscleHaloMat.emissive.set(spec.headlightHex);
    handles.muscleSplitterStruts.visible = spec.hasSplitterStruts;
    handles.muscleSplitterAccent.visible = spec.id === 'muscle_srt_white_red';
    handles.groundGlowMat.map = this.getOrCreateCarGlow(spec.underglowHex);
    handles.groundGlowMat.needsUpdate = true;
  }

  public getCarSkin(): CarSkinId {
    return this.activeCarSkin;
  }

  public setActiveVehicle(id: SakuraVehicleId | null): void {
    this.activeId = id;
    (Object.keys(this.models) as SakuraVehicleId[]).forEach((k) => {
      this.models[k].root.visible = k === id;
    });
    if (!id) {
      this.smoothSteer = 0;
      this.smoothRoll = 0;
      this.smoothPitch = 0;
    }
  }

  public getActiveVehicle(): SakuraVehicleId | null {
    return this.activeId;
  }

  /**
   * Updates vehicle transform, spinning wheels, steering forks/wheels, hoverboard levitation,
   * drift banking lean, and nitro boost flames, and returns the exact synced Roblox R15 rider pose.
   */
  public update(
    dt: number,
    worldPos: THREE.Vector3,
    bodyYaw: number,
    horizSpeed: number,
    steerInput: number, // -1 (right) .. +1 (left)
    boosting: boolean,
  ): VehicleRiderPoseResult | null {
    if (!this.activeId) return null;
    const id = this.activeId;
    const m = this.models[id];

    this.group.position.copy(worldPos);
    this.group.rotation.y = bodyYaw;

    const speedNorm = Math.min(1, horizSpeed / 30);
    this.smoothSteer = THREE.MathUtils.damp(this.smoothSteer, THREE.MathUtils.clamp(steerInput, -1, 1), 12, dt);

    // Wheel spin & bicycle pedal crank rotation
    const wheelRadius = id === 'scooter' ? 0.22 : 0.37;
    this.wheelSpinRad += (horizSpeed / wheelRadius) * dt;
    for (const w of m.wheels) {
      w.rotation.x = this.wheelSpinRad;
    }
    for (const sp of m.steerPivots) {
      sp.rotation.y = this.smoothSteer * (id === 'supercar' ? 0.42 : 0.36);
    }
    if (m.steeringWheel) {
      m.steeringWheel.rotation.z = -this.smoothSteer * 0.95;
    }
    if (m.crankPivot) {
      this.crankRad += (horizSpeed * 1.45 + 0.35) * dt;
      m.crankPivot.rotation.x = this.crankRad;
    }

    // Dynamic chassis lean / hover bob / boost pitch
    this.hoverPhase += dt * (boosting ? 6.5 : 4.2);
    const hoverLift = id === 'hoverboard' ? 0.34 + Math.sin(this.hoverPhase) * 0.055 : 0;
    const targetRoll =
      id === 'supercar'
        ? -this.smoothSteer * 0.045 * speedNorm
        : id === 'hoverboard'
          ? -this.smoothSteer * 0.26 * (0.35 + speedNorm * 0.65)
          : -this.smoothSteer * 0.18 * speedNorm;
    const targetPitch = boosting ? -0.055 : horizSpeed > 2 ? -0.02 * speedNorm : 0;

    this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, targetRoll, 10, dt);
    this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, targetPitch, 10, dt);

    m.chassis.position.y = hoverLift;
    m.chassis.rotation.z = this.smoothRoll;
    m.chassis.rotation.x = this.smoothPitch;

    // Pulse hoverboard thruster rings & ground glow
    for (let i = 0; i < m.hoverRings.length; i++) {
      const pulse = 0.92 + Math.sin(this.hoverPhase * 1.8 + i * 1.5) * 0.12 + (boosting ? 0.18 : 0);
      m.hoverRings[i].scale.setScalar(pulse);
    }
    if (m.groundGlow) {
      const glowScale = 0.94 + Math.sin(this.hoverPhase * 1.4) * 0.06 + (boosting ? 0.16 : 0);
      m.groundGlow.scale.set(glowScale, glowScale, 1);
    }

    // Speed/boost reactive nitro flame cones
    for (const flame of m.boostFlames) {
      const showFlame = id === 'hoverboard' ? horizSpeed > 1.5 || boosting : boosting || horizSpeed > 24;
      flame.visible = showFlame;
      if (showFlame) {
        const flicker = 0.85 + Math.sin(this.hoverPhase * 9.0) * 0.22;
        const lenScale = (boosting ? 1.55 : 0.72 + speedNorm * 0.5) * flicker;
        flame.scale.set(boosting ? 1.2 : 0.9, boosting ? 1.2 : 0.9, lenScale);
      }
    }

    // Build zero-GC synchronized Roblox R15 rider pose (no per-frame Object.keys allocation)
    const p = this.poseScratch;
    p.pelvis.x = 0; p.pelvis.y = 0; p.pelvis.z = 0;
    p.waist.x = 0; p.waist.y = 0; p.waist.z = 0;
    p.neck.x = 0; p.neck.y = 0; p.neck.z = 0;
    p.head.x = 0; p.head.y = 0; p.head.z = 0;
    p.leftShoulder.x = 0; p.leftShoulder.y = 0; p.leftShoulder.z = 0;
    p.leftElbow.x = 0; p.leftElbow.y = 0; p.leftElbow.z = 0;
    p.leftWrist.x = 0; p.leftWrist.y = 0; p.leftWrist.z = 0;
    p.rightShoulder.x = 0; p.rightShoulder.y = 0; p.rightShoulder.z = 0;
    p.rightElbow.x = 0; p.rightElbow.y = 0; p.rightElbow.z = 0;
    p.rightWrist.x = 0; p.rightWrist.y = 0; p.rightWrist.z = 0;
    p.leftHip.x = 0; p.leftHip.y = 0; p.leftHip.z = 0;
    p.leftKnee.x = 0; p.leftKnee.y = 0; p.leftKnee.z = 0;
    p.leftAnkle.x = 0; p.leftAnkle.y = 0; p.leftAnkle.z = 0;
    p.rightHip.x = 0; p.rightHip.y = 0; p.rightHip.z = 0;
    p.rightKnee.x = 0; p.rightKnee.y = 0; p.rightKnee.z = 0;
    p.rightAnkle.x = 0; p.rightAnkle.y = 0; p.rightAnkle.z = 0;

    if (id === 'cycle') {
      const ped = this.crankRad;
      const lean = this.smoothSteer * 12;
      p.waist.x = 18;
      p.waist.z = -lean * 0.4;
      p.head.x = -12;
      p.head.y = this.smoothSteer * 14;
      p.leftShoulder.x = -54;
      p.leftShoulder.y = -8;
      p.leftElbow.x = -18;
      p.rightShoulder.x = -54;
      p.rightShoulder.y = 8;
      p.rightElbow.x = -18;
      // Alternating pedaling legs synced directly to crankset
      p.leftHip.x = -46 - Math.sin(ped) * 28;
      p.leftKnee.x = 54 + Math.cos(ped) * 26;
      p.rightHip.x = -46 + Math.sin(ped) * 28;
      p.rightKnee.x = 54 - Math.cos(ped) * 26;
      return {
        pose: p,
        rootOffsetY: 0,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0,
        worldOffsetY: 0.14,
        worldOffsetForward: -0.18,
      };
    }

    if (id === 'scooter') {
      const lean = this.smoothSteer * 14;
      p.waist.x = 12 + (boosting ? 8 : 0);
      p.waist.z = -lean * 0.55;
      p.head.x = -8;
      p.head.y = this.smoothSteer * 16;
      p.leftShoulder.x = -58;
      p.leftShoulder.z = 8;
      p.leftElbow.x = -24;
      p.rightShoulder.x = -58;
      p.rightShoulder.z = -8;
      p.rightElbow.x = -24;
      // Athletic staggered drift-scooter stance on footboard
      p.leftHip.x = -16;
      p.leftKnee.x = 24;
      p.rightHip.x = 10;
      p.rightKnee.x = 18;
      return {
        pose: p,
        rootOffsetY: 0,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0,
        worldOffsetY: 0.26,
        worldOffsetForward: -0.06,
      };
    }

    if (id === 'hoverboard') {
      const carve = this.smoothSteer * 20;
      p.waist.x = 10;
      p.waist.y = -28;
      p.waist.z = -carve * 0.6;
      p.head.y = 32 + this.smoothSteer * 14;
      p.head.x = -6;
      // Wide surfing balance arms
      p.leftShoulder.z = 48 + carve * 0.4;
      p.leftShoulder.x = -14;
      p.leftElbow.x = -18;
      p.rightShoulder.z = -48 + carve * 0.4;
      p.rightShoulder.x = 12;
      p.rightElbow.x = -18;
      // Wide crouched snowboard carve stance
      p.leftHip.z = 16;
      p.leftHip.x = -20;
      p.leftKnee.x = 34;
      p.rightHip.z = -16;
      p.rightHip.x = -20;
      p.rightKnee.x = 34;
      return {
        pose: p,
        rootOffsetY: -0.18,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0.58, // Stylish sideways board carve angle!
        worldOffsetY: hoverLift + 0.09,
        worldOffsetForward: 0,
      };
    }

    // Supercar seated driver pose gripping the steering wheel inside open-top cockpit!
    p.waist.x = -10;
    p.head.x = 6;
    p.head.y = this.smoothSteer * 18;
    p.leftShoulder.x = -72;
    p.leftShoulder.y = -12;
    p.leftElbow.x = -28 + this.smoothSteer * 12;
    p.rightShoulder.x = -72;
    p.rightShoulder.y = 12;
    p.rightElbow.x = -28 - this.smoothSteer * 12;
    // Legs seated forward inside the cockpit footwell
    p.leftHip.x = -82;
    p.leftKnee.x = 26;
    p.rightHip.x = -82;
    p.rightKnee.x = 26;
    return {
      pose: p,
      rootOffsetY: -0.82,
      rootOffsetX: 0,
      rootOffsetZ: 0,
      rootPitchX: 0,
      rootYawY: 0,
      worldOffsetY: 0.26,
      worldOffsetForward: -0.22,
    };
  }

  public dispose(): void {
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const t of this.ownedTexs) t.dispose();
  }
}
