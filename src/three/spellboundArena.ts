import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RobloxCharacterRig } from './robloxRig';
import { DEFAULT_OUTFITS } from './robloxClothing';
import { evaluateAnimationFrame } from './animations';
import { createZeroPose, type AccessoriesState } from '../types/rig';
import {
  type ActiveProjectileState,
  type DuelistRuntimeState,
  type MagicClassId,
  type SpellboundArenaId,
  type SpellboundMatchSnapshot,
} from '../types/spellbound';

export type SpellboundCameraView = 'fpp' | 'tpp';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(renderer);
  } catch {
    return false;
  }
}

/**
 * Deterministic terrain elevation for the Ancient Fantasy Era Forgotten Grasslands:
 * - Flat natural meadow clearing in the center (r < 19) for fair, grounded 1v1 magic duels
 * - Gentle rolling small hills around the clearing (r = 19..82)
 * - Tall natural mountain ranges encircling the entire open horizon (r = 82..135)
 */
function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= 30) return 0;

  // Smooth transition out of central clearing
  const clearingBlend = THREE.MathUtils.smoothstep(r, 30, 48);

  // Small natural hills across the vast open grassland
  const hills =
    (Math.sin(x * 0.055 + 0.4) * Math.cos(z * 0.048 - 0.3) * 2.8 +
      Math.sin(x * 0.11 - z * 0.08) * 1.15 +
      1.6) *
    clearingBlend;

  // Surrounding distant mountain ring on the open horizon
  let mountains = 0;
  if (r > 72) {
    const mBlend = THREE.MathUtils.smoothstep(r, 72, 126);
    const angle = Math.atan2(z, x);
    const ridge =
      0.55 +
      0.26 * Math.sin(angle * 7.0 + 0.6) +
      0.18 * Math.cos(angle * 13.0 - 1.1) +
      0.12 * Math.sin(angle * 23.0 + 2.0);
    mountains = mBlend * mBlend * 34.0 * Math.max(0.35, ridge);
  }

  return Math.max(0, hills + mountains);
}

function createLushGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base sunlit emerald-meadow green
  ctx.fillStyle = '#4c863c';
  ctx.fillRect(0, 0, size, size);

  // Organic mottled meadow patches
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 34;
    const tone = rand();
    ctx.fillStyle =
      tone < 0.35
        ? 'rgba(94, 152, 62, 0.28)'
        : tone < 0.7
          ? 'rgba(56, 108, 44, 0.28)'
          : 'rgba(128, 166, 74, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine painted grass blades
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 9;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(132, 186, 78, 0.35)' : 'rgba(42, 86, 36, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y - len);
    ctx.stroke();
  }

  // Tiny wild meadow flowers
  for (let i = 0; i < 85; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(x, y, 2.2, 2.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createAncientStoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7e8380';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Weathering, cracks & moss patches
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 22;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.35
        ? 'rgba(84, 114, 62, 0.32)' // ancient moss
        : pick < 0.7
          ? 'rgba(92, 96, 94, 0.35)'
          : 'rgba(155, 160, 152, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved horizontal stone block seams
  ctx.strokeStyle = 'rgba(42, 46, 44, 0.42)';
  ctx.lineWidth = 2;
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDaylightSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#2c6fb8') },
      uMidSky: { value: new THREE.Color('#6ca8db') },
      uHorizon: { value: new THREE.Color('#c8e1ee') },
      uSunGlow: { value: new THREE.Color('#fff1c7') },
      uSunDir: { value: new THREE.Vector3(0.48, 0.34, -0.81).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.88, h));
        float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
        col += uSunGlow * pow(sunDot, 18.0) * 0.42;
        col += vec3(1.0, 0.98, 0.9) * pow(sunDot, 220.0) * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

interface HouseColors {
  scarfPrimary: string;
  scarfSecondary: string;
  liningHex: string;
  glowHex: string;
}

function getHousePalette(classId: MagicClassId): HouseColors {
  switch (classId) {
    case 'pyromancer':
      // Gryffindor-inspired Crimson & Gold
      return { scarfPrimary: '#8b161e', scarfSecondary: '#eab308', liningHex: '#7c1219', glowHex: '#ff6b1a' };
    case 'cryomancer':
      // Ravenclaw-inspired Sapphire & Bronze/Ice
      return { scarfPrimary: '#163b72', scarfSecondary: '#93c5fd', liningHex: '#13305e', glowHex: '#38bdf8' };
    case 'guardian':
      // Slytherin-inspired Emerald & Silver
      return { scarfPrimary: '#13523a', scarfSecondary: '#cbd5e1', liningHex: '#0f422e', glowHex: '#34d399' };
    case 'arcane_mage':
      // Hufflepuff-inspired Gold & Obsidian
      return { scarfPrimary: '#ca8a04', scarfSecondary: '#1f2937', liningHex: '#92400e', glowHex: '#fbbf24' };
    case 'shadow_mage':
      return { scarfPrimary: '#4c1d95', scarfSecondary: '#e879f9', liningHex: '#3b0764', glowHex: '#a855f7' };
    case 'stormcaller':
      return { scarfPrimary: '#1d4ed8', scarfSecondary: '#fde047', liningHex: '#1e3a8a', glowHex: '#38bdf8' };
  }
}

interface HogwartsWizardRig {
  root: THREE.Group;
  r15: RobloxCharacterRig;
  wandTip: THREE.Object3D;
  wandGlowMat: THREE.MeshStandardMaterial;
  shieldGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.MeshStandardMaterial;
  silenceRing: THREE.Mesh;
  calloutSprite: THREE.Sprite;
  calloutCanvas: HTMLCanvasElement;
  calloutTex: THREE.CanvasTexture;
  lastCalloutWord: string;
  calloutTimer: number;
  baseZ: number;
  facingY: number;
  currentClassId: MagicClassId;
  prevPosX: number;
  prevPosZ: number;
  walkCycle: number;
}

const ZERO_POSE = createZeroPose();

/**
 * Builds our actual Sakura Village R15 Roblox Character (`RobloxCharacterRig`)
 * wearing the built-in Harry Potter / Hogwarts Gryffindor uniform (`hogwarts-wizard`
 * from `DEFAULT_OUTFITS`) with round wizard glasses, striped Gryffindor scarf,
 * black flowing Hogwarts cape, and a carved glowing Elder Wand held in the right hand!
 */
function buildHogwartsWizardRig(
  role: 'player' | 'enemy',
  classId: MagicClassId,
  maxAnisotropy: number,
): HogwartsWizardRig {
  const house = getHousePalette(classId);
  const root = new THREE.Group();
  // Stand far apart across the vast open grassland (36 world units separation!)
  const baseZ = role === 'player' ? 18.0 : -18.0;
  const facingY = role === 'player' ? Math.PI : 0;
  root.position.set(0, 0, baseZ);
  root.rotation.y = facingY;

  // Soft grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0b160a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Actual Sakura Village R15 Roblox Character Rig wearing the built-in Harry Potter outfit!
  const r15 = new RobloxCharacterRig();
  r15.root.scale.setScalar(0.58);
  root.add(r15.root);

  const hpOutfit =
    DEFAULT_OUTFITS.find((o) => o.id === 'hogwarts-wizard') ?? DEFAULT_OUTFITS[0];
  const preset = hpOutfit.presetLook;
  void r15.applyAppearance(
    {
      bodyType: 'boy',
      skinColor: preset?.skinColor ?? '#f5decb',
      hairStyle: role === 'player' ? (preset?.hairStyle ?? 'messyAnime') : 'swept',
      hairColor: role === 'player' ? (preset?.hairColor ?? '#1c1512') : '#221c2a',
      faceExpression: preset?.faceExpression ?? 'determined',
      shirtSrc: hpOutfit.shirtSrc,
      pantsSrc: hpOutfit.pantsSrc,
    },
    maxAnisotropy,
  );

  const accessories: AccessoriesState = {
    wingStyle: 'none',
    wingScale: 1,
    capeStyle: 'shadow',
    capeColor: '#121318',
    headphoneStyle: 'none',
    headpieceStyle: role === 'player' ? 'wizardGlasses' : 'none',
    auraStyle: 'none',
    shoulderStyle: 'gryffindorScarf',
  };
  r15.setAccessories(accessories);

  // Attach Carved Elder Magic Wand directly inside the R15 character's right hand!
  const woodWandMat = new THREE.MeshStandardMaterial({
    color: 0x4b2e1b,
    roughness: 0.45,
    metalness: 0.14,
  });
  const wandGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(house.glowHex),
    emissive: new THREE.Color(house.glowHex),
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });

  const wandGroup = new THREE.Group();
  // Oriented out along local -Y (points straight forward when rightShoulder.x = -80°!)
  wandGroup.position.set(0, -0.08, 0.14);
  wandGroup.rotation.x = 0.25;

  const wandHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.052, 0.42, 8),
    woodWandMat,
  );
  wandHandle.position.y = -0.18;
  wandGroup.add(wandHandle);

  const wandShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.04, 1.18, 8),
    woodWandMat,
  );
  wandShaft.position.y = -0.94;
  wandGroup.add(wandShaft);

  const wandTipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), wandGlowMat);
  wandTipOrb.position.y = -1.56;
  wandGroup.add(wandTipOrb);

  const wandTip = new THREE.Object3D();
  wandTip.position.set(0, -1.62, 0);
  wandGroup.add(wandTip);

  r15.getHandMount('right').add(wandGroup);

  // === PROTECTIVE SHIELD SHELL (PROTEGO / AEGIS / VENTUS / SANCTUM / REFLECTO) ===
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(0, 1.48, 0.55);
  shieldGroup.visible = false;
  root.add(shieldGroup);

  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x60a5fa,
    emissiveIntensity: 1.25,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 2), shieldMat);
  shieldGroup.add(shieldMesh);

  // Silence disruption ring
  const silenceRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.045, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xc026d3, transparent: true, opacity: 0.85 }),
  );
  silenceRing.rotation.x = Math.PI / 2;
  silenceRing.position.y = 2.75;
  silenceRing.visible = false;
  root.add(silenceRing);

  // Overhead spoken spell callout plaque
  const calloutCanvas = document.createElement('canvas');
  calloutCanvas.width = 512;
  calloutCanvas.height = 128;
  const calloutTex = new THREE.CanvasTexture(calloutCanvas);
  calloutTex.colorSpace = THREE.SRGBColorSpace;
  const calloutSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: calloutTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
    }),
  );
  calloutSprite.scale.set(4.6, 1.15, 1);
  calloutSprite.position.set(0, 3.65, 0);
  root.add(calloutSprite);

  return {
    root,
    r15,
    wandTip,
    wandGlowMat,
    shieldGroup,
    shieldMesh,
    shieldMat,
    silenceRing,
    calloutSprite,
    calloutCanvas,
    calloutTex,
    lastCalloutWord: '',
    calloutTimer: 0,
    baseZ,
    facingY,
    currentClassId: classId,
    prevPosX: 0,
    prevPosZ: baseZ,
    walkCycle: 0,
  };
}

function paintCalloutSprite(rig: HogwartsWizardRig, word: string, accentHex: string): void {
  const ctx = rig.calloutCanvas.getContext('2d')!;
  const w = rig.calloutCanvas.width;
  const h = rig.calloutCanvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(13, 12, 24, 0.86)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(24, 18, w - 48, h - 36, 16);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 12;
  ctx.fillText(`"${word}!"`, w / 2, h / 2 + 2);
  ctx.shadowBlur = 0;
  rig.calloutTex.needsUpdate = true;
}

interface FppWandRig {
  root: THREE.Group;
  armGroup: THREE.Group;
  wandTip: THREE.Object3D;
  tipOrb: THREE.Mesh;
  tipMat: THREE.MeshStandardMaterial;
  tipLight: THREE.PointLight;
  cuffTrimMat: THREE.MeshStandardMaterial;
  shieldDome: THREE.Mesh;
  shieldMat: THREE.MeshStandardMaterial;
  flickPulse: number;
}

/**
 * First-Person Harry Potter Wizard Hand + Hogwarts Black Robe Sleeve + Carved Elder Wand
 * attached cleanly to the FPP camera in the lower-right foreground.
 */
function buildFppWandRig(classId: MagicClassId): FppWandRig {
  const house = getHousePalette(classId);
  const root = new THREE.Group();
  const armGroup = new THREE.Group();
  armGroup.position.set(0.36, -0.34, -0.62);
  root.add(armGroup);

  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x15161e, roughness: 0.78 });
  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(house.scarfPrimary),
    roughness: 0.6,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe7bfa5, roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4b2e1b,
    roughness: 0.45,
    metalness: 0.14,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(house.glowHex),
    emissive: new THREE.Color(house.glowHex),
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });

  // Black Hogwarts flared robe sleeve entering from bottom-right
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.52, 12), sleeveMat);
  sleeve.rotation.x = Math.PI * 0.46;
  sleeve.rotation.z = 0.25;
  sleeve.position.set(0.11, -0.09, 0.22);
  armGroup.add(sleeve);

  // House lining cuff trim + crisp white shirt cuff
  const houseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 8, 18), cuffTrimMat);
  houseTrim.position.set(0.04, -0.03, 0.02);
  houseTrim.rotation.y = 0.24;
  armGroup.add(houseTrim);

  const whiteCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.07, 10), shirtMat);
  whiteCuff.rotation.x = Math.PI * 0.46;
  whiteCuff.position.set(0.03, -0.02, -0.02);
  armGroup.add(whiteCuff);

  // Sculpted hand gripping the wand
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.11), skinMat);
  hand.position.set(0.0, 0.0, -0.08);
  hand.rotation.y = 0.15;
  armGroup.add(hand);

  // Carved Elder Wand pointing forward toward the enemy!
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 10), woodMat);
  handle.rotation.x = Math.PI * 0.45;
  handle.rotation.z = 0.12;
  handle.position.set(-0.01, 0.02, -0.14);
  armGroup.add(handle);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.014, 0.56, 10), woodMat);
  shaft.rotation.x = Math.PI * 0.45;
  shaft.rotation.z = 0.12;
  shaft.position.set(-0.05, 0.08, -0.49);
  armGroup.add(shaft);

  // Decorative carved rings along the Elder Wand
  for (const offset of [0.22, 0.34, 0.46]) {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), woodMat);
    knot.position.set(-0.01 - offset * 0.11, 0.02 + offset * 0.16, -0.14 - offset * 0.96);
    armGroup.add(knot);
  }

  const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), tipMat);
  tipOrb.position.set(-0.085, 0.135, -0.76);
  armGroup.add(tipOrb);

  const tipLight = new THREE.PointLight(new THREE.Color(house.glowHex), 1.8, 4.5);
  tipLight.position.copy(tipOrb.position);
  armGroup.add(tipLight);

  const wandTip = new THREE.Object3D();
  wandTip.position.copy(tipOrb.position);
  armGroup.add(wandTip);

  // Translucent curved FPP Shield Ward right in front of the player when blocking!
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x60a5fa,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    shieldMat,
  );
  shieldDome.rotation.x = -Math.PI / 2;
  shieldDome.position.set(0, -0.05, -0.35);
  shieldDome.visible = false;
  root.add(shieldDome);

  return {
    root,
    armGroup,
    wandTip,
    tipOrb,
    tipMat,
    tipLight,
    cuffTrimMat,
    shieldDome,
    shieldMat,
    flickPulse: 0,
  };
}

interface BurstEffect {
  group: THREE.Group;
  ring: THREE.Mesh;
  sparks: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

export class SpellboundArenaRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;
  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;

  private worldGroup = new THREE.Group();
  private floatingRocks: {
    obj: THREE.Object3D;
    baseY: number;
    speed: number;
    amp: number;
    rotSpeed: number;
  }[] = [];
  private ambientPollen: THREE.Points | null = null;

  private playerRig: HogwartsWizardRig;
  private enemyRig: HogwartsWizardRig;
  private fppWand: FppWandRig;

  private projMeshes = new Map<string, { group: THREE.Group; spinSpeed: number; castId: string }>();
  private projRoot = new THREE.Group();

  // 3D SPELL CLASH beam struggle rig (runs depth-wise between Player wand & Enemy wand!)
  private clashGroup = new THREE.Group();
  private clashPlayerBeam: THREE.Mesh;
  private clashEnemyBeam: THREE.Mesh;
  private clashCore: THREE.Mesh;
  private clashRingA: THREE.Mesh;
  private clashRingB: THREE.Mesh;
  private clashLight: THREE.PointLight;

  private bursts: BurstEffect[] = [];
  private burstRoot = new THREE.Group();

  // State synced from React
  private latestSnapshot: SpellboundMatchSnapshot | null = null;
  private isInMatch = false;
  private mySide: 'left' | 'right' = 'left';
  private cameraView: SpellboundCameraView = 'fpp';
  private cameraShake = 0;
  private lastPlayerCastWord = '';

  // Smooth camera state
  private camPos = new THREE.Vector3(0, 6.2, 18.5);
  private camLook = new THREE.Vector3(0, 1.8, 0);

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    _initialArenaId: SpellboundArenaId,
    playerClass: MagicClassId,
    enemyClass: MagicClassId,
  ) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc4dfee, 0.0066);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.08, 320);
    this.camera.position.copy(this.camPos);
    this.scene.add(this.camera);

    // Warm Daylight Ancient Fantasy 3-Point Lighting
    const hemi = new THREE.HemisphereLight(0xd9efff, 0x456835, 1.15);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.35);
    sunLight.position.set(28, 36, -42);
    if (!this.isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 4;
      sunLight.shadow.camera.far = 120;
      sunLight.shadow.camera.left = -28;
      sunLight.shadow.camera.right = 28;
      sunLight.shadow.camera.top = 28;
      sunLight.shadow.camera.bottom = -28;
      sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(sunLight);

    const fillRim = new THREE.DirectionalLight(0x9bd3ff, 0.65);
    fillRim.position.set(-22, 16, 28);
    this.scene.add(fillRim);

    // Build the ONE Ancient Fantasy Era Grassland World
    this.scene.add(this.worldGroup);
    this.buildAncientGrasslandWorld();

    // Build the Actual Sakura Village R15 Roblox Characters wearing the Harry Potter Hogwarts Outfit!
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.playerRig = buildHogwartsWizardRig('player', playerClass, maxAniso);
    this.enemyRig = buildHogwartsWizardRig('enemy', enemyClass, maxAniso);
    this.scene.add(this.playerRig.root, this.enemyRig.root);

    this.fppWand = buildFppWandRig(playerClass);
    this.fppWand.root.visible = false;
    this.camera.add(this.fppWand.root);

    this.scene.add(this.projRoot, this.burstRoot);

    // Build Spell Clash 3D Beam Struggle Rig (cylinder oriented along Z)
    this.clashGroup.visible = false;
    const beamGeo = new THREE.CylinderGeometry(0.18, 0.34, 1, 12, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    this.clashPlayerBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    this.clashEnemyBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    this.clashCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 2),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 3.2,
        roughness: 0.1,
      }),
    );
    this.clashRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.075, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 }),
    );
    this.clashRingB = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.05, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }),
    );
    this.clashLight = new THREE.PointLight(0xfef08a, 7.5, 24);
    this.clashGroup.add(
      this.clashPlayerBeam,
      this.clashEnemyBeam,
      this.clashCore,
      this.clashRingA,
      this.clashRingB,
      this.clashLight,
    );
    this.scene.add(this.clashGroup);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(() => {
        if (!this.disposed) this.animate();
      }, 32) as unknown as number;
    } else {
      this.rafId = requestAnimationFrame(() => this.animate());
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public setCameraView(view: SpellboundCameraView): void {
    this.cameraView = view;
  }

  public setWizardClasses(playerClass: MagicClassId, enemyClass: MagicClassId): void {
    this.applyHousePalette(this.playerRig, playerClass);
    this.applyHousePalette(this.enemyRig, enemyClass);
    const h = getHousePalette(playerClass);
    this.fppWand.tipMat.color.set(h.glowHex);
    this.fppWand.tipMat.emissive.set(h.glowHex);
    this.fppWand.tipLight.color.set(h.glowHex);
    this.fppWand.cuffTrimMat.color.set(h.scarfPrimary);
  }

  private applyHousePalette(rig: HogwartsWizardRig, classId: MagicClassId): void {
    if (rig.currentClassId === classId) return;
    rig.currentClassId = classId;
    const h = getHousePalette(classId);
    rig.wandGlowMat.color.set(h.glowHex);
    rig.wandGlowMat.emissive.set(h.glowHex);
  }

  public setMatchState(
    snapshot: SpellboundMatchSnapshot | null,
    inMatch: boolean,
    mySide: 'left' | 'right',
  ): void {
    this.latestSnapshot = snapshot;
    this.isInMatch = inMatch;
    this.mySide = mySide;
    if (snapshot) {
      const me = mySide === 'left' ? snapshot.left : snapshot.right;
      const foe = mySide === 'left' ? snapshot.right : snapshot.left;
      this.setWizardClasses(me.classId, foe.classId);
    }
  }

  public triggerImpactBurst(targetSide: 'left' | 'right', colorHex: string, heavy: boolean): void {
    const isMe = targetSide === this.mySide;
    const rig = isMe ? this.playerRig : this.enemyRig;
    const pos = new THREE.Vector3();
    rig.root.getWorldPosition(pos);
    pos.y += 1.55;
    if (isMe && this.cameraView === 'fpp') {
      // Burst visibly slightly ahead of FPP camera so you feel the hit!
      pos.z -= 1.4;
    }
    this.spawnBurst(pos, colorHex, heavy ? 2.2 : 1.3);
    this.cameraShake = Math.max(this.cameraShake, heavy ? 0.38 : 0.16);
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string, scale: number): void {
    const group = new THREE.Group();
    group.position.copy(origin);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.6 * scale, 0.075 * scale, 10, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.95,
      }),
    );
    group.add(ring);

    const count = 42;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (2.4 + Math.random() * 5.2) * scale;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const sparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: new THREE.Color(colorHex),
        size: 0.22 * scale,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    group.add(sparks);
    this.burstRoot.add(group);
    this.bursts.push({ group, ring, sparks, velocities, age: 0, maxAge: 0.58 });
  }

  // =========================================================================
  // ANCIENT FANTASY ERA: THE FORGOTTEN GRASSLANDS (Single Massive Open World)
  // =========================================================================
  private buildAncientGrasslandWorld(): void {
    // 1. Bright Open Fantasy Sky Dome (zero modern buildings, seamless horizon)
    this.worldGroup.add(createDaylightSkyDome());

    // 2. Massive Rolling Grassland Terrain + Encircling Distant Mountain Range
    const terrainSize = 270;
    const segs = this.isSoftwareGl ? 64 : 112;
    const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const lowGrass = new THREE.Color('#6ca847');
    const hillGrass = new THREE.Color('#5a923d');
    const mountainRock = new THREE.Color('#6c7682');
    const mountainPeak = new THREE.Color('#95a3b3');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getTerrainHeight(x, z);
      posAttr.setY(i, y);

      if (y < 4.5) {
        tmpCol.copy(lowGrass).lerp(hillGrass, y / 4.5);
      } else if (y < 14) {
        tmpCol.copy(hillGrass).lerp(mountainRock, (y - 4.5) / 9.5);
      } else {
        tmpCol.copy(mountainRock).lerp(mountainPeak, Math.min(1, (y - 14) / 18));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const grassTex = createLushGrassTexture();
    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        map: grassTex,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    terrainMesh.receiveShadow = true;
    this.worldGroup.add(terrainMesh);

    // Subtle weathered ancient stone dueling ring half-sunken in the meadow grass
    const ancientStoneTex = createAncientStoneTexture();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: ancientStoneTex,
      roughness: 0.88,
      metalness: 0.06,
    });
    const runeGlowMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });

    // Weathered mossy border stones marking the wide ancient kingdom duel ground (r = 26)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const sx = Math.cos(a) * 26.5;
      const sz = Math.sin(a) * 26.5;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.05), stoneMat);
      slab.position.set(sx, 0.04, sz);
      slab.rotation.y = -a + Math.PI / 2;
      slab.receiveShadow = true;
      this.worldGroup.add(slab);
    }

    // 3. Instanced 3D Meadow Grass Tufts scattered across the vast green grassland
    const tuftCount = this.isSoftwareGl ? 240 : 620;
    const tuftGeo = new THREE.ConeGeometry(0.16, 0.65, 4);
    tuftGeo.translate(0, 0.32, 0);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0x5c9c3d,
      roughness: 0.9,
      flatShading: true,
    });
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const dummy = new THREE.Object3D();
    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < tuftCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 6 + rand() * 68;
      const gx = Math.cos(ang) * dist;
      const gz = Math.sin(ang) * dist;
      // Keep the direct wide dueling meadow low so duelists & spells stay crystal clear
      if (Math.abs(gx) < 12.5 && Math.abs(gz) < 23.0) {
        dummy.position.set(gx + (gx >= 0 ? 14 : -14), 0, gz);
      } else {
        dummy.position.set(gx, getTerrainHeight(gx, gz) - 0.05, gz);
      }
      dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
      const s = 0.7 + rand() * 1.1;
      dummy.scale.set(s, s * (0.8 + rand() * 0.6), s);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(tuftInst);

    // 4. Scattered Ancient Stone Pillars (outside the wide r = 27 walking meadow)
    const pillarSpots: Array<{ x: number; z: number; height: number; broken: boolean; tilt: number }> = [
      { x: -24.5, z: -8.5, height: 6.8, broken: false, tilt: 0.04 },
      { x: 25.2, z: -10.0, height: 4.4, broken: true, tilt: -0.07 },
      { x: -26.5, z: 8.5, height: 3.8, broken: true, tilt: 0.09 },
      { x: 26.8, z: 7.8, height: 7.1, broken: false, tilt: -0.03 },
      { x: -30, z: -28, height: 7.8, broken: false, tilt: 0.02 },
      { x: 29, z: -31, height: 5.6, broken: true, tilt: -0.08 },
      { x: -38, z: -14, height: 6.4, broken: true, tilt: 0.05 },
      { x: 37, z: -16, height: 7.4, broken: false, tilt: 0.03 },
      { x: -14, z: -38, height: 6.1, broken: true, tilt: -0.05 },
      { x: 13, z: -42, height: 7.2, broken: false, tilt: 0.02 },
      { x: -32, z: 26, height: 5.2, broken: true, tilt: 0.1 },
      { x: 30, z: 28, height: 6.8, broken: false, tilt: -0.04 },
    ];

    for (const p of pillarSpots) {
      const py = getTerrainHeight(p.x, p.z);
      const g = new THREE.Group();
      g.position.set(p.x, py - 0.15, p.z);
      g.rotation.z = p.tilt;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.75, 1.75), stoneMat);
      plinth.position.y = 0.375;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      g.add(plinth);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, p.height, 10), stoneMat);
      shaft.position.y = 0.75 + p.height / 2;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      g.add(shaft);

      // Subtle glowing ancient magic rune band etched into the pillar
      const runeRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 6, 16), runeGlowMat);
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.y = 1.9;
      g.add(runeRing);

      if (!p.broken) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.65), stoneMat);
        cap.position.y = 0.75 + p.height + 0.25;
        cap.castShadow = true;
        g.add(cap);
      } else {
        // Fallen broken drum piece lying nearby in the grass
        const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.8, 10), stoneMat);
        fallen.position.set(1.85, 0.45, 0.8);
        fallen.rotation.z = Math.PI / 2.1;
        fallen.rotation.y = 0.6;
        fallen.castShadow = true;
        g.add(fallen);
      }
      this.worldGroup.add(g);
    }

    // 5. Broken Ruins of an Ancient Civilization (crumbling stone temple arches & walls)
    const archSpots = [
      { x: -18, z: -18, rotY: 0.55, scale: 1.15 },
      { x: 20, z: -19, rotY: -0.62, scale: 1.05 },
      { x: 0, z: -38, rotY: 0.06, scale: 1.45 },
      { x: -30, z: 4, rotY: 1.35, scale: 1.1 },
    ];
    for (const arch of archSpots) {
      const ay = getTerrainHeight(arch.x, arch.z);
      const ag = new THREE.Group();
      ag.position.set(arch.x, ay - 0.2, arch.z);
      ag.rotation.y = arch.rotY;
      ag.scale.setScalar(arch.scale);

      const leftCol = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.2, 1.15), stoneMat);
      leftCol.position.set(-2.3, 2.6, 0);
      leftCol.castShadow = true;
      const rightCol = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.6, 1.15), stoneMat);
      rightCol.position.set(2.3, 2.3, 0);
      rightCol.castShadow = true;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.95, 1.35), stoneMat);
      lintel.position.set(-0.2, 5.3, 0);
      lintel.rotation.z = -0.09;
      lintel.castShadow = true;
      const ruinSteps = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.6, 3.2), stoneMat);
      ruinSteps.position.set(0, 0.3, 0);
      ruinSteps.receiveShadow = true;

      ag.add(leftCol, rightCol, lintel, ruinSteps);
      this.worldGroup.add(ag);
    }

    // 6. Floating Rocks Suspended in the Air (ancient residual magic!)
    const floatingSpecs = [
      { x: -15, y: 8.5, z: -15, r: 1.65 },
      { x: 16, y: 10.2, z: -14, r: 1.9 },
      { x: -24, y: 12.8, z: -28, r: 2.5 },
      { x: 25, y: 11.4, z: -30, r: 2.2 },
      { x: -7, y: 13.5, z: -32, r: 1.85 },
      { x: 10, y: 9.2, z: -22, r: 1.35 },
      { x: -30, y: 9.5, z: 2, r: 2.1 },
      { x: 31, y: 10.8, z: -2, r: 2.0 },
      { x: -18, y: 11.0, z: 18, r: 1.75 },
      { x: 20, y: 12.2, z: 19, r: 2.1 },
    ];
    const mossCapMat = new THREE.MeshStandardMaterial({
      color: 0x4c8a3a,
      roughness: 0.92,
      flatShading: true,
    });
    const floatRockMat = new THREE.MeshStandardMaterial({
      color: 0x626b6e,
      roughness: 0.85,
      flatShading: true,
    });

    floatingSpecs.forEach((f, idx) => {
      const rockGroup = new THREE.Group();
      rockGroup.position.set(f.x, f.y, f.z);

      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(f.r, 0), floatRockMat);
      core.scale.set(1.15, 0.85, 1.0);
      core.castShadow = true;
      rockGroup.add(core);

      // Green moss grass cap on top of floating island rock
      const moss = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.88, f.r * 0.96, 0.35, 8), mossCapMat);
      moss.position.y = f.r * 0.56;
      rockGroup.add(moss);

      // Faint glowing ancient magic crystal underneath keeping it suspended
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(f.r * 0.32, 0), runeGlowMat);
      crystal.position.y = -f.r * 0.78;
      rockGroup.add(crystal);

      this.worldGroup.add(rockGroup);
      this.floatingRocks.push({
        obj: rockGroup,
        baseY: f.y,
        speed: 0.65 + (idx % 4) * 0.18,
        amp: 0.55 + (idx % 3) * 0.2,
        rotSpeed: (idx % 2 === 0 ? 1 : -1) * 0.14,
      });
    });

    // 7. A Few Giant Ancient Trees scattered across the open grassland
    const treeSpots = [
      { x: -24, z: -8, scale: 1.45 },
      { x: 26, z: -11, scale: 1.65 },
      { x: -16, z: -42, scale: 1.8 },
      { x: 18, z: -45, scale: 1.55 },
      { x: -36, z: 16, scale: 1.5 },
      { x: 34, z: 18, scale: 1.6 },
      { x: -42, z: -26, scale: 1.75 },
    ];
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4e3624, roughness: 0.92 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x2d6630, roughness: 0.85, flatShading: true });
    const leafSunMat = new THREE.MeshStandardMaterial({ color: 0x4e8c3c, roughness: 0.82, flatShading: true });

    for (const t of treeSpots) {
      const ty = getTerrainHeight(t.x, t.z);
      const tg = new THREE.Group();
      tg.position.set(t.x, ty - 0.3, t.z);
      tg.scale.setScalar(t.scale);

      // Massive gnarled trunk + buttress roots
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.35, 7.6, 10), barkMat);
      trunk.position.y = 3.8;
      trunk.castShadow = true;
      tg.add(trunk);

      // Wide spreading ancient canopy clusters
      const canopyOffsets: Array<[number, number, number, number, boolean]> = [
        [0, 8.6, 0, 3.4, true],
        [-2.4, 7.5, 1.3, 2.5, false],
        [2.5, 7.6, -1.1, 2.6, true],
        [0.4, 7.8, 2.4, 2.3, false],
        [-1.3, 8.0, -2.2, 2.4, true],
      ];
      for (const [cx, cy, cz, cr, sunlit] of canopyOffsets) {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(cr, 1),
          sunlit ? leafSunMat : leafDarkMat,
        );
        puff.scale.set(1.2, 0.78, 1.15);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        tg.add(puff);
      }
      this.worldGroup.add(tg);
    }

    // 8. Natural Rock Formations scattered outside the open clearing
    const rockSpots = [
      { x: -28, z: 18, s: 2.2 },
      { x: 27, z: 19, s: 2.0 },
      { x: -36, z: -32, s: 3.1 },
      { x: 38, z: -28, s: 2.9 },
      { x: -16, z: -36, s: 1.8 },
      { x: 18, z: -38, s: 2.1 },
      { x: -34, z: -4, s: 2.5 },
      { x: 34, z: 6, s: 2.6 },
    ];
    for (const rk of rockSpots) {
      const ry = getTerrainHeight(rk.x, rk.z);
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(rk.s, 0), floatRockMat);
      boulder.scale.set(1.3, 0.75, 1.05);
      boulder.position.set(rk.x, ry + rk.s * 0.25, rk.z);
      boulder.rotation.set(0.2, rk.x, 0.15);
      boulder.castShadow = true;
      boulder.receiveShadow = true;
      this.worldGroup.add(boulder);
    }

    // 9. Drifting Sunlit Ancient-Magic Motes across the grassland
    const moteCount = this.isSoftwareGl ? 65 : 150;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 3 + rand() * 34;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.8 + rand() * 12;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.ambientPollen = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xfef08a,
        size: 0.16,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.worldGroup.add(this.ambientPollen);
  }

  private buildProjectileVisual(
    proj: ActiveProjectileState,
    fromPlayer: boolean,
  ): { group: THREE.Group; spinSpeed: number; castId: string } {
    const group = new THREE.Group();
    const c1 = new THREE.Color(proj.colorHex);
    const c2 = new THREE.Color(proj.secondaryHex);

    const coreMat = new THREE.MeshStandardMaterial({
      color: c2,
      emissive: c1,
      emissiveIntensity: proj.isUltimate ? 2.8 : proj.isCombo ? 2.3 : 1.9,
      roughness: 0.12,
    });
    const auraMat = new THREE.MeshBasicMaterial({
      color: c1,
      transparent: true,
      opacity: 0.44,
    });

    if (proj.castId === 'infernus') {
      // Giant 3D Fire Dragon soaring across the grassland!
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 8), coreMat);
      head.rotation.x = Math.PI / 2;
      group.add(head);
      for (let seg = 1; seg <= 5; seg++) {
        const r = Math.max(0.28, 0.82 - seg * 0.1);
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(r, 12, 10),
          seg % 2 === 0 ? coreMat : auraMat,
        );
        body.position.set(0, Math.sin(seg * 1.1) * 0.25, -seg * 0.92);
        group.add(body);
      }
      const wingGeo = new THREE.BoxGeometry(2.8, 0.08, 1.15);
      const wings = new THREE.Mesh(wingGeo, coreMat);
      wings.position.set(0, 0.35, -0.8);
      group.add(wings);
    } else if (proj.castId === 'firestorm') {
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.42 + i * 0.32, 0.11, 8, 20),
          i % 2 === 0 ? coreMat : auraMat,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.7 + i * 0.62;
        group.add(ring);
      }
    } else if (proj.castId === 'celestia') {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 14, 16), coreMat);
      pillar.position.y = 4.5;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 10, 28), auraMat);
      halo.rotation.x = Math.PI / 2;
      group.add(pillar, halo);
    } else if (proj.castId === 'oblivion' || proj.castId === 'apocalypsis') {
      const s = proj.castId === 'oblivion' ? 1.05 : 1.25;
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(s, 18, 16),
        proj.castId === 'oblivion'
          ? new THREE.MeshBasicMaterial({ color: 0x090212 })
          : coreMat,
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(s * 1.55, 0.15, 10, 30), coreMat);
      ring.rotation.x = Math.PI * 0.35;
      group.add(core, ring);
    } else if (proj.castId === 'fulgur' || proj.castId === 'tempest' || proj.castId === 'thunder_wave') {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.2, 6), coreMat);
      bolt.rotation.x = Math.PI / 2;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 18), auraMat);
      group.add(bolt, arc);
    } else if (proj.castId === 'glacia' || proj.castId === 'frost_spike') {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), coreMat);
      shard.scale.set(0.75, 0.75, 1.9);
      group.add(shard);
    } else if (proj.castId === 'terra') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), coreMat);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.3, 6), auraMat);
      spike.position.y = 0.62;
      group.add(rock, spike);
    } else {
      const radius = proj.isCombo ? 0.78 : 0.44;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 14), coreMat);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.48, 14, 12), auraMat);
      const trail = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.88, radius * 3.0, 10), auraMat);
      trail.rotation.x = -Math.PI / 2;
      trail.position.z = -radius * 1.45;
      group.add(orb, shell, trail);
    }

    if (fromPlayer) {
      group.rotation.y = Math.PI;
    }

    return {
      group,
      spinSpeed: proj.castId === 'firestorm' ? 9.5 : proj.isUltimate ? 3.5 : 5.2,
      castId: proj.castId,
    };
  }

  private syncWizardVisual(
    rig: HogwartsWizardRig,
    state: DuelistRuntimeState | null,
    isPlayerRig: boolean,
    dt: number,
  ): void {
    const t = this.elapsed;
    const sideSign = this.mySide === 'left' ? 1 : -1;

    if (!state) {
      rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, 0, 6, dt);
      rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, 0, 6, dt);
      rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, rig.baseZ, 6, dt);
      rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, rig.facingY, 6, dt);
      rig.shieldGroup.visible = false;
      rig.silenceRing.visible = false;
      rig.calloutSprite.material.opacity = 0;

      const idleFrame = evaluateAnimationFrame('idle', t, ZERO_POSE, 'right');
      idleFrame.pose.rightShoulder.x = -72;
      idleFrame.pose.rightElbow.x = -20;
      rig.r15.applyPose(idleFrame.pose, idleFrame.rootOffsetY, dt, true);
      rig.r15.updateAccessories('idle', t, true, dt);
      return;
    }

    // Free joystick/WASD walking + voice dodge offsets across the wide 36-unit grassland!
    const targetX = sideSign * (state.moveX + state.offsetZ);
    const targetY = state.offsetY; // Levita soaring jump!
    const targetZ =
      rig.baseZ + (isPlayerRig ? state.moveZ - state.offsetX : -state.moveZ + state.offsetX);

    rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, targetX, 11, dt);
    rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, targetY, 10, dt);
    rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, targetZ, 11, dt);

    // Measure actual walking speed to drive smooth R15 walk vs idle leg cycles!
    const vx = (rig.root.position.x - rig.prevPosX) / Math.max(0.005, dt);
    const vz = (rig.root.position.z - rig.prevPosZ) / Math.max(0.005, dt);
    const speed = Math.hypot(vx, vz);
    rig.prevPosX = rig.root.position.x;
    rig.prevPosZ = rig.root.position.z;
    const isWalking = speed > 0.65 && targetY < 0.4;
    if (isWalking) {
      rig.walkCycle += dt * Math.min(2.1, 0.9 + speed * 0.14);
    }

    // Always face toward the opposing duelist across the meadow
    const otherRig = isPlayerRig ? this.enemyRig : this.playerRig;
    const aimYaw = Math.atan2(
      otherRig.root.position.x - rig.root.position.x,
      otherRig.root.position.z - rig.root.position.z,
    );
    rig.root.rotation.y = aimYaw;

    // Evaluate our R15 character animation (walk or idle) + blend Hogwarts wand cast stance
    const animName = isWalking ? 'walk' : 'idle';
    const animTime = isWalking ? rig.walkCycle : t;
    const frame = evaluateAnimationFrame(animName, animTime, ZERO_POSE, 'right');

    const isCastingPose =
      state.globalCooldown > 0.06 || (this.latestSnapshot?.clash?.active ?? false);
    // Raise right arm forward pointing the Elder Wand straight at the opponent!
    frame.pose.rightShoulder.x = isCastingPose ? -104 : -78;
    frame.pose.rightShoulder.z = isCastingPose ? -6 : -10;
    frame.pose.rightElbow.x = isCastingPose ? -8 : -22;
    frame.pose.rightWrist.x = isCastingPose ? -14 : 0;

    rig.r15.applyPose(frame.pose, frame.rootOffsetY, dt, true);
    rig.r15.updateAccessories(animName, animTime, true, dt);

    // Phase dodge ghostly fade on R15 rig
    const isPhased = state.dodgeSpell === 'phase' && state.dodgeTimer > 0;
    rig.r15.root.visible = !isPhased || Math.floor(t * 16) % 2 === 0;

    // Protective shield dome visual
    if (state.shieldTimer > 0 && state.shieldSpell) {
      rig.shieldGroup.visible = true;
      const colorMap: Record<string, number> = {
        protego: 0x60a5fa,
        aegis: 0xfbbf24,
        reflecto: 0xc084fc,
        ventus: 0x34d399,
        sanctum: 0xf59e0b,
        reverse: 0xf472b6,
        absorba: 0x10b981,
      };
      const col = colorMap[state.shieldSpell] ?? 0x60a5fa;
      rig.shieldMat.color.setHex(col);
      rig.shieldMat.emissive.setHex(col);
      rig.shieldMesh.rotation.y += dt * (state.shieldSpell === 'ventus' ? 8.5 : 2.1);
      const scale = state.shieldSpell === 'sanctum' ? 1.28 : 1.04;
      rig.shieldGroup.scale.setScalar(scale + Math.sin(t * 10) * 0.04);
    } else {
      rig.shieldGroup.visible = false;
    }

    // Silence ring
    rig.silenceRing.visible = state.silencedTimer > 0;
    if (rig.silenceRing.visible) rig.silenceRing.rotation.z += dt * 4;

    // Overhead spoken word bubble
    if (state.lastCastWord && state.lastCastWord !== rig.lastCalloutWord) {
      rig.lastCalloutWord = state.lastCastWord;
      rig.calloutTimer = 1.65;
      const h = getHousePalette(state.classId);
      paintCalloutSprite(rig, state.lastCastWord, h.glowHex);
    }
    if (rig.calloutTimer > 0) {
      rig.calloutTimer = Math.max(0, rig.calloutTimer - dt);
      rig.calloutSprite.material.opacity = Math.min(1, rig.calloutTimer * 1.4);
      rig.calloutSprite.position.y = 3.55 + (1.65 - rig.calloutTimer) * 0.25;
    } else {
      rig.calloutSprite.material.opacity = 0;
    }
  }

  private syncFppWandAndShield(myState: DuelistRuntimeState | null, dt: number): void {
    const showFpp = this.isInMatch && this.cameraView === 'fpp';
    this.fppWand.root.visible = showFpp;
    this.playerRig.root.visible = !showFpp;

    if (!showFpp || !myState) return;

    // Trigger crisp Harry Potter wand flick whenever player casts a new spell
    if (myState.lastCastWord && myState.lastCastWord !== this.lastPlayerCastWord) {
      this.lastPlayerCastWord = myState.lastCastWord;
      this.fppWand.flickPulse = 1.0;
    }
    if (this.fppWand.flickPulse > 0) {
      this.fppWand.flickPulse = Math.max(0, this.fppWand.flickPulse - dt * 3.8);
    }

    const isClashing = Boolean(this.latestSnapshot?.clash?.active);
    const flick = Math.sin(this.fppWand.flickPulse * Math.PI);
    const swayX = Math.sin(this.elapsed * 1.8) * 0.014;
    const swayY = Math.cos(this.elapsed * 2.4) * 0.012;

    // During Spell Clash, center & lock the wand straight forward!
    const targetX = isClashing ? 0.14 : 0.36 + swayX - flick * 0.11;
    const targetY = isClashing ? -0.22 : -0.34 + swayY + flick * 0.09;
    const targetZ = isClashing ? -0.54 : -0.62 - flick * 0.14;

    this.fppWand.armGroup.position.x = THREE.MathUtils.damp(this.fppWand.armGroup.position.x, targetX, 14, dt);
    this.fppWand.armGroup.position.y = THREE.MathUtils.damp(this.fppWand.armGroup.position.y, targetY, 14, dt);
    this.fppWand.armGroup.position.z = THREE.MathUtils.damp(this.fppWand.armGroup.position.z, targetZ, 14, dt);
    this.fppWand.armGroup.rotation.x = flick * 0.28 + (isClashing ? 0.08 : 0);
    this.fppWand.armGroup.rotation.z = -flick * 0.22;

    // Brighten wand tip orb on cast or clash
    this.fppWand.tipMat.emissiveIntensity = isClashing ? 4.2 : 1.8 + flick * 2.6;
    this.fppWand.tipLight.intensity = isClashing ? 3.5 : 1.2 + flick * 2.4;

    // First-person translucent shield dome right in front of your view
    if (myState.shieldTimer > 0 && myState.shieldSpell) {
      this.fppWand.shieldDome.visible = true;
      const colorMap: Record<string, number> = {
        protego: 0x60a5fa,
        aegis: 0xfbbf24,
        reflecto: 0xc084fc,
        ventus: 0x34d399,
        sanctum: 0xf59e0b,
        reverse: 0xf472b6,
        absorba: 0x10b981,
      };
      const col = colorMap[myState.shieldSpell] ?? 0x60a5fa;
      this.fppWand.shieldMat.color.setHex(col);
      this.fppWand.shieldMat.emissive.setHex(col);
      this.fppWand.shieldDome.rotation.z += dt * (myState.shieldSpell === 'ventus' ? 6.5 : 1.5);
    } else {
      this.fppWand.shieldDome.visible = false;
    }
  }

  private syncProjectilesAndClash(dt: number): void {
    const snap = this.latestSnapshot;
    const activeIds = new Set<string>();

    const playerOrigin = new THREE.Vector3();
    if (this.isInMatch && this.cameraView === 'fpp') {
      this.fppWand.wandTip.getWorldPosition(playerOrigin);
    } else {
      this.playerRig.wandTip.getWorldPosition(playerOrigin);
    }
    const enemyOrigin = new THREE.Vector3();
    this.enemyRig.wandTip.getWorldPosition(enemyOrigin);

    const sideSign = this.mySide === 'left' ? 1 : -1;

    if (snap) {
      for (const proj of snap.projectiles) {
        activeIds.add(proj.id);
        const fromPlayer = proj.casterSide === this.mySide;
        let entry = this.projMeshes.get(proj.id);
        if (!entry) {
          entry = this.buildProjectileVisual(proj, fromPlayer);
          this.projRoot.add(entry.group);
          this.projMeshes.set(proj.id, entry);
        }
        const from = fromPlayer ? playerOrigin : enemyOrigin;
        // Basic attacks fly straight down the aimed lane (proj.targetX) so sidestepping visibly dodges them!
        const rawTarget = fromPlayer ? enemyOrigin : playerOrigin;
        const to =
          !proj.isUltimate && !proj.isCombo
            ? new THREE.Vector3(sideSign * proj.targetX, rawTarget.y, rawTarget.z)
            : rawTarget;
        const p = Math.min(1, Math.max(0, proj.progress));
        entry.group.position.lerpVectors(from, to, p);
        if (proj.castId === 'terra') {
          entry.group.position.y = 0.7 + Math.sin(p * Math.PI) * 0.5;
        } else if (proj.castId === 'ignis' || proj.castId === 'aqua') {
          entry.group.position.y += Math.sin(p * Math.PI) * 0.85;
        }
        entry.group.rotation.z += dt * entry.spinSpeed;
      }
    }

    // Remove finished projectiles
    for (const [id, entry] of this.projMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.projRoot.remove(entry.group);
        entry.group.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat.dispose());
          }
        });
        this.projMeshes.delete(id);
      }
    }

    // Sync 3D SPELL CLASH Dual-Beam Struggle straight between YOUR wand and ENEMY wand!
    const clash = snap?.clash;
    if (clash?.active) {
      this.clashGroup.visible = true;
      // Signed balance from player perspective: +1 = pushed all the way to enemy, -1 = pushed back to you
      const myBalance = this.mySide === 'left' ? clash.balance : -clash.balance;
      const myColor = this.mySide === 'left' ? clash.leftColorHex : clash.rightColorHex;
      const foeColor = this.mySide === 'left' ? clash.rightColorHex : clash.leftColorHex;

      const tAlong = THREE.MathUtils.clamp(0.18 + ((myBalance + 1) * 0.5) * 0.64, 0.14, 0.86);
      const meetPos = new THREE.Vector3().lerpVectors(playerOrigin, enemyOrigin, tAlong);

      // Player beam (from player wand tip -> clash core)
      const pLen = Math.max(0.4, playerOrigin.distanceTo(meetPos));
      this.clashPlayerBeam.position.lerpVectors(playerOrigin, meetPos, 0.5);
      this.clashPlayerBeam.lookAt(meetPos);
      this.clashPlayerBeam.scale.set(
        1 + Math.sin(this.elapsed * 26) * 0.16,
        1 + Math.sin(this.elapsed * 26) * 0.16,
        pLen,
      );
      (this.clashPlayerBeam.material as THREE.MeshBasicMaterial).color.set(myColor);

      // Enemy beam (from enemy wand tip -> clash core)
      const eLen = Math.max(0.4, enemyOrigin.distanceTo(meetPos));
      this.clashEnemyBeam.position.lerpVectors(enemyOrigin, meetPos, 0.5);
      this.clashEnemyBeam.lookAt(meetPos);
      this.clashEnemyBeam.scale.set(
        1 + Math.cos(this.elapsed * 26) * 0.16,
        1 + Math.cos(this.elapsed * 26) * 0.16,
        eLen,
      );
      (this.clashEnemyBeam.material as THREE.MeshBasicMaterial).color.set(foeColor);

      this.clashCore.position.copy(meetPos);
      this.clashCore.scale.setScalar(1.0 + Math.sin(this.elapsed * 28) * 0.22);
      this.clashCore.rotation.y += dt * 6;
      this.clashCore.rotation.x += dt * 4;

      this.clashRingA.position.copy(meetPos);
      this.clashRingA.rotation.z += dt * 7;
      this.clashRingB.position.copy(meetPos);
      this.clashRingB.rotation.z -= dt * 5;
      this.clashLight.position.copy(meetPos);

      this.cameraShake = Math.max(this.cameraShake, 0.08);
    } else {
      this.clashGroup.visible = false;
    }
  }

  private updateBursts(dt: number): void {
    const alive: BurstEffect[] = [];
    for (const b of this.bursts) {
      b.age += dt;
      const t = b.age / b.maxAge;
      if (t >= 1) {
        this.burstRoot.remove(b.group);
        b.ring.geometry.dispose();
        (b.ring.material as THREE.Material).dispose();
        b.sparks.geometry.dispose();
        (b.sparks.material as THREE.Material).dispose();
        continue;
      }
      b.ring.scale.setScalar(1 + t * 3.6);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      const posAttr = b.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + b.velocities[i * 3] * dt,
          posAttr.getY(i) + b.velocities[i * 3 + 1] * dt,
          posAttr.getZ(i) + b.velocities[i * 3 + 2] * dt,
        );
      }
      posAttr.needsUpdate = true;
      (b.sparks.material as THREE.PointsMaterial).opacity = 1 - t;
      alive.push(b);
    }
    this.bursts = alive;
  }

  private animate(): void {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.004, this.clock.getDelta()));
    this.elapsed += dt;

    // Levitating ancient rocks & drifting sunlit pollen motes
    for (const r of this.floatingRocks) {
      r.obj.position.y = r.baseY + Math.sin(this.elapsed * r.speed) * r.amp;
      r.obj.rotation.y += dt * r.rotSpeed;
    }
    if (this.ambientPollen) {
      this.ambientPollen.rotation.y += dt * 0.025;
    }

    const myState = this.latestSnapshot
      ? this.mySide === 'left'
        ? this.latestSnapshot.left
        : this.latestSnapshot.right
      : null;
    const enemyState = this.latestSnapshot
      ? this.mySide === 'left'
        ? this.latestSnapshot.right
        : this.latestSnapshot.left
      : null;

    this.syncWizardVisual(this.playerRig, myState, true, dt);
    this.syncWizardVisual(this.enemyRig, enemyState, false, dt);

    // Camera choreography: TRUE FPP looking straight at opponent, TPP over-the-shoulder, or Lobby orbit!
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.isInMatch && this.cameraView === 'fpp') {
      // First-Person View: right at your R15 Hogwarts wizard's eyes looking across the meadow at the rival!
      desiredPos.set(
        this.playerRig.root.position.x,
        this.playerRig.root.position.y + 2.38,
        this.playerRig.root.position.z - 0.16,
      );
      desiredLook.set(
        this.enemyRig.root.position.x * 0.9,
        this.enemyRig.root.position.y + 1.85,
        this.enemyRig.root.position.z,
      );
      // Fast responsive tracking in FPP so Joystick strafe / Blink / Levita feels snappy
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredPos.x, 12, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredPos.y, 12, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredPos.z, 12, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, desiredLook.x, 10, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, desiredLook.y, 10, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, desiredLook.z, 10, dt);
    } else if (this.isInMatch && this.cameraView === 'tpp') {
      // Over-the-shoulder Third-Person Duel Camera looking past your R15 Harry Potter character!
      desiredPos.set(
        this.playerRig.root.position.x + 2.2,
        this.playerRig.root.position.y + 3.45,
        this.playerRig.root.position.z + 6.4,
      );
      desiredLook.set(
        this.enemyRig.root.position.x * 0.65,
        this.enemyRig.root.position.y + 1.85,
        this.enemyRig.root.position.z,
      );
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredPos.x, 7, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredPos.y, 7, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredPos.z, 7, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, desiredLook.x, 8, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, desiredLook.y, 8, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, desiredLook.z, 8, dt);
    } else {
      // Sanctuary Showcase: wide sunlit sweep across the Ancient Grasslands showing both R15 Hogwarts wizards far apart
      const a = Math.sin(this.elapsed * 0.14) * 0.62;
      desiredPos.set(Math.sin(a) * 24 + 5.5, 5.8 + Math.sin(this.elapsed * 0.25) * 0.45, Math.cos(a) * 26);
      desiredLook.set(0, 2.0, -2.0);
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredPos.x, 4.5, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredPos.y, 4.5, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredPos.z, 4.5, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, desiredLook.x, 5, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, desiredLook.y, 5, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, desiredLook.z, 5, dt);
    }

    this.camera.position.copy(this.camPos);
    if (this.cameraShake > 0.004) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 9, dt);
    }
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();

    // Update FPP wand + projectiles AFTER camera matrix updates so spells originate cleanly from FPP wand tip!
    this.syncFppWandAndShield(myState, dt);
    this.syncProjectilesAndClash(dt);
    this.updateBursts(dt);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      if (this.isSoftwareGl) window.clearTimeout(this.rafId);
      else cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.playerRig.r15.dispose();
    this.enemyRig.r15.dispose();
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
