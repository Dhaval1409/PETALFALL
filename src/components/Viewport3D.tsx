import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AccessoriesState,
  AnimationName,
  BodyType,
  CameraPreset,
  EquippedItem,
  FaceExpression,
  HairStyle,
  ItemHand,
  JointId,
  RigPoseMap,
  StudioTheme,
} from '../types/rig';
import { evaluateAnimationFrame } from '../three/animations';
import { RobloxCharacterRig } from '../three/robloxRig';
import { StagePropsManager } from '../three/stageProps';
import { computeEffectivePixelRatio, type GraphicsSettings } from '../types/graphics';
import {
  evaluateDayNightState,
  FUJI_BACKDROP_NIGHT_URL,
  LOBBY_BG_DAY_URL,
  LOBBY_FLOOR_URL,
  type TimeOfDayMode,
} from '../three/dayNightCycle';
import { createLobbyGardenPlinth } from '../three/lobbyGardenPlinth';

export interface Viewport3DProps {
  animation: AnimationName;
  isPlaying: boolean;
  speed: number;
  customPose: RigPoseMap;
  hairPhysics: boolean;
  showBones: boolean;
  selectedJoint: JointId;
  onSelectJoint: (joint: JointId) => void;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  accessories: AccessoriesState;
  shirtSrc: string | null;
  pantsSrc: string | null;
  equippedItem: EquippedItem;
  itemHand: ItemHand;
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  turntableSpin: boolean;
  studioTheme: StudioTheme;
  vaultOpen?: boolean;
  timeOfDayMode?: TimeOfDayMode;
  graphics: GraphicsSettings;
  onTemplatesComposited?: (urls: { shirtPreviewUrl: string; pantsPreviewUrl: string }) => void;
  onReady?: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  threeQuarter: { pos: [4.2, 3.85, 11.4], target: [0, 2.45, 0] },
  front: { pos: [0, 3.35, 11.8], target: [0, 2.45, 0] },
  back: { pos: [0, 3.35, -11.8], target: [0, 2.45, 0] },
  side: { pos: [11.6, 3.3, 0.5], target: [0, 2.45, 0] },
  headClose: { pos: [1.85, 4.85, 3.65], target: [0, 4.45, 0] },
  legsClose: { pos: [2.9, 1.55, 4.55], target: [0, 1.2, 0] },
};

const STUDIO_PALETTES: Record<
  StudioTheme,
  { bg: number; fog: number; plinthTop: number; plinthRim: number; gridLine: string; gridAccent: string; hemiSky: number; hemiGround: number }
> = {
  obsidian: {
    bg: 0x0f131b,
    fog: 0x0f131b,
    plinthTop: 0x191f2b,
    plinthRim: 0x334155,
    gridLine: 'rgba(148, 163, 184, 0.2)',
    gridAccent: 'rgba(245, 158, 11, 0.55)',
    hemiSky: 0xcbd5e1,
    hemiGround: 0x1e293b,
  },
  lightStudio: {
    bg: 0xe6e9ef,
    fog: 0xe6e9ef,
    plinthTop: 0xf4f6f9,
    plinthRim: 0x94a3b8,
    gridLine: 'rgba(51, 65, 85, 0.14)',
    gridAccent: 'rgba(217, 119, 6, 0.55)',
    hemiSky: 0xffffff,
    hemiGround: 0xcbd5e1,
  },
  warmSlate: {
    bg: 0x1c1917,
    fog: 0x1c1917,
    plinthTop: 0x292524,
    plinthRim: 0x57534e,
    gridLine: 'rgba(214, 211, 209, 0.16)',
    gridAccent: 'rgba(245, 158, 11, 0.58)',
    hemiSky: 0xfef3c7,
    hemiGround: 0x292524,
  },
};

function createTurntableDialTexture(
  lineColor: string,
  accentColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle concentric calibration rings
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  for (const r of [92, 156, 212, 240]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree ticks around perimeter
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const inner = isMajor ? 216 : 228;
    const outer = 242;
    ctx.strokeStyle = isMajor ? accentColor : lineColor;
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
    ctx.stroke();
  }

  // Subtle front indicator triangle at +Z (bottom of canvas when rotated -PI/2 on X)
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 204);
  ctx.lineTo(cx - 10, cy + 188);
  ctx.lineTo(cx + 10, cy + 188);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createRadialFloorFadeAlphaMap(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, half * 0.68, half, half, half * 0.99);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#dcdcdc');
  grad.addColorStop(0.85, '#555555');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Reusable scratch vectors to ensure zero GC inside the render loop
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export function Viewport3D(props: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest mutable props inside refs so WebGL never remounts on UI updates
  const propsRef = useRef(props);
  propsRef.current = props;

  const rigRef = useRef<RobloxCharacterRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    hemiLight: THREE.HemisphereLight;
    plinthTopMat: THREE.MeshStandardMaterial;
    floorMat: THREE.MeshStandardMaterial;
    plinthRimMat: THREE.MeshStandardMaterial;
    dialMat: THREE.MeshBasicMaterial;
    dialTex: THREE.CanvasTexture | null;
    maxAniso: number;
  } | null>(null);
  const camTransitionRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.target),
  });

  // Trigger smooth camera preset transition when requested
  useEffect(() => {
    const preset = CAMERA_PRESETS[props.cameraPreset];
    camTransitionRef.current.pos.set(...preset.pos);
    camTransitionRef.current.target.set(...preset.target);
    camTransitionRef.current.active = true;
  }, [props.cameraPreset, props.cameraRequestNonce]);

  // Sync rig bone gizmos & selection ring
  useEffect(() => {
    rigRef.current?.setShowBones(props.showBones);
    rigRef.current?.setSelectedJoint(props.selectedJoint);
  }, [props.showBones, props.selectedJoint]);

  // Sync equipped weapon / item prop & wield hand
  useEffect(() => {
    rigRef.current?.setEquippedItem(props.equippedItem, props.itemHand);
  }, [props.equippedItem, props.itemHand]);

  // Sync secondary 3D wearable Accessories layer (Wings, Long Capes, Headphones)
  useEffect(() => {
    rigRef.current?.setAccessories(props.accessories);
  }, [props.accessories]);

  // Sync studio theme colors
  useEffect(() => {
    const obj = sceneObjectsRef.current;
    if (!obj) return;
    const pal = STUDIO_PALETTES[props.studioTheme];
    obj.scene.background = new THREE.Color(pal.bg);
    obj.scene.fog = new THREE.FogExp2(pal.fog, 0.022);
    obj.hemiLight.color.setHex(pal.hemiSky);
    obj.hemiLight.groundColor.setHex(pal.hemiGround);
    obj.plinthTopMat.color.setHex(pal.plinthTop);
    obj.floorMat.color.setHex(pal.plinthTop);
    obj.plinthRimMat.color.setHex(pal.plinthRim);

    obj.dialTex?.dispose();
    const nextDial = createTurntableDialTexture(pal.gridLine, pal.gridAccent, obj.maxAniso);
    obj.dialTex = nextDial;
    obj.dialMat.map = nextDial;
    obj.dialMat.needsUpdate = true;
  }, [props.studioTheme]);

  // Sync clothing, skin, hair, and face appearance asynchronously
  useEffect(() => {
    let cancelled = false;
    const rig = rigRef.current;
    const renderer = rendererRef.current;
    if (!rig || !renderer) return;

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    rig
      .applyAppearance(
        {
          bodyType: props.bodyType,
          skinColor: props.skinColor,
          hairStyle: props.hairStyle,
          hairColor: props.hairColor,
          faceExpression: props.faceExpression,
          shirtSrc: props.shirtSrc,
          pantsSrc: props.pantsSrc,
        },
        maxAniso,
      )
      .then((urls) => {
        if (!cancelled) {
          propsRef.current.onTemplatesComposited?.(urls);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    props.bodyType,
    props.skinColor,
    props.hairStyle,
    props.hairColor,
    props.faceExpression,
    props.shirtSrc,
    props.pantsSrc,
  ]);

  // One-time WebGL Scene & Renderer lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) from renderer string
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const initialGfx = propsRef.current.graphics;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && initialGfx.preset !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(computeEffectivePixelRatio(initialGfx.resolutionScale, isSoftwareGl));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.setSize(width, height, false);
    const initialShadows = !isSoftwareGl && initialGfx.shadows !== 'off';
    renderer.shadowMap.enabled = initialShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const initialPal = STUDIO_PALETTES[propsRef.current.studioTheme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialPal.bg);
    scene.fog = new THREE.FogExp2(initialPal.fog, 0.022);

    // Mandatory studio environment map via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    const startCam = CAMERA_PRESETS[propsRef.current.cameraPreset];
    camera.position.set(...startCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.minDistance = 2.6;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();

    // Cancel camera transition if user manually grabs the orbit view
    const onControlStart = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Studio Lighting Rig (warm key + cool hemisphere + crisp rim)
    const hemiLight = new THREE.HemisphereLight(initialPal.hemiSky, initialPal.hemiGround, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(5.2, 8.8, 6.4);
    keyLight.castShadow = initialShadows;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 7.5;
    keyLight.shadow.camera.bottom = -2.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
    rimLight.position.set(-5.5, 5.2, -5.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.42);
    fillLight.position.set(-4.5, 3.0, 4.2);
    scene.add(fillLight);

    // Multi-part Architectural Studio Turntable Plinth (grounded so character stands at y=0)
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const plinthTopMat = new THREE.MeshStandardMaterial({
      color: initialPal.plinthTop,
      roughness: 0.78,
      metalness: 0.08,
    });
    const plinthRimMat = new THREE.MeshStandardMaterial({
      color: initialPal.plinthRim,
      roughness: 0.28,
      metalness: 0.75,
    });

    // Main circular deck (top surface at y = 0.0)
    const deckGeo = new THREE.CylinderGeometry(2.55, 2.68, 0.24, 56);
    const deckMesh = new THREE.Mesh(deckGeo, plinthTopMat);
    deckMesh.position.y = -0.12;
    deckMesh.receiveShadow = true;
    stageGroup.add(deckMesh);

    // Machined metallic outer bevel collar
    const rimGeo = new THREE.TorusGeometry(2.58, 0.045, 14, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, plinthRimMat);
    rimMesh.position.y = -0.025;
    stageGroup.add(rimMesh);

    // Stepped lower studio base
    const subBaseGeo = new THREE.CylinderGeometry(3.05, 3.22, 0.16, 56);
    const subBaseMesh = new THREE.Mesh(subBaseGeo, plinthTopMat);
    subBaseMesh.position.y = -0.32;
    subBaseMesh.receiveShadow = true;
    stageGroup.add(subBaseMesh);

    // Infinite seamless studio floor plane beneath the plinth (separate mat so Lobby Day/Night blends horizon smoothly)
    const floorMat = new THREE.MeshStandardMaterial({
      color: initialPal.plinthTop,
      roughness: 0.84,
      metalness: 0.05,
    });
    const floorGeo = new THREE.PlaneGeometry(90, 90);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.4;
    floorMesh.receiveShadow = true;
    floorMesh.visible = !(!propsRef.current.vaultOpen && propsRef.current.studioTheme === 'obsidian');
    stageGroup.add(floorMesh);

    // Panoramic Mt. Fuji Lobby Backdrop (Day/Night crossfade behind Lobby turntable)
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
    const fujiNightTex = texLoader.load(FUJI_BACKDROP_NIGHT_URL);
    fujiNightTex.colorSpace = THREE.SRGBColorSpace;
    const fujiDayTex = texLoader.load(LOBBY_BG_DAY_URL);
    fujiDayTex.colorSpace = THREE.SRGBColorSpace;
    const lobbyFloorTex = texLoader.load(LOBBY_FLOOR_URL);
    lobbyFloorTex.colorSpace = THREE.SRGBColorSpace;
    lobbyFloorTex.anisotropy = maxAniso;
    lobbyFloorTex.wrapS = THREE.ClampToEdgeWrapping;
    lobbyFloorTex.wrapT = THREE.ClampToEdgeWrapping;

    const lobbyGroundAlphaTex = createRadialFloorFadeAlphaMap();
    const lobbyGroundMat = new THREE.MeshStandardMaterial({
      map: lobbyFloorTex,
      alphaMap: lobbyGroundAlphaTex,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const lobbyGroundGeo = new THREE.PlaneGeometry(66, 66);
    lobbyGroundGeo.rotateX(-Math.PI / 2);
    const lobbyGroundMesh = new THREE.Mesh(lobbyGroundGeo, lobbyGroundMat);
    lobbyGroundMesh.position.y = -0.392;
    lobbyGroundMesh.receiveShadow = true;
    lobbyGroundMesh.visible =
      !propsRef.current.vaultOpen && propsRef.current.studioTheme === 'obsidian';
    stageGroup.add(lobbyGroundMesh);

    const fujiBackdropGroup = new THREE.Group();
    const fujiBackdropGeo = new THREE.PlaneGeometry(80, 44, 28, 1);
    const fujiPos = fujiBackdropGeo.attributes.position;
    for (let i = 0; i < fujiPos.count; i++) {
      const px = fujiPos.getX(i);
      // Gentle cinematic curve wrapping subtly around the avatar
      const curveZ = (px * px) * 0.0062;
      fujiPos.setZ(i, curveZ);
    }
    fujiBackdropGeo.computeVertexNormals();

    const initialLobbyDn = evaluateDayNightState(propsRef.current.timeOfDayMode ?? 'auto');
    let lobbyDayFactor = initialLobbyDn.dayFactor;
    let lastLobbyDnPollMs = performance.now();
    let lastLobbyTimeMode: TimeOfDayMode = propsRef.current.timeOfDayMode ?? 'auto';
    let targetLobbyDn = initialLobbyDn;
    let wasLobbyScenic = false;

    const fujiNightMat = new THREE.MeshBasicMaterial({
      map: fujiNightTex,
      color: 0xffffff,
      fog: false,
      depthWrite: false,
    });
    const fujiNightMesh = new THREE.Mesh(fujiBackdropGeo, fujiNightMat);
    fujiNightMesh.position.set(0, 6.2, -31.5);
    fujiNightMesh.renderOrder = -2;
    fujiBackdropGroup.add(fujiNightMesh);

    const fujiDayMat = new THREE.MeshBasicMaterial({
      map: fujiDayTex,
      color: 0xffffff,
      transparent: true,
      opacity: lobbyDayFactor,
      fog: false,
      depthWrite: false,
    });
    const fujiDayMesh = new THREE.Mesh(fujiBackdropGeo, fujiDayMat);
    fujiDayMesh.position.set(0, 6.2, -31.0);
    fujiDayMesh.renderOrder = -1;
    fujiBackdropGroup.add(fujiDayMesh);
    fujiBackdropGroup.visible =
      !propsRef.current.vaultOpen && propsRef.current.studioTheme === 'obsidian';
    scene.add(fujiBackdropGroup);

    const _lobbyBgColor = new THREE.Color(initialPal.bg);
    const _lobbyFogColor = new THREE.Color(initialPal.fog);
    const _lobbyFloorColor = new THREE.Color(initialPal.plinthTop);
    const _lobbyFloorDayTint = new THREE.Color(0x9bc4df);
    const _lobbyGroundTint = new THREE.Color(0xffffff);
    const _lobbyGroundDayColor = new THREE.Color(0xffffff);
    const _lobbyGroundGoldenColor = new THREE.Color(0xffd8b6);
    const _lobbyHemiSky = new THREE.Color(initialPal.hemiSky);
    const _lobbyHemiGround = new THREE.Color(initialPal.hemiGround);
    const _lobbyKeyColor = new THREE.Color(0xfff4e6);
    const _lobbyRimColor = new THREE.Color(0x93c5fd);

    // Measurement dial overlay on turntable deck (offset +0.004 + polygonOffset to avoid Z-fighting)
    const dialTex = createTurntableDialTexture(initialPal.gridLine, initialPal.gridAccent, maxAniso);
    const dialMat = new THREE.MeshBasicMaterial({
      map: dialTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dialGeo = new THREE.PlaneGeometry(4.95, 4.95);
    dialGeo.rotateX(-Math.PI / 2);
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.y = 0.004;
    dialMesh.visible = !(!propsRef.current.vaultOpen && propsRef.current.studioTheme === 'obsidian');
    stageGroup.add(dialMesh);

    // 3D Grass, Mossy Stone & Blooming Sakura Flower Garden overlay on the Lobby plinth
    const lobbyGardenPlinth = createLobbyGardenPlinth(maxAniso);
    lobbyGardenPlinth.group.visible =
      !propsRef.current.vaultOpen && propsRef.current.studioTheme === 'obsidian';
    stageGroup.add(lobbyGardenPlinth.group);

    // Contact shadow plane directly under feet
    const contactTex = createContactShadowTexture();
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const contactGeo = new THREE.PlaneGeometry(3.2, 3.2);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.position.y = 0.008;
    stageGroup.add(contactMesh);

    sceneObjectsRef.current = {
      scene,
      hemiLight,
      plinthTopMat,
      floorMat,
      plinthRimMat,
      dialMat,
      dialTex,
      maxAniso,
    };

    // Instantiate the Roblox R15+ Rig & grounded Stage Props (Bicycle / Campfire)
    const rig = new RobloxCharacterRig();
    rig.setShowBones(propsRef.current.showBones);
    rig.setSelectedJoint(propsRef.current.selectedJoint);
    rig.setEquippedItem(propsRef.current.equippedItem, propsRef.current.itemHand);
    rig.setAccessories(propsRef.current.accessories);
    const stageProps = new StagePropsManager();
    rig.root.add(stageProps.group);
    scene.add(rig.root);
    rigRef.current = rig;

    // Initial appearance application
    rig
      .applyAppearance(
        {
          bodyType: propsRef.current.bodyType,
          skinColor: propsRef.current.skinColor,
          hairStyle: propsRef.current.hairStyle,
          hairColor: propsRef.current.hairColor,
          faceExpression: propsRef.current.faceExpression,
          shirtSrc: propsRef.current.shirtSrc,
          pantsSrc: propsRef.current.pantsSrc,
        },
        maxAniso,
      )
      .then((urls) => {
        propsRef.current.onTemplatesComposited?.(urls);
      });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for direct 3D limb/joint selection on click (ignores orbit drags)
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // User orbited camera rather than clicking a limb

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(rig.clickableMeshes, false);
      if (hits.length > 0) {
        const hitJoint = hits[0].object.userData.jointId as JointId | undefined;
        if (hitJoint) {
          propsRef.current.onSelectJoint(hitJoint);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Track viewport dimensions & smooth right-half stage offset whenever the Left Vault panel is open
    const computeVaultOffsetPx = (w: number, open: boolean) => {
      if (!open) return 0;
      const leftPanelW = Math.min(520, w * 0.49) + 8;
      return leftPanelW * 0.5;
    };
    const computeTargetFov = (w: number, h: number, open: boolean) => {
      const aspect = w / Math.max(1, h);
      const portraitBoost = aspect < 0.85 ? Math.min(16, (0.85 - aspect) * 38) : 0;
      const baseFov = open && w < 960 ? 44 : 38;
      return baseFov + portraitBoost;
    };
    let viewportW = width;
    let viewportH = height;
    let currentOffsetPx = computeVaultOffsetPx(width, Boolean(propsRef.current.vaultOpen));
    let currentFov = computeTargetFov(width, height, Boolean(propsRef.current.vaultOpen));
    camera.fov = currentFov;
    if (currentOffsetPx > 0.25) {
      camera.setViewOffset(viewportW, viewportH, -currentOffsetPx, 0, viewportW, viewportH);
    }
    camera.updateProjectionMatrix();

    // Bulletproof viewport resize & live graphics sync for rotation, fullscreen & quality changes
    let appliedPixelRatio = computeEffectivePixelRatio(initialGfx.resolutionScale, isSoftwareGl);
    let appliedShadowOn = initialShadows;
    const syncViewportSize = (force = false) => {
      const gfx = propsRef.current.graphics;
      const targetDpr = computeEffectivePixelRatio(gfx.resolutionScale, isSoftwareGl);
      const wantShadow = !isSoftwareGl && gfx.shadows !== 'off';
      if (wantShadow !== appliedShadowOn) {
        appliedShadowOn = wantShadow;
        renderer.shadowMap.enabled = wantShadow;
        keyLight.castShadow = wantShadow;
        renderer.shadowMap.needsUpdate = true;
      }
      const nextW = Math.max(1, Math.floor(container.clientWidth || window.innerWidth));
      const nextH = Math.max(1, Math.floor(container.clientHeight || window.innerHeight));
      const dprChanged = Math.abs(targetDpr - appliedPixelRatio) > 0.01;
      if (!force && !dprChanged && nextW === viewportW && nextH === viewportH) return;
      viewportW = nextW;
      viewportH = nextH;
      appliedPixelRatio = targetDpr;
      renderer.setPixelRatio(targetDpr);
      camera.aspect = viewportW / viewportH;
      if (currentOffsetPx > 0.25) {
        camera.setViewOffset(viewportW, viewportH, -currentOffsetPx, 0, viewportW, viewportH);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      renderer.setSize(viewportW, viewportH, false);
    };

    const onViewportResizeEvent = () => syncViewportSize(true);
    const resizeObserver = new ResizeObserver(() => syncViewportSize(false));
    resizeObserver.observe(container);
    window.addEventListener('resize', onViewportResizeEvent);
    window.addEventListener('orientationchange', onViewportResizeEvent);
    document.addEventListener('fullscreenchange', onViewportResizeEvent);
    document.addEventListener('webkitfullscreenchange', onViewportResizeEvent);
    window.visualViewport?.addEventListener('resize', onViewportResizeEvent);

    // Animation loop with software-WebGL fence pacing (`afterDraw`)
    let frameId = 0;
    let disposed = false;
    let animTime = 0;
    let lastTimestamp = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      syncViewportSize(false);
      const now = performance.now();
      const rawDelta = Math.min((now - lastTimestamp) / 1000, 0.08);
      lastTimestamp = now;

      const cur = propsRef.current;

      // Smoothly shift camera framing dead-center into the open right half on ALL screen sizes when Vault is open
      const targetOffsetPx = computeVaultOffsetPx(viewportW, Boolean(cur.vaultOpen));
      const targetFov = computeTargetFov(viewportW, viewportH, Boolean(cur.vaultOpen));
      const offsetChanged = Math.abs(currentOffsetPx - targetOffsetPx) > 0.25;
      const fovChanged = Math.abs(currentFov - targetFov) > 0.08;
      if (offsetChanged || fovChanged) {
        if (offsetChanged) {
          currentOffsetPx = THREE.MathUtils.damp(currentOffsetPx, targetOffsetPx, 9.5, rawDelta);
        }
        if (fovChanged) {
          currentFov = THREE.MathUtils.damp(currentFov, targetFov, 9.5, rawDelta);
          camera.fov = currentFov;
        }
        if (Math.abs(currentOffsetPx) < 0.25 && targetOffsetPx === 0) {
          currentOffsetPx = 0;
          camera.clearViewOffset();
        } else {
          camera.setViewOffset(viewportW, viewportH, -currentOffsetPx, 0, viewportW, viewportH);
        }
        camera.updateProjectionMatrix();
      }

      if (cur.isPlaying && cur.animation !== 'custom') {
        animTime += rawDelta * cur.speed;
      }

      const frame = evaluateAnimationFrame(cur.animation, animTime, cur.customPose, cur.itemHand);
      rig.applyPose(
        frame.pose,
        frame.rootOffsetY,
        rawDelta,
        cur.hairPhysics && cur.animation !== 'tpose' && cur.animation !== 'custom',
        false,
        {
          offsetX: frame.rootOffsetX,
          offsetZ: frame.rootOffsetZ,
          pitchX: frame.rootPitchX,
          yawY: frame.rootYawY,
          directRootRotation: frame.directRootRotation,
        },
      );
      rig.updatePropEffects(cur.animation, animTime, cur.isPlaying);
      rig.updateAccessories(cur.animation, animTime, cur.isPlaying, rawDelta);
      stageProps.update(cur.animation, animTime, cur.isPlaying, rawDelta);

      // Modulate contact shadow subtly during jumps, flips, and stage props
      const isStageScene =
        cur.animation === 'bikeRide' ||
        cur.animation === 'campfireSit' ||
        cur.animation === 'darkKingThrone' ||
        cur.animation === 'floatingMeditation' ||
        cur.animation === 'swordThrone' ||
        cur.animation === 'skyEmperor' ||
        cur.animation === 'royalKneel';
      const shadowScale = isStageScene
        ? 1.25
        : THREE.MathUtils.clamp(1 - Math.max(0, frame.rootOffsetY) * 0.22, 0.45, 1.08);
      contactMesh.scale.set(shadowScale, shadowScale, 1);
      contactMesh.position.x = THREE.MathUtils.damp(contactMesh.position.x, isStageScene ? 0 : (frame.rootOffsetX ?? 0), 12, rawDelta);
      contactMesh.position.z = THREE.MathUtils.damp(contactMesh.position.z, isStageScene ? 0 : (frame.rootOffsetZ ?? 0), 12, rawDelta);
      contactMat.opacity = isStageScene
        ? 0.42
        : THREE.MathUtils.clamp(0.54 - Math.max(0, frame.rootOffsetY) * 0.2, 0.14, 0.62);

      // Optional turntable spin
      if (cur.turntableSpin) {
        rig.root.rotation.y += rawDelta * 0.55;
        dialMesh.rotation.z -= rawDelta * 0.55;
      } else {
        // Gently settle character facing forward when turntable stops
        rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, 0, 5, rawDelta);
      }

      // Smooth damped camera preset transitions
      if (camTransitionRef.current.active) {
        _camGoalPos.copy(camTransitionRef.current.pos);
        _camGoalTarget.copy(camTransitionRef.current.target);
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, rawDelta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, rawDelta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, rawDelta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, rawDelta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, rawDelta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, rawDelta);

        if (
          camera.position.distanceTo(_camGoalPos) < 0.025 &&
          controls.target.distanceTo(_camGoalTarget) < 0.025
        ) {
          camTransitionRef.current.active = false;
        }
      }

      // Real-Time Day / Night Mt. Fuji Lobby Backdrop & Lighting
      const showLobbyScenic = !cur.vaultOpen && cur.studioTheme === 'obsidian';
      fujiBackdropGroup.visible = showLobbyScenic;
      lobbyGroundMesh.visible = showLobbyScenic;
      floorMesh.visible = !showLobbyScenic;
      lobbyGardenPlinth.group.visible = showLobbyScenic;
      dialMesh.visible = !showLobbyScenic;
      if (showLobbyScenic) {
        const desiredMode: TimeOfDayMode = cur.timeOfDayMode ?? 'auto';
        if (desiredMode !== lastLobbyTimeMode || now - lastLobbyDnPollMs >= 2000) {
          lastLobbyTimeMode = desiredMode;
          lastLobbyDnPollMs = now;
          targetLobbyDn = evaluateDayNightState(desiredMode);
        }
        lobbyDayFactor = THREE.MathUtils.damp(lobbyDayFactor, targetLobbyDn.dayFactor, 3.6, rawDelta);

        // Keep lobby_bg_day 100% opaque in Day & early Sunset so night stars/moon never bleed through
        const skyDayOpacity = THREE.MathUtils.smoothstep(lobbyDayFactor, 0.06, 0.56);
        fujiDayMat.opacity = skyDayOpacity;
        fujiDayMesh.visible = skyDayOpacity > 0.01;
        fujiNightMesh.visible = skyDayOpacity < 0.99;

        // Warm golden-hour sky tint during sunrise/sunset instead of ghostly night bleed
        fujiDayMat.color.setHex(0xffffff);
        if (targetLobbyDn.goldenFactor > 0.01) {
          fujiDayMat.color.lerp(_lobbyGroundGoldenColor, targetLobbyDn.goldenFactor * 0.35);
        }

        fujiBackdropGroup.rotation.y = Math.atan2(camera.position.x, camera.position.z);
        lobbyGardenPlinth.update(now * 0.001, lobbyDayFactor, targetLobbyDn.goldenFactor);

        const blendRate = wasLobbyScenic ? 1 - Math.exp(-3.6 * rawDelta) : 1;
        _lobbyBgColor.setHex(targetLobbyDn.skyBgHex);
        _lobbyFogColor.setHex(targetLobbyDn.fogHex);
        _lobbyFloorColor.setHex(lobbyDayFactor >= 0.5 ? 0x628098 : 0x111726).lerp(
          _lobbyFloorDayTint,
          Math.max(0, lobbyDayFactor - 0.35) * 0.45,
        );
        _lobbyGroundTint.setHex(0x2b395c).lerp(_lobbyGroundDayColor, lobbyDayFactor);
        if (targetLobbyDn.goldenFactor > 0.01) {
          _lobbyGroundTint.lerp(_lobbyGroundGoldenColor, targetLobbyDn.goldenFactor * 0.38);
        }
        _lobbyHemiSky.setHex(targetLobbyDn.hemiSkyHex);
        _lobbyHemiGround.setHex(targetLobbyDn.hemiGroundHex);
        _lobbyKeyColor.setHex(targetLobbyDn.sunHex);
        _lobbyRimColor.setHex(targetLobbyDn.rimHex);

        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(_lobbyBgColor, blendRate);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(_lobbyFogColor, blendRate);
          scene.fog.density = THREE.MathUtils.lerp(0.015, 0.0085, lobbyDayFactor);
        }
        floorMat.color.lerp(_lobbyFloorColor, blendRate);
        lobbyGroundMat.color.lerp(_lobbyGroundTint, blendRate);
        hemiLight.color.lerp(_lobbyHemiSky, blendRate);
        hemiLight.groundColor.lerp(_lobbyHemiGround, blendRate);
        hemiLight.intensity = THREE.MathUtils.damp(
          hemiLight.intensity,
          THREE.MathUtils.lerp(0.42, 1.18, lobbyDayFactor),
          3.6,
          rawDelta,
        );
        keyLight.color.lerp(_lobbyKeyColor, blendRate);
        keyLight.intensity = THREE.MathUtils.damp(
          keyLight.intensity,
          THREE.MathUtils.lerp(1.05, 2.25, lobbyDayFactor),
          3.6,
          rawDelta,
        );
        fillLight.intensity = THREE.MathUtils.damp(
          fillLight.intensity,
          THREE.MathUtils.lerp(0.12, 0.45, lobbyDayFactor),
          3.6,
          rawDelta,
        );
        scene.environmentIntensity = THREE.MathUtils.damp(
          scene.environmentIntensity,
          THREE.MathUtils.lerp(0.22, 0.68, lobbyDayFactor),
          3.6,
          rawDelta,
        );
        rimLight.color.lerp(_lobbyRimColor, blendRate);
        wasLobbyScenic = true;
      } else if (wasLobbyScenic) {
        const pal = STUDIO_PALETTES[cur.studioTheme];
        if (scene.background instanceof THREE.Color) scene.background.setHex(pal.bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(pal.fog);
          scene.fog.density = 0.022;
        }
        floorMat.color.setHex(pal.plinthTop);
        hemiLight.color.setHex(pal.hemiSky);
        hemiLight.groundColor.setHex(pal.hemiGround);
        hemiLight.intensity = 0.72;
        keyLight.color.setHex(0xfff4e6);
        keyLight.intensity = 1.85;
        fillLight.intensity = 0.42;
        scene.environmentIntensity = 0.65;
        rimLight.color.setHex(0x93c5fd);
        wasLobbyScenic = false;
      }

      controls.update();
      renderer.render(scene, camera);

      if (!notifiedReady) {
        notifiedReady = true;
        propsRef.current.onReady?.();
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    let notifiedReady = false;
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', onViewportResizeEvent);
      window.removeEventListener('orientationchange', onViewportResizeEvent);
      document.removeEventListener('fullscreenchange', onViewportResizeEvent);
      document.removeEventListener('webkitfullscreenchange', onViewportResizeEvent);
      window.visualViewport?.removeEventListener('resize', onViewportResizeEvent);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      stageProps.dispose();
      rig.dispose();
      envRT.dispose();
      deckGeo.dispose();
      rimGeo.dispose();
      subBaseGeo.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      lobbyGroundGeo.dispose();
      lobbyGroundMat.dispose();
      lobbyFloorTex.dispose();
      lobbyGroundAlphaTex.dispose();
      lobbyGardenPlinth.dispose();
      fujiBackdropGeo.dispose();
      fujiNightMat.dispose();
      fujiDayMat.dispose();
      fujiNightTex.dispose();
      fujiDayTex.dispose();
      dialGeo.dispose();
      contactGeo.dispose();
      plinthTopMat.dispose();
      plinthRimMat.dispose();
      dialMat.dispose();
      contactMat.dispose();
      contactTex.dispose();
      sceneObjectsRef.current?.dialTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0f131b] text-slate-200 z-20">
          <div className="text-center space-y-2 px-6">
            <p className="font-display text-lg font-semibold">WebGL Context Suspended</p>
            <p className="text-sm text-slate-400">
              Restoring the 3D viewport automatically. Reload if it does not resume.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
