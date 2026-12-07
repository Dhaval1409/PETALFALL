import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CollisionWorld, SurfaceType } from './collision';
import { ATMOSPHERE_PRESETS, AtmosphereConfig, MAP_SIZE, ShaderStyle, TimeOfDay, WATER_LEVEL } from './mapConfig';
import {
  buildHillsideTramCurve,
  buildMonorailLoopCurve,
  buildRoadNetwork,
  buildTramCurve,
  getCoastZ,
  getNearestRoadSample,
  getOceanWaveHeight,
  getTerrainHeight,
  ISLAND_CENTER,
  RoadPath,
} from './terrain';
import { createSkyTexture, createWorldTextures, WorldTextures } from './textures';

export interface MinimapBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  angle: number;
}

export interface WorldBuildOptions {
  qualityTier?: 'low' | 'medium' | 'high' | 'ultra';
  isMobileTouch?: boolean;
  shadowsEnabled?: boolean;
}

export interface MinimapDynamicState {
  coastTramX: number;
  coastTramZ: number;
  hillTramX: number;
  hillTramZ: number;
  monorails: Array<{ x: number; z: number }>;
}

export interface BuiltWorld {
  roads: RoadPath[];
  minimapBuildings: MinimapBuilding[];
  collision: CollisionWorld;
  textures: WorldTextures;
  update: (
    timeSec: number,
    dt: number,
    camX?: number,
    camZ?: number,
    followX?: number,
    followZ?: number,
  ) => void;
  setAtmosphere: (tod: TimeOfDay) => void;
  setShaderStyle: (style: ShaderStyle) => void;
  getSunPosition: () => THREE.Vector3;
  setUnderwaterFog: (underwater: boolean) => void;
  getTrainTransform: (outPos: THREE.Vector3) => { yaw: number; speed: number; stopped: boolean };
  getMinimapDynamicState: () => MinimapDynamicState;
  sampleGroundY: (x: number, z: number) => number;
  dispose: () => void;
}

// Helper to accumulate transformed Box/Prism geometries per material key for ultra-low draw calls
class GeometryBatcher {
  private buckets = new Map<string, THREE.BufferGeometry[]>();
  private tempMat = new THREE.Matrix4();
  private tempQuat = new THREE.Quaternion();
  private tempEuler = new THREE.Euler();
  private tempPos = new THREE.Vector3();
  private tempScale = new THREE.Vector3();

  private normalizeGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
    if (!nonIndexed.attributes.normal) {
      nonIndexed.computeVertexNormals();
    }
    if (!nonIndexed.attributes.uv) {
      const count = nonIndexed.attributes.position.count;
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes if any so mergeGeometries never mismatches
    for (const key of Object.keys(nonIndexed.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIndexed.deleteAttribute(key);
      }
    }
    return nonIndexed;
  }

  public addGeometry(
    bucket: string,
    baseGeo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    rotX = 0,
    rotZ = 0,
  ): void {
    const g = this.normalizeGeo(baseGeo.clone());
    this.tempEuler.set(rotX, rotY, rotZ, 'YXZ');
    this.tempQuat.setFromEuler(this.tempEuler);
    this.tempPos.set(x, y, z);
    this.tempScale.set(sx, sy, sz);
    this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
    g.applyMatrix4(this.tempMat);

    let list = this.buckets.get(bucket);
    if (!list) {
      list = [];
      this.buckets.set(bucket, list);
    }
    list.push(g);
  }

  public flushIntoScene(
    scene: THREE.Scene,
    materials: Record<string, THREE.Material>,
    castShadowBuckets: Set<string>,
  ): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const [key, geos] of this.buckets.entries()) {
      const mat = materials[key];
      if (!mat || geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = castShadowBuckets.has(key);
      mesh.receiveShadow = true;
      scene.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }
}

// Deterministic PRNG for repeatable 2km x 2km city layout
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Create a pitched gable prism geometry centered at origin X/Z, bottom at Y=0, height=1, width=1, depth=1
function createGableRoofGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    steps: 1,
  });
  // Extrude is along +Z from 0..1; shift so centered on Z (-0.5..0.5)
  geo.translate(0, 0, -0.5);
  return geo;
}

// Create a battered/angled retaining wall cross-section extruded along length
function createBatteredWallGeometry(bottomThick: number, topThick: number, height: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-bottomThick / 2, 0);
  shape.lineTo(bottomThick / 2, 0);
  shape.lineTo(topThick / 2, height);
  shape.lineTo(-bottomThick / 2, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  return geo;
}

export function buildShiozakiWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  options?: WorldBuildOptions,
): BuiltWorld {
  const qualityTier = options?.qualityTier ?? (isSoftwareGl ? 'low' : 'high');
  const isMobileTouch = options?.isMobileTouch ?? false;
  const shadowsEnabled = (options?.shadowsEnabled ?? true) && !isSoftwareGl;
  const lowBudget = isSoftwareGl || isMobileTouch || qualityTier === 'low';
  const medBudget = !lowBudget && qualityTier === 'medium';
  const ultraBudget = !lowBudget && qualityTier === 'ultra';
  const foliageCastShadow = shadowsEnabled && (qualityTier === 'high' || qualityTier === 'ultra');
  const treeScale = lowBudget ? 0.58 : medBudget ? 0.78 : 1.0;

  const rand = mulberry32(20261130);
  const collision = new CollisionWorld();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = createWorldTextures(maxAniso);
  const roads = buildRoadNetwork();
  const tramCurve = buildTramCurve();
  const hillsideTramCurve = buildHillsideTramCurve();
  const minimapBuildings: MinimapBuilding[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  // --------------------------------------------------------------------------
  // 1. Lighting & Sky Dome Rig (Equirectangular Sky Maps with Seamless Fallback)
  // --------------------------------------------------------------------------
  const SKY_IMAGE_URLS: Partial<Record<TimeOfDay, string>> = {
    noon: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796130676/sky_noon.png',
    morning: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796130682/sky_morning.png',
    sunset: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796130688/sky_sunset.png',
  };

  let currentTod: TimeOfDay = 'noon';
  let currentShaderStyle: ShaderStyle = 'realistic';
  let isDisposed = false;

  const initialAtmo: AtmosphereConfig = ATMOSPHERE_PRESETS.noon;
  const worldShaderUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(...initialAtmo.sunPosition).normalize() },
    uSkyReflectColor: { value: new THREE.Color(initialAtmo.hemiSky) },
    uSunColor: { value: new THREE.Color(initialAtmo.sunColor) },
    uShaderMix: { value: 1.0 },
    uAestheticBoost: { value: 0.35 },
  };
  scene.fog = new THREE.FogExp2(initialAtmo.fogColor, initialAtmo.fogDensity);

  const hemiLight = new THREE.HemisphereLight(
    initialAtmo.hemiSky,
    initialAtmo.hemiGround,
    initialAtmo.hemiIntensity,
  );
  hemiLight.position.set(0, 200, 0);
  scene.add(hemiLight);

  const shadowMapSize = lowBudget ? 1024 : medBudget ? 1536 : 2048;
  const shadowExtent = lowBudget ? 90 : medBudget ? 115 : 135;
  const sunLight = new THREE.DirectionalLight(initialAtmo.sunColor, initialAtmo.sunIntensity);
  sunLight.position.set(...initialAtmo.sunPosition);
  sunLight.castShadow = shadowsEnabled;
  sunLight.shadow.mapSize.width = shadowMapSize;
  sunLight.shadow.mapSize.height = shadowMapSize;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 900;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle cool rim/fill light from the ocean side for coastal depth
  const oceanBounceLight = new THREE.DirectionalLight(0x8fd6ff, 0.45);
  oceanBounceLight.position.set(0, 80, 600);
  scene.add(oceanBounceLight);

  let fallbackSkyTexture = createSkyTexture(initialAtmo);
  const loadedSkyTextures: Partial<Record<TimeOfDay, THREE.Texture>> = {};
  const skyGeo = new THREE.SphereGeometry(2350, 36, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: fallbackSkyTexture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);
  disposableGeos.push(skyGeo);
  disposableMats.push(skyMat);

  const skyLoader = new THREE.TextureLoader();
  skyLoader.setCrossOrigin('anonymous');
  (['noon', 'morning', 'sunset'] as const).forEach((tod) => {
    const url = SKY_IMAGE_URLS[tod];
    if (!url) return;
    skyLoader.load(
      url,
      (tex) => {
        if (isDisposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, maxAniso);
        tex.needsUpdate = true;
        loadedSkyTextures[tod] = tex;
        disposableTexs.push(tex);
        if (currentTod === tod) {
          skyMat.map = tex;
          skyMat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        // Seamless procedural sky fallback already active
      },
    );
  });

  const SURFACE_TEXTURE_URLS = {
    grassGround: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201744/grassGround.png',
    asphalt: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201776/._asphalt.png',
    alleyStone: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201789/alleyStone.png',
    plazaTile: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201814/plazaTile.png',
    sandBeach: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201827/sandBeach.png',
    dirtPath: 'https://res.cloudinary.com/xbicmhte/image/upload/v1796201836/dirtPath.png',
  } as const;

  const loadSurfaceTexture = (url: string, onLoaded: (tex: THREE.Texture) => void) => {
    skyLoader.load(
      url,
      (tex) => {
        if (isDisposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, maxAniso);
        tex.needsUpdate = true;
        disposableTexs.push(tex);
        onLoaded(tex);
      },
      undefined,
      () => {
        // Keep procedural fallback silently
      },
    );
  };

  // --------------------------------------------------------------------------
  // 2. 2km x 2km Terrain + Outer Coastal Mountain Cradle (3200m x 3200m)
  // --------------------------------------------------------------------------
  const terrainExtent = 3200;
  const terrainSegs = lowBudget ? 180 : medBudget ? 216 : ultraBudget ? 264 : 236;
  const terrainHalf = terrainExtent * 0.5;
  const terrainCell = terrainExtent / terrainSegs;
  const terrainRowStride = terrainSegs + 1;
  const terrainGeo = new THREE.PlaneGeometry(terrainExtent, terrainExtent, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const terrainHeights = new Float32Array(posAttr.count);
  const colors = new Float32Array(posAttr.count * 3);
  const cSand = new THREE.Color(0xdac8a6);
  const cReefSand = new THREE.Color(0xbce3d8);
  const cGrass = new THREE.Color(0x558d46);
  const cLush = new THREE.Color(0x366935);
  const cOliveScrub = new THREE.Color(0x476833);
  const cRock = new THREE.Color(0x6c7075);
  const cLimestone = new THREE.Color(0xe6e0d0);
  const tmpColor = new THREE.Color();

  // Pass 1: Sample analytical terrain height across the entire 3200m x 3200m mesh
  for (let i = 0; i < posAttr.count; i++) {
    terrainHeights[i] = getTerrainHeight(posAttr.getX(i), posAttr.getZ(i));
  }

  // Pass 2: Carve smooth roadbed depressions beneath every road corridor so coarse hillside triangles never slice through asphalt
  const carvedBaseHeights = new Float32Array(terrainHeights);
  for (let r = 0; r < roads.length; r++) {
    const road = roads[r];
    const halfW = road.width * 0.5;
    const coreRad = halfW + 1.5;
    const outerRad = halfW + terrainCell * 0.82;
    const invSpan = 1 / Math.max(0.5, outerRad - coreRad);

    for (let si = 0; si < road.samples.length; si++) {
      const sm = road.samples[si];
      const roadCenterY = getTerrainHeight(sm.x, sm.z);
      const targetFloorY = roadCenterY - (road.isDirt ? 0.14 : 0.32);

      const minIx = Math.max(0, Math.floor((sm.x - outerRad + terrainHalf) / terrainCell));
      const maxIx = Math.min(terrainSegs, Math.ceil((sm.x + outerRad + terrainHalf) / terrainCell));
      const minIz = Math.max(0, Math.floor((sm.z - outerRad + terrainHalf) / terrainCell));
      const maxIz = Math.min(terrainSegs, Math.ceil((sm.z + outerRad + terrainHalf) / terrainCell));

      for (let iz = minIz; iz <= maxIz; iz++) {
        const vz = -terrainHalf + iz * terrainCell;
        const dz = vz - sm.z;
        const rowOff = iz * terrainRowStride;
        for (let ix = minIx; ix <= maxIx; ix++) {
          const vx = -terrainHalf + ix * terrainCell;
          const dist = Math.hypot(vx - sm.x, dz);
          if (dist >= outerRad) continue;
          const idx = rowOff + ix;
          const origY = carvedBaseHeights[idx];
          if (origY <= targetFloorY) continue;

          let desiredY = targetFloorY;
          if (dist > coreRad) {
            const t = (dist - coreRad) * invSpan;
            const smooth = t * t * (3 - 2 * t);
            desiredY = targetFloorY + (origY - targetFloorY) * smooth;
          }
          if (desiredY < terrainHeights[idx]) {
            terrainHeights[idx] = desiredY;
          }
        }
      }
    }
  }

  // Pass 3: Apply carved heights and biome vertex colors
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = terrainHeights[i];
    posAttr.setY(i, vy);

    // Compute local slope steepness to expose realistic strata rock on cliffs & escarpments
    const hDx = getTerrainHeight(vx + 6, vz) - vy;
    const hDz = getTerrainHeight(vx, vz + 6) - vy;
    const slope = Math.hypot(hDx, hDz) / 6;
    const microVar = Math.sin(vx * 0.045) * Math.cos(vz * 0.045) * 0.5 + 0.5;
    const inWhiteCliffZone = vx > -730 && vx < -435 && vz > 322 && vz < 540;

    if (vy < -0.25 && inWhiteCliffZone) {
      tmpColor.copy(cReefSand);
    } else if (vy < 1.35) {
      tmpColor.copy(inWhiteCliffZone ? cLimestone : cSand);
    } else if (inWhiteCliffZone && slope > 0.38) {
      const limeBlend = Math.min(1, (slope - 0.38) * 1.45);
      tmpColor.copy(cOliveScrub).lerp(cLimestone, limeBlend);
    } else if (inWhiteCliffZone) {
      tmpColor.copy(cOliveScrub).lerp(cLimestone, microVar * 0.25);
    } else if (slope > 0.72 && vy > 4.5) {
      const rockMix = Math.min(1, (slope - 0.72) * 1.15);
      tmpColor.copy(cLush).lerp(cRock, rockMix);
    } else if (vy < 24) {
      const t = (vy - 1.35) / 22.65;
      tmpColor.copy(cGrass).lerp(cLush, t * 0.65 + microVar * 0.2);
    } else {
      const t = Math.min(1, (vy - 24) / 38);
      tmpColor.copy(cLush).lerp(cRock, t * 0.72);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Exact O(1) barycentric height lookup matching the actual rendered PlaneGeometry triangles
  const sampleTerrainMeshY = (x: number, z: number): number => {
    const fx = (x + terrainHalf) / terrainCell;
    const fz = (z + terrainHalf) / terrainCell;
    const ix = Math.max(0, Math.min(terrainSegs - 1, Math.floor(fx)));
    const iz = Math.max(0, Math.min(terrainSegs - 1, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx - ix));
    const v = Math.max(0, Math.min(1, fz - iz));
    const idxA = iz * terrainRowStride + ix;
    const ha = terrainHeights[idxA];
    const hd = terrainHeights[idxA + 1];
    const hb = terrainHeights[idxA + terrainRowStride];
    const hc = terrainHeights[idxA + terrainRowStride + 1];
    if (u + v <= 1) {
      return ha + u * (hd - ha) + v * (hb - ha);
    }
    return hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
  };

  const terrainUniforms = {
    uGrassMap: { value: textures.grassGround as THREE.Texture },
    uSandMap: { value: textures.grassGround as THREE.Texture },
    uDirtMap: { value: textures.grassGround as THREE.Texture },
    uHasRealGrass: { value: 0.0 },
    uHasRealSand: { value: 0.0 },
    uHasRealDirt: { value: 0.0 },
  };

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassMap = terrainUniforms.uGrassMap;
    shader.uniforms.uSandMap = terrainUniforms.uSandMap;
    shader.uniforms.uDirtMap = terrainUniforms.uDirtMap;
    shader.uniforms.uHasRealGrass = terrainUniforms.uHasRealGrass;
    shader.uniforms.uHasRealSand = terrainUniforms.uHasRealSand;
    shader.uniforms.uHasRealDirt = terrainUniforms.uHasRealDirt;
    shader.uniforms.uTime = worldShaderUniforms.uTime;
    shader.uniforms.uShaderMix = worldShaderUniforms.uShaderMix;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainWorldNorm = normalize(mat3(modelMatrix) * normal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uGrassMap;
         uniform sampler2D uSandMap;
         uniform sampler2D uDirtMap;
         uniform float uHasRealGrass;
         uniform float uHasRealSand;
         uniform float uHasRealDirt;
         uniform float uTime;
         uniform float uShaderMix;
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float gDom = diffuseColor.g - max(diffuseColor.r, diffuseColor.b);
         float grassMask = smoothstep(0.004, 0.035, gDom) * smoothstep(1.35, 2.6, vTerrainWorldPos.y);
         float slopeAmt = 1.0 - clamp(vTerrainWorldNorm.y, 0.0, 1.0);
         float inWhiteCliff = step(-730.0, vTerrainWorldPos.x) * step(vTerrainWorldPos.x, -435.0)
                            * step(322.0, vTerrainWorldPos.z) * step(vTerrainWorldPos.z, 540.0);

         if (grassMask > 0.01) {
           vec3 gNear = texture2D(uGrassMap, vTerrainWorldPos.xz * 0.095).rgb;
           vec3 gMid = texture2D(uGrassMap, vTerrainWorldPos.xz * 0.022 + vec2(0.37, 0.71)).rgb;
           vec3 gFar = texture2D(uGrassMap, vTerrainWorldPos.xz * 0.0052).rgb;
           vec3 combinedGrass = gNear * 0.56 + gMid * 0.30 + gFar * 0.14;
           float meadowNoise = sin(vTerrainWorldPos.x * 0.032) * cos(vTerrainWorldPos.z * 0.029) * 0.5 + 0.5;
           vec3 fallbackGrass = diffuseColor.rgb * (combinedGrass * 1.48);
           fallbackGrass = mix(fallbackGrass, fallbackGrass * vec3(1.12, 1.05, 0.84), meadowNoise * 0.28);
           vec3 realGrassCol = combinedGrass * mix(vec3(0.90, 0.94, 0.88), vec3(1.10, 1.08, 0.94), meadowNoise);
           vec3 finalGrass = mix(fallbackGrass, realGrassCol, uHasRealGrass * 0.92);
           diffuseColor.rgb = mix(diffuseColor.rgb, finalGrass, grassMask);
         }

         // Real Photorealistic Coastal Beach Sand Texture
         float sandMask = (1.0 - smoothstep(1.15, 2.35, vTerrainWorldPos.y))
                        * (1.0 - grassMask)
                        * (1.0 - inWhiteCliff)
                        * (1.0 - smoothstep(0.32, 0.60, slopeAmt));
         if (sandMask > 0.01 && uHasRealSand > 0.5) {
           vec3 sNear = texture2D(uSandMap, vTerrainWorldPos.xz * 0.14).rgb;
           vec3 sMid = texture2D(uSandMap, vTerrainWorldPos.xz * 0.036 + vec2(0.19, 0.47)).rgb;
           vec3 realSand = sNear * 0.65 + sMid * 0.35;
           diffuseColor.rgb = mix(diffuseColor.rgb, realSand, sandMask * 0.92);
         }

         // Organic Dirt & Earthy Trail Transition on Hill Slopes
         float dirtMask = smoothstep(0.18, 0.36, slopeAmt)
                        * (1.0 - smoothstep(0.46, 0.68, slopeAmt))
                        * smoothstep(2.4, 5.5, vTerrainWorldPos.y)
                        * (1.0 - inWhiteCliff);
         if (dirtMask > 0.01 && uHasRealDirt > 0.5) {
           vec3 dNear = texture2D(uDirtMap, vTerrainWorldPos.xz * 0.12).rgb;
           vec3 dMid = texture2D(uDirtMap, vTerrainWorldPos.xz * 0.032 + vec2(0.51, 0.23)).rgb;
           diffuseColor.rgb = mix(diffuseColor.rgb, dNear * 0.65 + dMid * 0.35, dirtMask * 0.52);
         }

         // Cliff rock strata grain on steep coastal faces & mountain ridges
         float slopeMask = slopeAmt * smoothstep(2.0, 7.0, vTerrainWorldPos.y);
         if (slopeMask > 0.04 && uShaderMix > 0.01) {
           float strata = sin(vTerrainWorldPos.y * 2.1 + sin(vTerrainWorldPos.x * 0.14 + vTerrainWorldPos.z * 0.12) * 1.6) * 0.5 + 0.5;
           float rockGrain = sin(vTerrainWorldPos.x * 0.9 + vTerrainWorldPos.z * 0.7) * cos(vTerrainWorldPos.y * 1.3) * 0.5 + 0.5;
           diffuseColor.rgb *= mix(1.0, 0.88 + strata * 0.14 + rockGrain * 0.08, clamp(slopeMask * 1.4, 0.0, 0.85) * uShaderMix);
         }
         // Damp shoreline beach sand darkening near water edge
         float wetSandMask = (1.0 - smoothstep(-0.25, 1.15, vTerrainWorldPos.y)) * smoothstep(-1.8, -0.15, vTerrainWorldPos.y);
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.67, 0.66), wetSandMask * 0.62 * uShaderMix);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         float wetRoughMask = (1.0 - smoothstep(-0.2, 1.1, vTerrainWorldPos.y)) * smoothstep(-1.6, -0.1, vTerrainWorldPos.y);
         roughnessFactor = mix(roughnessFactor, 0.20, wetRoughMask * 0.82 * uShaderMix);`,
      );
  };

  loadSurfaceTexture(SURFACE_TEXTURE_URLS.grassGround, (tex) => {
    terrainUniforms.uGrassMap.value = tex;
    terrainUniforms.uHasRealGrass.value = 1.0;
  });
  loadSurfaceTexture(SURFACE_TEXTURE_URLS.sandBeach, (tex) => {
    terrainUniforms.uSandMap.value = tex;
    terrainUniforms.uHasRealSand.value = 1.0;
  });
  loadSurfaceTexture(SURFACE_TEXTURE_URLS.dirtPath, (tex) => {
    terrainUniforms.uDirtMap.value = tex;
    terrainUniforms.uHasRealDirt.value = 1.0;
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposableGeos.push(terrainGeo);
  disposableMats.push(terrainMat);

  // --------------------------------------------------------------------------
  // 3. Realistic Coastal Ocean Bay (Depth Transparency, Fresnel, Surf Foam & Sun Glints)
  // --------------------------------------------------------------------------
  const waterSegX = lowBudget ? 64 : medBudget ? 96 : 120;
  const waterSegZ = lowBudget ? 44 : medBudget ? 64 : 84;
  const waterGeo = new THREE.PlaneGeometry(3600, 2400, waterSegX, waterSegZ);
  waterGeo.rotateX(-Math.PI / 2);
  const wPosAttr = waterGeo.attributes.position;
  const waterDepths = new Float32Array(wPosAttr.count);
  for (let i = 0; i < wPosAttr.count; i++) {
    const wx = wPosAttr.getX(i);
    const wz = wPosAttr.getZ(i) + 1180;
    waterDepths[i] = WATER_LEVEL - getTerrainHeight(wx, wz);
  }
  waterGeo.setAttribute('aWaterDepth', new THREE.BufferAttribute(waterDepths, 1));

  const waterUniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color(initialAtmo.waterShallow) },
    uDeepColor: { value: new THREE.Color(initialAtmo.waterDeep) },
    uSunDir: { value: new THREE.Vector3(...initialAtmo.sunPosition).normalize() },
    uSkyColor: { value: new THREE.Color(initialAtmo.hemiSky) },
  };
  const waterMat = new THREE.MeshStandardMaterial({
    color: initialAtmo.waterShallow,
    roughness: 0.09,
    metalness: 0.35,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uShallowColor = waterUniforms.uShallowColor;
    shader.uniforms.uDeepColor = waterUniforms.uDeepColor;
    shader.uniforms.uSunDir = waterUniforms.uSunDir;
    shader.uniforms.uSkyColor = waterUniforms.uSkyColor;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aWaterDepth;
         uniform float uTime;
         varying vec3 vWorldPos;
         varying float vWaterDepth;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp = modelMatrix * vec4(transformed, 1.0);
         float shoreAtten = smoothstep(-0.4, 1.8, aWaterDepth);
         float wave1 = sin(wp.x * 0.042 + wp.z * 0.018 + uTime * 1.45) * 0.16;
         float wave2 = cos(wp.z * 0.058 - wp.x * 0.016 - uTime * 1.18) * 0.13;
         float wave3 = sin((wp.x - wp.z) * 0.11 + uTime * 2.1) * 0.05;
         transformed.y += (wave1 + wave2 + wave3) * shoreAtten;
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWaterDepth = aWaterDepth;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform vec3 uShallowColor;
         uniform vec3 uDeepColor;
         uniform vec3 uSunDir;
         uniform vec3 uSkyColor;
         varying vec3 vWorldPos;
         varying float vWaterDepth;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float depth = max(vWaterDepth, 0.0);
         float depthFactor = clamp(smoothstep(0.0, 14.0, depth), 0.0, 1.0);
         float coveDist = length((vWorldPos.xz - vec2(-575.0, 440.0)) / vec2(145.0, 110.0));
         float coveClear = 1.0 - smoothstep(0.35, 1.15, coveDist);

         // Multi-frequency analytical ocean surface wave normals
         float nx = cos(vWorldPos.x * 0.24 + vWorldPos.z * 0.11 + uTime * 2.1) * 0.11
                  + cos(vWorldPos.x * 0.62 - vWorldPos.z * 0.48 - uTime * 3.1) * 0.06
                  + sin(vWorldPos.x * 1.45 + vWorldPos.z * 0.92 + uTime * 4.2) * 0.035;
         float nz = sin(vWorldPos.z * 0.27 - vWorldPos.x * 0.14 - uTime * 1.85) * 0.11
                  + sin(vWorldPos.z * 0.59 + vWorldPos.x * 0.44 + uTime * 2.9) * 0.06
                  + cos(vWorldPos.z * 1.38 - vWorldPos.x * 0.88 - uTime * 3.8) * 0.035;
         vec3 waveN = normalize(vec3(nx, 1.0, nz));

         // Base coastal turquoise -> deep ocean blue gradient
         vec3 seaCol = mix(uShallowColor, uDeepColor, depthFactor * (1.0 - coveClear * 0.65));
         seaCol = mix(seaCol, vec3(0.08, 0.80, 0.82), coveClear * 0.44 * (1.0 - depthFactor * 0.4));

         // Subtle shallow seabed sun caustics shimmer
         float caustic = sin(vWorldPos.x * 0.72 + uTime * 2.4 + sin(vWorldPos.z * 0.55))
                       * cos(vWorldPos.z * 0.68 - uTime * 1.9);
         seaCol += vec3(0.10, 0.22, 0.22) * smoothstep(0.35, 0.95, caustic) * (1.0 - smoothstep(0.4, 4.5, depth));

         // Fresnel sky reflection & crisp sun specular glints
         vec3 viewVec = normalize(cameraPosition - vWorldPos);
         float fresnel = pow(1.0 - max(dot(abs(viewVec.y) > 0.01 ? viewVec : vec3(0.0, 1.0, 0.0), waveN), 0.0), 3.6);
         seaCol = mix(seaCol, uSkyColor * 0.95, clamp(fresnel * 0.68, 0.0, 0.68));

         vec3 halfVec = normalize(uSunDir + viewVec);
         float sunSpec = pow(max(dot(waveN, halfVec), 0.0), 170.0) * 1.65;
         float sunSheen = pow(max(dot(waveN, halfVec), 0.0), 26.0) * 0.22;
         seaCol += vec3(1.0, 0.96, 0.86) * (sunSpec + sunSheen);

         // Animated shoreline surf waves & frothy white edge foam
         float shoreBand = 1.0 - smoothstep(0.0, 2.35, depth);
         float waveFront = sin(depth * 4.8 - uTime * 2.6 + sin(vWorldPos.x * 0.09) * 1.4);
         float surfCrest = smoothstep(0.55, 0.94, waveFront) * shoreBand;
         float edgeFoam = (1.0 - smoothstep(0.0, 0.42, depth)) * (0.7 + 0.3 * sin(vWorldPos.x * 0.8 + uTime * 3.1));
         float deepCap = smoothstep(0.86, 0.99, sin(vWorldPos.x * 0.16 + vWorldPos.z * 0.14 + uTime * 1.9) * cos(vWorldPos.z * 0.21 - uTime * 1.5)) * 0.35;
         float foam = clamp(surfCrest * 0.85 + edgeFoam * 0.95 + deepCap, 0.0, 1.0);
         seaCol = mix(seaCol, vec3(0.95, 0.98, 1.0), foam * 0.82);

         diffuseColor.rgb = seaCol;
         diffuseColor.a = clamp(mix(0.36, 0.95, smoothstep(0.0, 4.2, depth)) + foam * 0.48 + fresnel * 0.20, 0.34, 0.97);`,
      );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, 1180);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  disposableGeos.push(waterGeo);
  disposableMats.push(waterMat);

  // --------------------------------------------------------------------------
  // 4. Sweeping Curved Roads, Narrow Gali Alleys & Japanese Markings
  // --------------------------------------------------------------------------
  const applyRoadMicroShader = (mat: THREE.MeshStandardMaterial, isAsphalt: boolean) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uShaderMix = worldShaderUniforms.uShaderMix;
      shader.uniforms.uAestheticBoost = worldShaderUniforms.uAestheticBoost;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vRoadWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uShaderMix;
           uniform float uAestheticBoost;
           varying vec3 vRoadWorldPos;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float microAgg = fract(sin(dot(floor(vRoadWorldPos.xz * ${isAsphalt ? '14.0' : '9.0'}), vec2(12.9898, 78.233))) * 43758.5453);
           float patchVar = sin(vRoadWorldPos.x * 0.085) * cos(vRoadWorldPos.z * 0.095) * 0.5 + 0.5;
           diffuseColor.rgb *= mix(1.0, 0.94 + microAgg * 0.09 - patchVar * 0.05, uShaderMix);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float dampPatch = smoothstep(0.42, 0.86, sin(vRoadWorldPos.x * 0.065 + vRoadWorldPos.z * 0.04) * cos(vRoadWorldPos.z * 0.072 - vRoadWorldPos.x * 0.03));
           float coastalAir = 1.0 - smoothstep(3.0, 18.0, vRoadWorldPos.y);
           float sheen = clamp(dampPatch * 0.35 + coastalAir * 0.25 + uAestheticBoost * 0.14, 0.0, 0.58) * uShaderMix;
           roughnessFactor = mix(roughnessFactor, ${isAsphalt ? '0.36' : '0.44'}, sheen);`,
        );
    };
  };

  const plazaUniforms = {
    uPlazaMap: { value: textures.alleyStone as THREE.Texture },
    uHasRealPlaza: { value: 0.0 },
  };
  const applyWorldPlazaShader = (mat: THREE.MeshStandardMaterial, scale: number, tintHex = 0xffffff) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPlazaMap = plazaUniforms.uPlazaMap;
      shader.uniforms.uHasRealPlaza = plazaUniforms.uHasRealPlaza;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vPlazaWorldPos;
           varying vec3 vPlazaWorldNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPlazaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vPlazaWorldNorm = normalize(mat3(modelMatrix) * normal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uPlazaMap;
           uniform float uHasRealPlaza;
           varying vec3 vPlazaWorldPos;
           varying vec3 vPlazaWorldNorm;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           if (uHasRealPlaza > 0.5) {
             vec3 pTile = texture2D(uPlazaMap, vPlazaWorldPos.xz * ${scale.toFixed(3)}).rgb;
             float topMask = smoothstep(0.35, 0.75, abs(vPlazaWorldNorm.y));
             vec3 sideTile = texture2D(uPlazaMap, vec2(vPlazaWorldPos.x + vPlazaWorldPos.z, vPlazaWorldPos.y) * ${(scale * 1.15).toFixed(3)}).rgb;
             vec3 chosen = mix(sideTile * 0.88, pTile, topMask) * vec3(${((tintHex >> 16) & 255) / 255}, ${((tintHex >> 8) & 255) / 255}, ${(tintHex & 255) / 255});
             diffuseColor.rgb = chosen;
           }`,
        );
    };
  };

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughness: 0.82,
    metalness: 0.06,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: textures.alleyStone,
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const dirtTrailMat = new THREE.MeshStandardMaterial({
    map: textures.grassGround,
    color: 0x9b7954,
    roughness: 0.94,
    metalness: 0.01,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  applyRoadMicroShader(asphaltMat, true);
  applyRoadMicroShader(alleyMat, false);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d0,
    roughness: 0.84,
    metalness: 0.03,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldPlazaShader(sidewalkMat, 0.28, 0xf2f4f7);
  disposableMats.push(asphaltMat, alleyMat, dirtTrailMat, sidewalkMat);

  loadSurfaceTexture(SURFACE_TEXTURE_URLS.asphalt, (tex) => {
    asphaltMat.map = tex;
    asphaltMat.needsUpdate = true;
    (batchMaterials.asphaltDark as THREE.MeshStandardMaterial).map = tex;
    (batchMaterials.asphaltDark as THREE.MeshStandardMaterial).color.setHex(0xc8d0da);
    (batchMaterials.asphaltDark as THREE.MeshStandardMaterial).needsUpdate = true;
  });
  loadSurfaceTexture(SURFACE_TEXTURE_URLS.alleyStone, (tex) => {
    alleyMat.map = tex;
    alleyMat.needsUpdate = true;
  });
  loadSurfaceTexture(SURFACE_TEXTURE_URLS.dirtPath, (tex) => {
    dirtTrailMat.map = tex;
    dirtTrailMat.color.setHex(0xffffff);
    dirtTrailMat.needsUpdate = true;
  });
  loadSurfaceTexture(SURFACE_TEXTURE_URLS.plazaTile, (tex) => {
    plazaUniforms.uPlazaMap.value = tex;
    plazaUniforms.uHasRealPlaza.value = 1.0;
  });

  // Spatial hash of road segments so vehicles & characters ride smoothly on exact asphalt deck height
  interface RoadDeckSegment {
    // Asphalt ribbon vertices (left, center, right) at start (0) and end (1)
    lx0: number;
    lz0: number;
    mx0: number;
    mz0: number;
    rx0: number;
    rz0: number;
    y0: number;
    cy0: number;
    lx1: number;
    lz1: number;
    mx1: number;
    mz1: number;
    rx1: number;
    rz1: number;
    y1: number;
    cy1: number;
    // Optional raised concrete sidewalk outer edges (paved roads & alleys)
    hasCurb: boolean;
    lo0x: number;
    lo0z: number;
    ro0x: number;
    ro0z: number;
    lo1x: number;
    lo1z: number;
    ro1x: number;
    ro1z: number;
    curbY0: number;
    curbY1: number;
    // Tight XZ AABB for fast reject
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }
  const roadDeckSegs: RoadDeckSegment[] = [];
  const ROAD_GRID_CELL = 16;
  const roadDeckGrid = new Map<number, number[]>();
  const roadCellKey = (ix: number, iz: number) => ((ix + 4096) << 14) ^ (iz + 4096);

  // Exact 2D XZ point-in-triangle + barycentric Y interpolation matching rendered BufferGeometry triangles
  const sampleTriY = (
    px: number,
    pz: number,
    ax: number,
    az: number,
    ay: number,
    bx: number,
    bz: number,
    by: number,
    cx: number,
    cz: number,
    cy: number,
  ): number => {
    const v0x = cx - ax;
    const v0z = cz - az;
    const v1x = bx - ax;
    const v1z = bz - az;
    const v2x = px - ax;
    const v2z = pz - az;

    const d00 = v0x * v0x + v0z * v0z;
    const d01 = v0x * v1x + v0z * v1z;
    const d11 = v1x * v1x + v1z * v1z;
    const denom = d00 * d11 - d01 * d01;
    if (Math.abs(denom) < 1e-8) return -1e9;

    const d20 = v2x * v0x + v2z * v0z;
    const d21 = v2x * v1x + v2z * v1z;
    const invDenom = 1 / denom;
    const v = (d11 * d20 - d01 * d21) * invDenom;
    const w = (d00 * d21 - d01 * d20) * invDenom;
    const u = 1 - v - w;

    // Tiny seam epsilon (-0.002) guarantees zero micro-gaps along shared triangle diagonals & segment edges
    if (u >= -0.002 && v >= -0.002 && w >= -0.002) {
      return u * ay + w * by + v * cy;
    }
    return -1e9;
  };

  for (const road of roads) {
    const segs = road.samples.length - 1;
    // 3 vertices across per sample (left, center, right) so crowns & slopes never dip below terrain triangles
    const positions = new Float32Array((segs + 1) * 3 * 3);
    const normals = new Float32Array((segs + 1) * 3 * 3);
    const uvs = new Float32Array((segs + 1) * 3 * 2);
    const indices: number[] = [];

    // Left & right raised concrete sidewalk strips WITH downward concrete embankment side-skirts (3 verts per sample)
    const curbPosL = new Float32Array((segs + 1) * 3 * 3);
    const curbPosR = new Float32Array((segs + 1) * 3 * 3);
    const curbNorm = new Float32Array((segs + 1) * 3 * 3);
    const curbUv = new Float32Array((segs + 1) * 3 * 2);
    const curbIdx: number[] = [];

    const halfW = road.width / 2;
    const curbW = road.isAlley ? 0.55 : 1.05;
    const sampleLX = new Float32Array(segs + 1);
    const sampleLZ = new Float32Array(segs + 1);
    const sampleRX = new Float32Array(segs + 1);
    const sampleRZ = new Float32Array(segs + 1);
    const sampleLOutX = new Float32Array(segs + 1);
    const sampleLOutZ = new Float32Array(segs + 1);
    const sampleROutX = new Float32Array(segs + 1);
    const sampleROutZ = new Float32Array(segs + 1);
    const deckY = new Float32Array(segs + 1);

    // First pass: sample rendered terrain mesh + analytical ground across road width
    for (let i = 0; i <= segs; i++) {
      const s = road.samples[i];
      const nx = -s.tz;
      const nz = s.tx;

      const lx = s.x - nx * halfW;
      const lz = s.z - nz * halfW;
      const rx = s.x + nx * halfW;
      const rz = s.z + nz * halfW;
      sampleLX[i] = lx;
      sampleLZ[i] = lz;
      sampleRX[i] = rx;
      sampleRZ[i] = rz;
      sampleLOutX[i] = s.x - nx * (halfW + curbW);
      sampleLOutZ[i] = s.z - nz * (halfW + curbW);
      sampleROutX[i] = s.x + nx * (halfW + curbW);
      sampleROutZ[i] = s.z + nz * (halfW + curbW);

      const cyG = Math.max(getTerrainHeight(s.x, s.z), sampleTerrainMeshY(s.x, s.z));
      const lyG = Math.max(getTerrainHeight(lx, lz), sampleTerrainMeshY(lx, lz));
      const ryG = Math.max(getTerrainHeight(rx, rz), sampleTerrainMeshY(rx, rz));
      const clearLift = road.isDirt ? 0.16 : 0.24;
      deckY[i] = Math.max(cyG, lyG, ryG) + clearLift;
    }

    // Second pass: verify segment midpoints (25%, 50%, 75%) so no terrain triangle edge pokes through long curved segments
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < segs; i++) {
        const s0 = road.samples[i];
        const s1 = road.samples[i + 1];
        for (const t of [0.25, 0.5, 0.75]) {
          const it = 1 - t;
          const mx = s0.x * it + s1.x * t;
          const mz = s0.z * it + s1.z * t;
          const mlx = sampleLX[i] * it + sampleLX[i + 1] * t;
          const mlz = sampleLZ[i] * it + sampleLZ[i + 1] * t;
          const mrx = sampleRX[i] * it + sampleRX[i + 1] * t;
          const mrz = sampleRZ[i] * it + sampleRZ[i + 1] * t;
          const reqY =
            Math.max(
              sampleTerrainMeshY(mx, mz),
              sampleTerrainMeshY(mlx, mlz),
              sampleTerrainMeshY(mrx, mrz),
            ) + (road.isDirt ? 0.14 : 0.22);
          const interpDeck = deckY[i] * it + deckY[i + 1] * t;
          if (reqY > interpDeck) {
            const delta = reqY - interpDeck;
            deckY[i] += delta * (1.0 - t * 0.35);
            deckY[i + 1] += delta * (0.65 + t * 0.35);
          }
        }
      }
    }

    // Build ribbon geometry + downward concrete roadbed skirts + register exact road-deck triangle quads
    let accDist = 0;
    const skirtDepth = 2.8;
    for (let i = 0; i <= segs; i++) {
      const s = road.samples[i];
      if (i > 0) {
        const prev = road.samples[i - 1];
        accDist += Math.hypot(s.x - prev.x, s.z - prev.z);
      }

      const lx = sampleLX[i];
      const lz = sampleLZ[i];
      const rx = sampleRX[i];
      const rz = sampleRZ[i];
      const ly = deckY[i];
      const cy = deckY[i] + 0.04;
      const ry = deckY[i];

      const vIdx = i * 3;
      positions[vIdx * 3] = lx;
      positions[vIdx * 3 + 1] = ly;
      positions[vIdx * 3 + 2] = lz;

      positions[(vIdx + 1) * 3] = s.x;
      positions[(vIdx + 1) * 3 + 1] = cy;
      positions[(vIdx + 1) * 3 + 2] = s.z;

      positions[(vIdx + 2) * 3] = rx;
      positions[(vIdx + 2) * 3 + 1] = ry;
      positions[(vIdx + 2) * 3 + 2] = rz;

      for (let k = 0; k < 3; k++) {
        normals[(vIdx + k) * 3] = 0;
        normals[(vIdx + k) * 3 + 1] = 1;
        normals[(vIdx + k) * 3 + 2] = 0;
      }

      const vCoord = accDist / 14;
      uvs[vIdx * 2] = 0;
      uvs[vIdx * 2 + 1] = vCoord;
      uvs[(vIdx + 1) * 2] = 0.5;
      uvs[(vIdx + 1) * 2 + 1] = vCoord;
      uvs[(vIdx + 2) * 2] = 1;
      uvs[(vIdx + 2) * 2 + 1] = vCoord;

      // Sidewalk curbs + concrete embankment side-skirts (outer-bottom -> outer-top -> inner-top)
      const cIdx = i * 3;
      const lOutX = sampleLOutX[i];
      const lOutZ = sampleLOutZ[i];
      const rOutX = sampleROutX[i];
      const rOutZ = sampleROutZ[i];
      const curbTopL = ly + 0.14;
      const curbTopR = ry + 0.14;

      // Left curb: [0]=outer-bottom, [1]=outer-top, [2]=inner-top
      curbPosL[cIdx * 3] = lOutX;
      curbPosL[cIdx * 3 + 1] = curbTopL - skirtDepth;
      curbPosL[cIdx * 3 + 2] = lOutZ;
      curbPosL[(cIdx + 1) * 3] = lOutX;
      curbPosL[(cIdx + 1) * 3 + 1] = curbTopL;
      curbPosL[(cIdx + 1) * 3 + 2] = lOutZ;
      curbPosL[(cIdx + 2) * 3] = lx;
      curbPosL[(cIdx + 2) * 3 + 1] = curbTopL;
      curbPosL[(cIdx + 2) * 3 + 2] = lz;

      // Right curb: [0]=inner-top, [1]=outer-top, [2]=outer-bottom
      curbPosR[cIdx * 3] = rx;
      curbPosR[cIdx * 3 + 1] = curbTopR;
      curbPosR[cIdx * 3 + 2] = rz;
      curbPosR[(cIdx + 1) * 3] = rOutX;
      curbPosR[(cIdx + 1) * 3 + 1] = curbTopR;
      curbPosR[(cIdx + 1) * 3 + 2] = rOutZ;
      curbPosR[(cIdx + 2) * 3] = rOutX;
      curbPosR[(cIdx + 2) * 3 + 1] = curbTopR - skirtDepth;
      curbPosR[(cIdx + 2) * 3 + 2] = rOutZ;

      for (let k = 0; k < 3; k++) {
        curbNorm[(cIdx + k) * 3] = 0;
        curbNorm[(cIdx + k) * 3 + 1] = 1;
        curbNorm[(cIdx + k) * 3 + 2] = 0;
      }

      curbUv[cIdx * 2] = 0;
      curbUv[cIdx * 2 + 1] = vCoord;
      curbUv[(cIdx + 1) * 2] = 0.5;
      curbUv[(cIdx + 1) * 2 + 1] = vCoord;
      curbUv[(cIdx + 2) * 2] = 1;
      curbUv[(cIdx + 2) * 2 + 1] = vCoord;

      if (i < segs) {
        // Upward (+Y) counter-clockwise winding: left -> right -> next
        const l0 = vIdx;
        const m0 = vIdx + 1;
        const r0 = vIdx + 2;
        const l1 = vIdx + 3;
        const m1 = vIdx + 4;
        const r1 = vIdx + 5;
        indices.push(l0, m0, l1, m0, m1, l1);
        indices.push(m0, r0, m1, r0, r1, m1);

        const c0 = cIdx;
        const c1 = cIdx + 1;
        const c2 = cIdx + 2;
        const n0 = cIdx + 3;
        const n1 = cIdx + 4;
        const n2 = cIdx + 5;
        curbIdx.push(c0, c1, n0, c1, n1, n0);
        curbIdx.push(c1, c2, n1, c2, n2, n1);

        // Register exact quad geometry into roadDeckGrid for 0mm-error continuous slope & contact sampling
        const nextS = road.samples[i + 1];
        const sdx = nextS.x - s.x;
        const sdz = nextS.z - s.z;
        const lenSq = sdx * sdx + sdz * sdz;
        if (lenSq > 0.04) {
          const lx1 = sampleLX[i + 1];
          const lz1 = sampleLZ[i + 1];
          const rx1 = sampleRX[i + 1];
          const rz1 = sampleRZ[i + 1];
          const lo1x = sampleLOutX[i + 1];
          const lo1z = sampleLOutZ[i + 1];
          const ro1x = sampleROutX[i + 1];
          const ro1z = sampleROutZ[i + 1];
          const y1 = deckY[i + 1];
          const hasCurb = !road.isDirt;

          const minX = hasCurb
            ? Math.min(lOutX, rOutX, lo1x, ro1x) - 0.15
            : Math.min(lx, rx, lx1, rx1) - 0.15;
          const maxX = hasCurb
            ? Math.max(lOutX, rOutX, lo1x, ro1x) + 0.15
            : Math.max(lx, rx, lx1, rx1) + 0.15;
          const minZ = hasCurb
            ? Math.min(lOutZ, rOutZ, lo1z, ro1z) - 0.15
            : Math.min(lz, rz, lz1, rz1) - 0.15;
          const maxZ = hasCurb
            ? Math.max(lOutZ, rOutZ, lo1z, ro1z) + 0.15
            : Math.max(lz, rz, lz1, rz1) + 0.15;

          const segIndex = roadDeckSegs.length;
          roadDeckSegs.push({
            lx0: lx,
            lz0: lz,
            mx0: s.x,
            mz0: s.z,
            rx0: rx,
            rz0: rz,
            y0: ly,
            cy0: cy,
            lx1,
            lz1,
            mx1: nextS.x,
            mz1: nextS.z,
            rx1,
            rz1,
            y1,
            cy1: y1 + 0.04,
            hasCurb,
            lo0x: lOutX,
            lo0z: lOutZ,
            ro0x: rOutX,
            ro0z: rOutZ,
            lo1x,
            lo1z,
            ro1x,
            ro1z,
            curbY0: curbTopL,
            curbY1: y1 + 0.14,
            minX,
            maxX,
            minZ,
            maxZ,
          });
          const minCx = Math.floor(minX / ROAD_GRID_CELL);
          const maxCx = Math.floor(maxX / ROAD_GRID_CELL);
          const minCz = Math.floor(minZ / ROAD_GRID_CELL);
          const maxCz = Math.floor(maxZ / ROAD_GRID_CELL);
          for (let cz = minCz; cz <= maxCz; cz++) {
            for (let cx = minCx; cx <= maxCx; cx++) {
              const key = roadCellKey(cx, cz);
              let bucket = roadDeckGrid.get(key);
              if (!bucket) {
                bucket = [];
                roadDeckGrid.set(key, bucket);
              }
              bucket.push(segIndex);
            }
          }
        }
      }
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    rGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    rGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();

    const rMesh = new THREE.Mesh(rGeo, road.isDirt ? dirtTrailMat : road.isAlley ? alleyMat : asphaltMat);
    rMesh.receiveShadow = true;
    scene.add(rMesh);
    disposableGeos.push(rGeo);

    // Add raised sidewalk curb + concrete embankment skirts on paved streets & stone alleys
    if (!road.isDirt) {
      for (const cPos of [curbPosL, curbPosR]) {
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
        cGeo.setAttribute('normal', new THREE.BufferAttribute(curbNorm, 3));
        cGeo.setAttribute('uv', new THREE.BufferAttribute(curbUv, 2));
        cGeo.setIndex(curbIdx);
        cGeo.computeVertexNormals();
        const cMesh = new THREE.Mesh(cGeo, sidewalkMat);
        cMesh.receiveShadow = true;
        scene.add(cMesh);
        disposableGeos.push(cGeo);
      }
    }
  }

  // Exact O(1) continuous ground height matching rendered terrain triangles & rendered road/sidewalk triangles
  const sampleGroundY = (x: number, z: number): number => {
    let bestY =
      Math.abs(x) < terrainHalf - 2 && Math.abs(z) < terrainHalf - 2
        ? sampleTerrainMeshY(x, z)
        : getTerrainHeight(x, z);
    const bucket = roadDeckGrid.get(roadCellKey(Math.floor(x / ROAD_GRID_CELL), Math.floor(z / ROAD_GRID_CELL)));
    if (bucket) {
      let bestAsphalt = -1e9;
      let bestCurb = -1e9;
      for (let i = 0; i < bucket.length; i++) {
        const seg = roadDeckSegs[bucket[i]];
        if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue;

        // 4 exact asphalt triangles: (l0, m0, l1), (m0, m1, l1), (m0, r0, m1), (r0, r1, m1)
        let ty = sampleTriY(x, z, seg.lx0, seg.lz0, seg.y0, seg.mx0, seg.mz0, seg.cy0, seg.lx1, seg.lz1, seg.y1);
        if (ty > bestAsphalt) bestAsphalt = ty;
        if (ty < -1e8) {
          ty = sampleTriY(x, z, seg.mx0, seg.mz0, seg.cy0, seg.mx1, seg.mz1, seg.cy1, seg.lx1, seg.lz1, seg.y1);
          if (ty > bestAsphalt) bestAsphalt = ty;
        }
        if (ty < -1e8) {
          ty = sampleTriY(x, z, seg.mx0, seg.mz0, seg.cy0, seg.rx0, seg.rz0, seg.y0, seg.mx1, seg.mz1, seg.cy1);
          if (ty > bestAsphalt) bestAsphalt = ty;
        }
        if (ty < -1e8) {
          ty = sampleTriY(x, z, seg.rx0, seg.rz0, seg.y0, seg.rx1, seg.rz1, seg.y1, seg.mx1, seg.mz1, seg.cy1);
          if (ty > bestAsphalt) bestAsphalt = ty;
        }

        // Raised concrete sidewalk top strips (only tested if point isn't already on this segment's asphalt)
        if (ty < -1e8 && seg.hasCurb) {
          let cy = sampleTriY(x, z, seg.lo0x, seg.lo0z, seg.curbY0, seg.lx0, seg.lz0, seg.curbY0, seg.lo1x, seg.lo1z, seg.curbY1);
          if (cy > bestCurb) bestCurb = cy;
          if (cy < -1e8) {
            cy = sampleTriY(x, z, seg.lx0, seg.lz0, seg.curbY0, seg.lx1, seg.lz1, seg.curbY1, seg.lo1x, seg.lo1z, seg.curbY1);
            if (cy > bestCurb) bestCurb = cy;
          }
          if (cy < -1e8) {
            cy = sampleTriY(x, z, seg.rx0, seg.rz0, seg.curbY0, seg.ro0x, seg.ro0z, seg.curbY0, seg.rx1, seg.rz1, seg.curbY1);
            if (cy > bestCurb) bestCurb = cy;
          }
          if (cy < -1e8) {
            cy = sampleTriY(x, z, seg.ro0x, seg.ro0z, seg.curbY0, seg.ro1x, seg.ro1z, seg.curbY1, seg.rx1, seg.rz1, seg.curbY1);
            if (cy > bestCurb) bestCurb = cy;
          }
        }
      }
      if (bestAsphalt > -1e8) {
        // On paved asphalt, use exact asphalt surface (never overridden by an intersecting curb lip)
        if (bestAsphalt > bestY) bestY = bestAsphalt;
      } else if (bestCurb > bestY) {
        bestY = bestCurb;
      }
    }
    return bestY;
  };

  // Japanese Diamond Road Markings on Kamakura Bend & Harbor Blvd (Image 1 detail)
  const diamondGeo = new THREE.PlaneGeometry(3.2, 4.4);
  diamondGeo.rotateX(-Math.PI / 2);
  const diamondMat = new THREE.MeshBasicMaterial({
    map: textures.roadMarkingDiamond,
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  disposableGeos.push(diamondGeo);
  disposableMats.push(diamondMat);

  const findRoad = (id: string) => roads.find((r) => r.id === id) ?? roads[0];
  const kamakuraRoad = findRoad('kamakura-descent');
  for (let idx = 110; idx <= 178; idx += 22) {
    const s = kamakuraRoad.samples[idx];
    if (!s) continue;
    const m = new THREE.Mesh(diamondGeo, diamondMat);
    m.position.set(s.x, getTerrainHeight(s.x, s.z) + 0.38, s.z);
    m.rotation.y = Math.atan2(s.tx, s.tz);
    scene.add(m);
  }

  // Japanese Railway Crossing Road Marking (止まれ + arrow + yellow stop line) on Ajisai Slope
  const stopGeo = new THREE.PlaneGeometry(3.6, 7.2);
  stopGeo.rotateX(-Math.PI / 2);
  const stopMat = new THREE.MeshBasicMaterial({
    map: textures.roadMarkingStop,
    transparent: true,
    opacity: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const stopMesh = new THREE.Mesh(stopGeo, stopMat);
  const stopY = getTerrainHeight(250, 192.5) + 0.36;
  stopMesh.position.set(250, stopY, 192.5);
  stopMesh.rotation.x = 0.21;
  scene.add(stopMesh);
  disposableGeos.push(stopGeo);
  disposableMats.push(stopMat);

  // Additional Japanese Road Markings: Zebra Crosswalks & White "30" Speed Limit Stencils
  const crosswalkGeo = new THREE.PlaneGeometry(7.6, 3.2);
  crosswalkGeo.rotateX(-Math.PI / 2);
  const crosswalkMat = new THREE.MeshBasicMaterial({
    map: textures.crosswalkStripe,
    transparent: true,
    opacity: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const speed30Geo = new THREE.PlaneGeometry(2.8, 3.6);
  speed30Geo.rotateX(-Math.PI / 2);
  const speed30Mat = new THREE.MeshBasicMaterial({
    map: textures.roadSpeed30,
    transparent: true,
    opacity: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  disposableGeos.push(crosswalkGeo, speed30Geo);
  disposableMats.push(crosswalkMat, speed30Mat);

  const crosswalkLocations: [number, number, number][] = [
    [14, 238, 0],
    [-28, 240, 0.12],
    [155, 240, 0],
    [250, 250, 0.15],
    [410, 276, 0.22],
    [0, 142, 0],
    [-92, 165, 1.3],
    [185, 145, 0.2],
    [663, 332, 0.24],
    [585, 224, Math.PI * 0.5],
  ];
  for (const [cx, cz, ang] of crosswalkLocations) {
    const cw = new THREE.Mesh(crosswalkGeo, crosswalkMat);
    cw.position.set(cx, getTerrainHeight(cx, cz) + 0.4, cz);
    cw.rotation.y = ang;
    scene.add(cw);
  }

  // Yellow "文 SCHOOL ZONE 学校" Stencils on University Approach Roads
  const schoolZoneGeo = new THREE.PlaneGeometry(3.4, 6.8);
  schoolZoneGeo.rotateX(-Math.PI / 2);
  const schoolZoneMat = new THREE.MeshBasicMaterial({
    map: textures.schoolZoneRoad,
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  disposableGeos.push(schoolZoneGeo);
  disposableMats.push(schoolZoneMat);
  for (const [sx, sz, sAng] of [
    [666, 322, 0.25],
    [670, 293, 0.0],
    [583, 192, 0.08],
    [586, 258, 0.02],
  ] as const) {
    const szMesh = new THREE.Mesh(schoolZoneGeo, schoolZoneMat);
    szMesh.position.set(sx, getTerrainHeight(sx, sz) + 0.42, sz);
    szMesh.rotation.y = sAng;
    scene.add(szMesh);
  }

  const speedStencils: [RoadPath, number][] = [
    [findRoad('harbor-blvd'), 65],
    [findRoad('harbor-blvd'), 145],
    [findRoad('harbor-blvd'), 195],
    [kamakuraRoad, 155],
    [findRoad('west-switchback'), 80],
    [findRoad('east-villas-loop'), 70],
  ];
  for (const [rd, idx] of speedStencils) {
    const s = rd.samples[idx];
    if (!s) continue;
    const sp = new THREE.Mesh(speed30Geo, speed30Mat);
    sp.position.set(s.x, getTerrainHeight(s.x, s.z) + 0.4, s.z);
    sp.rotation.y = Math.atan2(s.tx, s.tz);
    scene.add(sp);
  }

  // --------------------------------------------------------------------------
  // 5. Shared PBR Material Palette for Batching Houses, Walls & Props
  // --------------------------------------------------------------------------
  const applyGlassFresnelShader = (mat: THREE.MeshStandardMaterial, reflectStrength: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSkyReflectColor = worldShaderUniforms.uSkyReflectColor;
      shader.uniforms.uSunDir = worldShaderUniforms.uSunDir;
      shader.uniforms.uSunColor = worldShaderUniforms.uSunColor;
      shader.uniforms.uShaderMix = worldShaderUniforms.uShaderMix;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vGlassWorldPos;
           varying vec3 vGlassWorldNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vGlassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vGlassWorldNorm = normalize(mat3(modelMatrix) * normal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSkyReflectColor;
           uniform vec3 uSunDir;
           uniform vec3 uSunColor;
           uniform float uShaderMix;
           varying vec3 vGlassWorldPos;
           varying vec3 vGlassWorldNorm;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 gViewDir = normalize(cameraPosition - vGlassWorldPos);
           vec3 gN = normalize(vGlassWorldNorm);
           float gFresnel = pow(1.0 - max(dot(gViewDir, gN), 0.0), 2.8);
           vec3 gHalf = normalize(uSunDir + gViewDir);
           float gGlint = pow(max(dot(gN, gHalf), 0.0), 64.0) * 0.45;
           totalEmissiveRadiance += (uSkyReflectColor * gFresnel * ${reflectStrength.toFixed(2)} + uSunColor * gGlint) * uShaderMix;`,
        );
    };
  };

  const windowMat = new THREE.MeshStandardMaterial({
    map: textures.windowDay,
    emissiveMap: textures.windowGlow,
    emissive: new THREE.Color(0xffb85c),
    emissiveIntensity: initialAtmo.windowEmissive,
    roughness: 0.12,
    metalness: 0.35,
  });
  applyGlassFresnelShader(windowMat, 0.36);

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: initialAtmo.lampEmissive,
    roughness: 0.3,
  });

  const batchMaterials: Record<string, THREE.Material> = {
    concreteWall: new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      roughness: 0.88,
      metalness: 0.04,
    }),
    stoneWall: new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      roughness: 0.92,
      metalness: 0.02,
    }),
    alleyStone: (() => {
      const m = new THREE.MeshStandardMaterial({
        map: textures.alleyStone,
        roughness: 0.84,
        metalness: 0.04,
      });
      applyWorldPlazaShader(m, 0.22, 0xffffff);
      return m;
    })(),
    stuccoWarm: new THREE.MeshStandardMaterial({
      map: textures.stuccoWarm,
      roughness: 0.82,
      metalness: 0.02,
    }),
    clapboardBlue: new THREE.MeshStandardMaterial({
      map: textures.clapboardBlue,
      roughness: 0.72,
      metalness: 0.05,
    }),
    woodSlat: new THREE.MeshStandardMaterial({
      map: textures.woodSlat,
      roughness: 0.78,
      metalness: 0.03,
    }),
    stuccoMint: new THREE.MeshStandardMaterial({
      color: 0xdce8e4,
      roughness: 0.8,
      metalness: 0.03,
    }),
    roofBlue: new THREE.MeshStandardMaterial({
      map: textures.roofTileBlue,
      roughness: 0.56,
      metalness: 0.12,
    }),
    roofTeal: new THREE.MeshStandardMaterial({
      map: textures.roofTileTeal,
      roughness: 0.42,
      metalness: 0.25,
    }),
    roofCharcoal: new THREE.MeshStandardMaterial({
      map: textures.roofTileCharcoal,
      roughness: 0.6,
      metalness: 0.1,
    }),
    roofTerracotta: new THREE.MeshStandardMaterial({
      map: textures.roofTileTerracotta,
      roughness: 0.62,
      metalness: 0.06,
    }),
    trimWhite: new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.55,
      metalness: 0.08,
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.75,
    }),
    woodPlank: new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      roughness: 0.82,
      metalness: 0.04,
    }),
    acUnit: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.35,
    }),
    shrineRed: new THREE.MeshStandardMaterial({
      color: 0xd93829,
      roughness: 0.48,
      metalness: 0.08,
    }),
    rustOrange: new THREE.MeshStandardMaterial({
      color: 0xb8562b,
      roughness: 0.68,
      metalness: 0.32,
    }),
    warningYellow: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      metalness: 0.12,
    }),
    bollardBrown: new THREE.MeshStandardMaterial({
      color: 0x3b2a22,
      roughness: 0.58,
      metalness: 0.2,
    }),
    bronzeRail: new THREE.MeshStandardMaterial({
      color: 0x382822,
      roughness: 0.42,
      metalness: 0.48,
    }),
    mossPatch: new THREE.MeshStandardMaterial({
      color: 0x627c34,
      roughness: 0.94,
      metalness: 0.01,
    }),
    awningRed: new THREE.MeshStandardMaterial({
      color: 0xd94826,
      roughness: 0.72,
      metalness: 0.04,
    }),
    flowerPink: new THREE.MeshStandardMaterial({
      color: 0xec4899,
      roughness: 0.76,
      metalness: 0.02,
    }),
    tatamiFloor: new THREE.MeshStandardMaterial({
      map: textures.tatamiMat,
      roughness: 0.86,
      metalness: 0.02,
    }),
    shojiWall: new THREE.MeshStandardMaterial({
      map: textures.shojiScreen,
      emissive: new THREE.Color(0xffdfa8),
      emissiveIntensity: 0.14,
      roughness: 0.74,
      metalness: 0.02,
    }),
    interiorArt: new THREE.MeshStandardMaterial({
      map: textures.interiorArt,
      roughness: 0.55,
      metalness: 0.04,
    }),
    sofaFabric: new THREE.MeshStandardMaterial({
      color: 0x4c7a6e,
      roughness: 0.85,
      metalness: 0.02,
    }),
    sofaCream: new THREE.MeshStandardMaterial({
      color: 0xe4dccd,
      roughness: 0.88,
      metalness: 0.02,
    }),
    cushionWarm: new THREE.MeshStandardMaterial({
      color: 0xc9553d,
      roughness: 0.82,
      metalness: 0.02,
    }),
    indoorLeaf: new THREE.MeshStandardMaterial({
      color: 0x2f7d44,
      roughness: 0.7,
      metalness: 0.02,
    }),
    counterStone: new THREE.MeshStandardMaterial({
      color: 0xeae5db,
      roughness: 0.42,
      metalness: 0.06,
    }),
    limestoneCliff: new THREE.MeshStandardMaterial({
      map: textures.limestoneCliff,
      roughness: 0.94,
      metalness: 0.02,
    }),
    yakisugiWall: new THREE.MeshStandardMaterial({
      map: textures.yakisugiWood,
      roughness: 0.84,
      metalness: 0.04,
    }),
    yakisugi: new THREE.MeshStandardMaterial({
      map: textures.yakisugiWood,
      roughness: 0.86,
      metalness: 0.04,
    }),
    vending: new THREE.MeshStandardMaterial({
      map: textures.vendingMachine,
      emissiveMap: textures.vendingMachine,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.22,
    }),
    koshiScreen: new THREE.MeshStandardMaterial({
      map: textures.koshiLattice,
      emissive: new THREE.Color(0xffc97a),
      emissiveIntensity: 0.08,
      roughness: 0.66,
      metalness: 0.04,
    }),
    danchiWall: new THREE.MeshStandardMaterial({
      map: textures.danchiTile,
      roughness: 0.78,
      metalness: 0.05,
    }),
    futonMat: new THREE.MeshStandardMaterial({
      map: textures.futonStripe,
      roughness: 0.88,
      metalness: 0.01,
    }),
    mailboxMat: new THREE.MeshStandardMaterial({
      map: textures.mailboxBank,
      roughness: 0.36,
      metalness: 0.58,
    }),
    scrubOlive: new THREE.MeshStandardMaterial({
      color: 0x3b6330,
      roughness: 0.88,
      metalness: 0.01,
    }),
    boulderGrey: new THREE.MeshStandardMaterial({
      color: 0x8a877d,
      roughness: 0.92,
      metalness: 0.02,
    }),
    laundryWhite: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.85,
    }),
    laundryBlue: new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      roughness: 0.85,
    }),
    laundryCoral: new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      roughness: 0.85,
    }),
    stainless: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.78,
    }),
    tvScreen: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.45,
    }),
    netGreen: new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.72,
      metalness: 0.04,
    }),
    sunbeamShaft: new THREE.MeshBasicMaterial({
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    classroomBlue: new THREE.MeshStandardMaterial({
      color: 0x628ec4,
      roughness: 0.78,
      metalness: 0.02,
    }),
    classroomFloor: new THREE.MeshStandardMaterial({
      color: 0x5aa8c9,
      roughness: 0.44,
      metalness: 0.08,
    }),
    classroomCurtain: new THREE.MeshStandardMaterial({
      color: 0x8ea9cc,
      roughness: 0.88,
      metalness: 0.01,
    }),
    schoolCream: new THREE.MeshStandardMaterial({
      color: 0xeadfcd,
      roughness: 0.82,
      metalness: 0.03,
    }),
    doorLightBlue: new THREE.MeshStandardMaterial({
      color: 0x7cb3e2,
      roughness: 0.52,
      metalness: 0.12,
    }),
    rooftopGreen: new THREE.MeshStandardMaterial({
      map: textures.rooftopGreen,
      roughness: 0.84,
      metalness: 0.02,
    }),
    chairOrange: new THREE.MeshStandardMaterial({
      color: 0xc97b3e,
      roughness: 0.66,
      metalness: 0.05,
    }),
    fluorescentTube: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 0.88,
      roughness: 0.24,
    }),
    trackClay: new THREE.MeshStandardMaterial({
      map: textures.runningTrack,
      roughness: 0.88,
      metalness: 0.02,
    }),
    turfGreen: new THREE.MeshStandardMaterial({
      color: 0x3b8a42,
      roughness: 0.9,
      metalness: 0.01,
    }),
    classroomGlass: new THREE.MeshStandardMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    chainLink: new THREE.MeshStandardMaterial({
      map: textures.chainLinkFence,
      transparent: true,
      alphaTest: 0.32,
      roughness: 0.42,
      metalness: 0.62,
      side: THREE.DoubleSide,
    }),
    chalkboard: new THREE.MeshStandardMaterial({
      map: textures.classroomChalkboard,
      roughness: 0.72,
      metalness: 0.02,
    }),
    corkBoard: new THREE.MeshStandardMaterial({
      map: textures.corkBoard,
      roughness: 0.85,
      metalness: 0.01,
    }),
    studentLockers: new THREE.MeshStandardMaterial({
      map: textures.studentLockers,
      roughness: 0.58,
      metalness: 0.14,
    }),
    glassCurtain: (() => {
      const m = new THREE.MeshStandardMaterial({
        map: textures.glassCurtainWall,
        roughness: 0.14,
        metalness: 0.48,
      });
      applyGlassFresnelShader(m, 0.52);
      return m;
    })(),
    officePanel: new THREE.MeshStandardMaterial({
      map: textures.officeConcreteTile,
      roughness: 0.62,
      metalness: 0.12,
    }),
    asphaltDark: new THREE.MeshStandardMaterial({
      color: 0x333942,
      roughness: 0.86,
      metalness: 0.04,
    }),
    taxiYellow: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.28,
    }),
    signalGreen: new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
    signalRed: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
    neonCyan: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.72,
      roughness: 0.22,
    }),
    neonPink: new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.72,
      roughness: 0.22,
    }),
    neonAmber: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.72,
      roughness: 0.22,
    }),
    window: windowMat,
    lampGlow: lampGlowMat,
  };
  Object.values(batchMaterials).forEach((m) => disposableMats.push(m));

  // Pooled warm interior hero point lights (ramps softly into golden amber at sunset!)
  const interiorPointLightA = new THREE.PointLight(0xffb85c, 0.4, 24, 1.8);
  interiorPointLightA.position.set(-13.2, getTerrainHeight(-13.2, 86) + 3.2, 86);
  const interiorPointLightB = new THREE.PointLight(0xffad52, 0.5, 26, 1.8);
  interiorPointLightB.position.set(544.5, 6.2, 334.5);
  const interiorPointLightUni = new THREE.PointLight(0xfff1d6, 0.95, 38, 1.4);
  interiorPointLightUni.position.set(647.0, 18.8, 252.0);
  const interiorPointLightCity = new THREE.PointLight(0xffcf88, 0.8, 42, 1.4);
  interiorPointLightCity.position.set(478.0, 14.5, 180.0);
  scene.add(interiorPointLightA, interiorPointLightB, interiorPointLightUni, interiorPointLightCity);

  const castShadowBuckets = new Set<string>([
    'concreteWall',
    'stoneWall',
    'stuccoWarm',
    'clapboardBlue',
    'woodSlat',
    'stuccoMint',
    'roofBlue',
    'roofTeal',
    'roofCharcoal',
    'roofTerracotta',
    'woodPlank',
    'shrineRed',
    'tatamiFloor',
    'sofaFabric',
    'sofaCream',
    'counterStone',
    'limestoneCliff',
    'yakisugiWall',
    'danchiWall',
    'scrubOlive',
    'schoolCream',
    'rooftopGreen',
    'classroomBlue',
    'classroomFloor',
    'doorLightBlue',
    'glassCurtain',
    'officePanel',
  ]);

  const batcher = new GeometryBatcher();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const unitGable = createGableRoofGeometry();
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  disposableGeos.push(unitBox, unitPlane, unitGable, unitCyl);

  // --------------------------------------------------------------------------
  // 6. Towering Retaining Walls ("wall badi badi") & Waterfront Seawall
  // --------------------------------------------------------------------------
  const wallBoxGeo = createBatteredWallGeometry(1.6, 0.9, 1.0, 1.0);
  disposableGeos.push(wallBoxGeo);

  for (const road of roads) {
    if (!road.hasRetainingWall) continue;
    const baseWallH = road.wallHeight ?? 6.0;
    const step = road.isAlley ? 4 : 2;
    const offsetSide = road.width * 0.5 + (road.isAlley ? 1.45 : 2.35);

    for (let i = 2; i < road.samples.length - 3; i += step) {
      const s = road.samples[i];
      const next = road.samples[Math.min(road.samples.length - 1, i + step)];
      const segLen = Math.hypot(next.x - s.x, next.z - s.z);
      if (segLen < 1.5 || segLen > 24) continue;

      const mx = (s.x + next.x) * 0.5;
      const mz = (s.z + next.z) * 0.5;
      const tx = (next.x - s.x) / segLen;
      const tz = (next.z - s.z) / segLen;
      const nx = -tz;
      const nz = tx;

      // Determine which side is uphill so we place the big retaining wall on the uphill cut!
      const hLeft = getTerrainHeight(mx - nx * (offsetSide + 4), mz - nz * (offsetSide + 4));
      const hRight = getTerrainHeight(mx + nx * (offsetSide + 4), mz + nz * (offsetSide + 4));
      const roadY = sampleGroundY(mx, mz);

      const sides: (-1 | 1)[] = [];
      if (hLeft > roadY + 0.35 || hLeft < roadY - 2.2) sides.push(-1);
      if (hRight > roadY + 0.35 || hRight < roadY - 2.2) sides.push(1);
      // On Kamakura bend & alleys, also add dramatic right-side wall (like Image 1)
      if (sides.length === 0 && road.id === 'kamakura-descent' && i > 115) sides.push(1);

      for (const side of sides) {
        const wx = mx + nx * offsetSide * side;
        const wz = mz + nz * offsetSide * side;
        // Never block ANY road (including tight hairpin bends of this same road!), staircases, or Ajisai crossing
        const nearestAnyRoad = getNearestRoadSample(roads, wx, wz);
        const minClear = nearestAnyRoad.road.id === road.id ? road.width * 0.5 + 1.15 : nearestAnyRoad.road.width * 0.5 + 3.0;
        if (nearestAnyRoad.dist < minClear) continue;
        if (Math.abs(wx - 250) < 12 && Math.abs(wz - 203) < 9) continue;
        if (wx > -196 && wx < -166 && wz > -156 && wz < -98) continue;
        if (wx > 586 && wx < 752 && wz > 128 && wz < 316) continue;

        const sideH = side === -1 ? hLeft : hRight;
        const isDropSide = sideH < roadY - 2.0;
        const wallH = isDropSide
          ? Math.max(3.6, Math.min(10.5, roadY - sideH + 1.4))
          : Math.max(3.6, Math.min(12.2, Math.max(baseWallH, sideH - roadY + 2.6)));
        const wallBaseY = isDropSide ? sideH - 0.6 : roadY - 0.5;
        const angle = Math.atan2(tx, tz);
        const bucket = road.isAlley && rand() > 0.4 ? 'stoneWall' : 'concreteWall';

        // Battered retaining wall body
        batcher.addGeometry(
          bucket,
          wallBoxGeo,
          wx,
          wallBaseY,
          wz,
          angle + (side === -1 ? Math.PI : 0),
          1,
          wallH,
          segLen + 0.4,
        );

        // Top concrete coping cap
        const topWallY = wallBaseY + wallH;
        batcher.addGeometry(
          'trimWhite',
          unitBox,
          wx,
          topWallY + 0.14,
          wz,
          angle,
          1.15,
          0.28,
          segLen + 0.4,
        );

        // Metal railing along top of retaining wall
        batcher.addGeometry(
          'metalDark',
          unitBox,
          wx - nx * 0.3 * side,
          topWallY + 1.05,
          wz - nz * 0.3 * side,
          angle,
          0.08,
          0.08,
          segLen + 0.3,
        );

        collision.addBox({
          cx: wx,
          cz: wz,
          halfW: 0.72,
          halfD: segLen * 0.52,
          cosA: Math.cos(angle),
          sinA: Math.sin(angle),
          minY: wallBaseY - 0.6,
          maxY: topWallY + 0.28,
          surface: 'Retaining Wall',
        });
      }
    }
  }

  // Waterfront Seawall along the coast (leave clean openings at Enomura Causeway x≈426 and Harbor Pier x≈63)
  for (let x = -860; x <= 860; x += 18) {
    const z1 = getCoastZ(x);
    const z2 = getCoastZ(x + 18);
    const mx = x + 9;
    const mz = (z1 + z2) * 0.5;
    if (Math.abs(mx - 426) < 9.5 || Math.abs(mx - 63) < 9.5) continue;
    const len = Math.hypot(18, z2 - z1);
    const angle = Math.atan2(18, z2 - z1);

    batcher.addGeometry('concreteWall', unitBox, mx, 1.4, mz, angle, 1.4, 3.6, len + 0.3);
    batcher.addGeometry('trimWhite', unitBox, mx, 3.25, mz, angle, 1.55, 0.25, len + 0.3);
    batcher.addGeometry('metalDark', unitBox, mx, 4.15, mz, angle, 0.08, 0.08, len + 0.3);

    collision.addBox({
      cx: mx,
      cz: mz,
      halfW: 0.78,
      halfD: len * 0.52,
      cosA: Math.cos(angle),
      sinA: Math.sin(angle),
      minY: -1,
      maxY: 3.35,
      surface: 'Retaining Wall',
    });
  }

  // --------------------------------------------------------------------------
  // 7. Coastal Railway Tracks, Tunnel Portals, Crossing Station & Animated Green Enoden Tram
  // --------------------------------------------------------------------------
  const addRailTunnelPortal = (px: number, py: number, pz: number, yaw: number, spanW = 5.4, clearH = 4.6) => {
    const cosA = Math.cos(yaw);
    const sinA = Math.sin(yaw);
    const rx = -cosA;
    const rz = sinA;
    const wallOffset = spanW * 0.5 + 0.85;
    // Left & Right Stone Portal Piers + Wingwalls
    for (const side of [-1, 1] as const) {
      batcher.addGeometry('stoneWall', unitBox, px + rx * wallOffset * side, py + clearH * 0.5, pz + rz * wallOffset * side, yaw, 1.7, clearH + 1.4, 5.2);
      batcher.addGeometry('concreteWall', unitBox, px + rx * (wallOffset + 1.1) * side, py + clearH * 0.42, pz + rz * (wallOffset + 1.1) * side, yaw, 1.1, clearH + 0.6, 3.2);
    }
    // Overhead Stone Lintel & Concrete Cap Cornice
    batcher.addGeometry('stoneWall', unitBox, px, py + clearH + 0.9, pz, yaw, spanW + 3.8, 1.8, 5.2);
    batcher.addGeometry('concreteWall', unitBox, px, py + clearH + 1.9, pz, yaw, spanW + 4.4, 0.45, 5.6);
    // Dark Recessed Tunnel Bore Interior
    batcher.addGeometry('metalDark', unitBox, px, py + clearH * 0.5, pz - Math.cos(yaw) * 0.25, yaw, spanW, clearH, 4.4);
  };

  const railSamples = 240;
  for (let i = 0; i < railSamples; i++) {
    const u1 = i / railSamples;
    const u2 = (i + 1) / railSamples;
    const p1 = tramCurve.getPointAt(u1);
    const p2 = tramCurve.getPointAt(u2);
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;
    const mz = (p1.z + p2.z) * 0.5;
    const horizLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const segLen3D = Math.hypot(horizLen, p2.y - p1.y);
    const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    const pitch = -Math.asin(THREE.MathUtils.clamp((p2.y - p1.y) / (segLen3D || 1), -0.75, 0.75));
    const nx = -Math.cos(angle);
    const nz = Math.sin(angle);

    // Ballast bed + Steel Twin Rails + Sleepers following exact terrain/viaduct elevation
    batcher.addGeometry('stoneWall', unitBox, mx, my - 0.1, mz, angle, 3.4, 0.26, segLen3D + 0.24, pitch);
    batcher.addGeometry('metalDark', unitBox, mx + nx * 0.75, my + 0.12, mz + nz * 0.75, angle, 0.1, 0.14, segLen3D + 0.18, pitch);
    batcher.addGeometry('metalDark', unitBox, mx - nx * 0.75, my + 0.12, mz - nz * 0.75, angle, 0.1, 0.14, segLen3D + 0.18, pitch);
    batcher.addGeometry('woodPlank', unitBox, mx, my + 0.03, mz, angle, 2.2, 0.1, 0.35, pitch);

    // Coastal Viaduct Support Piers & Deck wherever track clears cliff drops or water edges
    const terrainY = getTerrainHeight(mx, mz);
    if (my > terrainY + 0.45) {
      batcher.addGeometry('concreteWall', unitBox, mx, my - 0.36, mz, angle, 3.6, 0.38, segLen3D + 0.24, pitch);
      if (i % 3 === 0) {
        const pierH = Math.max(1.2, my - terrainY + 1.2);
        batcher.addGeometry('concreteWall', unitBox, mx, terrainY - 1.0 + pierH * 0.5, mz, angle, 1.4, pierH, 1.4);
      }
    }
  }

  // Arched Stone Coastal Tunnel Portals at West & East ends of Tram Curve
  for (const endU of [0.004, 0.996] as const) {
    const ep = tramCurve.getPointAt(endU);
    const et = tramCurve.getTangentAt(endU);
    addRailTunnelPortal(ep.x, ep.y, ep.z, Math.atan2(et.x, et.z), 4.8, 4.5);
  }

  // Harbor Tram Station Platform (around X = 10, Z = coastZ - 14)
  const stationZ = getCoastZ(10) - 14.5;
  batcher.addGeometry('concreteWall', unitBox, 10, 3.3, stationZ, 0, 28, 0.9, 4.2);
  batcher.addGeometry('roofTeal', unitBox, 10, 6.2, stationZ, 0, 26, 0.22, 3.6);
  for (let sx = -10; sx <= 10; sx += 5) {
    batcher.addGeometry('metalDark', unitBox, 10 + sx, 4.8, stationZ, 0, 0.18, 2.7, 0.18);
  }
  collision.addBox({
    cx: 10,
    cz: stationZ,
    halfW: 14,
    halfD: 2.1,
    cosA: 1,
    sinA: 0,
    minY: 2.8,
    maxY: 3.75,
    surface: 'Street',
  });
  collision.addBox({
    cx: 10,
    cz: stationZ,
    halfW: 13,
    halfD: 1.8,
    cosA: 1,
    sinA: 0,
    minY: 5.9,
    maxY: 6.32,
    surface: 'Rooftop',
    noHorizontalBlock: true,
  });

  // Composite 10-part 2-Car Green & Cream Enoden-style Coastal Tram
  const tramGroup = new THREE.Group();
  const tramGreenMat = new THREE.MeshStandardMaterial({ color: 0x266b46, roughness: 0.32, metalness: 0.25 });
  const tramCreamMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd6, roughness: 0.38, metalness: 0.1 });
  const tramRoofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, metalness: 0.2 });
  const tramGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.8 });
  disposableMats.push(tramGreenMat, tramCreamMat, tramRoofMat, tramGlassMat);

  function buildTramCar(zOffset: number) {
    const car = new THREE.Group();
    car.position.z = zOffset;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 11.4), tramGreenMat);
    lower.position.y = 1.15;
    lower.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.1, 11.2), tramCreamMat);
    upper.position.y = 2.35;
    upper.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 10.8), tramRoofMat);
    roof.position.y = 3.05;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.72, 9.6), tramGlassMat);
    windows.position.y = 2.32;
    const pantograph = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 1.1), tramRoofMat);
    pantograph.position.set(0, 3.45, 0);
    const bogie1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.2), batchMaterials.metalDark);
    bogie1.position.set(0, 0.45, 3.3);
    const bogie2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.2), batchMaterials.metalDark);
    bogie2.position.set(0, 0.45, -3.3);
    car.add(lower, upper, roof, windows, pantograph, bogie1, bogie2);
    car.children.forEach((c) => {
      if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
    });
    return car;
  }
  tramGroup.add(buildTramCar(6.1), buildTramCar(-6.1));
  scene.add(tramGroup);

  // Elevated Hillside Railway Track & Second Enoden Tram across Ajisai Slope Crossing (Download 9!)
  for (let i = 0; i < 56; i++) {
    const u1 = i / 56;
    const u2 = (i + 1) / 56;
    const p1 = hillsideTramCurve.getPointAt(u1);
    const p2 = hillsideTramCurve.getPointAt(u2);
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;
    const mz = (p1.z + p2.z) * 0.5;
    const horizLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const segLen3D = Math.hypot(horizLen, p2.y - p1.y);
    const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    const pitch = -Math.asin(THREE.MathUtils.clamp((p2.y - p1.y) / (segLen3D || 1), -0.6, 0.6));
    const nx = -Math.cos(angle);
    const nz = Math.sin(angle);

    // Stone ballast embankment along elevated crossing
    batcher.addGeometry('stoneWall', unitBox, mx, my - 0.6, mz, angle, 4.0, 1.5, segLen3D + 0.25, pitch);
    // Steel twin rails
    batcher.addGeometry('metalDark', unitBox, mx + nx * 0.72, my + 0.24, mz + nz * 0.72, angle, 0.1, 0.14, segLen3D + 0.18, pitch);
    batcher.addGeometry('metalDark', unitBox, mx - nx * 0.72, my + 0.24, mz - nz * 0.72, angle, 0.1, 0.14, segLen3D + 0.18, pitch);
    // Wooden sleepers
    batcher.addGeometry('woodPlank', unitBox, mx, my + 0.15, mz, angle, 2.3, 0.1, 0.36, pitch);
  }
  // Hillside Tunnel Portals capping both ends of the Ajisai Elevated Tramway
  for (const endU of [0.008, 0.992] as const) {
    const ep = hillsideTramCurve.getPointAt(endU);
    const et = hillsideTramCurve.getTangentAt(endU);
    addRailTunnelPortal(ep.x, ep.y, ep.z, Math.atan2(et.x, et.z), 4.6, 4.4);
  }

  // Fumikiri Railroad Crossing Warning Posts, X-Signs & Yellow/Black Gate Bars (at X=250, Z=203)
  for (const [gx, gz, barDir] of [
    [245.7, 199.3, 1],
    [254.3, 206.7, -1],
  ] as const) {
    const gy = 12.0;
    // Yellow/black striped crossing post
    batcher.addGeometry('warningYellow', unitCyl, gx, gy + 1.8, gz, 0, 0.18, 3.6, 0.18);
    batcher.addGeometry('metalDark', unitCyl, gx, gy + 1.2, gz, 0, 0.2, 0.45, 0.2);
    batcher.addGeometry('metalDark', unitCyl, gx, gy + 2.4, gz, 0, 0.2, 0.45, 0.2);
    // Crossing X-sign crossbuck
    batcher.addGeometry('warningYellow', unitBox, gx, gy + 3.2, gz, 0, 1.15, 0.18, 0.08, 0, 0.65);
    batcher.addGeometry('warningYellow', unitBox, gx, gy + 3.2, gz, 0, 1.15, 0.18, 0.08, 0, -0.65);
    // Red warning flasher lights
    batcher.addGeometry('shrineRed', unitCyl, gx - 0.32, gy + 2.1, gz, 0, 0.22, 0.16, 0.22, Math.PI / 2);
    batcher.addGeometry('shrineRed', unitCyl, gx + 0.32, gy + 2.1, gz, 0, 0.22, 0.16, 0.22, Math.PI / 2);
    // Raised yellow-and-black striped crossing barrier bar (open ~55 deg so cars drive freely through!)
    const barTilt = barDir * 0.96;
    const barCos = Math.cos(barTilt);
    const barSin = Math.sin(barTilt);
    const barMidOffset = 1.65;
    const bx = gx + barDir * barMidOffset * barCos;
    const by = gy + 1.15 + Math.abs(barMidOffset * barSin);
    batcher.addGeometry('warningYellow', unitBox, bx, by, gz, 0, 3.3, 0.12, 0.1, 0, barTilt);
    batcher.addGeometry('metalDark', unitBox, gx + barDir * 0.9 * barCos, gy + 1.15 + Math.abs(0.9 * barSin), gz, 0, 0.55, 0.13, 0.11, 0, barTilt);
    batcher.addGeometry('metalDark', unitBox, gx + barDir * 2.3 * barCos, gy + 1.15 + Math.abs(2.3 * barSin), gz, 0, 0.55, 0.13, 0.11, 0, barTilt);
  }

  const hillsideTramGroup = new THREE.Group();
  hillsideTramGroup.add(buildTramCar(6.1), buildTramCar(-6.1));
  scene.add(hillsideTramGroup);

  // --------------------------------------------------------------------------
  // 8. Enomura Island Bridge, Coastal Lighthouse & Hilltop Shrine Observatory
  // --------------------------------------------------------------------------
  // Causeway bridge from Harbor Blvd (426, 276) across bay directly onto dry Enomura Island ground (456, 582)
  const bridgeStart = new THREE.Vector2(426, 276);
  const bridgeEnd = new THREE.Vector2(456, 582);
  const bridgeLen = bridgeStart.distanceTo(bridgeEnd);
  const bridgeAngle = Math.atan2(bridgeEnd.x - bridgeStart.x, bridgeEnd.y - bridgeStart.y);
  const bridgeMidX = (bridgeStart.x + bridgeEnd.x) * 0.5;
  const bridgeMidZ = (bridgeStart.y + bridgeEnd.y) * 0.5;
  const bridgeDeckY = 4.2;

  batcher.addGeometry('concreteWall', unitBox, bridgeMidX, bridgeDeckY - 0.4, bridgeMidZ, bridgeAngle, 8.6, 0.8, bridgeLen);
  batcher.addGeometry('trimWhite', unitBox, bridgeMidX + Math.cos(bridgeAngle) * 4.05, bridgeDeckY + 0.55, bridgeMidZ - Math.sin(bridgeAngle) * 4.05, bridgeAngle, 0.25, 1.1, bridgeLen);
  batcher.addGeometry('trimWhite', unitBox, bridgeMidX - Math.cos(bridgeAngle) * 4.05, bridgeDeckY + 0.55, bridgeMidZ + Math.sin(bridgeAngle) * 4.05, bridgeAngle, 0.25, 1.1, bridgeLen);
  for (let d = -bridgeLen * 0.44; d <= bridgeLen * 0.44; d += 26) {
    const px = bridgeMidX + Math.sin(bridgeAngle) * d;
    const pz = bridgeMidZ + Math.cos(bridgeAngle) * d;
    batcher.addGeometry('concreteWall', unitCyl, px + Math.cos(bridgeAngle) * 2.5, 0.5, pz - Math.sin(bridgeAngle) * 2.5, 0, 1.4, 7.5, 1.4);
    batcher.addGeometry('concreteWall', unitCyl, px - Math.cos(bridgeAngle) * 2.5, 0.5, pz + Math.sin(bridgeAngle) * 2.5, 0, 1.4, 7.5, 1.4);
  }
  collision.addBox({
    cx: bridgeMidX,
    cz: bridgeMidZ,
    halfW: 4.3,
    halfD: bridgeLen * 0.5,
    cosA: Math.cos(bridgeAngle),
    sinA: Math.sin(bridgeAngle),
    minY: 3.0,
    maxY: bridgeDeckY,
    surface: 'Street',
    noHorizontalBlock: true,
  });
  // Smooth entry ramp from Harbor Blvd (y≈3.1) onto bridge deck (y=4.2)
  const rampSteps = 8;
  for (let rs = 0; rs < rampSteps; rs++) {
    const t = (rs + 0.5) / rampSteps;
    const rx = THREE.MathUtils.lerp(426, 428.5, t);
    const rz = THREE.MathUtils.lerp(274, 296, t);
    const ry = THREE.MathUtils.lerp(3.05, bridgeDeckY, t);
    batcher.addGeometry('concreteWall', unitBox, rx, ry - 0.35, rz, bridgeAngle, 8.6, 0.7, 3.4);
    collision.addBox({
      cx: rx,
      cz: rz,
      halfW: 4.3,
      halfD: 1.8,
      cosA: Math.cos(bridgeAngle),
      sinA: Math.sin(bridgeAngle),
      minY: ry - 1.2,
      maxY: ry,
      surface: 'Street',
      noHorizontalBlock: true,
    });
  }

  // Enomura Lighthouse Tower (Island Crest at X=182, Z=748)
  const lhX = ISLAND_CENTER.x + 2;
  const lhZ = ISLAND_CENTER.z + 8;
  const lhGround = getTerrainHeight(lhX, lhZ);
  batcher.addGeometry('stoneWall', unitBox, lhX, lhGround + 1.5, lhZ, 0, 9.5, 3.2, 9.5);
  batcher.addGeometry('trimWhite', unitCyl, lhX, lhGround + 12.5, lhZ, 0, 4.4, 20, 4.4);
  batcher.addGeometry('metalDark', unitCyl, lhX, lhGround + 22.8, lhZ, 0, 5.8, 0.7, 5.8);
  batcher.addGeometry('lampGlow', unitCyl, lhX, lhGround + 24.4, lhZ, 0, 3.2, 2.8, 3.2);
  batcher.addGeometry('roofTeal', unitCyl, lhX, lhGround + 26.8, lhZ, 0, 3.6, 2.2, 3.6);
  collision.addBox({
    cx: lhX,
    cz: lhZ,
    halfW: 4.75,
    halfD: 4.75,
    cosA: 1,
    sinA: 0,
    minY: lhGround - 1,
    maxY: lhGround + 3.1,
    surface: 'Rooftop',
  });

  // Hilltop Pine Ridge Torii Gate & Observatory Deck (X = -95, Z = -468)
  const shX = -95;
  const shZ = -468;
  const shY = getTerrainHeight(shX, shZ);
  // Observation Deck
  batcher.addGeometry('woodPlank', unitBox, shX, shY + 0.4, shZ + 12, 0, 18, 0.8, 12);
  collision.addBox({
    cx: shX,
    cz: shZ + 12,
    halfW: 9,
    halfD: 6,
    cosA: 1,
    sinA: 0,
    minY: shY - 1,
    maxY: shY + 0.8,
    surface: 'Rooftop',
  });
  // Vermilion Torii Gate
  batcher.addGeometry('shrineRed', unitCyl, shX - 3.6, shY + 4.2, shZ, 0, 0.75, 8.4, 0.75);
  batcher.addGeometry('shrineRed', unitCyl, shX + 3.6, shY + 4.2, shZ, 0, 0.75, 8.4, 0.75);
  batcher.addGeometry('shrineRed', unitBox, shX, shY + 8.3, shZ, 0, 10.6, 0.75, 0.9);
  batcher.addGeometry('shrineRed', unitBox, shX, shY + 6.9, shZ, 0, 8.8, 0.5, 0.65);

  // --------------------------------------------------------------------------
  // 8B. Stratified White Limestone Sea-Arch Cliffs, Scrub Bluffs & Sailboat Cove
  // --------------------------------------------------------------------------
  function addSeaArchFormation(
    cx: number,
    cz: number,
    angle: number,
    archSpan: number,
    archHeight: number,
    peakHeight: number,
    pillarW: number,
    depth: number,
  ) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toArchW = (lx: number, lz: number): [number, number] => [
      cx + lx * cosA + lz * sinA,
      cz - lx * sinA + lz * cosA,
    ];
    const halfSpan = archSpan * 0.5;
    const baseY = -2.2;

    // Left & Right stepped stratified limestone pillars framing an open ocean sea arch!
    for (const side of [-1, 1] as const) {
      const pOff = side * (halfSpan + pillarW * 0.5);
      const [px, pz] = toArchW(pOff, 0);
      // Submerged base shelf
      batcher.addGeometry('limestoneCliff', unitBox, px, baseY + 2.2, pz, angle, pillarW + 3.2, 4.4, depth + 3.4);
      // Mid weathered rock shaft
      batcher.addGeometry('limestoneCliff', unitBox, px, baseY + 2.2 + archHeight * 0.55, pz, angle + side * 0.05, pillarW + 0.8, archHeight * 0.9, depth + 0.8);
      collision.addBox({
        cx: px,
        cz: pz,
        halfW: (pillarW + 1.2) * 0.5,
        halfD: (depth + 1.2) * 0.5,
        cosA,
        sinA,
        minY: -3,
        maxY: peakHeight - 1.5,
        surface: 'Retaining Wall',
      });
    }

    // Stepped Arch Voussoir & Natural Limestone Bridge Deck over the sea channel
    const deckBottom = archHeight - 1.0;
    const bridgeThick = Math.max(4.5, peakHeight - deckBottom);
    batcher.addGeometry(
      'limestoneCliff',
      unitBox,
      cx,
      deckBottom + bridgeThick * 0.5,
      cz,
      angle,
      archSpan + pillarW * 1.9,
      bridgeThick,
      depth,
    );
    // Angled arch shoulder corbels rounding out the cave opening
    for (const side of [-1, 1] as const) {
      const [kx, kz] = toArchW(side * (halfSpan - 1.1), 0);
      batcher.addGeometry('limestoneCliff', unitBox, kx, deckBottom - 0.8, kz, angle, 3.6, 2.8, depth - 0.6, 0, side * 0.42);
    }
    // Irregular terraced spire cap on one shoulder + olive coastal scrub cushions on top
    const [capX, capZ] = toArchW(halfSpan * 0.65, -0.4);
    batcher.addGeometry('limestoneCliff', unitBox, capX, peakHeight + 2.6, capZ, angle + 0.12, pillarW * 1.15, 5.6, depth * 0.82);
    batcher.addGeometry('limestoneCliff', unitBox, capX, peakHeight + 6.2, capZ, angle - 0.08, pillarW * 0.72, 2.8, depth * 0.56);

    for (let s = -2; s <= 2; s++) {
      const [sx, sz] = toArchW(s * 2.8, (s % 2) * 1.1);
      batcher.addGeometry('scrubOlive', unitCyl, sx, peakHeight + 0.4, sz, angle, 3.4, 1.4, 3.2);
    }

    // Walkable arch bridge top collider (while keeping the tunnel beneath completely open!)
    collision.addBox({
      cx,
      cz,
      halfW: (archSpan + pillarW * 1.8) * 0.5,
      halfD: depth * 0.5,
      cosA,
      sinA,
      minY: deckBottom,
      maxY: peakHeight,
      surface: 'Rooftop',
      noHorizontalBlock: false,
    });
  }

  // 1. Primary Twin-Arch White Limestone Stack (signature photo-matched silhouette in the turquoise cove!)
  addSeaArchFormation(-566, 434, -0.34, 10.5, 9.5, 19.5, 8.2, 13.5);
  // 2. Headland Sea Cave & Terraced Bridge joining bluff cliffside to bay
  addSeaArchFormation(-522, 398, 0.38, 12.0, 8.2, 17.5, 9.6, 15.0);
  // 3. Outer Sea Stack Pinnacle with lower ocean cave notch
  addSeaArchFormation(-624, 456, 0.22, 7.6, 7.2, 22.5, 7.4, 11.8);

  // Additional stepped white limestone headland cliff walls hugging the cove shoreline
  for (const [cx, cz, ang, cw, ch, cd] of [
    [-492, 372, 0.62, 26, 22, 14],
    [-546, 378, 0.15, 22, 18, 13],
    [-604, 394, -0.45, 24, 21, 14],
    [-658, 424, -0.78, 22, 19, 13],
  ] as const) {
    batcher.addGeometry('limestoneCliff', unitBox, cx, ch * 0.42 - 2.0, cz, ang, cw, ch, cd);
    batcher.addGeometry('scrubOlive', unitCyl, cx, ch * 0.88 - 1.4, cz, ang, cw * 0.52, 2.2, cd * 0.65);
    collision.addBox({
      cx,
      cz,
      halfW: cw * 0.5,
      halfD: cd * 0.5,
      cosA: Math.cos(ang),
      sinA: Math.sin(ang),
      minY: -3,
      maxY: ch * 0.88 - 1.8,
      surface: 'Retaining Wall',
    });
  }

  // Walkable Shiozaki Harbor Timber Pier & Floating Boat Marina Dock (X=63, Z=262..346)
  {
    const pierX = 63;
    const pierStartZ = 262;
    const pierEndZ = 324;
    const pierY = 2.65;
    const pierLen = pierEndZ - pierStartZ;
    const pierMidZ = (pierStartZ + pierEndZ) * 0.5;
    // Timber deck + support pilings + bollards + warm dock lanterns
    batcher.addGeometry('woodPlank', unitBox, pierX, pierY - 0.18, pierMidZ, 0, 6.2, 0.36, pierLen);
    batcher.addGeometry('trimWhite', unitBox, pierX - 2.95, pierY + 0.14, pierMidZ, 0, 0.24, 0.28, pierLen);
    batcher.addGeometry('trimWhite', unitBox, pierX + 2.95, pierY + 0.14, pierMidZ, 0, 0.24, 0.28, pierLen);
    for (let pz = pierStartZ + 3; pz <= pierEndZ; pz += 7.5) {
      batcher.addGeometry('yakisugi', unitCyl, pierX - 2.6, 0.0, pz, 0, 0.34, 5.8, 0.34);
      batcher.addGeometry('yakisugi', unitCyl, pierX + 2.6, 0.0, pz, 0, 0.34, 5.8, 0.34);
      if (Math.round(pz) % 15 === 0) {
        batcher.addGeometry('metalDark', unitCyl, pierX - 2.8, pierY + 1.25, pz, 0, 0.12, 2.5, 0.12);
        batcher.addGeometry('lampGlow', unitBox, pierX - 2.8, pierY + 2.55, pz, 0, 0.34, 0.34, 0.34);
      }
    }
    collision.addBox({
      cx: pierX,
      cz: pierMidZ,
      halfW: 3.1,
      halfD: pierLen * 0.5,
      cosA: 1,
      sinA: 0,
      minY: -1,
      maxY: pierY,
      surface: 'Parkour Bridge',
      noHorizontalBlock: true,
    });
    // Sloped wooden gangway stairs down to the floating water-level pontoon dock
    for (let s = 0; s < 6; s++) {
      const t = (s + 0.5) / 6;
      const sz = pierEndZ + t * 5.2;
      const sy = THREE.MathUtils.lerp(pierY, 0.48, t);
      batcher.addGeometry('woodPlank', unitBox, pierX, sy - 0.1, sz, 0, 4.4, 0.2, 0.95);
      collision.addBox({
        cx: pierX,
        cz: sz,
        halfW: 2.2,
        halfD: 0.5,
        cosA: 1,
        sinA: 0,
        minY: -1,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }
    // Floating lower pontoon marina platform (T-shaped boarding dock at water level!)
    batcher.addGeometry('woodPlank', unitBox, pierX, 0.32, 336, 0, 18.0, 0.42, 13.0);
    batcher.addGeometry('metalDark', unitBox, pierX, 0.1, 336, 0, 18.3, 0.22, 13.3);
    collision.addBox({
      cx: pierX,
      cz: 336,
      halfW: 9.0,
      halfD: 6.5,
      cosA: 1,
      sinA: 0,
      minY: -0.6,
      maxY: 0.53,
      surface: 'Parkour Bridge',
      noHorizontalBlock: true,
    });
  }

  // Wave-Floating Sailboats, Coastal Fishing Boats, Cruising Vessels & Channel Buoys
  interface FloatingVesselRig {
    group: THREE.Group;
    baseX: number;
    baseZ: number;
    baseYaw: number;
    floatOffset: number;
    phase: number;
    halfLen: number;
    halfBeam: number;
    cruisePath?: { centerX: number; centerZ: number; rx: number; rz: number; speed: number };
  }
  const floatingVessels: FloatingVesselRig[] = [];
  const boatHullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.18 });
  const boatStripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });
  const boatWoodHullMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.58, metalness: 0.1 });
  const boatDeckMat = new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.72 });
  const boatMastMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.7 });
  const boatSailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, side: THREE.DoubleSide });
  const buoyRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.2 });
  const buoyGreenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.2 });
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false });
  disposableMats.push(boatHullMat, boatStripeMat, boatWoodHullMat, boatDeckMat, boatMastMat, boatSailMat, buoyRedMat, buoyGreenMat, wakeMat);

  function addAnchoredSailboat(
    bx: number,
    bz: number,
    yaw: number,
    scale = 1.0,
    phase = 0,
    withSails = false,
    cruisePath?: FloatingVesselRig['cruisePath'],
  ) {
    const grp = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 8.8), boatHullMat);
    hull.position.y = 0.25;
    hull.castShadow = !isSoftwareGl;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.42, 2.8, 4), boatHullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.52);
    bow.position.set(0, 0.32, 5.6);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.2, 8.7), boatStripeMat);
    stripe.position.y = 0.45;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 8.2), boatDeckMat);
    deck.position.y = 0.82;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 3.6), boatHullMat);
    cabin.position.set(0, 1.18, 0.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 12.2, 8), boatMastMat);
    mast.position.set(0, 7.0, 0.4);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8), boatMastMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 2.35, -1.75);
    const furledMain = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8), boatSailMat);
    furledMain.rotation.x = Math.PI / 2;
    furledMain.position.set(0, 2.5, -1.75);
    const jibStay = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 12.6, 6), boatSailMat);
    jibStay.position.set(0, 6.8, 2.95);
    jibStay.rotation.x = -0.39;

    grp.add(hull, bow, stripe, deck, cabin, mast, boom, furledMain, jibStay);

    if (withSails) {
      const mainSailShape = new THREE.Shape();
      mainSailShape.moveTo(0, 0);
      mainSailShape.lineTo(4.2, 0.2);
      mainSailShape.lineTo(0.15, 9.6);
      mainSailShape.closePath();
      const mainSailGeo = new THREE.ShapeGeometry(mainSailShape);
      mainSailGeo.rotateY(Math.PI / 2 + 0.14);
      const mainSail = new THREE.Mesh(mainSailGeo, boatSailMat);
      mainSail.position.set(0.12, 2.45, 0.3);
      mainSail.castShadow = !isSoftwareGl;

      const jibShape = new THREE.Shape();
      jibShape.moveTo(0, 0);
      jibShape.lineTo(3.4, 0.4);
      jibShape.lineTo(3.3, 8.6);
      jibShape.closePath();
      const jibGeo = new THREE.ShapeGeometry(jibShape);
      jibGeo.rotateY(-Math.PI / 2 + 0.18);
      const jibSail = new THREE.Mesh(jibGeo, boatSailMat);
      jibSail.position.set(-0.15, 1.9, 4.5);
      grp.add(mainSail, jibSail);
    }

    if (cruisePath) {
      const wakeGeo = new THREE.PlaneGeometry(3.8, 11.0);
      wakeGeo.rotateX(-Math.PI / 2);
      const wake = new THREE.Mesh(wakeGeo, wakeMat);
      wake.position.set(0, 0.06, -9.8);
      grp.add(wake);
    }

    grp.children.forEach((c) => {
      if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
    });
    grp.position.set(bx, WATER_LEVEL + 0.05, bz);
    grp.rotation.set(0, yaw, 0, 'YXZ');
    grp.scale.setScalar(scale);
    scene.add(grp);
    floatingVessels.push({
      group: grp,
      baseX: bx,
      baseZ: bz,
      baseYaw: yaw,
      floatOffset: 0.05,
      phase,
      halfLen: 4.2 * scale,
      halfBeam: 1.4 * scale,
      cruisePath,
    });
  }

  function addCoastalFishingBoat(bx: number, bz: number, yaw: number, phase = 0) {
    const grp = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 7.6), boatWoodHullMat);
    hull.position.y = 0.24;
    hull.castShadow = !isSoftwareGl;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.2, 4), boatWoodHullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.48);
    bow.position.set(0, 0.32, 4.7);
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 7.5), boatHullMat);
    gunwale.position.y = 0.68;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 7.1), boatDeckMat);
    deck.position.y = 0.72;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 2.2), boatHullMat);
    cabin.position.set(0, 1.45, 0.65);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 1.4), boatWoodHullMat);
    cabinGlass.position.set(0, 1.72, 1.1);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6), boatMastMat);
    mast.position.set(0, 3.3, 0.4);
    const buoyRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), buoyRedMat);
    buoyRing.rotation.y = Math.PI / 2;
    buoyRing.position.set(0.92, 1.25, 0.4);
    grp.add(hull, bow, gunwale, deck, cabin, cabinGlass, mast, buoyRing);
    grp.children.forEach((c) => {
      if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
    });
    grp.position.set(bx, WATER_LEVEL + 0.04, bz);
    grp.rotation.set(0, yaw, 0, 'YXZ');
    scene.add(grp);
    floatingVessels.push({
      group: grp,
      baseX: bx,
      baseZ: bz,
      baseYaw: yaw,
      floatOffset: 0.04,
      phase,
      halfLen: 3.6,
      halfBeam: 1.3,
    });
  }

  function addChannelBuoy(bx: number, bz: number, isRed: boolean, phase = 0) {
    const grp = new THREE.Group();
    const mat = isRed ? buoyRedMat : buoyGreenMat;
    const floatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.65, 10), mat);
    floatBase.position.y = 0.1;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 1.45, 8), mat);
    tower.position.y = 1.05;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), boatSailMat);
    beacon.position.y = 1.85;
    grp.add(floatBase, tower, beacon);
    grp.children.forEach((c) => {
      if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
    });
    grp.position.set(bx, WATER_LEVEL, bz);
    grp.rotation.set(0, 0, 0, 'YXZ');
    scene.add(grp);
    floatingVessels.push({
      group: grp,
      baseX: bx,
      baseZ: bz,
      baseYaw: 0,
      floatOffset: 0.0,
      phase,
      halfLen: 1.1,
      halfBeam: 1.1,
    });
  }

  // Cove & Harbor Sailboats (including raised-sail cruisers!)
  addAnchoredSailboat(-544, 464, 0.65, 1.05, 0.0, true);
  addAnchoredSailboat(-592, 452, -0.35, 0.92, 1.4, false);
  addAnchoredSailboat(-506, 438, 0.22, 0.88, 2.6, true);
  addAnchoredSailboat(-648, 492, -0.55, 1.12, 3.8, true);
  addAnchoredSailboat(-552, 412, 1.15, 0.82, 5.1, false);
  addAnchoredSailboat(-34, 368, 0.45, 1.0, 1.9, true);
  addAnchoredSailboat(-148, 372, -0.5, 0.95, 0.9, true);
  addAnchoredSailboat(175, 362, 0.3, 1.02, 2.1, true);
  addAnchoredSailboat(315, 435, -0.75, 0.98, 3.4, false);
  addAnchoredSailboat(565, 515, 0.4, 1.08, 4.7, true);

  // Coastal Fishing Boats moored beside Harbor Pier & Enomura Island Harbor
  addCoastalFishingBoat(49, 336, 0.08, 0.5);
  addCoastalFishingBoat(76, 342, -0.14, 2.2);
  addCoastalFishingBoat(414, 594, 0.72, 3.9);

  // Live Cruising Bay Sailboats gliding across Shiozaki Bay waters with animated wakes
  addAnchoredSailboat(85, 460, 0, 1.15, 1.2, true, {
    centerX: 95,
    centerZ: 485,
    rx: 155,
    rz: 72,
    speed: 0.055,
  });
  addAnchoredSailboat(640, 560, 0, 1.05, 3.1, true, {
    centerX: 675,
    centerZ: 550,
    rx: 110,
    rz: 65,
    speed: -0.048,
  });

  // Harbor Channel Marker Buoys bobbing along the navigation lane
  addChannelBuoy(52, 385, true, 0.4);
  addChannelBuoy(78, 385, false, 1.5);
  addChannelBuoy(190, 445, true, 2.6);
  addChannelBuoy(220, 470, false, 3.7);
  addChannelBuoy(340, 520, true, 4.8);
  addChannelBuoy(375, 545, false, 5.9);

  // --------------------------------------------------------------------------
  // 9. Multi-Part Coastal Houses, Townhouses & Parkour Rooftop Bridges
  // --------------------------------------------------------------------------
  type HouseStyle = 'coastalBlue' | 'modernTeal' | 'kawaraTrad' | 'parkourFlat' | 'machiya' | 'danchi' | 'villa';

  interface PlacedHouse {
    x: number;
    z: number;
    w: number;
    d: number;
    angle: number;
    roofTopY: number;
    style: HouseStyle;
  }

  const placedHouses: PlacedHouse[] = [];

  function canPlaceHouse(x: number, z: number, radius: number): boolean {
    if (Math.abs(x) > 920 || z < -860 || z > 840) return false;
    if (Math.abs(x) < 20 && z > 58 && z < 154) return false;
    // Keep Ajisai Tram Crossing slope, hillside railway, Yūyake Hilltop Steps, Miharashi Sea Stairs, Ramen Corner & University clear
    if (x > 235 && x < 269 && z > 134 && z < 214) return false;
    if (x > 164 && x < 336 && Math.abs(z - 203) < 10) return false;
    if (x > -202 && x < -160 && z > -165 && z < -98) return false;
    if (x > -340 && x < -290 && z > 356 && z < 442) return false;
    if (x > 522 && x < 570 && z > 314 && z < 355) return false;
    if (x > 584 && x < 756 && z > 128 && z < 322) return false;
    if (x > -126 && x < -64 && z > -608 && z < -514) return false;
    if (x > 214 && x < 262 && z > -240 && z < -192) return false;
    if (x > 266 && x < 344 && z > -298 && z < -236) return false;
    if (x > 344 && x < 580 && z > 24 && z < 288) return false;
    if (x > 380 && x < 540 && z > -66 && z < 22) return false;
    if (x > 160 && x < 780 && z > -50 && z < -10) return false;
    const h = getTerrainHeight(x, z);
    if (h < 3.0) return false;
    const coastZ = getCoastZ(x);
    if (z > coastZ - 24 && Math.hypot(x - ISLAND_CENTER.x, z - ISLAND_CENTER.z) > 135) return false;

    const nearest = getNearestRoadSample(roads, x, z);
    const minRoadClear = nearest.road.width * 0.5 + radius + (nearest.road.isAlley ? 1.15 : 2.35);
    if (nearest.dist < minRoadClear) return false;

    for (let i = 0; i < placedHouses.length; i++) {
      const other = placedHouses[i];
      const minGap = Math.max(other.w, other.d) * 0.48 + radius + 1.25;
      if (Math.hypot(x - other.x, z - other.z) < minGap) return false;
    }
    return true;
  }

  function addCoastalHouse(
    x: number,
    z: number,
    angle: number,
    style: HouseStyle,
    w: number,
    d: number,
    floors: number,
  ): void {
    // Sample ground corners so foundation plinth sits deeply & flush into hillside slope
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const hw = w * 0.5;
    const hd = d * 0.5;
    const hCenter = getTerrainHeight(x, z);
    const h1 = getTerrainHeight(x + hw * cosA - hd * sinA, z + hw * sinA + hd * cosA);
    const h2 = getTerrainHeight(x - hw * cosA - hd * sinA, z - hw * sinA + hd * cosA);
    const h3 = getTerrainHeight(x + hw * cosA + hd * sinA, z + hw * sinA - hd * cosA);
    const h4 = getTerrainHeight(x - hw * cosA + hd * sinA, z - hw * sinA - hd * cosA);
    const minGround = Math.min(hCenter, h1, h2, h3, h4);
    const maxGround = Math.max(hCenter, h1, h2, h3, h4);

    const plinthTopY = maxGround + 0.35;
    const plinthHeight = Math.max(1.0, plinthTopY - minGround + 1.8);
    const floorH = 3.1;
    const wallH = floors * floorH;
    const wallTopY = plinthTopY + wallH;
    const toLocalW = (lx: number, lz: number): [number, number] => [
      x + lx * cosA + lz * sinA,
      z - lx * sinA + lz * cosA,
    ];

    // 1. Stone / Concrete Foundation Plinth + Walk-in Entrance Threshold Steps
    batcher.addGeometry(
      style === 'kawaraTrad' || style === 'machiya' ? 'stoneWall' : 'concreteWall',
      unitBox,
      x,
      plinthTopY - plinthHeight * 0.5,
      z,
      angle,
      w + 0.5,
      plinthHeight,
      d + 0.5,
    );
    const [stepX, stepZ] = toLocalW(0, hd + 0.65);
    const stepGround = getTerrainHeight(stepX, stepZ);
    const stepRise = Math.max(0.25, plinthTopY - stepGround + 0.1);
    batcher.addGeometry('stoneWall', unitBox, stepX, plinthTopY - stepRise * 0.5, stepZ, angle, 2.3, stepRise, 1.0);
    collision.addBox({
      cx: stepX,
      cz: stepZ,
      halfW: 1.15,
      halfD: 0.52,
      cosA,
      sinA,
      minY: stepGround - 1.0,
      maxY: plinthTopY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });
    collision.addBox({
      cx: x,
      cz: z,
      halfW: hw + 0.15,
      halfD: hd + 0.15,
      cosA,
      sinA,
      minY: minGround - 1.5,
      maxY: plinthTopY + 0.04,
      surface: 'Street',
      noHorizontalBlock: true,
    });

    // 2. Ground-Floor Hollow Perimeter Walls across 3 Distinct Architectural Eras
    const wallBucket =
      style === 'machiya'
        ? 'yakisugiWall'
        : style === 'danchi'
          ? 'danchiWall'
          : style === 'villa'
            ? 'stuccoWarm'
            : style === 'coastalBlue'
              ? 'clapboardBlue'
              : style === 'kawaraTrad'
                ? rand() > 0.45
                  ? 'woodSlat'
                  : 'stuccoWarm'
                : style === 'modernTeal'
                  ? 'stuccoWarm'
                  : 'stuccoMint';
    const wt = 0.26;
    const doorHalfW = 0.92;
    const doorH = 2.38;
    const wingW = Math.max(0.8, hw - doorHalfW);

    // Back, Left & Right Ground Walls
    const [bwX, bwZ] = toLocalW(0, -hd + wt * 0.5);
    batcher.addGeometry(wallBucket, unitBox, bwX, plinthTopY + floorH * 0.5, bwZ, angle, w, floorH, wt);
    const [bwInX, bwInZ] = toLocalW(0, -hd + wt + 0.02);
    batcher.addGeometry('stuccoWarm', unitBox, bwInX, plinthTopY + floorH * 0.5, bwInZ, angle, w - 0.6, floorH - 0.12, 0.04);

    const [lwX, lwZ] = toLocalW(-hw + wt * 0.5, 0);
    batcher.addGeometry(wallBucket, unitBox, lwX, plinthTopY + floorH * 0.5, lwZ, angle, wt, floorH, d - wt * 2);
    const [rwX, rwZ] = toLocalW(hw - wt * 0.5, 0);
    batcher.addGeometry(wallBucket, unitBox, rwX, plinthTopY + floorH * 0.5, rwZ, angle, wt, floorH, d - wt * 2);

    // Front wall split around central open doorway + upper lintel + cedar doorframe trim
    const [flX, flZ] = toLocalW(-(doorHalfW + wingW * 0.5), hd - wt * 0.5);
    batcher.addGeometry(wallBucket, unitBox, flX, plinthTopY + floorH * 0.5, flZ, angle, wingW, floorH, wt);
    const [frX, frZ] = toLocalW(doorHalfW + wingW * 0.5, hd - wt * 0.5);
    batcher.addGeometry(wallBucket, unitBox, frX, plinthTopY + floorH * 0.5, frZ, angle, wingW, floorH, wt);
    const [fhX, fhZ] = toLocalW(0, hd - wt * 0.5);
    batcher.addGeometry(wallBucket, unitBox, fhX, plinthTopY + doorH + (floorH - doorH) * 0.5, fhZ, angle, doorHalfW * 2 + 0.04, floorH - doorH, wt);

    const [j1X, j1Z] = toLocalW(-doorHalfW, hd - wt * 0.5);
    const [j2X, j2Z] = toLocalW(doorHalfW, hd - wt * 0.5);
    batcher.addGeometry('woodSlat', unitBox, j1X, plinthTopY + doorH * 0.5, j1Z, angle, 0.1, doorH, wt + 0.06);
    batcher.addGeometry('woodSlat', unitBox, j2X, plinthTopY + doorH * 0.5, j2Z, angle, 0.1, doorH, wt + 0.06);
    batcher.addGeometry('woodPlank', unitBox, fhX, plinthTopY + doorH, fhZ, angle, doorHalfW * 2 + 0.12, 0.12, wt + 0.06);

    // Era-specific facade flair: Machiya Koshi lattice | Danchi Mailboxes | Villa Cedar Piers
    if (style === 'machiya' && wingW > 1.5) {
      const ox = doorHalfW + wingW * 0.5;
      const [kLx, kLz] = toLocalW(-ox, hd + 0.04);
      const [kRx, kRz] = toLocalW(ox, hd + 0.04);
      batcher.addGeometry('koshiScreen', unitBox, kLx, plinthTopY + 1.35, kLz, angle, Math.min(1.65, wingW - 0.3), 2.15, 0.12);
      batcher.addGeometry('koshiScreen', unitBox, kRx, plinthTopY + 1.35, kRz, angle, Math.min(1.65, wingW - 0.3), 2.15, 0.12);
    } else if (style === 'danchi') {
      const [mbX, mbZ] = toLocalW(-(doorHalfW + Math.min(1.0, wingW * 0.45)), hd + 0.18);
      batcher.addGeometry('mailboxMat', unitBox, mbX, plinthTopY + 1.35, mbZ, angle, 1.15, 0.72, 0.24);
    } else if (style === 'villa') {
      for (const cornerX of [-hw + 0.12, hw - 0.12]) {
        const [cpX, cpZ] = toLocalW(cornerX, hd + 0.04);
        batcher.addGeometry('woodSlat', unitBox, cpX, plinthTopY + wallH * 0.5, cpZ, angle, 0.34, wallH, 0.16);
      }
    }

    // Ground-floor perimeter colliders
    collision.addBox({ cx: bwX, cz: bwZ, halfW: hw, halfD: wt * 0.55, cosA, sinA, minY: minGround - 1.5, maxY: plinthTopY + floorH, surface: 'Rooftop' });
    collision.addBox({ cx: lwX, cz: lwZ, halfW: wt * 0.55, halfD: hd - wt, cosA, sinA, minY: minGround - 1.5, maxY: plinthTopY + floorH, surface: 'Rooftop' });
    collision.addBox({ cx: rwX, cz: rwZ, halfW: wt * 0.55, halfD: hd - wt, cosA, sinA, minY: minGround - 1.5, maxY: plinthTopY + floorH, surface: 'Rooftop' });
    collision.addBox({ cx: flX, cz: flZ, halfW: wingW * 0.5, halfD: wt * 0.55, cosA, sinA, minY: minGround - 1.5, maxY: plinthTopY + floorH, surface: 'Rooftop' });
    collision.addBox({ cx: frX, cz: frZ, halfW: wingW * 0.5, halfD: wt * 0.55, cosA, sinA, minY: minGround - 1.5, maxY: plinthTopY + floorH, surface: 'Rooftop' });

    // Determine whether this multi-story house has a full enterable 2nd floor + interior staircase
    const hasEnterable2ndFloor = floors >= 2 && style !== 'danchi' && w >= 7.5 && d >= 6.8;
    const stairSlotW = 1.48;

    if (hasEnterable2ndFloor) {
      // Split ceiling/2nd-floor slab cleanly around the right-wall interior stair opening!
      const leftDeckW = w - stairSlotW - 0.16;
      const [ldX, ldZ] = toLocalW(-stairSlotW * 0.5, 0);
      batcher.addGeometry('woodPlank', unitBox, ldX, plinthTopY + floorH - 0.08, ldZ, angle, leftDeckW, 0.16, d - 0.16);
      collision.addBox({
        cx: ldX,
        cz: ldZ,
        halfW: leftDeckW * 0.5,
        halfD: hd - 0.08,
        cosA,
        sinA,
        minY: plinthTopY + floorH - 0.18,
        maxY: plinthTopY + floorH,
        surface: 'Rooftop',
      });
      const backLandD = 1.55;
      const [blX, blZ] = toLocalW(hw - stairSlotW * 0.5 - 0.08, -hd + backLandD * 0.5 + 0.08);
      batcher.addGeometry('woodPlank', unitBox, blX, plinthTopY + floorH - 0.08, blZ, angle, stairSlotW, 0.16, backLandD);
      collision.addBox({
        cx: blX,
        cz: blZ,
        halfW: stairSlotW * 0.5,
        halfD: backLandD * 0.5,
        cosA,
        sinA,
        minY: plinthTopY + floorH - 0.18,
        maxY: plinthTopY + floorH,
        surface: 'Rooftop',
      });

      // 9-Tread Wooden Interior Staircase climbing along right wall (lx = hw - 0.85) from front to back
      const stairX = hw - 0.88;
      const stairZStart = hd - 1.8;
      const stairZEnd = -hd + 1.65;
      const stairSteps = 9;
      for (let st = 0; st < stairSteps; st++) {
        const t = (st + 0.5) / stairSteps;
        const sz = THREE.MathUtils.lerp(stairZStart, stairZEnd, t);
        const sy = plinthTopY + ((st + 1) / stairSteps) * floorH;
        const stepDepth = Math.abs(stairZStart - stairZEnd) / stairSteps;
        const [stWX, stWZ] = toLocalW(stairX, sz);
        batcher.addGeometry('woodPlank', unitBox, stWX, sy - 0.09, stWZ, angle, 1.15, 0.18, stepDepth + 0.08);
        collision.addBox({
          cx: stWX,
          cz: stWZ,
          halfW: 0.58,
          halfD: stepDepth * 0.68,
          cosA,
          sinA,
          minY: plinthTopY,
          maxY: sy,
          surface: 'Stairs',
          noHorizontalBlock: true,
        });
      }

      // Hollow 2nd-Floor Walls + Open Sliding-Glass Door out to Front Balcony!
      const f2BaseY = plinthTopY + floorH;
      const [b2X, b2Z] = toLocalW(0, -hd + wt * 0.5);
      batcher.addGeometry(wallBucket, unitBox, b2X, f2BaseY + floorH * 0.5, b2Z, angle, w, floorH, wt);
      const [l2X, l2Z] = toLocalW(-hw + wt * 0.5, 0);
      batcher.addGeometry(wallBucket, unitBox, l2X, f2BaseY + floorH * 0.5, l2Z, angle, wt, floorH, d - wt * 2);
      const [r2X, r2Z] = toLocalW(hw - wt * 0.5, 0);
      batcher.addGeometry(wallBucket, unitBox, r2X, f2BaseY + floorH * 0.5, r2Z, angle, wt, floorH, d - wt * 2);

      const balcDoorHalf = 0.78;
      const f2WingW = Math.max(0.7, hw - balcDoorHalf);
      const [f2LX, f2LZ] = toLocalW(-(balcDoorHalf + f2WingW * 0.5), hd - wt * 0.5);
      batcher.addGeometry(wallBucket, unitBox, f2LX, f2BaseY + floorH * 0.5, f2LZ, angle, f2WingW, floorH, wt);
      const [f2RX, f2RZ] = toLocalW(balcDoorHalf + f2WingW * 0.5, hd - wt * 0.5);
      batcher.addGeometry(wallBucket, unitBox, f2RX, f2BaseY + floorH * 0.5, f2RZ, angle, f2WingW, floorH, wt);
      const [f2HX, f2HZ] = toLocalW(0, hd - wt * 0.5);
      batcher.addGeometry(wallBucket, unitBox, f2HX, f2BaseY + 2.65, f2HZ, angle, balcDoorHalf * 2 + 0.04, floorH - 2.2, wt);
      // Slid-open sliding glass door pane beside the balcony opening
      const [sdX, sdZ] = toLocalW(-balcDoorHalf - 0.55, hd - wt * 0.5 - 0.06);
      batcher.addGeometry('window', unitBox, sdX, f2BaseY + 1.15, sdZ, angle, 1.3, 2.2, 0.08);

      collision.addBox({ cx: b2X, cz: b2Z, halfW: hw, halfD: wt * 0.55, cosA, sinA, minY: f2BaseY, maxY: f2BaseY + floorH, surface: 'Rooftop' });
      collision.addBox({ cx: l2X, cz: l2Z, halfW: wt * 0.55, halfD: hd - wt, cosA, sinA, minY: f2BaseY, maxY: f2BaseY + floorH, surface: 'Rooftop' });
      collision.addBox({ cx: r2X, cz: r2Z, halfW: wt * 0.55, halfD: hd - wt, cosA, sinA, minY: f2BaseY, maxY: f2BaseY + floorH, surface: 'Rooftop' });
      collision.addBox({ cx: f2LX, cz: f2LZ, halfW: f2WingW * 0.5, halfD: wt * 0.55, cosA, sinA, minY: f2BaseY, maxY: f2BaseY + floorH, surface: 'Rooftop' });
      collision.addBox({ cx: f2RX, cz: f2RZ, halfW: f2WingW * 0.5, halfD: wt * 0.55, cosA, sinA, minY: f2BaseY, maxY: f2BaseY + floorH, surface: 'Rooftop' });

      // Furnished 2nd-Floor Bedroom Loft (Tatami + Rolled Futon Bed + Study Desk + Pendant Lamp)
      const [f2TatX, f2TatZ] = toLocalW(-stairSlotW * 0.5, 0);
      batcher.addGeometry('tatamiFloor', unitBox, f2TatX, f2BaseY + 0.04, f2TatZ, angle, leftDeckW - 0.4, 0.05, d - 0.7);
      const [bedX, bedZ] = toLocalW(-hw + 1.55, -0.85);
      batcher.addGeometry('futonMat', unitBox, bedX, f2BaseY + 0.14, bedZ, angle, 1.45, 0.22, 2.2);
      batcher.addGeometry('trimWhite', unitBox, bedX, f2BaseY + 0.28, bedZ - 0.85, angle, 0.75, 0.14, 0.42);
      const [dskX, dskZ] = toLocalW(-0.6, -hd + 0.85);
      batcher.addGeometry('woodPlank', unitBox, dskX, f2BaseY + 0.74, dskZ, angle, 1.5, 0.08, 0.75);
      batcher.addGeometry('lampGlow', unitCyl, dskX + 0.4, f2BaseY + 0.96, dskZ, 0, 0.24, 0.28, 0.24);
      batcher.addGeometry('lampGlow', unitCyl, x, f2BaseY + floorH - 0.55, z, 0, 0.48, 0.25, 0.48);

      // 2nd-Floor Ceiling / 3rd Floor Solid Upper Body (if floors === 3)
      if (floors > 2) {
        const upperH = (floors - 2) * floorH;
        batcher.addGeometry(wallBucket, unitBox, x, f2BaseY + floorH + upperH * 0.5, z, angle, w, upperH, d);
        collision.addBox({ cx: x, cz: z, halfW: hw, halfD: hd, cosA, sinA, minY: f2BaseY + floorH - 0.16, maxY: wallTopY, surface: 'Rooftop' });
      } else {
        batcher.addGeometry('woodPlank', unitBox, x, wallTopY - 0.08, z, angle, w - 0.1, 0.16, d - 0.1);
        collision.addBox({ cx: x, cz: z, halfW: hw, halfD: hd, cosA, sinA, minY: wallTopY - 0.18, maxY: wallTopY, surface: 'Rooftop' });
      }
    } else {
      // Standard ceiling + solid upper floor(s)
      batcher.addGeometry('woodPlank', unitBox, x, plinthTopY + floorH - 0.08, z, angle, w - 0.12, 0.16, d - 0.12);
      if (floors > 1) {
        const upperH = (floors - 1) * floorH;
        batcher.addGeometry(wallBucket, unitBox, x, plinthTopY + floorH + upperH * 0.5, z, angle, w, upperH, d);
      }
      collision.addBox({
        cx: x,
        cz: z,
        halfW: hw,
        halfD: hd,
        cosA,
        sinA,
        minY: plinthTopY + floorH - 0.16,
        maxY: wallTopY,
        surface: 'Rooftop',
      });
    }

    // Danchi External Concrete Stairwell & Front Corridor Galleries
    if (style === 'danchi' && floors >= 2) {
      const extX = hw + 0.85;
      for (let f = 1; f < floors; f++) {
        const fy = plinthTopY + f * floorH;
        const [galX, galZ] = toLocalW(0, hd + 0.72);
        batcher.addGeometry('concreteWall', unitBox, galX, fy - 0.08, galZ, angle, w, 0.22, 1.45);
        batcher.addGeometry('metalDark', unitBox, galX, fy + 0.55, galZ + 0.65 * cosA, angle, w, 0.95, 0.08);
        collision.addBox({ cx: galX, cz: galZ, halfW: hw, halfD: 0.72, cosA, sinA, minY: fy - 0.2, maxY: fy + 0.04, surface: 'Balcony', noHorizontalBlock: true });
        for (let es = 0; es < 7; es++) {
          const t = (es + 0.5) / 7;
          const ez = THREE.MathUtils.lerp(hd - 0.8, -hd + 1.2, t);
          const ey = plinthTopY + (f - 1) * floorH + ((es + 1) / 7) * floorH;
          const [exW, ezW] = toLocalW(extX, ez);
          batcher.addGeometry('concreteWall', unitBox, exW, ey - 0.1, ezW, angle, 1.4, 0.2, 0.55);
          collision.addBox({ cx: exW, cz: ezW, halfW: 0.7, halfD: 0.34, cosA, sinA, minY: ey - 0.3, maxY: ey, surface: 'Stairs', noHorizontalBlock: true });
        }
      }
    }

    // Open-Window Cantilevered 2nd-Floor Balcony with Blue/White Futon, Laundry Pole & Bonsai!
    if (floors >= 2) {
      const balY = plinthTopY + floorH;
      const balW = Math.min(w * 0.78, 6.8);
      const [blX, blZ] = toLocalW(0, hd + 0.76);
      batcher.addGeometry('concreteWall', unitBox, blX, balY - 0.08, blZ, angle, balW, 0.2, 1.5);
      // Front & side balcony railings
      const [brFX, brFZ] = toLocalW(0, hd + 1.44);
      batcher.addGeometry('metalDark', unitBox, brFX, balY + 0.52, brFZ, angle, balW, 0.96, 0.08);
      const [brLX, brLZ] = toLocalW(-balW * 0.5, hd + 0.76);
      batcher.addGeometry('metalDark', unitBox, brLX, balY + 0.52, brLZ, angle, 0.08, 0.96, 1.44);
      const [brRX, brRZ] = toLocalW(balW * 0.5, hd + 0.76);
      batcher.addGeometry('metalDark', unitBox, brRX, balY + 0.52, brRZ, angle, 0.08, 0.96, 1.44);
      collision.addBox({
        cx: blX,
        cz: blZ,
        halfW: balW * 0.5,
        halfD: 0.75,
        cosA,
        sinA,
        minY: balY - 0.2,
        maxY: balY + 0.04,
        surface: 'Balcony',
        noHorizontalBlock: true,
      });

      // Blue & white striped futon draped over the balcony railing!
      const [ftX, ftZ] = toLocalW(-balW * 0.24, hd + 1.46);
      batcher.addGeometry('futonMat', unitBox, ftX, balY + 0.68, ftZ, angle, 1.65, 0.72, 0.26);

      // Stainless laundry pole + hanging shirts/towels!
      const [lpX, lpZ] = toLocalW(balW * 0.18, hd + 0.95);
      batcher.addGeometry('stainless', unitCyl, lpX, balY + 1.78, lpZ, angle + Math.PI / 2, 0.04, 2.8, 0.04, Math.PI / 2);
      const laundryCols = ['laundryWhite', 'laundryBlue', 'laundryCoral'] as const;
      for (let li = 0; li < 3; li++) {
        const [clX, clZ] = toLocalW(balW * 0.18 - 0.75 + li * 0.72, hd + 0.95);
        batcher.addGeometry(laundryCols[li], unitBox, clX, balY + 1.38, clZ, angle, 0.48, 0.66, 0.08);
      }

      // Potted balcony hydrangea / bonsai plant
      const [bpX, bpZ] = toLocalW(balW * 0.39, hd + 1.15);
      batcher.addGeometry('rustOrange', unitCyl, bpX, balY + 0.16, bpZ, 0, 0.28, 0.32, 0.28);
      batcher.addGeometry(rand() > 0.5 ? 'flowerPink' : 'indoorLeaf', unitCyl, bpX, balY + 0.48, bpZ, 0, 0.42, 0.44, 0.42);
    }

    // 2B. Cozy Furnished Ground-Floor Japanese Interior (Genkan + Kitchen Appliances + TV + Shoji Sunbeam!)
    const [tatX, tatZ] = toLocalW(-0.45, -0.3);
    batcher.addGeometry('tatamiFloor', unitBox, tatX, plinthTopY + 0.03, tatZ, angle, Math.max(2.4, w - 2.2), 0.05, Math.max(2.2, d - 1.4));
    const [genX, genZ] = toLocalW(0, hd - 0.68);
    batcher.addGeometry('stoneWall', unitBox, genX, plinthTopY + 0.04, genZ, angle, 2.25, 0.06, 0.95);

    // Genkan Shoe Rack (Getabako) + Slippers + Umbrella Stand!
    const [shRackX, shRackZ] = toLocalW(1.18, hd - 0.62);
    batcher.addGeometry('woodSlat', unitBox, shRackX, plinthTopY + 0.48, shRackZ, angle, 0.82, 0.88, 0.34);
    batcher.addGeometry('laundryBlue', unitBox, shRackX - 0.15 * cosA, plinthTopY + 0.08, shRackZ + 0.15 * sinA, angle, 0.14, 0.06, 0.26);
    batcher.addGeometry('laundryCoral', unitBox, shRackX + 0.15 * cosA, plinthTopY + 0.08, shRackZ - 0.15 * sinA, angle, 0.14, 0.06, 0.26);
    const [umbX, umbZ] = toLocalW(-1.18, hd - 0.62);
    batcher.addGeometry('metalDark', unitCyl, umbX, plinthTopY + 0.26, umbZ, 0, 0.22, 0.52, 0.22);
    batcher.addGeometry('roofBlue', unitCyl, umbX + 0.04, plinthTopY + 0.55, umbZ, 0.12, 0.06, 0.65, 0.06);
    batcher.addGeometry('shrineRed', unitCyl, umbX - 0.05, plinthTopY + 0.56, umbZ + 0.04, -0.1, 0.06, 0.68, 0.06);

    // Living Lounge Corner (Left side): Sofa + Cushions + Coffee Table + TV Console + Corner Lamp
    const sofaMat = style === 'coastalBlue' || style === 'villa' || style === 'modernTeal' ? 'sofaFabric' : 'sofaCream';
    const [sfX, sfZ] = toLocalW(-hw + 1.02, 0.2);
    batcher.addGeometry(sofaMat, unitBox, sfX, plinthTopY + 0.25, sfZ, angle, 0.95, 0.42, 2.15);
    const [sbX, sbZ] = toLocalW(-hw + 0.64, 0.2);
    batcher.addGeometry(sofaMat, unitBox, sbX, plinthTopY + 0.58, sbZ, angle, 0.22, 0.56, 2.15);
    const [scX, scZ] = toLocalW(-hw + 0.95, -0.45);
    batcher.addGeometry('cushionWarm', unitBox, scX, plinthTopY + 0.52, scZ, angle + 0.2, 0.36, 0.28, 0.38);
    const [ctX, ctZ] = toLocalW(-hw + 2.02, 0.2);
    batcher.addGeometry('woodPlank', unitBox, ctX, plinthTopY + 0.38, ctZ, angle, 0.7, 0.08, 1.3);
    batcher.addGeometry('woodSlat', unitBox, ctX, plinthTopY + 0.19, ctZ, angle, 0.5, 0.34, 1.05);
    batcher.addGeometry('trimWhite', unitCyl, ctX, plinthTopY + 0.48, ctZ + 0.18, 0, 0.11, 0.12, 0.11);
    // Low wooden TV console & flatscreen TV on left-back wall
    const [tvX, tvZ] = toLocalW(-hw + 1.15, -hd + 1.95);
    batcher.addGeometry('woodSlat', unitBox, tvX, plinthTopY + 0.24, tvZ, angle, 1.45, 0.42, 0.46);
    batcher.addGeometry('tvScreen', unitBox, tvX, plinthTopY + 0.82, tvZ, angle, 1.15, 0.68, 0.08);

    const [flmX, flmZ] = toLocalW(-hw + 0.72, 1.55);
    batcher.addGeometry('metalDark', unitCyl, flmX, plinthTopY + 0.85, flmZ, 0, 0.07, 1.65, 0.07);
    batcher.addGeometry('lampGlow', unitCyl, flmX, plinthTopY + 1.72, flmZ, 0, 0.42, 0.34, 0.42);
    collision.addBox({ cx: sfX, cz: sfZ, halfW: 0.52, halfD: 1.1, cosA, sinA, minY: plinthTopY, maxY: plinthTopY + 0.85, surface: 'Balcony' });

    // Kotatsu Table + Zabuton Cushions (Centered cleanly clear of right stairwell!)
    const ktLocalX = hasEnterable2ndFloor ? 0.18 : hw - 1.75;
    const [ktX, ktZ] = toLocalW(ktLocalX, 0.12);
    batcher.addGeometry('cushionWarm', unitBox, ktX, plinthTopY + 0.24, ktZ, angle, 1.26, 0.38, 1.08);
    batcher.addGeometry('woodPlank', unitBox, ktX, plinthTopY + 0.46, ktZ, angle, 1.32, 0.07, 1.14);
    for (const [zxOff, zzOff, col] of [
      [-0.9, 0, 'sofaFabric'],
      [0.9, 0, 'sofaFabric'],
      [0, -0.78, 'sofaCream'],
    ] as const) {
      const [zbX, zbZ] = toLocalW(ktLocalX + zxOff, 0.12 + zzOff);
      batcher.addGeometry(col, unitBox, zbX, plinthTopY + 0.08, zbZ, angle, 0.46, 0.1, 0.46);
    }

    // Kitchenette Counter, Stainless Sink, Rice Cooker & Mini-Fridge (Back-Center)
    const kcLocalX = hasEnterable2ndFloor ? 0.15 : hw * 0.42;
    const [kcX, kcZ] = toLocalW(kcLocalX, -hd + 0.62);
    const kcW = Math.min(2.3, hw * 0.72);
    batcher.addGeometry('woodSlat', unitBox, kcX, plinthTopY + 0.44, kcZ, angle, kcW, 0.82, 0.65);
    batcher.addGeometry('counterStone', unitBox, kcX, plinthTopY + 0.88, kcZ, angle, kcW + 0.06, 0.08, 0.7);
    // Stainless sink & curved faucet
    batcher.addGeometry('stainless', unitBox, kcX - 0.35 * cosA, plinthTopY + 0.93, kcZ + 0.35 * sinA, angle, 0.58, 0.05, 0.44);
    batcher.addGeometry('stainless', unitCyl, kcX - 0.35 * cosA, plinthTopY + 1.08, kcZ + 0.35 * sinA, 0, 0.05, 0.28, 0.05);
    // White rice cooker on counter
    batcher.addGeometry('trimWhite', unitCyl, kcX + 0.55 * cosA, plinthTopY + 1.05, kcZ - 0.55 * sinA, 0, 0.26, 0.24, 0.26);
    // Mini-fridge beside counter
    const [frgX, frgZ] = toLocalW(kcLocalX - kcW * 0.5 - 0.36, -hd + 0.62);
    batcher.addGeometry('trimWhite', unitBox, frgX, plinthTopY + 0.62, frgZ, angle, 0.58, 1.22, 0.6);
    batcher.addGeometry('woodPlank', unitBox, kcX, plinthTopY + 1.85, kcZ, angle, kcW * 0.85, 0.08, 0.34);
    collision.addBox({ cx: kcX, cz: kcZ, halfW: kcW * 0.5, halfD: 0.36, cosA, sinA, minY: plinthTopY, maxY: plinthTopY + 0.95, surface: 'Balcony' });

    // Tokonoma Bookshelf, Shoji Partition + Warm Golden Sunbeam Shaft & Framed Wall Art
    const [bsX, bsZ] = toLocalW(-hw + 1.05, -hd + 0.54);
    batcher.addGeometry('woodSlat', unitBox, bsX, plinthTopY + 1.05, bsZ, angle, 1.25, 2.05, 0.42);
    batcher.addGeometry('roofBlue', unitBox, bsX, plinthTopY + 1.35, bsZ, angle, 0.88, 0.24, 0.36);
    batcher.addGeometry('rustOrange', unitBox, bsX, plinthTopY + 0.92, bsZ, angle, 0.82, 0.24, 0.36);
    const [shX, shZ] = toLocalW(-1.35, -hd + 1.05);
    batcher.addGeometry('shojiWall', unitBox, shX, plinthTopY + 1.15, shZ, angle, 0.08, 2.2, 1.45);
    // Translucent diagonal warm sunbeam shaft from front/side window across tatami
    const [sbBeamX, sbBeamZ] = toLocalW(-0.85, 0.5);
    batcher.addGeometry('sunbeamShaft', unitBox, sbBeamX, plinthTopY + 1.05, sbBeamZ, angle, 1.35, 2.0, 0.03, 0.48);

    const [artX, artZ] = toLocalW(-0.2, -hd + wt + 0.06);
    batcher.addGeometry('interiorArt', unitBox, artX, plinthTopY + 1.68, artZ, angle, 1.35, 0.95, 0.05);

    batcher.addGeometry('metalDark', unitCyl, x, plinthTopY + floorH - 0.35, z, 0, 0.04, 0.5, 0.04);
    batcher.addGeometry('lampGlow', unitCyl, x, plinthTopY + floorH - 0.65, z, 0, 0.52, 0.28, 0.52);
    const [plX, plZ] = toLocalW(-1.62, hd - 0.68);
    batcher.addGeometry('rustOrange', unitCyl, plX, plinthTopY + 0.22, plZ, 0, 0.36, 0.4, 0.36);
    batcher.addGeometry('indoorLeaf', unitCyl, plX, plinthTopY + 0.72, plZ, 0, 0.58, 0.68, 0.58);

    // 3. Recessed Window Panels + Rain Gutters & Vertical Downspouts
    const winW = style === 'villa' ? 2.1 : 1.45;
    const winH = 1.22;
    for (let f = 0; f < floors; f++) {
      const wy = plinthTopY + f * floorH + 1.7;
      if (f === 0) {
        if (wingW > 1.75) {
          const ox = doorHalfW + wingW * 0.5;
          const [wxL, wzL] = toLocalW(-ox, hd + 0.04);
          const [wxR, wzR] = toLocalW(ox, hd + 0.04);
          batcher.addGeometry('window', unitBox, wxL, wy, wzL, angle, Math.min(winW, wingW - 0.45), winH, 0.12);
          batcher.addGeometry('window', unitBox, wxR, wy, wzR, angle, Math.min(winW, wingW - 0.45), winH, 0.12);
        }
      } else {
        const countX = w > 8.6 ? 2 : 1;
        for (let c = 0; c < countX; c++) {
          const ox = countX === 2 ? (c === 0 ? -w * 0.26 : w * 0.26) : 0;
          const [wx1, wz1] = toLocalW(ox, hd + 0.04);
          batcher.addGeometry('window', unitBox, wx1, wy, wz1, angle, winW, winH, 0.12);
        }
      }
      const [wx2, wz2] = toLocalW(0, -(hd + 0.04));
      batcher.addGeometry('window', unitBox, wx2, wy, wz2, angle, winW, winH, 0.12);
      const [sx1, sz1] = toLocalW(hw + 0.04, 0);
      batcher.addGeometry('window', unitBox, sx1, wy, sz1, angle, 0.12, winH, winW);
    }

    // Horizontal eave rain gutters & vertical corner downspouts
    const [gtFX, gtFZ] = toLocalW(0, hd + 0.42);
    const [gtBX, gtBZ] = toLocalW(0, -(hd + 0.42));
    batcher.addGeometry('stainless', unitBox, gtFX, wallTopY - 0.04, gtFZ, angle, w + 0.8, 0.12, 0.12);
    batcher.addGeometry('stainless', unitBox, gtBX, wallTopY - 0.04, gtBZ, angle, w + 0.8, 0.12, 0.12);
    for (const [dxL, dzL] of [[-hw - 0.04, hd - 0.05], [hw + 0.04, -hd + 0.05]]) {
      const [dpX, dpZ] = toLocalW(dxL, dzL);
      batcher.addGeometry('stainless', unitCyl, dpX, plinthTopY + wallH * 0.5, dpZ, 0, 0.09, wallH, 0.09);
    }

    // 4. Parkour Porch Awning & Side AC Condenser + Vertical Wall Pipe Trunking!
    const awningZ = hd + 1.05;
    const ax = x + awningZ * sinA;
    const az = z + awningZ * cosA;
    const awningY = plinthTopY + 2.65;
    batcher.addGeometry(
      style === 'modernTeal' || style === 'villa' ? 'roofTeal' : 'roofCharcoal',
      unitBox,
      ax,
      awningY,
      az,
      angle,
      w * 0.72,
      0.22,
      2.1,
    );
    collision.addBox({
      cx: ax,
      cz: az,
      halfW: w * 0.36,
      halfD: 1.05,
      cosA,
      sinA,
      minY: awningY - 0.15,
      maxY: awningY + 0.12,
      surface: 'Balcony',
      noHorizontalBlock: true,
    });

    const acX = x + (hw + 0.55) * cosA + (hd * 0.3) * sinA;
    const acZ = z - (hw + 0.55) * sinA + (hd * 0.3) * cosA;
    const acY = plinthTopY + 0.65;
    batcher.addGeometry('acUnit', unitBox, acX, acY, acZ, angle, 1.0, 1.3, 1.3);
    // Vertical PVC AC refrigerant pipe trunking running up exterior wall
    const [acPipeX, acPipeZ] = toLocalW(hw + 0.1, hd * 0.3);
    batcher.addGeometry('trimWhite', unitBox, acPipeX, plinthTopY + Math.min(wallH * 0.6, 3.8), acPipeZ, angle, 0.14, Math.min(wallH - 0.4, 5.2), 0.18);
    collision.addBox({
      cx: acX,
      cz: acZ,
      halfW: 0.55,
      halfD: 0.7,
      cosA,
      sinA,
      minY: plinthTopY - 0.5,
      maxY: acY + 0.65,
      surface: 'Balcony',
    });

    // 5. Roof Silhouette (Pitched Gable vs Walkable Flat Parkour Deck + Roof Hatch Access)
    let roofTopY = wallTopY;
    if (style === 'parkourFlat') {
      batcher.addGeometry('concreteWall', unitBox, x, wallTopY + 0.2, z, angle, w + 0.4, 0.4, d + 0.4);
      batcher.addGeometry('trimWhite', unitBox, x + hd * sinA, wallTopY + 0.65, z + hd * cosA, angle, w + 0.4, 0.55, 0.25);
      batcher.addGeometry('trimWhite', unitBox, x - hd * sinA, wallTopY + 0.65, z - hd * cosA, angle, w + 0.4, 0.55, 0.25);
      const shedX = x - (hw * 0.3) * cosA;
      const shedZ = z + (hw * 0.3) * sinA;
      batcher.addGeometry('stuccoWarm', unitBox, shedX, wallTopY + 1.25, shedZ, angle, 2.6, 2.1, 2.8);
      // Side parkour ladder rungs climbing from upper balcony up onto flat roof parapet
      const [ladX, ladZ] = toLocalW(-hw - 0.12, 0.6);
      for (let r = 0; r < 6; r++) {
        batcher.addGeometry('stainless', unitBox, ladX, plinthTopY + floorH + 0.4 + r * 0.52, ladZ, angle, 0.12, 0.08, 0.55);
      }
      collision.addBox({
        cx: shedX,
        cz: shedZ,
        halfW: 1.3,
        halfD: 1.4,
        cosA,
        sinA,
        minY: wallTopY,
        maxY: wallTopY + 2.3,
        surface: 'Rooftop',
      });
      roofTopY = wallTopY + 0.4;
    } else {
      const roofBucket =
        style === 'coastalBlue'
          ? 'roofBlue'
          : style === 'modernTeal' || style === 'villa'
            ? 'roofTeal'
            : style === 'machiya'
              ? 'roofCharcoal'
              : rand() > 0.35
                ? 'roofCharcoal'
                : 'roofTerracotta';
      const roofH = 2.4 + (w > 9 ? 0.8 : 0);
      batcher.addGeometry('trimWhite', unitBox, x, wallTopY + 0.1, z, angle, w + 0.9, 0.22, d + 0.9);
      batcher.addGeometry(roofBucket, unitGable, x, wallTopY + 0.2, z, angle, w + 1.0, roofH, d + 0.9);
      // Roof ridge cap beam & Yagi TV antenna
      batcher.addGeometry('metalDark', unitBox, x, wallTopY + 0.22 + roofH, z, angle, 0.26, 0.22, d + 0.95);
      if (rand() > 0.45) {
        const [antX, antZ] = toLocalW(0.4, -0.5);
        batcher.addGeometry('metalDark', unitCyl, antX, wallTopY + roofH + 1.15, antZ, 0, 0.05, 1.9, 0.05);
        batcher.addGeometry('metalDark', unitBox, antX, wallTopY + roofH + 1.95, antZ, angle, 1.1, 0.04, 0.04);
      }
      collision.addPitchedRoof({
        cx: x,
        cz: z,
        halfW: hw + 0.5,
        halfD: hd + 0.45,
        cosA,
        sinA,
        eaveY: wallTopY + 0.2,
        ridgeY: wallTopY + 0.2 + roofH,
        ridgeAlongZ: true,
      });
      roofTopY = wallTopY + 0.2 + roofH;
    }

    // Add stone garden gate on coastalBlue, machiya & kawaraTrad houses
    if (style === 'coastalBlue' || style === 'kawaraTrad' || style === 'machiya') {
      const gx = x + (hd + 2.1) * sinA - (hw * 0.65) * cosA;
      const gz = z + (hd + 2.1) * cosA + (hw * 0.65) * sinA;
      const roadCheck = getNearestRoadSample(roads, gx, gz);
      if (roadCheck.dist > roadCheck.road.width * 0.5 + 1.4) {
        const gy = getTerrainHeight(gx, gz);
        batcher.addGeometry('stoneWall', unitBox, gx, gy + 0.95, gz, angle, 2.0, 2.1, 0.55);
        collision.addBox({
          cx: gx,
          cz: gz,
          halfW: 1.0,
          halfD: 0.3,
          cosA,
          sinA,
          minY: gy - 0.5,
          maxY: gy + 2.0,
          surface: 'Retaining Wall',
        });
      }
    }

    placedHouses.push({ x, z, w, d, angle, roofTopY, style });
    minimapBuildings.push({ x, z, w, d, angle });
  }

  // A. Exact Photo-Matched Hero Location ("Anime Bay Overlook" around X=0, Z=68..285)
  function addHeroForegroundLeftHouse() {
    const hx = -13.2;
    const hz = 86;
    const gY = getTerrainHeight(hx, hz);
    const angle = 0.04;
    // Stone/concrete retaining plinth + porch stairs
    batcher.addGeometry('concreteWall', unitBox, hx, gY - 1.72, hz, angle, 11.4, 5.2, 13.0);
    batcher.addGeometry('stoneWall', unitBox, hx + 5.4, gY + 0.45, hz, angle, 1.4, 0.9, 2.8);
    // Hollow dark wood ground floor (with street-facing doorway & furnished tatami interior) + warm upper stucco
    batcher.addGeometry('tatamiFloor', unitBox, hx, gY + 0.92, hz, angle, 10.0, 0.08, 11.6);
    batcher.addGeometry('woodSlat', unitBox, hx - 5.15, gY + 2.6, hz, angle, 0.3, 3.4, 12.2);
    batcher.addGeometry('woodSlat', unitBox, hx, gY + 2.6, hz - 5.95, angle, 10.6, 3.4, 0.3);
    batcher.addGeometry('woodSlat', unitBox, hx, gY + 2.6, hz + 5.95, angle, 10.6, 3.4, 0.3);
    batcher.addGeometry('woodSlat', unitBox, hx + 5.15, gY + 2.6, hz - 3.6, angle, 0.3, 3.4, 4.8);
    batcher.addGeometry('woodSlat', unitBox, hx + 5.15, gY + 2.6, hz + 3.6, angle, 0.3, 3.4, 4.8);
    batcher.addGeometry('woodSlat', unitBox, hx + 5.15, gY + 3.85, hz, angle, 0.3, 0.9, 2.4);
    // Interior lounge furnishings for hero left house
    batcher.addGeometry('sofaFabric', unitBox, hx - 3.5, gY + 1.25, hz - 1.5, angle, 1.2, 0.5, 2.8);
    batcher.addGeometry('woodPlank', unitBox, hx, gY + 1.35, hz + 0.4, angle, 1.6, 0.1, 1.3);
    batcher.addGeometry('cushionWarm', unitBox, hx, gY + 1.15, hz + 0.4, angle, 1.5, 0.38, 1.2);
    batcher.addGeometry('counterStone', unitBox, hx - 2.6, gY + 1.82, hz - 4.8, angle, 3.2, 0.1, 0.8);
    batcher.addGeometry('interiorArt', unitBox, hx - 4.92, gY + 2.75, hz - 1.5, angle + Math.PI / 2, 1.8, 1.2, 0.06);
    batcher.addGeometry('lampGlow', unitCyl, hx, gY + 3.7, hz, 0, 0.6, 0.3, 0.6);

    batcher.addGeometry('stuccoWarm', unitBox, hx - 1.0, gY + 6.0, hz - 0.8, angle, 8.2, 3.2, 9.6);
    // Sliding glass horizontal windows facing road
    batcher.addGeometry('window', unitBox, hx + 5.35, gY + 2.8, hz - 3.6, angle, 0.14, 1.3, 2.8);
    batcher.addGeometry('window', unitBox, hx + 3.15, gY + 6.0, hz - 0.8, angle, 0.14, 1.2, 4.2);
    // Lower tiered blue-slate kawara eave + roof overhang
    batcher.addGeometry('trimWhite', unitBox, hx + 0.8, gY + 4.35, hz, angle, 12.0, 0.22, 13.4);
    batcher.addGeometry('roofBlue', unitBox, hx + 1.2, gY + 4.65, hz, angle, 11.4, 0.55, 13.0);
    // Upper two-story blue-slate gable roof
    batcher.addGeometry('trimWhite', unitBox, hx - 1.0, gY + 7.65, hz - 0.8, angle, 9.6, 0.22, 10.8);
    batcher.addGeometry('roofBlue', unitGable, hx - 1.0, gY + 7.8, hz - 0.8, angle, 9.8, 2.7, 10.8);

    // Ground walkable floor + perimeter colliders leaving road-facing doorway open!
    collision.addBox({ cx: hx, cz: hz, halfW: 5.5, halfD: 6.2, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 0.96, surface: 'Street', noHorizontalBlock: true });
    collision.addBox({ cx: hx - 5.15, cz: hz, halfW: 0.2, halfD: 6.1, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.3, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz - 5.95, halfW: 5.3, halfD: 0.2, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.3, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz + 5.95, halfW: 5.3, halfD: 0.2, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.3, surface: 'Rooftop' });
    collision.addBox({ cx: hx + 5.15, cz: hz - 3.6, halfW: 0.2, halfD: 2.4, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.3, surface: 'Rooftop' });
    collision.addBox({ cx: hx + 5.15, cz: hz + 3.6, halfW: 0.2, halfD: 2.4, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.3, surface: 'Rooftop' });
    collision.addBox({ cx: hx - 1.0, cz: hz - 0.8, halfW: 4.3, halfD: 5.0, cosA: 1, sinA: 0, minY: gY + 4.15, maxY: gY + 7.7, surface: 'Rooftop' });
    collision.addPitchedRoof({ cx: hx - 1.0, cz: hz - 0.8, halfW: 4.9, halfD: 5.4, cosA: 1, sinA: 0, eaveY: gY + 7.8, ridgeY: gY + 10.5, ridgeAlongZ: true });
    placedHouses.push({ x: hx, z: hz, w: 11, d: 12.4, angle, roofTopY: gY + 10.5, style: 'coastalBlue' });
    minimapBuildings.push({ x: hx, z: hz, w: 11, d: 12.4, angle });
  }

  function addHeroForegroundRightHouse() {
    // 1. Main 2-story taupe traditional house with hollow interior + two-tier charcoal kawara roof
    const hx = 13.5;
    const hz = 92;
    const gY = getTerrainHeight(hx, hz);
    const angle = -0.04;
    batcher.addGeometry('concreteWall', unitBox, hx, gY - 1.8, hz, angle, 12.4, 5.2, 14.0);
    batcher.addGeometry('tatamiFloor', unitBox, hx, gY + 0.85, hz, angle, 11.0, 0.08, 12.4);
    batcher.addGeometry('stuccoWarm', unitBox, hx + 5.65, gY + 2.5, hz, angle, 0.3, 3.2, 13.0);
    batcher.addGeometry('stuccoWarm', unitBox, hx, gY + 2.5, hz - 6.35, angle, 11.6, 3.2, 0.3);
    batcher.addGeometry('stuccoWarm', unitBox, hx, gY + 2.5, hz + 6.35, angle, 11.6, 3.2, 0.3);
    batcher.addGeometry('stuccoWarm', unitBox, hx - 5.65, gY + 2.5, hz - 3.8, angle, 0.3, 3.2, 5.2);
    batcher.addGeometry('stuccoWarm', unitBox, hx - 5.65, gY + 2.5, hz + 3.8, angle, 0.3, 3.2, 5.2);
    batcher.addGeometry('stuccoWarm', unitBox, hx - 5.65, gY + 3.7, hz, angle, 0.3, 0.8, 2.4);
    // Interior tatami & kotatsu details for hero right house
    batcher.addGeometry('woodPlank', unitBox, hx + 0.4, gY + 1.32, hz, angle, 1.8, 0.1, 1.4);
    batcher.addGeometry('sofaCream', unitBox, hx + 3.6, gY + 1.2, hz + 1.8, angle, 1.2, 0.5, 2.8);
    batcher.addGeometry('shojiWall', unitBox, hx + 1.5, gY + 2.0, hz - 3.6, angle, 2.4, 2.2, 0.1);
    batcher.addGeometry('lampGlow', unitCyl, hx, gY + 3.45, hz, 0, 0.55, 0.28, 0.55);

    // Upper floor box
    batcher.addGeometry('stuccoWarm', unitBox, hx, gY + 4.9, hz, angle, 11.6, 2.8, 13.0);
    batcher.addGeometry('window', unitBox, hx - 5.82, gY + 3.8, hz + 3.6, angle, 0.14, 1.3, 3.0);
    batcher.addGeometry('window', unitBox, hx, gY + 4.3, hz - 6.52, angle, 2.8, 1.2, 0.14);
    // Lower foreground wing roof
    batcher.addGeometry('trimWhite', unitBox, hx - 1.2, gY + 3.4, hz + 4.2, angle, 10.8, 0.2, 7.6);
    batcher.addGeometry('roofCharcoal', unitGable, hx - 1.2, gY + 3.55, hz + 4.2, angle + Math.PI / 2, 7.6, 2.2, 10.8);
    // Upper tall gable roof facing the bay
    batcher.addGeometry('trimWhite', unitBox, hx + 0.4, gY + 6.0, hz - 1.2, angle, 12.2, 0.22, 11.4);
    batcher.addGeometry('roofCharcoal', unitGable, hx + 0.4, gY + 6.15, hz - 1.2, angle + Math.PI / 2, 11.4, 3.1, 12.2);

    // Closest bottom-right foreground dark roof eave (frames right edge of photo)
    const fx = 11.8;
    const fz = 72;
    const fgY = getTerrainHeight(fx, fz);
    batcher.addGeometry('roofCharcoal', unitGable, fx, fgY + 3.8, fz, 0.1, 8.5, 2.1, 9.0);

    collision.addBox({ cx: hx, cz: hz, halfW: 6.0, halfD: 6.6, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 0.88, surface: 'Street', noHorizontalBlock: true });
    collision.addBox({ cx: hx + 5.65, cz: hz, halfW: 0.2, halfD: 6.5, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.0, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz - 6.35, halfW: 5.8, halfD: 0.2, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.0, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz + 6.35, halfW: 5.8, halfD: 0.2, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.0, surface: 'Rooftop' });
    collision.addBox({ cx: hx - 5.65, cz: hz - 3.8, halfW: 0.2, halfD: 2.6, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.0, surface: 'Rooftop' });
    collision.addBox({ cx: hx - 5.65, cz: hz + 3.8, halfW: 0.2, halfD: 2.6, cosA: 1, sinA: 0, minY: gY - 2, maxY: gY + 4.0, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz, halfW: 6.0, halfD: 6.6, cosA: 1, sinA: 0, minY: gY + 3.8, maxY: gY + 6.1, surface: 'Rooftop' });
    collision.addPitchedRoof({ cx: hx + 0.4, cz: hz - 1.2, halfW: 6.1, halfD: 5.7, cosA: 1, sinA: 0, eaveY: gY + 6.15, ridgeY: gY + 9.25, ridgeAlongZ: false });
    placedHouses.push({ x: hx, z: hz, w: 12, d: 13.2, angle, roofTopY: gY + 9.25, style: 'kawaraTrad' });
    minimapBuildings.push({ x: hx, z: hz, w: 12, d: 13.2, angle });
  }

  addHeroForegroundLeftHouse();
  addHeroForegroundRightHouse();

  // Midground left-bend beige house + T-junction cross-street houses directly matching Image 2
  addCoastalHouse(-15.5, 128, 0.14, 'kawaraTrad', 9.6, 8.2, 1);
  addCoastalHouse(-12.0, 162, 0.02, 'kawaraTrad', 8.4, 7.2, 1);
  addCoastalHouse(11.0, 162, -0.05, 'kawaraTrad', 7.8, 6.8, 1);
  addCoastalHouse(3.0, 174, 0.0, 'modernTeal', 7.6, 6.6, 1);
  addCoastalHouse(-28.0, 134, 0.1, 'coastalBlue', 9.0, 8.0, 2);
  addCoastalHouse(28.0, 126, -0.08, 'kawaraTrad', 9.2, 8.2, 2);

  // Dense Crescent Valley Town cascading down to the turquoise bay (Image 2 town density!)
  for (let vx = -210; vx <= 230; vx += 14.5) {
    for (let vz = 178; vz <= 252; vz += 13.5) {
      const jitterX = vx + (rand() - 0.5) * 4.5;
      const jitterZ = vz + (rand() - 0.5) * 3.8;
      if (!canPlaceHouse(jitterX, jitterZ, 5.4)) continue;
      const r = rand();
      const st: HouseStyle =
        r < 0.25 ? 'coastalBlue' : r < 0.45 ? 'modernTeal' : r < 0.85 ? 'kawaraTrad' : 'parkourFlat';
      addCoastalHouse(jitterX, jitterZ, (rand() - 0.5) * 0.22, st, 7.8 + rand() * 2.2, 6.8 + rand() * 1.8, rand() > 0.65 ? 2 : 1);
    }
  }

  // Harbor Breakwater Pier & Docked Boats inside the Crescent Bay (Image 2 cove detail!)
  const pierZ = getCoastZ(20) + 18;
  batcher.addGeometry('concreteWall', unitBox, 26, 0.8, pierZ, 0.15, 7.5, 2.2, 46);
  batcher.addGeometry('trimWhite', unitBox, 26, 2.0, pierZ, 0.15, 7.8, 0.25, 46.5);
  collision.addBox({ cx: 26, cz: pierZ, halfW: 3.9, halfD: 23.2, cosA: Math.cos(0.15), sinA: Math.sin(0.15), minY: -1, maxY: 2.15, surface: 'Street' });
  // Small white moored coastal boats in the turquoise bay
  for (const [bx, bz, bang] of [[-48, pierZ + 18, 0.4], [12, pierZ + 32, -0.2], [58, pierZ + 22, 0.5]]) {
    batcher.addGeometry('trimWhite', unitBox, bx, 0.55, bz, bang, 2.2, 1.0, 5.8);
    batcher.addGeometry('roofBlue', unitBox, bx, 1.25, bz - 0.3, bang, 1.6, 0.7, 2.2);
  }

  // A2. Exact Photo-Matched Ajisai Tram Crossing (Download 9 — X=250, Z=148..268)
  function addAjisaiCrossingLocation() {
    // 1. Flanking stone retaining walls stepping cleanly down both sides of the steep slope
    for (let z = 148; z <= 194; z += 4.6) {
      const gy = getTerrainHeight(250, z);
      const wallH = z < 176 ? 3.8 : 2.6;
      // Left stone wall
      batcher.addGeometry('stoneWall', unitBox, 245.5, gy + wallH * 0.5 - 0.6, z, 0, 1.3, wallH, 4.9);
      collision.addBox({ cx: 245.5, cz: z, halfW: 0.65, halfD: 2.45, cosA: 1, sinA: 0, minY: gy - 1, maxY: gy + wallH - 0.6, surface: 'Retaining Wall' });
      // Right stone wall
      batcher.addGeometry('stoneWall', unitBox, 254.5, gy + wallH * 0.5 - 0.6, z, 0, 1.3, wallH, 4.9);
      collision.addBox({ cx: 254.5, cz: z, halfW: 0.65, halfD: 2.45, cosA: 1, sinA: 0, minY: gy - 1, maxY: gy + wallH - 0.6, surface: 'Retaining Wall' });
    }

    // 2. Right sidewalk tubular dark metal guardrail stepping down toward crossing + utility box
    for (let z = 155; z <= 195; z += 2.6) {
      const gy = getTerrainHeight(253.4, z) + 0.32;
      batcher.addGeometry('metalDark', unitCyl, 253.4, gy + 0.55, z, 0, 0.08, 1.1, 0.08);
      if (z < 194) {
        const nextY = getTerrainHeight(253.4, z + 2.6) + 0.32;
        const midY = (gy + nextY) * 0.5;
        const slopeTilt = Math.atan2(gy - nextY, 2.6);
        batcher.addGeometry('metalDark', unitBox, 253.4, midY + 0.98, z + 1.3, 0, 0.06, 0.06, 2.75, slopeTilt);
        batcher.addGeometry('metalDark', unitBox, 253.4, midY + 0.55, z + 1.3, 0, 0.05, 0.05, 2.75, slopeTilt);
      }
    }
    // Pale-blue electrical utility cabinet near bottom-right crossing
    const boxY = getTerrainHeight(254.3, 195) + 0.2;
    batcher.addGeometry('stuccoMint', unitBox, 254.3, boxY + 0.9, 195, 0, 1.1, 1.8, 0.9);

    // 3. Left-side lush blue Hydrangea (Ajisai) clusters & hillside foliage
    const ajisaiBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.72 });
    const ajisaiPeriwinkleMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.72 });
    const ajisaiLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7438, roughness: 0.82 });
    disposableMats.push(ajisaiBlueMat, ajisaiPeriwinkleMat, ajisaiLeafMat);

    for (let i = 0; i < 24; i++) {
      const az = 159 + i * 0.85;
      const ax = 246.3 + (i % 3) * 0.42;
      const ay = getTerrainHeight(ax, az) + 0.35 + (i % 2) * 0.35;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), ajisaiLeafMat);
      bush.position.set(ax, ay, az);
      scene.add(bush);
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.36 + (i % 3) * 0.07, 1),
        i % 2 === 0 ? ajisaiBlueMat : ajisaiPeriwinkleMat,
      );
      bloom.position.set(ax + 0.18, ay + 0.38, az + 0.1);
      scene.add(bloom);
      disposableGeos.push(bush.geometry, bloom.geometry);
    }

    // Left hillside leafy bushes framing top-left slope
    for (let z = 154; z <= 194; z += 4.2) {
      const ly = getTerrainHeight(244.2, z) + 2.6;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 1), ajisaiLeafMat);
      leaf.position.set(244.2, ly, z);
      scene.add(leaf);
      disposableGeos.push(leaf.geometry);
    }

    // 4. Right-Side 3-Story Beige Concrete Apartment Building with Balconies & Walkable Rooftop Terrace!
    const ax = 260.4;
    const az = 183.0;
    const agY = getTerrainHeight(ax, az);
    const bH = 10.6;
    batcher.addGeometry('concreteWall', unitBox, ax, agY - 2.0, az, 0, 10.4, 5.2, 14.2);
    batcher.addGeometry('stuccoWarm', unitBox, ax, agY + bH * 0.5, az, 0, 9.8, bH, 13.6);
    // Floor slab balcony ledges & dark railings on floors 1-3 facing street
    for (let f = 1; f <= 3; f++) {
      const fy = agY + f * 3.2;
      batcher.addGeometry('concreteWall', unitBox, ax - 5.1, fy, az, 0, 1.3, 0.28, 13.2);
      batcher.addGeometry('metalDark', unitBox, ax - 5.7, fy + 0.65, az, 0, 0.1, 0.95, 13.2);
      batcher.addGeometry('window', unitBox, ax - 4.92, fy + 1.4, az - 2.8, 0, 0.12, 1.6, 3.2);
      batcher.addGeometry('window', unitBox, ax - 4.92, fy + 1.4, az + 2.8, 0, 0.12, 1.6, 3.2);
    }
    // Walkable rooftop deck + perimeter metal pipe railings + open pergola frame
    const roofY = agY + bH;
    batcher.addGeometry('concreteWall', unitBox, ax, roofY + 0.2, az, 0, 10.2, 0.4, 14.0);
    batcher.addGeometry('metalDark', unitBox, ax - 4.9, roofY + 0.95, az, 0, 0.12, 1.1, 13.8);
    batcher.addGeometry('metalDark', unitBox, ax + 4.9, roofY + 0.95, az, 0, 0.12, 1.1, 13.8);
    batcher.addGeometry('metalDark', unitBox, ax, roofY + 0.95, az - 6.8, 0, 9.8, 1.1, 0.12);
    batcher.addGeometry('metalDark', unitBox, ax, roofY + 0.95, az + 6.8, 0, 9.8, 1.1, 0.12);
    // Rooftop pergola steel ribs
    for (let pz = -5.0; pz <= 5.0; pz += 3.3) {
      batcher.addGeometry('metalDark', unitBox, ax - 1.5, roofY + 2.2, az + pz, 0, 5.2, 0.12, 0.14);
    }
    collision.addBox({ cx: ax, cz: az, halfW: 5.1, halfD: 7.0, cosA: 1, sinA: 0, minY: agY - 2, maxY: roofY + 0.4, surface: 'Rooftop' });
    placedHouses.push({ x: ax, z: az, w: 10.2, d: 14.0, angle: 0, roofTopY: roofY + 0.4, style: 'parkourFlat' });
    minimapBuildings.push({ x: ax, z: az, w: 10.2, d: 14.0, angle: 0 });

    // 5. Dense Lower Coastal Town below the Railway Tracks (Z = 214..234, clear of roads!)
    for (let tx = 192; tx <= 308; tx += 13.0) {
      for (let tz = 215; tz <= 240; tz += 11.8) {
        if (Math.abs(tx - 250) < 7.2) continue;
        const jx = tx + (rand() - 0.5) * 2.4;
        const jz = tz + (rand() - 0.5) * 2.0;
        if (!canPlaceHouse(jx, jz, 5.2)) continue;
        const r = rand();
        const st: HouseStyle =
          r < 0.25 ? 'parkourFlat' : r < 0.45 ? 'modernTeal' : r < 0.7 ? 'coastalBlue' : 'kawaraTrad';
        const floors = tz < 232 && rand() > 0.55 ? 2 : 1;
        addCoastalHouse(jx, jz, (rand() - 0.5) * 0.16, st, 7.6 + rand() * 1.8, 6.8 + rand() * 1.4, floors);
      }
    }
  }
  addAjisaiCrossingLocation();

  // A3. Exact Photo-Matched Yūyake Hilltop Steps (Download 11 — (-175,-148) -> (-186,-104))
  function addYuyakeHilltopStepsLocation() {
    const startX = -175.0;
    const startZ = -148.0;
    const endX = -186.0;
    const endZ = -104.0;
    const topY = 43.3;
    const midY = 36.3;
    const botY = 27.5;
    const dx = endX - startX;
    const dz = endZ - startZ;
    const totalLen = Math.hypot(dx, dz);
    const stairAngle = Math.atan2(dx, dz); // -0.245 rad
    const cosA = Math.cos(stairAngle);
    const sinA = Math.sin(stairAngle);
    // Right perpendicular in XZ when facing down the stairs (+t)
    const rx = -dz / totalLen;
    const rz = dx / totalLen;

    // 1. Top hilltop concrete plaza landing & approach apron joining yuyake-ridge-link (-175, -157)
    batcher.addGeometry('concreteWall', unitBox, startX - (dx / totalLen) * 5.0, topY - 1.5, startZ - (dz / totalLen) * 5.0, stairAngle, 5.8, 3.0, 10.6);
    collision.addBox({
      cx: startX - (dx / totalLen) * 5.0,
      cz: startZ - (dz / totalLen) * 5.0,
      halfW: 2.9,
      halfD: 5.3,
      cosA,
      sinA,
      minY: topY - 3.0,
      maxY: topY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });
    // Bottom approach stone plaza joining Old Town Gali (-186, -104) cleanly
    batcher.addGeometry('concreteWall', unitBox, endX + (dx / totalLen) * 2.2, botY - 1.2, endZ + (dz / totalLen) * 2.2, stairAngle, 5.2, 2.4, 5.2);
    collision.addBox({
      cx: endX + (dx / totalLen) * 2.2,
      cz: endZ + (dz / totalLen) * 2.2,
      halfW: 2.6,
      halfD: 2.6,
      cosA,
      sinA,
      minY: botY - 2.4,
      maxY: botY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });

    // 2. Foreground Dark-Brown Street Bollard with Bright Yellow Reflective Band!
    const bx = startX + rx * 0.95;
    const bz = startZ + rz * 0.95;
    batcher.addGeometry('concreteWall', unitBox, bx, topY + 0.04, bz, stairAngle, 0.55, 0.08, 0.55);
    batcher.addGeometry('bollardBrown', unitCyl, bx, topY + 0.55, bz, 0, 0.22, 1.02, 0.22);
    batcher.addGeometry('warningYellow', unitCyl, bx, topY + 0.86, bz, 0, 0.23, 0.2, 0.23);
    batcher.addGeometry('warningYellow', unitCyl, bx, topY + 0.12, bz, 0, 0.23, 0.08, 0.23);

    // 3. Upper Concrete Steps (t = 0.00 -> 0.40) + Walkable Step Colliders
    const upperSteps = 26;
    const stepDirX = dx / totalLen;
    const stepDirZ = dz / totalLen;
    for (let s = 0; s < upperSteps; s++) {
      const t = (s + 0.5) / upperSteps * 0.4;
      const sx = startX + dx * t;
      const sz = startZ + dz * t;
      const sy = THREE.MathUtils.lerp(topY, midY, (s + 1) / upperSteps);
      const stepD = (totalLen * 0.4) / upperSteps;
      batcher.addGeometry('concreteWall', unitBox, sx, sy - 1.2, sz, stairAngle, 4.4, 2.4, stepD + 0.14);
      batcher.addGeometry(
        'stoneWall',
        unitBox,
        sx + stepDirX * (stepD * 0.44),
        sy - 0.06,
        sz + stepDirZ * (stepD * 0.44),
        stairAngle,
        4.42,
        0.14,
        0.09,
      );
      collision.addBox({
        cx: sx,
        cz: sz,
        halfW: 2.2,
        halfD: stepD * 0.65,
        cosA,
        sinA,
        minY: sy - 2.4,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }

    // 4. Mid-Stair Flat Concrete Landing (t = 0.40 -> 0.52) with Manhole Cover & Drain Grate!
    const midT = 0.46;
    const mx = startX + dx * midT;
    const mz = startZ + dz * midT;
    const midLen = totalLen * 0.12;
    batcher.addGeometry('concreteWall', unitBox, mx, midY - 1.2, mz, stairAngle, 4.5, 2.4, midLen + 0.2);
    collision.addBox({
      cx: mx,
      cz: mz,
      halfW: 2.25,
      halfD: midLen * 0.55,
      cosA,
      sinA,
      minY: midY - 2.4,
      maxY: midY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });
    // Cast-iron manhole cover decal on mid landing
    const mhGeo = new THREE.CircleGeometry(0.46, 20);
    mhGeo.rotateX(-Math.PI / 2);
    const mhMat = new THREE.MeshStandardMaterial({ map: textures.manholeCover, roughness: 0.72, metalness: 0.45 });
    const mhMesh = new THREE.Mesh(mhGeo, mhMat);
    mhMesh.position.set(mx - rx * 0.45, midY + 0.02, mz - rz * 0.45);
    scene.add(mhMesh);
    disposableGeos.push(mhGeo);
    disposableMats.push(mhMat);
    // Steel drainage grate strip at top of landing
    const gT = 0.405;
    batcher.addGeometry('metalDark', unitBox, startX + dx * gT, midY + 0.015, startZ + dz * gT, stairAngle, 4.1, 0.03, 0.34);

    // 5. Lower Concrete Steps (t = 0.52 -> 1.00) feeding straight into Old Town Gali
    const lowerSteps = 34;
    for (let s = 0; s < lowerSteps; s++) {
      const t = 0.52 + ((s + 0.5) / lowerSteps) * 0.48;
      const sx = startX + dx * t;
      const sz = startZ + dz * t;
      const sy = THREE.MathUtils.lerp(midY, botY, (s + 1) / lowerSteps);
      const stepD = (totalLen * 0.48) / lowerSteps;
      batcher.addGeometry('concreteWall', unitBox, sx, sy - 1.2, sz, stairAngle, 4.4, 2.4, stepD + 0.14);
      batcher.addGeometry(
        'stoneWall',
        unitBox,
        sx + stepDirX * (stepD * 0.44),
        sy - 0.06,
        sz + stepDirZ * (stepD * 0.44),
        stairAngle,
        4.42,
        0.14,
        0.09,
      );
      collision.addBox({
        cx: sx,
        cz: sz,
        halfW: 2.2,
        halfD: stepD * 0.65,
        cosA,
        sinA,
        minY: sy - 2.4,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }

    // 6. Rusty Orange & White Tubular Handrails running along both sides of stairs
    const railSamples = 18;
    const getStairY = (t: number) =>
      t < 0.4
        ? THREE.MathUtils.lerp(topY, midY, t / 0.4)
        : t < 0.52
          ? midY
          : THREE.MathUtils.lerp(midY, botY, (t - 0.52) / 0.48);

    for (const sideSign of [-1, 1] as const) {
      for (let i = 0; i <= railSamples; i++) {
        const t = i / railSamples;
        const px = startX + dx * t + rx * sideSign * 2.05;
        const pz = startZ + dz * t + rz * sideSign * 2.05;
        const py = getStairY(t);
        const isWhitePost = sideSign === 1 && i < 4;
        batcher.addGeometry(isWhitePost ? 'trimWhite' : 'rustOrange', unitCyl, px, py + 0.5, pz, 0, 0.07, 1.0, 0.07);
        if (i < railSamples) {
          const tNext = (i + 1) / railSamples;
          const nxPos = startX + dx * tNext + rx * sideSign * 2.05;
          const nzPos = startZ + dz * tNext + rz * sideSign * 2.05;
          const pyNext = getStairY(tNext);
          const segLen = Math.hypot(nxPos - px, nzPos - pz);
          const tilt = Math.atan2(py - pyNext, segLen);
          const fullSeg = Math.hypot(segLen, py - pyNext);
          const midSegY = (py + pyNext) * 0.5;
          const topBucket = sideSign === 1 && i < 4 ? 'trimWhite' : 'rustOrange';
          batcher.addGeometry(topBucket, unitBox, (px + nxPos) * 0.5, midSegY + 0.94, (pz + nzPos) * 0.5, stairAngle, 0.06, 0.06, fullSeg, tilt);
          batcher.addGeometry('rustOrange', unitBox, (px + nxPos) * 0.5, midSegY + 0.52, (pz + nzPos) * 0.5, stairAngle, 0.05, 0.05, fullSeg, tilt);
        }
      }
    }

    // 7. Left Concrete Terraced Retaining Wall + Pipe Frame + 2-Story Cream House with Dark Roof
    const lwX = startX + dx * 0.25 + rx * 4.4;
    const lwZ = startZ + dz * 0.25 + rz * 4.4;
    batcher.addGeometry('concreteWall', unitBox, lwX, topY - 2.6, lwZ, stairAngle, 4.6, 5.8, 11.5);
    batcher.addGeometry('stoneWall', unitBox, lwX - rx * 1.4, topY + 0.75, lwZ - rz * 1.4, stairAngle, 0.45, 0.9, 10.5);
    // Weathered iron scaffold fence poles on left terrace edge (Download 11!)
    batcher.addGeometry('metalDark', unitCyl, lwX - rx * 1.1, topY + 1.4, lwZ - rz * 1.1 - 3.2, 0, 0.07, 2.2, 0.07);
    batcher.addGeometry('metalDark', unitCyl, lwX - rx * 1.1, topY + 1.4, lwZ - rz * 1.1 + 3.2, 0, 0.07, 2.2, 0.07);
    batcher.addGeometry('metalDark', unitBox, lwX - rx * 1.1, topY + 2.3, lwZ - rz * 1.1, stairAngle, 0.06, 0.06, 6.8);

    // 2-story cream house tucked beside the lower-left steps
    const cHouseX = startX + dx * 0.62 + rx * 7.6;
    const cHouseZ = startZ + dz * 0.62 + rz * 7.6;
    addCoastalHouse(cHouseX, cHouseZ, stairAngle, 'kawaraTrad', 8.6, 9.2, 2);

    // 8. Right Vertical-Ribbed Concrete Retaining Wall + Lush Overhanging Tree Canopy
    for (let r = 0; r < 6; r++) {
      const rt = 0.05 + r * 0.14;
      const rwX = startX + dx * rt - rx * 3.1;
      const rwZ = startZ + dz * rt - rz * 3.1;
      const rwY = getStairY(rt);
      batcher.addGeometry('concreteWall', unitBox, rwX, rwY + 1.8, rwZ, stairAngle, 1.8, 5.2, 4.2);
      batcher.addGeometry('concreteWall', unitBox, rwX + rx * 0.92, rwY + 2.0, rwZ + rz * 0.92, stairAngle, 0.22, 4.8, 0.45);
    }
    const yTreeMat = new THREE.MeshStandardMaterial({ color: 0x29592b, roughness: 0.8 });
    disposableMats.push(yTreeMat);
    for (const [ox, oy, oz, rad] of [
      [-180.5, 47.4, -141.5, 3.2],
      [-183.2, 46.2, -135.0, 2.8],
    ]) {
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), yTreeMat);
      canopy.position.set(ox, oy, oz);
      canopy.scale.set(1.25, 0.95, 1.2);
      scene.add(canopy);
      disposableGeos.push(canopy.geometry);
    }

    // 9. Twin Distant High-Rise Apartment Towers on the far Western Ridge Horizon (Download 11 upper-right skyline!)
    for (const [twX, twZ, twW, twH, twD] of [
      [-358, 128, 14, 46, 12],
      [-386, 144, 16, 40, 14],
    ]) {
      const twBase = getTerrainHeight(twX, twZ);
      batcher.addGeometry('stuccoWarm', unitBox, twX, twBase + twH * 0.5 - 1.0, twZ, 0.25, twW, twH, twD);
      batcher.addGeometry('concreteWall', unitBox, twX, twBase + twH - 0.5, twZ, 0.25, twW + 0.6, 1.4, twD + 0.6);
      batcher.addGeometry('window', unitBox, twX, twBase + twH * 0.55, twZ - twD * 0.5 - 0.05, 0.25, twW * 0.8, twH * 0.72, 0.14);
      minimapBuildings.push({ x: twX, z: twZ, w: twW, d: twD, angle: 0.25 });
    }
  }
  addYuyakeHilltopStepsLocation();

  // A4. Exact Photo-Matched Miharashi Sea Stairs & Teahouse (Download 12 — X=-315, Z=369..412)
  function addMiharashiSeaStairsLocation() {
    const startZ = 369.5;
    const midStartZ = 379.2;
    const midEndZ = 381.6;
    const endZ = 395.5;
    const topY = 23.0;
    const midY = 17.5;
    const botY = 9.2;

    const getStepX = (z: number) => {
      const t = Math.max(0, Math.min(1, (z - startZ) / (endZ - startZ)));
      // Curves smoothly slightly toward screen-right (-X) near the bottom teahouse landing
      return -315.0 - t * t * 1.9;
    };
    const getStepY = (z: number) => {
      if (z <= midStartZ) return THREE.MathUtils.lerp(topY, midY, (z - startZ) / (midStartZ - startZ));
      if (z <= midEndZ) return midY;
      return THREE.MathUtils.lerp(midY, botY, (z - midEndZ) / (endZ - midEndZ));
    };

    // 1. Top stone landing & paved approach apron connecting cleanly from Miharashi Peninsula Lane (Z=366)
    batcher.addGeometry('concreteWall', unitBox, -315.0, topY - 1.2, startZ - 4.0, 0, 5.2, 2.4, 8.4);
    batcher.addGeometry('stoneWall', unitBox, -317.8, topY + 0.24, startZ - 4.0, 0, 0.45, 0.5, 8.2);
    batcher.addGeometry('stoneWall', unitBox, -312.2, topY + 0.24, startZ - 4.0, 0, 0.45, 0.5, 8.2);
    collision.addBox({
      cx: -315.0,
      cz: startZ - 4.0,
      halfW: 2.6,
      halfD: 4.2,
      cosA: 1,
      sinA: 0,
      minY: topY - 2.4,
      maxY: topY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });

    // 2. Upper flight of concrete/stone steps
    const upperCount = 19;
    for (let i = 0; i < upperCount; i++) {
      const z = THREE.MathUtils.lerp(startZ, midStartZ, (i + 0.5) / upperCount);
      const sx = getStepX(z);
      const sy = getStepY(z);
      const sd = (midStartZ - startZ) / upperCount;
      batcher.addGeometry('concreteWall', unitBox, sx, sy - 1.2, z, 0, 3.8, 2.4, sd + 0.14);
      batcher.addGeometry('stoneWall', unitBox, sx, sy - 0.06, z + sd * 0.44, 0, 3.82, 0.14, 0.09);
      collision.addBox({
        cx: sx,
        cz: z,
        halfW: 1.9,
        halfD: sd * 0.65,
        cosA: 1,
        sinA: 0,
        minY: sy - 2.4,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }

    // 3. Mid-stair landing with authentic Yellow Tactile Paving Tiles (Tenji Blocks)!
    const midZ = (midStartZ + midEndZ) * 0.5;
    const midX = getStepX(midZ);
    const midLen = midEndZ - midStartZ;
    batcher.addGeometry('concreteWall', unitBox, midX, midY - 1.2, midZ, 0, 3.9, 2.4, midLen + 0.16);
    collision.addBox({
      cx: midX,
      cz: midZ,
      halfW: 1.95,
      halfD: midLen * 0.55,
      cosA: 1,
      sinA: 0,
      minY: midY - 2.4,
      maxY: midY,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });
    const tacGeo = new THREE.PlaneGeometry(3.4, 1.35);
    tacGeo.rotateX(-Math.PI / 2);
    const tacMat = new THREE.MeshStandardMaterial({ map: textures.tactileYellow, roughness: 0.76, metalness: 0.04 });
    const tacMesh = new THREE.Mesh(tacGeo, tacMat);
    tacMesh.position.set(midX, midY + 0.02, midZ);
    scene.add(tacMesh);
    disposableGeos.push(tacGeo);
    disposableMats.push(tacMat);

    // 4. Lower flight of stone steps descending to Miharashi-tei terrace
    const lowerCount = 26;
    for (let i = 0; i < lowerCount; i++) {
      const z = THREE.MathUtils.lerp(midEndZ, endZ, (i + 0.5) / lowerCount);
      const sx = getStepX(z);
      const sy = getStepY(z);
      const sd = (endZ - midEndZ) / lowerCount;
      batcher.addGeometry('concreteWall', unitBox, sx, sy - 1.2, z, -0.1, 3.8, 2.4, sd + 0.14);
      batcher.addGeometry('stoneWall', unitBox, sx, sy - 0.06, z + sd * 0.44, -0.1, 3.82, 0.14, 0.09);
      collision.addBox({
        cx: sx,
        cz: z,
        halfW: 1.9,
        halfD: sd * 0.65,
        cosA: 1,
        sinA: 0,
        minY: sy - 2.4,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }
    // Waterfront terrace landing in front of Miharashi-tei
    batcher.addGeometry('concreteWall', unitBox, -317.2, botY - 0.9, endZ + 2.2, 0, 6.2, 1.8, 4.8);
    collision.addBox({
      cx: -317.2,
      cz: endZ + 2.2,
      halfW: 3.1,
      halfD: 2.4,
      cosA: 1,
      sinA: 0,
      minY: botY - 1.8,
      maxY: botY,
      surface: 'Street',
      noHorizontalBlock: true,
    });

    // 5. Left Mossy Steep Cliff Wall (+X side when facing South +Z!)
    for (let z = startZ - 2; z <= endZ - 2; z += 3.2) {
      const wy = getStepY(z);
      const wx = getStepX(z) + 2.65;
      batcher.addGeometry('stoneWall', unitBox, wx, wy + 2.1, z, -0.04, 1.4, 6.4, 3.4, 0, 0.14);
      batcher.addGeometry('mossPatch', unitBox, wx - 0.52, wy + 1.4, z, -0.04, 0.45, 3.2, 2.8, 0, 0.14);
      collision.addBox({ cx: wx, cz: z, halfW: 0.7, halfD: 1.7, cosA: 1, sinA: 0, minY: wy - 1, maxY: wy + 5.2, surface: 'Retaining Wall' });
    }

    // 6. Dark-Bronze Curved Handrails on both sides of stairs
    const railSteps = 16;
    for (const sideSign of [-1, 1] as const) {
      for (let i = 0; i <= railSteps; i++) {
        const z = THREE.MathUtils.lerp(startZ, endZ, i / railSteps);
        const rxPos = getStepX(z) + sideSign * 1.82;
        const ryPos = getStepY(z);
        batcher.addGeometry('bronzeRail', unitCyl, rxPos, ryPos + 0.48, z, 0, 0.075, 0.96, 0.075);
        if (i < railSteps) {
          const zNext = THREE.MathUtils.lerp(startZ, endZ, (i + 1) / railSteps);
          const rxNext = getStepX(zNext) + sideSign * 1.82;
          const ryNext = getStepY(zNext);
          const dzSeg = zNext - z;
          const dxSeg = rxNext - rxPos;
          const yawSeg = Math.atan2(dxSeg, dzSeg);
          const horizLen = Math.hypot(dxSeg, dzSeg);
          const tilt = Math.atan2(ryPos - ryNext, horizLen);
          const fullLen = Math.hypot(horizLen, ryPos - ryNext);
          const midRailY = (ryPos + ryNext) * 0.5;
          batcher.addGeometry('bronzeRail', unitBox, (rxPos + rxNext) * 0.5, midRailY + 0.92, (z + zNext) * 0.5, yawSeg, 0.065, 0.065, fullLen, tilt);
          batcher.addGeometry('bronzeRail', unitBox, (rxPos + rxNext) * 0.5, midRailY + 0.54, (z + zNext) * 0.5, yawSeg, 0.045, 0.045, fullLen, tilt);
        }
      }
    }

    // 7. Square Stone Lantern Post at the lower turn (right beside Miharashi-tei!)
    const lx = -315.4;
    const lz = 389.6;
    const ly = getStepY(lz);
    batcher.addGeometry('stoneWall', unitBox, lx, ly + 0.85, lz, 0, 0.44, 1.7, 0.44);
    batcher.addGeometry('lampGlow', unitBox, lx, ly + 1.92, lz, 0, 0.42, 0.46, 0.42);
    batcher.addGeometry('bronzeRail', unitBox, lx, ly + 2.24, lz, 0, 0.62, 0.16, 0.62);

    // 8. Miharashi-tei Seaside Teahouse ("見晴亭 御食事 おのみもの") on the Left Side below stairs (Enterable!)
    const hx = -310.6;
    const hz = 396.2;
    const hy = botY - 0.6;
    const hAngle = -0.14;
    const hCos = Math.cos(hAngle);
    const hSin = Math.sin(hAngle);
    const toTeahouseW = (lx: number, lz: number): [number, number] => [
      hx + lx * hCos + lz * hSin,
      hz - lx * hSin + lz * hCos,
    ];
    batcher.addGeometry('stoneWall', unitBox, hx, hy - 1.9, hz, hAngle, 8.6, 3.8, 9.6);
    batcher.addGeometry('tatamiFloor', unitBox, hx, hy + 0.04, hz, hAngle, 7.8, 0.06, 8.8);
    // Hollow teahouse walls leaving open entrance facing stairs (-X, lz ≈ 1.4)
    const [thBackX, thBackZ] = toTeahouseW(3.95, 0);
    batcher.addGeometry('woodSlat', unitBox, thBackX, hy + 1.8, thBackZ, hAngle, 0.3, 3.6, 9.2);
    const [thNorthX, thNorthZ] = toTeahouseW(0, -4.45);
    batcher.addGeometry('woodSlat', unitBox, thNorthX, hy + 1.8, thNorthZ, hAngle, 8.2, 3.6, 0.3);
    const [thSouthX, thSouthZ] = toTeahouseW(0, 4.45);
    batcher.addGeometry('woodSlat', unitBox, thSouthX, hy + 1.8, thSouthZ, hAngle, 8.2, 3.6, 0.3);
    const [thFrontNX, thFrontNZ] = toTeahouseW(-3.95, -2.1);
    batcher.addGeometry('woodSlat', unitBox, thFrontNX, hy + 1.8, thFrontNZ, hAngle, 0.3, 3.6, 5.0);
    const [thFrontSX, thFrontSZ] = toTeahouseW(-3.95, 3.45);
    batcher.addGeometry('woodSlat', unitBox, thFrontSX, hy + 1.8, thFrontSZ, hAngle, 0.3, 3.6, 2.2);
    const [thLintX, thLintZ] = toTeahouseW(-3.95, 1.4);
    batcher.addGeometry('woodSlat', unitBox, thLintX, hy + 3.05, thLintZ, hAngle, 0.3, 1.1, 2.1);
    // Teahouse warm interior counter, low tables, cushions & glowing lantern
    const [tcX, tcZ] = toTeahouseW(2.4, -0.4);
    batcher.addGeometry('woodPlank', unitBox, tcX, hy + 0.55, tcZ, hAngle, 0.85, 1.0, 4.6);
    batcher.addGeometry('counterStone', unitBox, tcX, hy + 1.08, tcZ, hAngle, 0.92, 0.08, 4.7);
    const [ttX, ttZ] = toTeahouseW(-0.6, -1.6);
    batcher.addGeometry('woodPlank', unitBox, ttX, hy + 0.42, ttZ, hAngle, 1.5, 0.08, 1.3);
    batcher.addGeometry('cushionWarm', unitBox, ttX, hy + 0.14, ttZ, hAngle, 1.4, 0.32, 1.2);
    batcher.addGeometry('interiorArt', unitBox, thBackX - 0.2 * hCos, hy + 2.0, thBackZ + 0.2 * hSin, hAngle + Math.PI / 2, 1.6, 1.1, 0.06);
    batcher.addGeometry('lampGlow', unitCyl, hx, hy + 3.15, hz, 0, 0.55, 0.32, 0.55);

    // Sliding glass storefront & warm interior glow facing the stairs (-X)
    batcher.addGeometry('window', unitBox, thFrontNX - 0.15 * hCos, hy + 1.7, thFrontNZ + 0.15 * hSin, hAngle, 0.14, 1.8, 3.4);
    // Beige outdoor AC condenser box tucked on upper-left wall facing stairs
    batcher.addGeometry('acUnit', unitBox, hx - 4.4, hy + 1.9, hz - 3.6, hAngle, 0.9, 1.25, 1.4);
    // Sloped charcoal coastal roof + overhanging eaves + rooftop TV antenna mast
    batcher.addGeometry('trimWhite', unitBox, hx, hy + 3.65, hz, hAngle, 9.0, 0.2, 9.8);
    batcher.addGeometry('roofCharcoal', unitGable, hx, hy + 3.75, hz, hAngle, 9.2, 2.2, 9.8);
    batcher.addGeometry('metalDark', unitCyl, hx + 0.8, hy + 6.9, hz + 1.6, 0, 0.06, 2.8, 0.06);
    batcher.addGeometry('metalDark', unitBox, hx + 0.8, hy + 8.1, hz + 1.6, 0.4, 1.3, 0.05, 0.05);
    collision.addBox({ cx: hx, cz: hz, halfW: 4.1, halfD: 4.6, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 0.08, surface: 'Street', noHorizontalBlock: true });
    collision.addBox({ cx: thBackX, cz: thBackZ, halfW: 0.2, halfD: 4.6, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addBox({ cx: thNorthX, cz: thNorthZ, halfW: 4.1, halfD: 0.2, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addBox({ cx: thSouthX, cz: thSouthZ, halfW: 4.1, halfD: 0.2, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addBox({ cx: thFrontNX, cz: thFrontNZ, halfW: 0.2, halfD: 2.5, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addBox({ cx: thFrontSX, cz: thFrontSZ, halfW: 0.2, halfD: 1.1, cosA: hCos, sinA: hSin, minY: hy - 2, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addBox({ cx: hx, cz: hz, halfW: 4.1, halfD: 4.6, cosA: hCos, sinA: hSin, minY: hy + 3.45, maxY: hy + 3.75, surface: 'Rooftop' });
    collision.addPitchedRoof({ cx: hx, cz: hz, halfW: 4.6, halfD: 4.9, cosA: hCos, sinA: hSin, eaveY: hy + 3.75, ridgeY: hy + 5.95, ridgeAlongZ: true });
    placedHouses.push({ x: hx, z: hz, w: 8.4, d: 9.4, angle: hAngle, roofTopY: hy + 5.95, style: 'kawaraTrad' });
    minimapBuildings.push({ x: hx, z: hz, w: 8.4, d: 9.4, angle: hAngle });

    // Authentic White Signboard ("御食事 おのみもの 見晴亭") mounted on front fascia facing camera!
    const signGeo = new THREE.PlaneGeometry(7.6, 1.55);
    const signMat = new THREE.MeshStandardMaterial({
      map: textures.miharashiSign,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const signMesh = new THREE.Mesh(signGeo, signMat);
    signMesh.position.set(hx - 4.45, hy + 3.15, hz - 0.4);
    signMesh.rotation.y = -Math.PI / 2 + hAngle - 0.35;
    scene.add(signMesh);
    disposableGeos.push(signGeo);
    disposableMats.push(signMat);

    // Lower adjoining blue-roofed seaside house stepping toward the water
    addCoastalHouse(-310.2, 406.8, -0.1, 'coastalBlue', 7.8, 7.6, 1);

    // 9. Right-Side Coastal House with Ribbed Bronze Standing-Seam Roof (Screen Right below handrail!)
    const rxH = -322.2;
    const rzH = 393.0;
    const ryH = botY - 1.2;
    batcher.addGeometry('stoneWall', unitBox, rxH, ryH - 1.4, rzH, -0.08, 8.8, 4.0, 9.6);
    batcher.addGeometry('stuccoWarm', unitBox, rxH, ryH + 1.5, rzH, -0.08, 8.4, 3.0, 9.2);
    // Warm bronze standing-seam pitched deck roof + standing-seam ribs
    batcher.addGeometry('rustOrange', unitBox, rxH, ryH + 3.25, rzH, -0.08, 9.2, 0.25, 9.8, 0, -0.22);
    for (let rib = -4.2; rib <= 4.2; rib += 0.72) {
      batcher.addGeometry('bronzeRail', unitBox, rxH, ryH + 3.42, rzH + rib, -0.08, 9.1, 0.11, 0.08, 0, -0.22);
    }
    collision.addBox({ cx: rxH, cz: rzH, halfW: 4.5, halfD: 4.8, cosA: Math.cos(-0.08), sinA: Math.sin(-0.08), minY: ryH - 2, maxY: ryH + 3.4, surface: 'Rooftop' });
    placedHouses.push({ x: rxH, z: rzH, w: 9.0, d: 9.6, angle: -0.08, roofTopY: ryH + 3.4, style: 'kawaraTrad' });
    minimapBuildings.push({ x: rxH, z: rzH, w: 9.0, d: 9.6, angle: -0.08 });

    // 10. Overhanging Thick Tree Branch & Lush Foliage framing Top-Left & Top-Right + Right Rail Shrubs
    const mTreeMat = new THREE.MeshStandardMaterial({ color: 0x2a5c28, roughness: 0.78 });
    const mTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a382b, roughness: 0.9 });
    disposableMats.push(mTreeMat, mTrunkMat);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 6.2, 8), mTrunkMat);
    branch.position.set(-312.8, topY + 3.6, startZ + 4.0);
    branch.rotation.set(0.35, 0, 0.75);
    scene.add(branch);
    disposableGeos.push(branch.geometry);

    for (const [cx, cy, cz, rad] of [
      [-311.5, topY + 4.4, startZ + 2.5, 2.7],
      [-313.6, topY + 4.8, startZ + 5.6, 2.3],
      [-317.8, topY + 4.6, startZ + 4.8, 2.2],
      [-319.8, midY - 0.8, 384.5, 1.5],
      [-320.2, midY - 2.2, 387.8, 1.7],
    ]) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), mTreeMat);
      bush.position.set(cx, cy, cz);
      bush.scale.set(1.25, 0.88, 1.15);
      scene.add(bush);
      disposableGeos.push(bush.geometry);
    }
  }
  addMiharashiSeaStairsLocation();

  // A5. Exact Photo-Matched Shiozaki Ramen Corner Shop (Download 13 — X=544.5, Z=334.5)
  function addRamenShopCorner() {
    const sx = 544.5;
    const sz = 334.5;
    const baseY = 3.6;
    const angle = -2.50;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toW = (lx: number, lz: number): [number, number] => [
      sx + lx * cosA + lz * sinA,
      sz - lx * sinA + lz * cosA,
    ];

    // 1. Raised concrete sidewalk plaza & coastal seawall apron overlooking bay
    const [pX, pZ] = toW(0.2, 1.4);
    batcher.addGeometry('concreteWall', unitBox, pX, baseY - 0.85, pZ, angle, 11.8, 1.8, 9.6);
    collision.addBox({
      cx: pX,
      cz: pZ,
      halfW: 5.9,
      halfD: 4.8,
      cosA,
      sinA,
      minY: baseY - 1.75,
      maxY: baseY + 0.05,
      surface: 'Street',
      noHorizontalBlock: true,
    });

    // 2. Ground-Floor Open Storefront Room (Recessed interior counter + 3 round wooden stools!)
    const [backX, backZ] = toW(-0.6, -1.6);
    batcher.addGeometry('stuccoWarm', unitBox, backX, baseY + 1.65, backZ, angle, 7.2, 3.2, 1.6);
    const [leftWallX, leftWallZ] = toW(-3.8, 0.2);
    batcher.addGeometry('woodSlat', unitBox, leftWallX, baseY + 1.65, leftWallZ, angle, 0.8, 3.2, 4.6);
    const [rightWallX, rightWallZ] = toW(2.6, 0.2);
    batcher.addGeometry('woodSlat', unitBox, rightWallX, baseY + 1.65, rightWallZ, angle, 0.8, 3.2, 4.6);

    // Warm golden interior backsplash + hanging paper menu plaques + ramen counter & 3 round stools
    const [cntX, cntZ] = toW(-0.6, 0.45);
    batcher.addGeometry('woodPlank', unitBox, cntX, baseY + 0.65, cntZ, angle, 3.8, 1.05, 0.65);
    for (const sOff of [-1.45, -0.55, 0.35]) {
      const [stX, stZ] = toW(sOff, 1.15);
      batcher.addGeometry('woodPlank', unitCyl, stX, baseY + 0.62, stZ, 0, 0.38, 0.08, 0.38);
      batcher.addGeometry('woodSlat', unitCyl, stX, baseY + 0.32, stZ, 0, 0.14, 0.56, 0.14);
    }
    // Countertop spice jars / bottles + glowing warm interior ceiling lamp
    for (const jarOff of [-1.6, -1.1, -0.6, -0.1, 0.4]) {
      const [jx, jz] = toW(jarOff, 0.45);
      batcher.addGeometry('trimWhite', unitCyl, jx, baseY + 1.32, jz, 0, 0.14, 0.28, 0.14);
    }
    const [inLampX, inLampZ] = toW(-0.6, 0.2);
    batcher.addGeometry('lampGlow', unitBox, inLampX, baseY + 2.85, inLampZ, angle, 2.2, 0.18, 0.45);

    // Left glass-grid sliding wooden door window
    const [lwX, lwZ] = toW(-2.7, 2.05);
    batcher.addGeometry('woodPlank', unitBox, lwX, baseY + 1.5, lwZ, angle, 1.4, 2.8, 0.16);
    batcher.addGeometry('window', unitBox, lwX, baseY + 1.65, lwZ, angle, 1.1, 1.8, 0.2);

    // 3. Second Floor Cream Stucco Story + Wooden Window Railing + Pitched Kawara Roof + TV Antenna
    const [upX, upZ] = toW(-0.6, 0.0);
    batcher.addGeometry('stuccoWarm', unitBox, upX, baseY + 4.75, upZ, angle, 7.2, 3.0, 5.0);
    const [upWinX, upWinZ] = toW(-0.8, 2.52);
    batcher.addGeometry('window', unitBox, upWinX, baseY + 4.75, upWinZ, angle, 3.4, 1.45, 0.16);
    // Exterior wooden balcony railing bar along upper window
    const [upRailX, upRailZ] = toW(-0.8, 2.75);
    batcher.addGeometry('woodPlank', unitBox, upRailX, baseY + 4.35, upRailZ, angle, 3.8, 0.1, 0.12);
    for (let rxOff = -2.4; rxOff <= 0.8; rxOff += 0.55) {
      const [px, pz] = toW(rxOff, 2.75);
      batcher.addGeometry('woodPlank', unitBox, px, baseY + 4.15, pz, angle, 0.08, 0.5, 0.08);
    }
    // Second-floor AC condenser unit on the upper right corner
    const [acX, acZ] = toW(1.85, 2.75);
    batcher.addGeometry('acUnit', unitBox, acX, baseY + 4.05, acZ, angle, 1.05, 0.85, 0.55);

    // Roof eaves, pitched charcoal gable roof & TV antenna mast
    batcher.addGeometry('trimWhite', unitBox, upX, baseY + 6.32, upZ, angle, 7.9, 0.2, 5.7);
    batcher.addGeometry('roofCharcoal', unitGable, upX, baseY + 6.42, upZ, angle + Math.PI / 2, 5.7, 2.1, 7.9);
    const [antX, antZ] = toW(-0.9, 0.8);
    batcher.addGeometry('metalDark', unitCyl, antX, baseY + 8.8, antZ, 0, 0.06, 2.6, 0.06);
    batcher.addGeometry('metalDark', unitBox, antX, baseY + 9.85, antZ, angle, 1.4, 0.05, 0.05);

    // Parkour colliders: red awning roof + second floor main body + pitched roof!
    collision.addBox({ cx: upX, cz: upZ, halfW: 3.6, halfD: 2.5, cosA, sinA, minY: baseY - 0.5, maxY: baseY + 6.35, surface: 'Rooftop' });
    collision.addPitchedRoof({ cx: upX, cz: upZ, halfW: 3.95, halfD: 2.85, cosA, sinA, eaveY: baseY + 6.42, ridgeY: baseY + 8.52, ridgeAlongZ: false });
    placedHouses.push({ x: upX, z: upZ, w: 7.4, d: 5.2, angle, roofTopY: baseY + 8.52, style: 'kawaraTrad' });
    minimapBuildings.push({ x: upX, z: upZ, w: 7.4, d: 5.2, angle });

    // 4. Signature Sloped Red Canvas Awning + Hanging Ramen Noren Curtain + Glowing Red Lantern
    const [awnX, awnZ] = toW(0.0, 3.35);
    batcher.addGeometry('awningRed', unitBox, awnX, baseY + 3.02, awnZ, angle, 8.2, 0.14, 2.55, 0.28);
    collision.addBox({
      cx: awnX,
      cz: awnZ,
      halfW: 4.1,
      halfD: 1.25,
      cosA,
      sinA,
      minY: baseY + 2.75,
      maxY: baseY + 3.15,
      surface: 'Balcony',
      noHorizontalBlock: true,
    });

    // Noren Curtain ("ラーメン") hanging under front edge of red awning across doorway
    const norenGeo = new THREE.PlaneGeometry(3.4, 1.05);
    const norenMat = new THREE.MeshStandardMaterial({
      map: textures.ramenNoren,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const norenMesh = new THREE.Mesh(norenGeo, norenMat);
    const [nrX, nrZ] = toW(-0.6, 2.82);
    norenMesh.position.set(nrX, baseY + 2.38, nrZ);
    norenMesh.rotation.y = angle;
    scene.add(norenMesh);
    disposableGeos.push(norenGeo);
    disposableMats.push(norenMat);

    // Glowing Red Paper Chochin Lantern ("ラーメン") hanging on the left post
    const lanGeo = new THREE.CylinderGeometry(0.28, 0.26, 0.72, 16);
    const lanMat = new THREE.MeshStandardMaterial({
      map: textures.ramenLantern,
      emissiveMap: textures.ramenLantern,
      emissive: new THREE.Color(0xff5a2a),
      emissiveIntensity: 1.15,
      roughness: 0.5,
    });
    const lanMesh = new THREE.Mesh(lanGeo, lanMat);
    const [lnX, lnZ] = toW(-2.85, 3.05);
    lanMesh.position.set(lnX, baseY + 2.25, lnZ);
    lanMesh.rotation.y = angle + 0.25;
    scene.add(lanMesh);
    disposableGeos.push(lanGeo);
    disposableMats.push(lanMat);
    batcher.addGeometry('metalDark', unitCyl, lnX, baseY + 2.66, lnZ, 0, 0.36, 0.08, 0.36);
    batcher.addGeometry('metalDark', unitCyl, lnX, baseY + 1.84, lnZ, 0, 0.34, 0.08, 0.34);

    // 5. Blue Mt. Fuji Drink Vending Machine beside the Right Doorway
    const [vmX, vmZ] = toW(2.45, 2.88);
    const vmW = 1.15;
    const vmH = 2.05;
    const vmD = 0.85;
    batcher.addGeometry('metalDark', unitBox, vmX, baseY + vmH * 0.5, vmZ, angle, vmW, vmH, vmD);
    const vmFrontGeo = new THREE.PlaneGeometry(vmW * 0.96, vmH * 0.96);
    const vmFrontMat = new THREE.MeshStandardMaterial({
      map: textures.vendingMachine,
      emissiveMap: textures.vendingMachine,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.2,
      side: THREE.DoubleSide,
    });
    const vmFrontMesh = new THREE.Mesh(vmFrontGeo, vmFrontMat);
    const [vmfX, vmfZ] = toW(2.45, 2.88 + vmD * 0.52);
    vmFrontMesh.position.set(vmfX, baseY + vmH * 0.5, vmfZ);
    vmFrontMesh.rotation.y = angle;
    scene.add(vmFrontMesh);
    disposableGeos.push(vmFrontGeo);
    disposableMats.push(vmFrontMat);

    // 6. Sidewalk Waiting Bench, A-Frame Chalkboard & Potted Pink Flowers + Overhanging Tree
    const [bnX, bnZ] = toW(-2.45, 3.25);
    batcher.addGeometry('woodPlank', unitBox, bnX, baseY + 0.44, bnZ, angle, 1.35, 0.1, 0.55);
    batcher.addGeometry('woodSlat', unitBox, bnX, baseY + 0.22, bnZ, angle, 1.2, 0.42, 0.46);
    const [cfX, cfZ] = toW(-3.2, 3.05);
    batcher.addGeometry('metalDark', unitBox, cfX, baseY + 0.45, cfZ, angle + 0.2, 0.55, 0.85, 0.08);

    const potLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.82 });
    const potPinkMat = new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.72 });
    disposableMats.push(potLeafMat, potPinkMat);

    for (const [lx, lz, hasPink, sc] of [
      [-3.55, 3.35, false, 0.52],
      [-2.95, 3.65, true, 0.44],
      [1.55, 3.15, false, 0.45],
      [3.45, 3.05, true, 0.42],
      // Second-floor balcony bougainvillea flower pots!
      [-2.65, 2.75, true, 0.62],
      [-1.85, 2.75, true, 0.56],
      [-1.05, 2.75, true, 0.48],
    ] as const) {
      const [fx, fz] = toW(lx, lz);
      const fy = lz === 2.75 && lx < 0 ? baseY + 4.35 : baseY;
      batcher.addGeometry('rustOrange', unitCyl, fx, fy + 0.2, fz, 0, 0.42, 0.4, 0.42);
      const leafMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), potLeafMat);
      leafMesh.position.set(fx, fy + 0.52, fz);
      scene.add(leafMesh);
      disposableGeos.push(leafMesh.geometry);
      if (hasPink) {
        const pinkMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(sc * 0.78, 1), potPinkMat);
        pinkMesh.position.set(fx + 0.08, fy + 0.68, fz + 0.08);
        scene.add(pinkMesh);
        disposableGeos.push(pinkMesh.geometry);
      }
    }

    // Lush overhanging tree framing upper-left corner of the Ramen Shop
    const [trX, trZ] = toW(-4.4, 1.4);
    batcher.addGeometry('woodSlat', unitCyl, trX, baseY + 3.5, trZ, 0, 0.42, 7.0, 0.42);
    for (const [cx, cy, cz, rad] of [
      [-3.6, baseY + 8.6, 2.2, 2.8],
      [-1.8, baseY + 9.4, 2.8, 2.2],
      [3.8, baseY + 4.8, 1.2, 2.1],
    ] as const) {
      const [bx, bz] = toW(cx, cz);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), potLeafMat);
      canopy.position.set(bx, cy, bz);
      canopy.scale.set(1.25, 0.9, 1.2);
      scene.add(canopy);
      disposableGeos.push(canopy.geometry);
    }

    // 7. Stone Pillar + White Painted Coastal Guardrail Fence overlooking Bay & Enomura Island!
    const [pilX, pilZ] = toW(4.25, 3.05);
    batcher.addGeometry('concreteWall', unitBox, pilX, baseY + 0.75, pilZ, angle, 0.85, 1.5, 0.85);
    const pilBloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), potPinkMat);
    pilBloom.position.set(pilX, baseY + 1.65, pilZ);
    scene.add(pilBloom);
    disposableGeos.push(pilBloom.geometry);

    for (let i = 0; i <= 6; i++) {
      const rx = 4.65 + i * 2.2;
      const rz = 3.05 + i * 0.32;
      const [gx, gz] = toW(rx, rz);
      batcher.addGeometry('trimWhite', unitCyl, gx, baseY + 0.55, gz, 0, 0.1, 1.1, 0.1);
      if (i < 6) {
        const [nx, nz] = toW(rx + 2.2, rz + 0.32);
        const segAng = Math.atan2(nx - gx, nz - gz);
        const segL = Math.hypot(nx - gx, nz - gz);
        batcher.addGeometry('trimWhite', unitBox, (gx + nx) * 0.5, baseY + 0.98, (gz + nz) * 0.5, segAng, 0.08, 0.08, segL);
        batcher.addGeometry('trimWhite', unitBox, (gx + nx) * 0.5, baseY + 0.52, (gz + nz) * 0.5, segAng, 0.06, 0.06, segL);
      }
    }
  }
  addRamenShopCorner();

  // A6. Shiozaki Coastal University (汐崎海岸大学 — Grand Multi-Floor Campus with Partitioned Classrooms,
  //     Principal & Staff Offices, Girls/Boys Washrooms, Assembly Hall, Skybridge & Sea-Green Rooftop!)
  function addShiozakiUniversity() {
    const baseY = 11.5;

    // 1. Campus Stone Terrace Plaza, Enclosed Perimeter Wall/Fence, Monumental Grand Gates & Entrance Avenue
    batcher.addGeometry('alleyStone', unitBox, 668, baseY + 0.04, 219, 0, 154, 0.1, 169);

    // Paved Grand Entrance Avenue leading smoothly from University Gate Ave through Main Gate straight to Lobby Portico
    batcher.addGeometry('stoneWall', unitBox, 670, baseY + 0.06, 284, 0, 14.5, 0.14, 48.0);
    batcher.addGeometry('trimWhite', unitBox, 662.6, baseY + 0.12, 284, 0, 0.35, 0.18, 48.0);
    batcher.addGeometry('trimWhite', unitBox, 677.4, baseY + 0.12, 284, 0, 0.35, 0.18, 48.0);
    collision.addBox({
      cx: 670,
      cz: 284,
      halfW: 7.25,
      halfD: 24.0,
      cosA: 1,
      sinA: 0,
      minY: baseY - 0.5,
      maxY: baseY + 0.14,
      surface: 'Street',
      noHorizontalBlock: true,
    });

    // Enclosed Campus Perimeter Brick/Concrete Retaining Wall + Chain-Link Fence (4 sides around X∈[590..746], Z∈[134.5..304.2])
    const addCampusFenceSegment = (cx: number, cz: number, length: number, alongZ: boolean) => {
      const yaw = alongZ ? Math.PI * 0.5 : 0;
      const hw = alongZ ? 0.6 : length * 0.5;
      const hd = alongZ ? length * 0.5 : 0.6;
      batcher.addGeometry('concreteWall', unitBox, cx, baseY - 2.4, cz, yaw, length, 5.2, 1.2);
      batcher.addGeometry('schoolCream', unitBox, cx, baseY + 0.85, cz, yaw, length, 1.35, 0.9);
      batcher.addGeometry('trimWhite', unitBox, cx, baseY + 1.56, cz, yaw, length, 0.16, 1.05);
      batcher.addGeometry('chainLink', unitPlane, cx, baseY + 2.35, cz, yaw, length, 1.45, 1);
      for (let p = -length * 0.5 + 2; p <= length * 0.5 - 2; p += 5.5) {
        const px = alongZ ? cx : cx + p;
        const pz = alongZ ? cz + p : cz;
        batcher.addGeometry('stainless', unitCyl, px, baseY + 2.35, pz, 0, 0.08, 1.55, 0.08);
      }
      collision.addBox({ cx, cz, halfW: hw, halfD: hd, cosA: 1, sinA: 0, minY: baseY - 5.0, maxY: baseY + 3.0, surface: 'Retaining Wall' });
    };
    // South Perimeter Wall (leaving open Grand Main Gate gap X∈[654.4..685.6])
    addCampusFenceSegment(622.2, 304.2, 64.4, false);
    addCampusFenceSegment(715.8, 304.2, 60.4, false);
    // North Perimeter Wall (behind Running Track & Sports Pitch)
    addCampusFenceSegment(668.0, 134.5, 156.0, false);
    // East Perimeter Wall
    addCampusFenceSegment(745.5, 219.35, 169.7, true);
    // West Perimeter Wall (leaving open West Gate gap Z∈[218..230])
    addCampusFenceSegment(590.5, 176.25, 83.5, true);
    addCampusFenceSegment(590.5, 267.1, 74.2, true);

    // MONUMENTAL GRAND MAIN GATE ARCHWAY ("正門" — X=670, Z=300.5, spanning 31.2m wide x 11.4m high!)
    // Inner monumental stone-and-cream main piers (leave clear 13.8m center roadway!)
    for (const gx of [661.8, 678.2]) {
      batcher.addGeometry('stoneWall', unitBox, gx, baseY + 4.1, 300.5, 0, 2.6, 8.2, 2.6);
      batcher.addGeometry('schoolCream', unitBox, gx, baseY + 4.2, 300.5, 0, 2.72, 6.2, 1.8);
      batcher.addGeometry('trimWhite', unitBox, gx, baseY + 8.32, 300.5, 0, 2.95, 0.34, 2.95);
      batcher.addGeometry('lampGlow', unitBox, gx, baseY + 8.75, 300.5, 0, 0.72, 0.52, 0.72);
      collision.addBox({ cx: gx, cz: 300.5, halfW: 1.35, halfD: 1.35, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + 8.5, surface: 'Retaining Wall' });
    }
    // Outer flank piers creating dedicated pedestrian side portals (X=655.4 & 684.6)
    for (const fx of [655.4, 684.6]) {
      batcher.addGeometry('stoneWall', unitBox, fx, baseY + 3.1, 300.5, 0, 2.0, 6.2, 2.2);
      batcher.addGeometry('trimWhite', unitBox, fx, baseY + 6.32, 300.5, 0, 2.3, 0.28, 2.5);
      batcher.addGeometry('lampGlow', unitBox, fx, baseY + 6.68, 300.5, 0, 0.52, 0.42, 0.52);
      collision.addBox({ cx: fx, cz: 300.5, halfW: 1.05, halfD: 1.1, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + 6.45, surface: 'Retaining Wall' });
    }
    // Overhead Grand Gate Arch Bridge + Teal Gabled Canopy + Gold Emblem Crest
    batcher.addGeometry('schoolCream', unitBox, 670, baseY + 9.45, 300.5, 0, 31.6, 2.1, 2.4);
    batcher.addGeometry('trimWhite', unitBox, 670, baseY + 8.32, 300.5, 0, 32.0, 0.28, 2.7);
    batcher.addGeometry('trimWhite', unitBox, 670, baseY + 10.58, 300.5, 0, 32.2, 0.3, 2.8);
    batcher.addGeometry('roofTeal', unitGable, 670, baseY + 10.7, 300.5, Math.PI * 0.5, 3.2, 1.35, 32.4);
    batcher.addGeometry('warningYellow', unitCyl, 670, baseY + 11.4, 301.85, 0, 1.05, 0.16, 1.05, Math.PI * 0.5);
    collision.addBox({ cx: 670, cz: 300.5, halfW: 15.8, halfD: 1.3, cosA: 1, sinA: 0, minY: baseY + 8.2, maxY: baseY + 11.8, surface: 'Rooftop' });

    // Double-sided Illuminated Grand Gate Banner (16.0m x 3.4m) + Main Building Portico Signboard
    const gateSignMat = new THREE.MeshStandardMaterial({ map: textures.uniSign, roughness: 0.36, metalness: 0.16 });
    disposableMats.push(gateSignMat);
    const grandBannerGeo = new THREE.PlaneGeometry(16.0, 3.4);
    const gateSignGeo = new THREE.PlaneGeometry(5.6, 1.4);
    disposableGeos.push(grandBannerGeo, gateSignGeo);
    for (const [bz, bRotY] of [
      [301.82, 0],
      [299.18, Math.PI],
    ] as const) {
      const bannerMesh = new THREE.Mesh(grandBannerGeo, gateSignMat);
      bannerMesh.position.set(670, baseY + 9.5, bz);
      bannerMesh.rotation.y = bRotY;
      scene.add(bannerMesh);
    }

    // Security Gatehouse ("守衛室") & Barrier Arm just inside South Main Gate (X=660.2, Z=296.0)
    batcher.addGeometry('schoolCream', unitBox, 660.2, baseY + 1.55, 296.0, 0, 4.2, 3.1, 3.6);
    batcher.addGeometry('roofTeal', unitBox, 660.2, baseY + 3.28, 296.0, 0, 4.9, 0.32, 4.3);
    batcher.addGeometry('window', unitBox, 660.2, baseY + 1.75, 296.0, 0, 4.28, 1.3, 2.4);
    batcher.addGeometry('window', unitBox, 660.2, baseY + 1.75, 297.84, 0, 2.8, 1.3, 0.1);
    batcher.addGeometry('warningYellow', unitBox, 665.2, baseY + 2.45, 296.0, 0, 0.16, 4.6, 0.16, 0, -0.95);
    collision.addBox({ cx: 660.2, cz: 296.0, halfW: 2.1, halfD: 1.8, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + 3.45, surface: 'Retaining Wall' });

    // Twin 12.5m Stainless Campus Flagpoles flanking the Entrance Avenue
    for (const fpx of [660.5, 679.5]) {
      batcher.addGeometry('stoneWall', unitBox, fpx, baseY + 0.4, 292.5, 0, 1.3, 0.8, 1.3);
      batcher.addGeometry('stainless', unitCyl, fpx, baseY + 6.4, 292.5, 0, 0.18, 12.2, 0.18);
      batcher.addGeometry('shrineRed', unitBox, fpx + 1.1, baseY + 11.4, 292.5, 0, 2.1, 1.35, 0.08);
    }

    // Secondary University West Gate Archway ("西門" — X=590.5, Z=224 opening onto University West Parkway!)
    for (const wz of [217.5, 230.5]) {
      batcher.addGeometry('stoneWall', unitBox, 590.5, baseY + 3.1, wz, 0, 2.2, 6.2, 2.2);
      batcher.addGeometry('trimWhite', unitBox, 590.5, baseY + 6.32, wz, 0, 2.5, 0.28, 2.5);
      batcher.addGeometry('lampGlow', unitBox, 590.5, baseY + 6.68, wz, 0, 0.52, 0.42, 0.52);
      collision.addBox({ cx: 590.5, cz: wz, halfW: 1.15, halfD: 1.15, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + 6.45, surface: 'Retaining Wall' });
    }
    batcher.addGeometry('schoolCream', unitBox, 590.5, baseY + 7.25, 224.0, 0, 2.0, 1.75, 15.2);
    batcher.addGeometry('roofTeal', unitGable, 590.5, baseY + 8.15, 224.0, 0, 2.8, 1.05, 15.8);
    // Paved West Gate Walkway linking West Parkway into Campus Courtyard
    batcher.addGeometry('stoneWall', unitBox, 599.0, baseY + 0.06, 224.0, 0, 18.0, 0.14, 10.6);
    const westBannerGeo = new THREE.PlaneGeometry(9.6, 2.1);
    disposableGeos.push(westBannerGeo);
    for (const [wx, wRotY] of [
      [589.45, -Math.PI * 0.5],
      [591.55, Math.PI * 0.5],
    ] as const) {
      const wBanner = new THREE.Mesh(westBannerGeo, gateSignMat);
      wBanner.position.set(wx, baseY + 7.25, 224.0);
      wBanner.rotation.y = wRotY;
      scene.add(wBanner);
    }

    // Clock Tower Monument & Covered Bike Parking Shed ("駐輪場") framing South Entrance Plaza
    batcher.addGeometry('stoneWall', unitBox, 690, baseY + 4.8, 282, 0, 1.9, 9.6, 1.9);
    batcher.addGeometry('trimWhite', unitBox, 690, baseY + 9.8, 282, 0, 2.15, 0.42, 2.15);
    batcher.addGeometry('lampGlow', unitCyl, 690, baseY + 8.5, 282.96, 0, 1.2, 0.1, 1.2, Math.PI / 2);
    collision.addBox({ cx: 690, cz: 282, halfW: 1.0, halfD: 1.0, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + 10.0, surface: 'Retaining Wall' });

    batcher.addGeometry('roofTeal', unitBox, 646, baseY + 2.55, 282, 0, 13.5, 0.14, 3.8, -0.14);
    for (const bx of [640, 646, 652]) {
      batcher.addGeometry('metalDark', unitCyl, bx, baseY + 1.25, 282, 0, 0.12, 2.5, 0.12);
    }
    for (let r = 0; r < 8; r++) {
      batcher.addGeometry('stainless', unitBox, 640.8 + r * 1.45, baseY + 0.32, 282, 0, 0.08, 0.62, 1.8);
    }

    // Central Courtyard Planter, Sakura Avenue & Campus Benches (X∈[635..708], Z∈[196..292])
    batcher.addGeometry('stoneWall', unitBox, 670, baseY + 0.36, 220, 0, 9.6, 0.72, 9.6);
    batcher.addGeometry('turfGreen', unitBox, 670, baseY + 0.74, 220, 0, 8.4, 0.12, 8.4);
    const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xf7b2cb, roughness: 0.8 });
    const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x357a3c, roughness: 0.82 });
    disposableMats.push(sakuraMat, leafGreenMat);

    for (const [tx, tz, isSakura] of [
      [670, 220, true],
      [652, 232, true],
      [688, 232, false],
      [652, 206, false],
      [688, 206, true],
      [658, 268, true],
      [682, 268, true],
      [658, 279, false],
      [682, 279, true],
      [658, 290, true],
      [682, 290, false],
    ] as const) {
      const trunkY = tx === 670 && tz === 220 ? baseY + 0.78 : baseY;
      batcher.addGeometry('woodSlat', unitCyl, tx, trunkY + 2.0, tz, 0, 0.42, 4.0, 0.42);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), isSakura ? sakuraMat : leafGreenMat);
      canopy.position.set(tx, trunkY + 4.7, tz);
      canopy.scale.set(1.25, 0.82, 1.25);
      canopy.castShadow = !isSoftwareGl;
      scene.add(canopy);
      disposableGeos.push(canopy.geometry);
    }
    for (const lz of [272, 284, 294]) {
      for (const lx of [661.5, 678.5]) {
        batcher.addGeometry('metalDark', unitCyl, lx, baseY + 2.2, lz, 0, 0.12, 4.4, 0.12);
        batcher.addGeometry('lampGlow', unitBox, lx, baseY + 4.5, lz, 0, 0.42, 0.36, 0.42);
      }
    }
    for (const bx of [661, 679]) {
      batcher.addGeometry('woodPlank', unitBox, bx, baseY + 0.46, 220, Math.PI / 2, 2.2, 0.1, 0.65);
      batcher.addGeometry('metalDark', unitBox, bx, baseY + 0.24, 220, Math.PI / 2, 1.9, 0.42, 0.55);
    }

    // Shared Room Nameplate Plaque Helper (clean Japanese + English room sign above hallway doors!)
    const plaqueGeo = new THREE.PlaneGeometry(1.85, 0.46);
    disposableGeos.push(plaqueGeo);
    const addRoomPlaque = (
      x: number,
      y: number,
      z: number,
      rotY: number,
      jpText: string,
      enText: string,
      bgHex = '#1e3a5f',
      accentHex = '#93c5fd',
    ) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, 250, 58);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 21px "Noto Sans JP", sans-serif';
      ctx.fillText(jpText, 128, 28);
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 15px "Inter", sans-serif';
      ctx.fillText(enText, 128, 50);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposableTexs.push(tex);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.08 });
      disposableMats.push(mat);
      const mesh = new THREE.Mesh(plaqueGeo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      scene.add(mesh);
    };

    // ------------------------------------------------------------------------
    // 2. Main 3-Story Academic Building (本館 — X∈[631, 709], Z∈[241, 259], 78m × 18m)
    //    - North Hallway Corridor Z∈[241.3, 245.5] | Rooms Bay Z∈[245.5, 258.8]
    //    - 1F: Principal's Office, Staff Room, Grand Lobby, Girls WC, Boys WC, 1-A
    //    - 2F: Classrooms 2-A (Hero), 2-B, 2-C, 2F Girls WC, 2F Boys WC + Skybridge
    //    - 3F: Classrooms 3-A, 3-B, Science/PC Lab, Music & Art Room
    // ------------------------------------------------------------------------
    const bx0 = 631;
    const bx1 = 709;
    const bw = bx1 - bx0; // 78m
    const bz0 = 241;
    const bz1 = 259;
    const bd = bz1 - bz0; // 18m
    const floorH = 4.0;
    const wt = 0.28;
    const corridorZ = 245.5;
    const roofY = baseY + 3 * floorH; // 23.5m

    // Grand South Entrance Portico & Signboard over Lobby (X=670, Z=259)
    const mainFacadeSign = new THREE.Mesh(gateSignGeo, gateSignMat);
    mainFacadeSign.position.set(670, baseY + 3.85, 261.9);
    scene.add(mainFacadeSign);
    batcher.addGeometry('schoolCream', unitBox, 670, baseY + 3.55, 260.4, 0, 11.4, 0.36, 3.0);
    batcher.addGeometry('concreteWall', unitBox, 664.8, baseY + 1.78, 261.4, 0, 0.5, 3.55, 0.5);
    batcher.addGeometry('concreteWall', unitBox, 675.2, baseY + 1.78, 261.4, 0, 0.5, 3.55, 0.5);
    batcher.addGeometry('stoneWall', unitBox, 670, baseY + 0.14, 260.5, 0, 10.6, 0.28, 3.2);
    collision.addBox({ cx: 670, cz: 260.4, halfW: 5.7, halfD: 1.5, cosA: 1, sinA: 0, minY: baseY + 3.35, maxY: baseY + 3.75, surface: 'Balcony', noHorizontalBlock: true });

    // Multi-bay exterior school window wall (solid sill + header + mullions + transparent ocean glass!)
    const addSchoolWindowWall = (
      xStart: number,
      xEnd: number,
      zWall: number,
      fy: number,
      bays: number,
      isInnerOceanRoom: boolean,
    ) => {
      const span = xEnd - xStart;
      const midX = (xStart + xEnd) * 0.5;
      batcher.addGeometry('schoolCream', unitBox, midX, fy + 0.52, zWall, 0, span, 1.04, wt);
      batcher.addGeometry('schoolCream', unitBox, midX, fy + floorH - 0.35, zWall, 0, span, 0.7, wt);
      collision.addBox({ cx: midX, cz: zWall, halfW: span * 0.5, halfD: 0.2, cosA: 1, sinA: 0, minY: fy, maxY: fy + 1.08, surface: 'Retaining Wall' });
      collision.addBox({ cx: midX, cz: zWall, halfW: span * 0.5, halfD: 0.2, cosA: 1, sinA: 0, minY: fy + floorH - 0.7, maxY: fy + floorH, surface: 'Retaining Wall' });

      const bayW = span / bays;
      for (let b = 0; b <= bays; b++) {
        const px = xStart + b * bayW;
        batcher.addGeometry('schoolCream', unitBox, px, fy + floorH * 0.5, zWall, 0, 0.36, floorH, wt + 0.04);
        if (b < bays) {
          const bx = px + bayW * 0.5;
          batcher.addGeometry('trimWhite', unitBox, bx, fy + 2.55, zWall, 0, bayW - 0.3, 0.08, 0.14);
          batcher.addGeometry('trimWhite', unitBox, bx, fy + 1.8, zWall, 0, 0.06, 1.5, 0.12);
          batcher.addGeometry(
            isInnerOceanRoom ? 'classroomGlass' : 'window',
            unitBox,
            bx,
            fy + 2.15,
            zWall,
            0,
            bayW - 0.38,
            2.2,
            0.06,
          );
        }
      }
    };

    // Solid room divider wall running along Z (between X-adjacent rooms)
    const addRoomDividerX = (x: number, fy: number, matKey: string, z0 = corridorZ, z1 = bz1 - wt) => {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      batcher.addGeometry(matKey, unitBox, x, fy + floorH * 0.5, cz, 0, 0.22, floorH - 0.16, len);
      collision.addBox({ cx: x, cz, halfW: 0.16, halfD: len * 0.5, cosA: 1, sinA: 0, minY: fy, maxY: fy + floorH, surface: 'Retaining Wall' });
    };

    // North corridor room wall at Z = corridorZ with open sliding hallway doors + transom windows + optional plaque!
    const addCorridorDoorWall = (
      x0: number,
      x1: number,
      fy: number,
      matKey: string,
      doorWidth = 2.4,
      jpLabel?: string,
      enLabel?: string,
      plaqueBg = '#1e3a5f',
      plaqueAccent = '#93c5fd',
      doorCount: 1 | 2 = 1,
    ) => {
      const span = x1 - x0;
      const doorCenters =
        doorCount === 2 && span >= 12
          ? [x0 + 2.8, x1 - 2.8]
          : [(x0 + x1) * 0.5];

      // Build alternating wall segments and open doorway portals
      let cursor = x0;
      for (const dcx of doorCenters) {
        const dl = dcx - doorWidth * 0.5;
        const dr = dcx + doorWidth * 0.5;
        if (dl > cursor + 0.15) {
          const segW = dl - cursor;
          const segCx = (cursor + dl) * 0.5;
          batcher.addGeometry(matKey, unitBox, segCx, fy + floorH * 0.5, corridorZ, 0, segW, floorH - 0.16, 0.22);
          collision.addBox({ cx: segCx, cz: corridorZ, halfW: segW * 0.5, halfD: 0.15, cosA: 1, sinA: 0, minY: fy, maxY: fy + floorH, surface: 'Retaining Wall' });
        }
        // Doorway header + glass transom + slid-open light-blue classroom doors
        batcher.addGeometry(matKey, unitBox, dcx, fy + 3.45, corridorZ, 0, doorWidth + 0.12, 0.9, 0.24);
        batcher.addGeometry('trimWhite', unitBox, dcx, fy + 2.52, corridorZ, 0, doorWidth + 0.12, 0.1, 0.26);
        batcher.addGeometry('classroomGlass', unitBox, dcx, fy + 2.82, corridorZ, 0, doorWidth - 0.15, 0.52, 0.08);
        const leafW = Math.min(0.95, doorWidth * 0.36);
        batcher.addGeometry('doorLightBlue', unitBox, dcx - doorWidth * 0.5 - leafW * 0.38, fy + 1.24, corridorZ + 0.15, 0, leafW, 2.42, 0.08);
        batcher.addGeometry('window', unitBox, dcx - doorWidth * 0.5 - leafW * 0.38, fy + 1.72, corridorZ + 0.16, 0, leafW * 0.62, 0.72, 0.1);
        cursor = dr;
      }
      if (x1 > cursor + 0.15) {
        const segW = x1 - cursor;
        const segCx = (cursor + x1) * 0.5;
        batcher.addGeometry(matKey, unitBox, segCx, fy + floorH * 0.5, corridorZ, 0, segW, floorH - 0.16, 0.22);
        collision.addBox({ cx: segCx, cz: corridorZ, halfW: segW * 0.5, halfD: 0.15, cosA: 1, sinA: 0, minY: fy, maxY: fy + floorH, surface: 'Retaining Wall' });
      }
      if (jpLabel && enLabel) {
        addRoomPlaque(doorCenters[0], fy + 2.85, corridorZ - 0.15, Math.PI, jpLabel, enLabel, plaqueBg, plaqueAccent);
      }
    };

    // Helper: Full Furnished Japanese Classroom (Chalkboard, Podium, Cupboards + CRT TV, Cork Boards,
    //         Clock, PA Speaker, Student Lockers, Student Benches & Chairs, Curtains & Fluorescent Tubes!)
    const buildFurnishedClassroom = (
      x0: number,
      x1: number,
      fy: number,
      jpLabel: string,
      enLabel: string,
      isTwoDoors = true,
      facingSide: 'west' | 'east' = 'west',
      hasSunbeams = false,
      zStart = corridorZ,
      zEnd = bz1 - wt,
    ) => {
      const span = x1 - x0;
      const roomMidZ = (zStart + zEnd) * 0.5;
      if (zStart === corridorZ) {
        addCorridorDoorWall(x0, x1, fy, 'classroomBlue', 2.4, jpLabel, enLabel, '#1e3a5f', '#93c5fd', isTwoDoors ? 2 : 1);
      }

      const frontX = facingSide === 'west' ? x0 + 0.16 : x1 - 0.16;
      const backX = facingSide === 'west' ? x1 - 0.16 : x0 + 0.16;
      const dir = facingSide === 'west' ? 1 : -1; // +1 means chalkboard faces East (+X)
      const cbRotY = facingSide === 'west' ? Math.PI / 2 : -Math.PI / 2;
      const lockRotY = -cbRotY;

      // 1. Green Chalkboard (`chalkboard`), Left/Right Cork Bulletin Boards, Analog Clock & PA Speaker
      const cbW = Math.min(4.8, (zEnd - zStart) * 0.42);
      batcher.addGeometry('chalkboard', unitPlane, frontX + dir * 0.02, fy + 1.92, roomMidZ, cbRotY, cbW, 1.58, 1);
      batcher.addGeometry('trimWhite', unitBox, frontX + dir * 0.06, fy + 1.11, roomMidZ, 0, 0.14, 0.08, cbW + 0.1);
      if (zEnd - zStart > 10.5) {
        batcher.addGeometry('corkBoard', unitPlane, frontX + dir * 0.02, fy + 1.94, roomMidZ + cbW * 0.5 + 1.05, cbRotY, 1.5, 1.25, 1);
        batcher.addGeometry('corkBoard', unitPlane, frontX + dir * 0.02, fy + 1.94, roomMidZ - cbW * 0.5 - 1.05, cbRotY, 1.5, 1.25, 1);
      }
      batcher.addGeometry('trimWhite', unitCyl, frontX + dir * 0.04, fy + 3.16, roomMidZ - 1.05, 0, 0.56, 0.08, 0.56, 0, Math.PI / 2);
      batcher.addGeometry('woodPlank', unitBox, frontX + dir * 0.04, fy + 3.16, roomMidZ + 1.05, 0, 0.1, 0.44, 0.56);

      // 2. Teacher Podium/Lectern
      batcher.addGeometry('woodPlank', unitBox, frontX + dir * 1.15, fy + 0.54, roomMidZ, 0, 0.72, 1.08, 1.15);
      collision.addBox({ cx: frontX + dir * 1.15, cz: roomMidZ, halfW: 0.38, halfD: 0.6, cosA: 1, sinA: 0, minY: fy, maxY: fy + 1.08, surface: 'Rooftop' });

      // 3. Front-Corner Wooden Bookcase Cupboard + Retro Grey CRT TV
      const cupZ = zEnd - 1.25;
      batcher.addGeometry('woodPlank', unitBox, frontX + dir * 0.55, fy + 0.78, cupZ, 0, 0.68, 1.56, 1.55);
      batcher.addGeometry('metalDark', unitBox, frontX + dir * 0.55, fy + 1.88, cupZ, 0, 0.62, 0.64, 0.76);
      batcher.addGeometry('tvScreen', unitBox, frontX + dir * 0.86, fy + 1.88, cupZ, 0, 0.04, 0.48, 0.6);

      // 4. Back-Wall Student Cubby Lockers (`studentLockers`)
      const lockLen = Math.min(5.6, (zEnd - zStart) * 0.46);
      batcher.addGeometry('concreteWall', unitBox, backX - dir * 0.26, fy + 0.88, roomMidZ, 0, 0.48, 1.72, lockLen + 0.1);
      batcher.addGeometry('studentLockers', unitPlane, backX - dir * 0.51, fy + 0.9, roomMidZ, lockRotY, lockLen, 1.66, 1);

      // 5. Blue Pulled-Back Window Curtains along ocean/outer window wall
      const cols = span >= 13.5 ? 4 : span >= 10.5 ? 3 : 2;
      const colStep = (span - 4.4) / Math.max(1, cols);
      for (let c = 0; c <= cols; c++) {
        const czX = x0 + 1.4 + c * ((span - 2.8) / Math.max(1, cols));
        batcher.addGeometry('classroomCurtain', unitBox, czX, fy + 2.12, zEnd - 0.16, 0, 0.46, 2.08, 0.14);
      }

      // 6. Grid of Student Wooden Desks & Chairs + Hanging Bags
      const rows = zEnd - zStart >= 11 ? 4 : 3;
      const rowStep = (zEnd - zStart - 3.6) / Math.max(1, rows - 1);
      for (let col = 0; col < cols; col++) {
        const dx = facingSide === 'west' ? x0 + 3.2 + col * colStep : x1 - 3.2 - col * colStep;
        for (let row = 0; row < rows; row++) {
          const dz = zStart + 1.9 + row * rowStep;
          batcher.addGeometry('woodPlank', unitBox, dx, fy + 0.74, dz, 0, 0.66, 0.06, 0.95);
          batcher.addGeometry('metalDark', unitBox, dx - 0.26, fy + 0.37, dz - 0.38, 0, 0.05, 0.72, 0.05);
          batcher.addGeometry('metalDark', unitBox, dx - 0.26, fy + 0.37, dz + 0.38, 0, 0.05, 0.72, 0.05);
          batcher.addGeometry('metalDark', unitBox, dx + 0.26, fy + 0.37, dz - 0.38, 0, 0.05, 0.72, 0.05);
          batcher.addGeometry('metalDark', unitBox, dx + 0.26, fy + 0.37, dz + 0.38, 0, 0.05, 0.72, 0.05);

          const chairX = dx + dir * 0.56;
          batcher.addGeometry('chairOrange', unitBox, chairX, fy + 0.44, dz, 0, 0.44, 0.06, 0.48);
          batcher.addGeometry('chairOrange', unitBox, chairX + dir * 0.2, fy + 0.72, dz, 0, 0.06, 0.34, 0.48);
          batcher.addGeometry('metalDark', unitBox, chairX, fy + 0.22, dz - 0.18, 0, 0.04, 0.44, 0.04);
          batcher.addGeometry('metalDark', unitBox, chairX, fy + 0.22, dz + 0.18, 0, 0.04, 0.44, 0.04);
          if ((col + row) % 3 === 0) {
            batcher.addGeometry('roofBlue', unitBox, dx + dir * 0.15, fy + 0.46, dz + 0.52, 0, 0.28, 0.38, 0.12);
          }
        }
      }

      // 7. Ceiling Fluorescent Tubes (+ Warm Sunbeams on Hero Classroom 2-A)
      for (const lx of [x0 + span * 0.3, x0 + span * 0.7]) {
        for (const lz of [zStart + (zEnd - zStart) * 0.28, zStart + (zEnd - zStart) * 0.72]) {
          batcher.addGeometry('fluorescentTube', unitBox, lx, fy + floorH - 0.18, lz, 0, 2.2, 0.08, 0.22);
        }
      }
      if (hasSunbeams) {
        for (const sx of [x0 + 4.5, x0 + 9.8]) {
          batcher.addGeometry('sunbeamShaft', unitBox, sx, fy + 1.65, zEnd - 3.6, 0, 2.6, 2.9, 4.8, -0.45);
        }
      }
    };

    // Helper: Full Detailed Girls' or Boys' Washroom (Privacy Baffle, Vanity Sinks, Mirrors, Toilets & Boys Urinals!)
    const buildWashroom = (
      x0: number,
      x1: number,
      fy: number,
      gender: 'girls' | 'boys',
      floorTag = '',
    ) => {
      const span = x1 - x0;
      const isGirls = gender === 'girls';
      const accentKey = isGirls ? 'laundryCoral' : 'doorLightBlue';
      const plaqueBg = isGirls ? '#831843' : '#1e3a8a';
      const plaqueAccent = isGirls ? '#fbcfe8' : '#bfdbfe';
      const jpText = `${floorTag}${isGirls ? '女子トイレ' : '男子トイレ'}`.trim();
      const enText = `${floorTag ? `${floorTag} ` : ''}${isGirls ? 'GIRLS WC' : 'BOYS WC'}`;

      addCorridorDoorWall(x0, x1, fy, 'schoolCream', 1.8, jpText, enText, plaqueBg, plaqueAccent, 1);

      // Clean tile floor pad & privacy entry baffle screen just inside door
      batcher.addGeometry('counterStone', unitBox, (x0 + x1) * 0.5, fy + 0.11, 252.0, 0, span - 0.3, 0.06, 12.8);
      batcher.addGeometry(accentKey, unitBox, (x0 + x1) * 0.5, fy + 0.65, bz1 - 0.34, 0, span - 0.4, 1.25, 0.08);
      batcher.addGeometry(accentKey, unitBox, x0 + 1.8, fy + 1.15, 247.3, 0, 2.2, 2.2, 0.18);
      collision.addBox({ cx: x0 + 1.8, cz: 247.3, halfW: 1.1, halfD: 0.12, cosA: 1, sinA: 0, minY: fy, maxY: fy + 2.2, surface: 'Retaining Wall' });

      // Vanity Sink Counter + Long Mirror + Washbasins + Stainless Faucets along West Wall
      const sinkX = x0 + 0.48;
      batcher.addGeometry('counterStone', unitBox, sinkX, fy + 0.46, 252.2, 0, 0.68, 0.88, 5.2);
      batcher.addGeometry('window', unitBox, x0 + 0.18, fy + 1.65, 252.2, 0, 0.06, 1.15, 4.9);
      for (let s = 0; s < 3; s++) {
        const sz = 250.3 + s * 1.85;
        batcher.addGeometry('trimWhite', unitBox, sinkX + 0.04, fy + 0.92, sz, 0, 0.46, 0.08, 0.68);
        batcher.addGeometry('stainless', unitCyl, sinkX - 0.18, fy + 1.04, sz, 0, 0.06, 0.2, 0.06);
      }

      // Private Toilet Stalls along East Wall
      const stallCount = isGirls ? 4 : 2;
      const stallBaseZ = isGirls ? 248.4 : 252.8;
      const stallStep = 2.35;
      for (let st = 0; st < stallCount; st++) {
        const sz = stallBaseZ + st * stallStep;
        batcher.addGeometry(accentKey, unitBox, x1 - 1.15, fy + 1.1, sz - 1.1, 0, 1.9, 2.1, 0.08);
        if (st === stallCount - 1) {
          batcher.addGeometry(accentKey, unitBox, x1 - 1.15, fy + 1.1, sz + 1.1, 0, 1.9, 2.1, 0.08);
        }
        // Stall door (slightly ajar so you can see inside!)
        batcher.addGeometry(accentKey, unitBox, x1 - 2.05, fy + 1.1, sz - 0.15, 0.42, 0.08, 2.05, 1.1);
        // Ceramic Toilet Tank + Bowl
        batcher.addGeometry('trimWhite', unitBox, x1 - 0.42, fy + 0.62, sz, 0, 0.36, 0.92, 0.48);
        batcher.addGeometry('trimWhite', unitCyl, x1 - 0.78, fy + 0.32, sz, 0, 0.44, 0.42, 0.48);
      }

      // Boys' Washroom Porcelain Urinals + Stainless Flush Pipes + Modesty Dividers
      if (!isGirls) {
        for (let u = 0; u < 3; u++) {
          const uz = 247.4 + u * 1.45;
          batcher.addGeometry('trimWhite', unitBox, x1 - 0.34, fy + 0.92, uz, 0, 0.36, 0.82, 0.44);
          batcher.addGeometry('stainless', unitCyl, x1 - 0.24, fy + 1.48, uz, 0, 0.05, 0.34, 0.05);
          if (u < 2) {
            batcher.addGeometry('counterStone', unitBox, x1 - 0.42, fy + 1.05, uz + 0.72, 0, 0.56, 1.15, 0.07);
          }
        }
      }

      // Washroom ceiling lights
      batcher.addGeometry('fluorescentTube', unitBox, (x0 + x1) * 0.5, fy + floorH - 0.18, 252.0, 0, 2.0, 0.08, 0.22);
    };

    // Build all 3 stories of Main Academic Building
    for (let fl = 0; fl < 3; fl++) {
      const fy = baseY + fl * floorH;
      const fTop = fy + floorH;

      // Floor / Ceiling slabs split cleanly around West Stairwell [631.2..639.0] & East Stairwell [701.0..708.8]
      if (fl === 0) {
        batcher.addGeometry('classroomFloor', unitBox, 670, fy + 0.06, 250, 0, bw, 0.12, bd);
      } else {
        batcher.addGeometry(fl === 1 ? 'classroomFloor' : 'concreteWall', unitBox, 670, fy - 0.08, 250, 0, 62.4, 0.16, bd);
        collision.addBox({ cx: 670, cz: 250, halfW: 31.2, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: fy - 0.18, maxY: fy + 0.04, surface: 'Rooftop' });
        for (const sx of [635.1, 704.9]) {
          batcher.addGeometry('concreteWall', unitBox, sx, fy - 0.08, 243.4, 0, 7.8, 0.16, 4.4);
          collision.addBox({ cx: sx, cz: 243.4, halfW: 3.9, halfD: 2.2, cosA: 1, sinA: 0, minY: fy - 0.18, maxY: fy + 0.04, surface: 'Rooftop' });
        }
      }

      // West End Wall & East End Wall (2F East wall has open Skybridge portal at Z∈[241.5..245.5]!)
      batcher.addGeometry('schoolCream', unitBox, bx0 + wt * 0.5, fy + floorH * 0.5, 250, 0, wt, floorH, bd);
      collision.addBox({ cx: bx0 + wt * 0.5, cz: 250, halfW: 0.22, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: fy, maxY: fTop, surface: 'Retaining Wall' });
      if (fl === 1) {
        batcher.addGeometry('schoolCream', unitBox, bx1 - wt * 0.5, fy + floorH * 0.5, 252.25, 0, wt, floorH, 13.5);
        batcher.addGeometry('schoolCream', unitBox, bx1 - wt * 0.5, fy + floorH - 0.45, 243.5, 0, wt, 0.9, 4.2);
        collision.addBox({ cx: bx1 - wt * 0.5, cz: 252.25, halfW: 0.22, halfD: 6.75, cosA: 1, sinA: 0, minY: fy, maxY: fTop, surface: 'Retaining Wall' });
      } else {
        batcher.addGeometry('schoolCream', unitBox, bx1 - wt * 0.5, fy + floorH * 0.5, 250, 0, wt, floorH, bd);
        collision.addBox({ cx: bx1 - wt * 0.5, cz: 250, halfW: 0.22, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: fy, maxY: fTop, surface: 'Retaining Wall' });
      }

      // South Ocean-Facing Wall (1F has central lobby entrance X∈[665.2..674.8]; 2F/3F panoramic ocean windows!)
      if (fl === 0) {
        addSchoolWindowWall(bx0 + 0.3, 665.2, bz1 - wt * 0.5, fy, 6, true);
        addSchoolWindowWall(674.8, bx1 - 0.3, bz1 - wt * 0.5, fy, 6, true);
        batcher.addGeometry('schoolCream', unitBox, 670, fy + floorH - 0.45, bz1 - wt * 0.5, 0, 9.8, 0.9, wt);
      } else {
        addSchoolWindowWall(bx0 + 0.3, bx1 - 0.3, bz1 - wt * 0.5, fy, 15, true);
      }

      // North Courtyard-Facing Corridor Wall (1F has courtyard entrance X∈[666.6..673.4]; 2F/3F hallway windows!)
      if (fl === 0) {
        addSchoolWindowWall(bx0 + 0.3, 666.6, bz0 + wt * 0.5, fy, 6, true);
        addSchoolWindowWall(673.4, bx1 - 0.3, bz0 + wt * 0.5, fy, 6, true);
        batcher.addGeometry('schoolCream', unitBox, 670, fy + floorH - 0.45, bz0 + wt * 0.5, 0, 7.0, 0.9, wt);
      } else {
        addSchoolWindowWall(bx0 + 0.3, bx1 - 0.3, bz0 + wt * 0.5, fy, 15, true);
      }

      // Corridor ceiling fluorescent lights along entire 78m North corridor!
      for (let lx = 636; lx <= 704; lx += 8.5) {
        batcher.addGeometry('fluorescentTube', unitBox, lx, fy + floorH - 0.18, 243.4, 0, 2.2, 0.08, 0.22);
      }

      // Switchback Interior Staircases in BOTH West [631.2..639.0] & East [701.0..708.8] Stairwells!
      for (const isWest of [true, false]) {
        const halfLandX = isWest ? 635.1 : 704.9;
        const f1X = isWest ? 633.3 : 703.1;
        const f2X = isWest ? 636.9 : 706.7;
        const halfY = fy + floorH * 0.5;

        // Mid-floor switchback landing slab (Z∈[255.0..258.7])
        batcher.addGeometry('concreteWall', unitBox, halfLandX, halfY - 0.08, 256.85, 0, 7.4, 0.16, 3.7);
        collision.addBox({ cx: halfLandX, cz: 256.85, halfW: 3.7, halfD: 1.85, cosA: 1, sinA: 0, minY: halfY - 0.18, maxY: halfY + 0.04, surface: 'Rooftop' });

        // Flight 1 (Southbound Z: 245.8 -> 254.8) & Flight 2 (Northbound Z: 254.8 -> 245.8)
        const steps = 10;
        const stepDepth = 9.0 / steps;
        for (let st = 0; st < steps; st++) {
          const sz1 = 245.8 + (st + 0.5) * stepDepth;
          const sy1 = fy + ((st + 1) / steps) * (floorH * 0.5);
          batcher.addGeometry('concreteWall', unitBox, f1X, sy1 - 0.1, sz1, 0, 3.1, 0.2, stepDepth + 0.08);
          collision.addBox({ cx: f1X, cz: sz1, halfW: 1.55, halfD: stepDepth * 0.65, cosA: 1, sinA: 0, minY: fy - 0.1, maxY: sy1, surface: 'Stairs', noHorizontalBlock: true });

          const sz2 = 254.8 - (st + 0.5) * stepDepth;
          const sy2 = halfY + ((st + 1) / steps) * (floorH * 0.5);
          batcher.addGeometry('concreteWall', unitBox, f2X, sy2 - 0.1, sz2, 0, 3.1, 0.2, stepDepth + 0.08);
          collision.addBox({ cx: f2X, cz: sz2, halfW: 1.55, halfD: stepDepth * 0.65, cosA: 1, sinA: 0, minY: halfY - 0.1, maxY: sy2, surface: 'Stairs', noHorizontalBlock: true });
        }
        batcher.addGeometry('metalDark', unitBox, halfLandX, fy + floorH * 0.5, 250.3, 0, 0.12, floorH, 9.2);
      }

      // Stairwell separation walls (open at North corridor Z∈[241.3..245.5] so players freely enter stairs!)
      addRoomDividerX(639.0, fy, 'schoolCream');
      addRoomDividerX(701.0, fy, 'schoolCream');

      // ----------------------------------------------------------------------
      // 1F PARTITIONED ROOMS: Principal's Office, Teachers' Staff Room, Grand Lobby,
      // Girls' Washroom, Boys' Washroom, and Classroom 1-A!
      // ----------------------------------------------------------------------
      if (fl === 0) {
        addRoomDividerX(649.5, fy, 'schoolCream');
        addRoomDividerX(665.0, fy, 'schoolCream');
        addRoomDividerX(675.0, fy, 'schoolCream');
        addRoomDividerX(683.5, fy, 'schoolCream');
        addRoomDividerX(692.0, fy, 'schoolCream');

        // A. Principal's Office (校長室 PRINCIPAL — X∈[639.0, 649.5])
        addCorridorDoorWall(639.0, 649.5, fy, 'schoolCream', 2.2, '校長室', 'PRINCIPAL', '#451a03', '#fcd34d', 1);
        batcher.addGeometry('woodPlank', unitBox, 644.25, fy + 0.11, 252.0, 0, 9.8, 0.05, 12.6);
        // Executive mahogany desk + leather chair + desk lamp
        batcher.addGeometry('woodSlat', unitBox, 642.2, fy + 0.44, 254.0, 0, 1.35, 0.84, 2.5);
        batcher.addGeometry('sofaFabric', unitBox, 640.8, fy + 0.66, 254.0, 0, 0.72, 1.15, 0.76);
        batcher.addGeometry('lampGlow', unitBox, 642.3, fy + 1.02, 254.8, 0, 0.28, 0.34, 0.28);
        // Guest leather sofa seating + low glass coffee table
        batcher.addGeometry('sofaFabric', unitBox, 646.4, fy + 0.42, 249.2, 0, 2.5, 0.76, 0.9);
        batcher.addGeometry('sofaFabric', unitBox, 646.4, fy + 0.42, 252.4, 0, 2.5, 0.76, 0.9);
        batcher.addGeometry('woodPlank', unitBox, 646.4, fy + 0.36, 250.8, 0, 1.7, 0.42, 0.95);
        // Trophy & book cupboards along East wall + School Flag + Indoor potted plant
        batcher.addGeometry('woodPlank', unitBox, 648.95, fy + 1.15, 252.8, 0, 0.65, 2.2, 4.6);
        batcher.addGeometry('chairOrange', unitBox, 648.95, fy + 1.65, 251.5, 0, 0.3, 0.45, 0.3);
        batcher.addGeometry('chairOrange', unitBox, 648.95, fy + 1.65, 253.8, 0, 0.3, 0.45, 0.3);
        batcher.addGeometry('stainless', unitCyl, 640.0, fy + 1.45, 257.2, 0, 0.08, 2.8, 0.08);
        batcher.addGeometry('roofBlue', unitBox, 640.45, fy + 2.35, 257.2, 0, 0.9, 0.75, 0.08);
        batcher.addGeometry('indoorLeaf', unitBox, 648.2, fy + 0.95, 257.2, 0, 0.65, 1.3, 0.65);
        batcher.addGeometry('fluorescentTube', unitBox, 644.2, fy + floorH - 0.18, 252.0, 0, 2.4, 0.08, 0.22);

        // B. Teachers' Staff Room (職員室 STAFF ROOM — X∈[649.5, 665.0])
        addCorridorDoorWall(649.5, 665.0, fy, 'schoolCream', 3.0, '職員室', 'STAFF ROOM', '#14532d', '#bbf7d0', 1);
        // Head Teacher Desk + 2x3 Teacher Desk Islands with monitors & paper stacks
        batcher.addGeometry('woodPlank', unitBox, 651.4, fy + 0.42, 253.0, 0, 1.1, 0.82, 2.2);
        for (const ix of [655.0, 658.4, 661.8]) {
          for (const iz of [250.0, 254.8]) {
            batcher.addGeometry('counterStone', unitBox, ix, fy + 0.74, iz, 0, 2.2, 0.08, 1.5);
            batcher.addGeometry('metalDark', unitBox, ix, fy + 0.37, iz, 0, 1.9, 0.72, 1.2);
            batcher.addGeometry('tvScreen', unitBox, ix - 0.55, fy + 1.02, iz - 0.35, 0, 0.06, 0.42, 0.58);
            batcher.addGeometry('tvScreen', unitBox, ix + 0.55, fy + 1.02, iz + 0.35, 0, 0.06, 0.42, 0.58);
            batcher.addGeometry('trimWhite', unitBox, ix, fy + 0.84, iz + 0.2, 0, 0.4, 0.14, 0.32);
            batcher.addGeometry('sofaFabric', unitBox, ix, fy + 0.48, iz - 1.15, 0, 0.52, 0.88, 0.48);
            batcher.addGeometry('sofaFabric', unitBox, ix, fy + 0.48, iz + 1.15, 0, 0.52, 0.88, 0.48);
          }
        }
        // Steel filing cupboards, copy machine, tea counter & schedule whiteboard
        batcher.addGeometry('stainless', unitBox, 664.45, fy + 1.05, 252.2, 0, 0.62, 2.05, 7.6);
        batcher.addGeometry('stainless', unitBox, 651.0, fy + 0.62, 247.2, 0, 1.15, 1.2, 0.95);
        batcher.addGeometry('counterStone', unitBox, 662.2, fy + 0.48, 247.0, 0, 2.6, 0.92, 0.78);
        batcher.addGeometry('trimWhite', unitPlane, 649.68, fy + 2.05, 252.2, Math.PI / 2, 4.4, 1.4, 1);
        for (const lx of [654.0, 660.5]) {
          batcher.addGeometry('fluorescentTube', unitBox, lx, fy + floorH - 0.18, 252.0, 0, 2.4, 0.08, 0.22);
        }

        // C. Grand Trophy & Shoe-Locker Lobby (X∈[665.0, 675.0])
        // Student Geta-bako shoe lockers on West & East lobby flanks + Trophy Showcase
        batcher.addGeometry('woodPlank', unitBox, 665.5, fy + 0.78, 252.6, 0, 0.55, 1.5, 6.2);
        batcher.addGeometry('woodPlank', unitBox, 674.5, fy + 0.78, 252.6, 0, 0.55, 1.5, 6.2);
        batcher.addGeometry('counterStone', unitBox, 667.8, fy + 0.58, 248.0, 0, 2.2, 1.12, 0.75);
        batcher.addGeometry('clapboardBlue', unitBox, 662.8, fy + 1.05, 244.3, 0, 1.2, 2.0, 0.85);
        batcher.addGeometry('metalDark', unitBox, 661.4, fy + 1.05, 244.3, 0, 1.2, 2.0, 0.85);

        // D & E. 1F Girls' Washroom & Boys' Washroom
        buildWashroom(675.0, 683.5, fy, 'girls');
        buildWashroom(683.5, 692.0, fy, 'boys');

        // F. Classroom 1-A
        buildFurnishedClassroom(692.0, 701.0, fy, '1年A組 教室', '1-A CLASSROOM', false, 'east', false);
      }

      // ----------------------------------------------------------------------
      // 2F PARTITIONED ROOMS: Classroom 2-A (Hero Ocean View!), 2-B, 2-C,
      // 2F Girls WC, 2F Boys WC, + Walkable Skybridge into East Wing!
      // ----------------------------------------------------------------------
      if (fl === 1) {
        addRoomDividerX(655.0, fy, 'classroomBlue');
        addRoomDividerX(670.5, fy, 'classroomBlue');
        addRoomDividerX(685.5, fy, 'schoolCream');
        addRoomDividerX(693.2, fy, 'schoolCream');

        buildFurnishedClassroom(639.0, 655.0, fy, '2年A組 教室', '2-A CLASSROOM', true, 'west', true);
        buildFurnishedClassroom(655.0, 670.5, fy, '2年B組 教室', '2-B CLASSROOM', true, 'west', false);
        buildFurnishedClassroom(670.5, 685.5, fy, '2年C組 教室', '2-C CLASSROOM', true, 'west', false);
        buildWashroom(685.5, 693.2, fy, 'girls', '2F');
        buildWashroom(693.2, 701.0, fy, 'boys', '2F');

        // 2F Walkable Skybridge connecting Main East End (X=709) to East Science Wing (X=714) along Corridor Z∈[241.5..245.5]!
        batcher.addGeometry('concreteWall', unitBox, 711.5, fy - 0.08, 243.5, 0, 5.2, 0.2, 4.2);
        batcher.addGeometry('roofTeal', unitBox, 711.5, fy + 3.35, 243.5, 0, 5.4, 0.22, 4.6);
        batcher.addGeometry('schoolCream', unitBox, 711.5, fy + 0.52, 241.5, 0, 5.2, 1.04, 0.18);
        batcher.addGeometry('schoolCream', unitBox, 711.5, fy + 0.52, 245.5, 0, 5.2, 1.04, 0.18);
        batcher.addGeometry('classroomGlass', unitBox, 711.5, fy + 2.1, 241.5, 0, 5.2, 2.1, 0.08);
        batcher.addGeometry('classroomGlass', unitBox, 711.5, fy + 2.1, 245.5, 0, 5.2, 2.1, 0.08);
        collision.addBox({ cx: 711.5, cz: 243.5, halfW: 2.6, halfD: 2.1, cosA: 1, sinA: 0, minY: fy - 0.2, maxY: fy + 0.04, surface: 'Parkour Bridge' });
        collision.addBox({ cx: 711.5, cz: 241.5, halfW: 2.6, halfD: 0.14, cosA: 1, sinA: 0, minY: fy, maxY: fy + 1.1, surface: 'Retaining Wall' });
        collision.addBox({ cx: 711.5, cz: 245.5, halfW: 2.6, halfD: 0.14, cosA: 1, sinA: 0, minY: fy, maxY: fy + 1.1, surface: 'Retaining Wall' });
      }

      // ----------------------------------------------------------------------
      // 3F PARTITIONED ROOMS: Classroom 3-A, 3-B, Science & Computer Lab, Music & Art Studio!
      // ----------------------------------------------------------------------
      if (fl === 2) {
        addRoomDividerX(654.5, fy, 'classroomBlue');
        addRoomDividerX(670.0, fy, 'classroomBlue');
        addRoomDividerX(685.5, fy, 'schoolCream');

        buildFurnishedClassroom(639.0, 654.5, fy, '3年A組 教室', '3-A CLASSROOM', true, 'west', false);
        buildFurnishedClassroom(654.5, 670.0, fy, '3年B組 教室', '3-B CLASSROOM', true, 'west', false);

        // Science & Computer Lab (理科・PC室 — X∈[670.0, 685.5])
        addCorridorDoorWall(670.0, 685.5, fy, 'schoolCream', 2.4, '理科・PC室', 'SCIENCE LAB', '#0f766e', '#99f6e4', 2);
        batcher.addGeometry('chalkboard', unitPlane, 670.18, fy + 1.92, 252.0, Math.PI / 2, 4.6, 1.55, 1);
        batcher.addGeometry('metalDark', unitBox, 671.8, fy + 0.48, 252.0, 0, 1.1, 0.92, 3.6);
        batcher.addGeometry('stainless', unitCyl, 671.8, fy + 1.05, 250.8, 0, 0.08, 0.25, 0.08);
        for (const lx of [674.8, 678.2, 681.6]) {
          batcher.addGeometry('metalDark', unitBox, lx, fy + 0.76, 252.0, 0, 1.15, 0.08, 9.2);
          batcher.addGeometry('metalDark', unitBox, lx, fy + 0.38, 248.2, 0, 0.85, 0.74, 0.2);
          batcher.addGeometry('metalDark', unitBox, lx, fy + 0.38, 255.8, 0, 0.85, 0.74, 0.2);
          for (const pz of [248.8, 251.2, 253.6, 256.0]) {
            batcher.addGeometry('tvScreen', unitBox, lx - 0.18, fy + 1.04, pz, 0, 0.06, 0.42, 0.58);
            batcher.addGeometry('chairOrange', unitBox, lx + 0.75, fy + 0.44, pz, 0, 0.42, 0.06, 0.42);
          }
        }
        batcher.addGeometry('woodPlank', unitBox, 684.95, fy + 1.15, 252.0, 0, 0.68, 2.25, 7.8);
        batcher.addGeometry('fluorescentTube', unitBox, 677.8, fy + floorH - 0.18, 252.0, 0, 2.6, 0.08, 0.22);

        // Music & Art Room (音楽・美術室 — X∈[685.5, 701.0])
        addCorridorDoorWall(685.5, 701.0, fy, 'schoolCream', 2.4, '音楽・美術室', 'MUSIC & ART', '#6b21a8', '#e9d5ff', 2);
        batcher.addGeometry('chalkboard', unitPlane, 685.68, fy + 1.92, 251.5, Math.PI / 2, 4.4, 1.55, 1);
        // Grand Piano in Music Room corner
        batcher.addGeometry('metalDark', unitBox, 688.0, fy + 0.92, 255.2, 0, 1.75, 0.28, 2.15);
        batcher.addGeometry('trimWhite', unitBox, 688.85, fy + 0.78, 255.2, 0, 0.28, 0.06, 1.45);
        for (const [px, pz] of [
          [-0.7, -0.85],
          [-0.7, 0.85],
          [0.7, -0.85],
          [0.7, 0.85],
        ] as const) {
          batcher.addGeometry('metalDark', unitCyl, 688.0 + px, fy + 0.44, 255.2 + pz, 0, 0.1, 0.88, 0.1);
        }
        // Ensemble chairs & music stands + art supply cupboards
        for (let r = 0; r < 3; r++) {
          const rx = 691.5 + r * 2.15;
          for (let s = 0; s < 4; s++) {
            const sz = 248.4 + s * 2.25;
            batcher.addGeometry('chairOrange', unitBox, rx, fy + 0.44, sz, 0, 0.44, 0.06, 0.46);
            batcher.addGeometry('chairOrange', unitBox, rx + 0.2, fy + 0.72, sz, 0, 0.06, 0.34, 0.46);
            batcher.addGeometry('metalDark', unitCyl, rx - 0.52, fy + 0.52, sz, 0, 0.05, 1.0, 0.05);
            batcher.addGeometry('trimWhite', unitBox, rx - 0.52, fy + 1.04, sz, 0, 0.05, 0.34, 0.48, 0, 0.3);
          }
        }
        batcher.addGeometry('woodPlank', unitBox, 700.45, fy + 1.15, 252.0, 0, 0.65, 2.2, 7.6);
        batcher.addGeometry('fluorescentTube', unitBox, 693.2, fy + floorH - 0.18, 252.0, 0, 2.6, 0.08, 0.22);
      }
    }

    // ------------------------------------------------------------------------
    // 3. GRAND SEA-GREEN SCHOOL ROOFTOP TERRACE (屋上 — Y = 23.5m, Image 3!)
    // ------------------------------------------------------------------------
    batcher.addGeometry('rooftopGreen', unitBox, 670, roofY - 0.1, 250, 0, 62.4, 0.22, bd);
    collision.addBox({ cx: 670, cz: 250, halfW: 31.2, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: roofY - 0.22, maxY: roofY + 0.04, surface: 'Rooftop' });

    for (const isWest of [true, false]) {
      const px = isWest ? 635.1 : 704.9;
      const pTop = roofY + 3.1;
      batcher.addGeometry('rooftopGreen', unitBox, px, roofY - 0.1, 243.4, 0, 7.6, 0.22, 4.4);
      collision.addBox({ cx: px, cz: 243.4, halfW: 3.8, halfD: 2.2, cosA: 1, sinA: 0, minY: roofY - 0.22, maxY: roofY + 0.04, surface: 'Rooftop' });
      batcher.addGeometry('schoolCream', unitBox, isWest ? bx0 + 0.14 : bx1 - 0.14, roofY + 1.55, 250, 0, 0.28, 3.1, bd);
      batcher.addGeometry('schoolCream', unitBox, px, roofY + 1.55, bz0 + 0.14, 0, 7.6, 3.1, 0.28);
      batcher.addGeometry('schoolCream', unitBox, px, roofY + 1.55, bz1 - 0.14, 0, 7.6, 3.1, 0.28);
      const innerX = isWest ? 639.0 : 701.0;
      batcher.addGeometry('schoolCream', unitBox, innerX, roofY + 1.55, 252.3, 0, 0.26, 3.1, 13.0);
      batcher.addGeometry('schoolCream', unitBox, innerX, roofY + 2.75, 243.4, 0, 0.26, 0.7, 4.4);
      batcher.addGeometry('doorLightBlue', unitBox, innerX, roofY + 1.2, 245.1, 0, 0.08, 2.35, 0.9);
      batcher.addGeometry('rooftopGreen', unitBox, px, pTop, 250, 0, 8.0, 0.22, bd + 0.2);
      collision.addBox({ cx: px, cz: 250, halfW: 4.0, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: pTop - 0.12, maxY: pTop + 0.14, surface: 'Rooftop' });
      collision.addBox({ cx: innerX, cz: 252.3, halfW: 0.18, halfD: 6.5, cosA: 1, sinA: 0, minY: roofY, maxY: pTop, surface: 'Retaining Wall' });
    }

    // Sea-Green Rooftop Sitting Parapet Ledge + 2.7m Diamond Chain-Link Safety Fence
    const addChainLinkSegment = (x1: number, z1: number, x2: number, z2: number, yBase: number, height = 2.7) => {
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2;
      batcher.addGeometry('rooftopGreen', unitBox, mx, yBase + 0.28, mz, ang, len, 0.56, 0.64);
      collision.addBox({
        cx: mx,
        cz: mz,
        halfW: len * 0.5,
        halfD: 0.34,
        cosA: Math.cos(ang),
        sinA: Math.sin(ang),
        minY: yBase,
        maxY: yBase + 0.58,
        surface: 'Rooftop',
      });
      const posts = Math.max(2, Math.round(len / 3.8) + 1);
      for (let p = 0; p < posts; p++) {
        const t = p / (posts - 1);
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const pz = THREE.MathUtils.lerp(z1, z2, t);
        batcher.addGeometry('stainless', unitCyl, px, yBase + 0.56 + height * 0.5, pz, 0, 0.08, height, 0.08);
      }
      batcher.addGeometry('stainless', unitBox, mx, yBase + 0.56 + height, mz, ang, len, 0.07, 0.07);
      batcher.addGeometry('stainless', unitBox, mx, yBase + 0.56 + height * 0.5, mz, ang, len, 0.05, 0.05);
      batcher.addGeometry('chainLink', unitPlane, mx, yBase + 0.56 + height * 0.5, mz, ang, len, height, 1);
      collision.addBox({
        cx: mx,
        cz: mz,
        halfW: len * 0.5,
        halfD: 0.14,
        cosA: Math.cos(ang),
        sinA: Math.sin(ang),
        minY: yBase + 0.58,
        maxY: yBase + 0.56 + height,
        surface: 'Retaining Wall',
      });
    };

    addChainLinkSegment(639.0, 258.65, 701.0, 258.65, roofY);
    addChainLinkSegment(639.0, 241.35, 701.0, 241.35, roofY);

    // Rooftop Benches & Drink Vending Machine on Terrace (kept clear of [641.5, 253.0] vista spawn!)
    for (const rbx of [650, 665, 680, 694]) {
      batcher.addGeometry('woodPlank', unitBox, rbx, roofY + 0.45, 256.8, 0, 2.2, 0.1, 0.65);
      batcher.addGeometry('metalDark', unitBox, rbx, roofY + 0.22, 256.8, 0, 1.9, 0.44, 0.55);
    }
    batcher.addGeometry('clapboardBlue', unitBox, 645.2, roofY + 1.05, 242.4, 0, 1.25, 2.05, 0.85);

    // ------------------------------------------------------------------------
    // 4. East Library & Seminar Wing (図書館・東棟 — X∈[714, 730], Z∈[188, 250], 3F + Water Tank!)
    //    - 1F: Grand University Library (Bookshelves, Reading Tables, Librarian Counter)
    //    - 2F: Seminar Classrooms 2-D & 2-E (connected via Skybridge!)
    //    - 3F: Rooftop Terrace + Chain-Link Fence + Tall Water Tank Tower (`高架水槽`)
    // ------------------------------------------------------------------------
    const exC = 722;
    const ezC = 219;
    const ew = 16;
    const ed = 62;
    const eTop = baseY + 3 * floorH; // 23.5m

    batcher.addGeometry('classroomFloor', unitBox, exC, baseY + 0.06, ezC, 0, ew, 0.12, ed);
    batcher.addGeometry('schoolCream', unitBox, exC, baseY + 1.5 * floorH, 188.2, 0, ew, 3 * floorH, 0.35);
    batcher.addGeometry('schoolCream', unitBox, exC, baseY + 1.5 * floorH, 249.8, 0, ew, 3 * floorH, 0.35);
    batcher.addGeometry('schoolCream', unitBox, 729.8, baseY + 1.5 * floorH, ezC, 0, 0.35, 3 * floorH, ed);

    for (let fl = 0; fl < 3; fl++) {
      const fy = baseY + fl * floorH;
      if (fl === 0) {
        // Open courtyard Library entrance at Z∈[215..223]
        batcher.addGeometry('schoolCream', unitBox, 714.2, fy + floorH * 0.5, 201.5, 0, 0.35, floorH, 27);
        batcher.addGeometry('schoolCream', unitBox, 714.2, fy + floorH * 0.5, 236.5, 0, 0.35, floorH, 27);
        batcher.addGeometry('schoolCream', unitBox, 714.2, fy + floorH - 0.45, 219, 0, 0.35, 0.9, 8.2);
        addRoomPlaque(713.98, fy + 2.85, 219, -Math.PI / 2, '図書館', 'LIBRARY', '#7c2d12', '#fed7aa');
      } else {
        if (fl === 1) {
          // Leave clean walk-through Skybridge portal open at Z∈[241.5..245.5]!
          batcher.addGeometry('schoolCream', unitBox, 714.2, fy + 0.55, 214.75, 0, 0.35, 1.1, 53.5);
          batcher.addGeometry('schoolCream', unitBox, 714.2, fy + 0.55, 247.75, 0, 0.35, 1.1, 4.5);
        } else {
          batcher.addGeometry('schoolCream', unitBox, 714.2, fy + 0.55, ezC, 0, 0.35, 1.1, ed);
        }
        batcher.addGeometry('schoolCream', unitBox, 714.2, fy + floorH - 0.45, ezC, 0, 0.35, 0.9, ed);
        for (let wz = 192; wz <= 246; wz += 4.8) {
          batcher.addGeometry('schoolCream', unitBox, 714.2, fy + floorH * 0.5, wz, 0, 0.38, floorH, 0.48);
          if (wz < 246) {
            const isBridgeDoor = fl === 1 && wz >= 240 && wz <= 245;
            if (!isBridgeDoor) {
              batcher.addGeometry('window', unitBox, 714.2, fy + 2.05, wz + 2.4, 0, 0.14, 1.95, 4.3);
            }
          }
        }
      }
      if (fl > 0) {
        batcher.addGeometry('concreteWall', unitBox, exC, fy - 0.08, ezC, 0, ew, 0.18, ed);
        collision.addBox({ cx: exC, cz: ezC, halfW: ew * 0.5, halfD: ed * 0.5, cosA: 1, sinA: 0, minY: fy - 0.2, maxY: fy + 0.04, surface: 'Rooftop' });
      }
    }

    // 1F Library Interior: Librarian desk, double bookshelves, long oak study tables & chairs
    batcher.addGeometry('woodPlank', unitBox, 716.8, baseY + 0.52, 223.5, 0, 1.2, 1.0, 2.8);
    for (let bz = 193; bz <= 212; bz += 4.2) {
      batcher.addGeometry('woodPlank', unitBox, 724.5, baseY + 1.15, bz, 0, 6.2, 2.25, 0.72);
    }
    for (let tz = 228; tz <= 244; tz += 5.2) {
      batcher.addGeometry('woodPlank', unitBox, 722.5, baseY + 0.74, tz, 0, 5.2, 0.08, 1.35);
      batcher.addGeometry('chairOrange', unitBox, 722.5, baseY + 0.44, tz - 1.05, 0, 3.8, 0.06, 0.45);
      batcher.addGeometry('chairOrange', unitBox, 722.5, baseY + 0.44, tz + 1.05, 0, 3.8, 0.06, 0.45);
    }
    // 2F East Seminar Classrooms 2-D & 2-E (entered from 2F Skybridge!)
    batcher.addGeometry('classroomBlue', unitBox, 723.8, baseY + floorH + floorH * 0.5, 219, 0, 11.4, floorH - 0.16, 0.22);
    collision.addBox({ cx: 723.8, cz: 219, halfW: 5.7, halfD: 0.14, cosA: 1, sinA: 0, minY: baseY + floorH, maxY: baseY + 2 * floorH, surface: 'Retaining Wall' });
    addRoomPlaque(716.3, baseY + floorH + 2.85, 218.84, Math.PI, '2年D組', '2-D SEMINAR');
    addRoomPlaque(716.3, baseY + floorH + 2.85, 239.9, 0, '2年E組', '2-E SEMINAR');
    buildFurnishedClassroom(714.6, 729.4, baseY + floorH, '2年D組 教室', '2-D SEMINAR', false, 'east', false, 189.0, 218.6);
    buildFurnishedClassroom(714.6, 729.4, baseY + floorH, '2年E組 教室', '2-E SEMINAR', false, 'east', false, 219.4, 239.8);

    collision.addBox({ cx: exC, cz: 188.2, halfW: ew * 0.5, halfD: 0.25, cosA: 1, sinA: 0, minY: baseY, maxY: eTop, surface: 'Retaining Wall' });
    collision.addBox({ cx: exC, cz: 249.8, halfW: ew * 0.5, halfD: 0.25, cosA: 1, sinA: 0, minY: baseY, maxY: eTop, surface: 'Retaining Wall' });
    collision.addBox({ cx: 729.8, cz: ezC, halfW: 0.25, halfD: ed * 0.5, cosA: 1, sinA: 0, minY: baseY, maxY: eTop, surface: 'Retaining Wall' });

    // East Wing Rooftop Terrace + Chain-Link Fence + Tall Elevated Water Tank Tower (`高架水槽`)
    batcher.addGeometry('rooftopGreen', unitBox, exC, eTop - 0.1, ezC, 0, ew, 0.22, ed);
    collision.addBox({ cx: exC, cz: ezC, halfW: ew * 0.5, halfD: ed * 0.5, cosA: 1, sinA: 0, minY: eTop - 0.2, maxY: eTop + 0.04, surface: 'Rooftop' });
    addChainLinkSegment(714.4, 188.4, 714.4, 249.6, eTop);
    addChainLinkSegment(729.6, 188.4, 729.6, 249.6, eTop);

    const wtX = 722;
    const wtZ = 220;
    for (const [lx, lz] of [
      [-2.1, -2.1],
      [2.1, -2.1],
      [-2.1, 2.1],
      [2.1, 2.1],
    ] as const) {
      batcher.addGeometry('metalDark', unitBox, wtX + lx, eTop + 2.2, wtZ + lz, 0, 0.22, 4.4, 0.22);
    }
    batcher.addGeometry('metalDark', unitBox, wtX, eTop + 4.35, wtZ, 0, 4.8, 0.24, 4.8);
    batcher.addGeometry('stuccoWarm', unitBox, wtX, eTop + 5.75, wtZ, 0, 4.2, 2.55, 4.2);
    batcher.addGeometry('trimWhite', unitBox, wtX, eTop + 7.08, wtZ, 0, 4.4, 0.18, 4.4);
    batcher.addGeometry('stainless', unitCyl, wtX - 2.35, eTop + 3.4, wtZ - 1.4, 0, 0.16, 6.8, 0.16);
    collision.addBox({ cx: wtX, cz: wtZ, halfW: 2.3, halfD: 2.3, cosA: 1, sinA: 0, minY: eTop, maxY: eTop + 7.15, surface: 'Rooftop' });

    // ------------------------------------------------------------------------
    // 5. West Grand Assembly Hall (講堂 ASSEMBLY HALL — X∈[606, 630], Z∈[188, 240], 9.8m Tall!)
    //    - Grand Portico & Foyer, Raised Stage + Stairs, Crimson Stage Curtains,
    //      Speaker Podium, Grand Piano, Red-Carpet Center Aisle & 8 Tiered Seat Rows!
    // ------------------------------------------------------------------------
    const hxC = 618;
    const hzC = 214;
    const hw = 24;
    const hd = 52;
    const hallH = 9.8;

    batcher.addGeometry('woodPlank', unitBox, hxC, baseY + 0.06, hzC, 0, hw, 0.12, hd);
    batcher.addGeometry('schoolCream', unitBox, 606.2, baseY + hallH * 0.5, hzC, 0, 0.38, hallH, hd);
    batcher.addGeometry('schoolCream', unitBox, hxC, baseY + hallH * 0.5, 188.2, 0, hw, hallH, 0.38);
    // South Entrance Foyer Wall with open portal X∈[615..621]
    batcher.addGeometry('schoolCream', unitBox, 610.5, baseY + hallH * 0.5, 239.8, 0, 9.0, hallH, 0.38);
    batcher.addGeometry('schoolCream', unitBox, 625.5, baseY + hallH * 0.5, 239.8, 0, 9.0, hallH, 0.38);
    batcher.addGeometry('schoolCream', unitBox, hxC, baseY + 6.6, 239.8, 0, 6.4, 6.4, 0.38);
    addRoomPlaque(hxC, baseY + 3.85, 240.06, 0, '講堂', 'ASSEMBLY HALL', '#7f1d1d', '#fecaca');

    // Open Courtyard Entrance on East Side (Z∈[211..219])
    batcher.addGeometry('schoolCream', unitBox, 629.8, baseY + hallH * 0.5, 199.5, 0, 0.38, hallH, 23);
    batcher.addGeometry('schoolCream', unitBox, 629.8, baseY + hallH * 0.5, 229.5, 0, 0.38, hallH, 21);
    batcher.addGeometry('schoolCream', unitBox, 629.8, baseY + 6.6, 215.0, 0, 0.38, 6.4, 8.2);
    addRoomPlaque(630.08, baseY + 3.85, 215.0, Math.PI / 2, '講堂', 'ASSEMBLY HALL', '#7f1d1d', '#fecaca');

    // Clerestory Hall Windows + Pitched Teal Auditorium Roof
    batcher.addGeometry('window', unitBox, 629.9, baseY + 7.6, hzC, 0, 0.12, 1.6, hd - 6);
    batcher.addGeometry('window', unitBox, 606.1, baseY + 7.6, hzC, 0, 0.12, 1.6, hd - 6);
    batcher.addGeometry('roofTeal', unitGable, hxC, baseY + hallH, hzC, 0, hw + 1.8, 3.6, hd + 1.8);

    // Raised Auditorium Stage (Z∈[189.0..199.5], height = 1.25m -> stageTop = 12.75m)
    const stageTop = baseY + 1.25;
    batcher.addGeometry('woodPlank', unitBox, hxC, baseY + 0.625, 194.25, 0, hw - 1.6, 1.25, 10.5);
    batcher.addGeometry('shrineRed', unitBox, hxC, baseY + 0.58, 199.52, 0, hw - 1.6, 1.16, 0.12);
    collision.addBox({ cx: hxC, cz: 194.25, halfW: (hw - 1.6) * 0.5, halfD: 5.25, cosA: 1, sinA: 0, minY: baseY, maxY: stageTop, surface: 'Rooftop' });
    // Stage Left & Right Access Stairs
    for (const sx of [609.0, 627.0]) {
      for (let st = 0; st < 5; st++) {
        const sy = baseY + ((st + 1) / 5) * 1.25;
        const sz = 201.8 - st * 0.48;
        batcher.addGeometry('woodPlank', unitBox, sx, sy - 0.1, sz, 0, 2.8, 0.2, 0.52);
        collision.addBox({ cx: sx, cz: sz, halfW: 1.4, halfD: 0.3, cosA: 1, sinA: 0, minY: baseY, maxY: sy, surface: 'Stairs', noHorizontalBlock: true });
      }
    }
    // Crimson Stage Curtains, Overhead Valence, Backdrop Crest, Speaker Podium & Grand Piano
    batcher.addGeometry('shrineRed', unitBox, 608.2, stageTop + 3.2, 198.4, 0, 2.8, 6.4, 0.45);
    batcher.addGeometry('shrineRed', unitBox, 627.8, stageTop + 3.2, 198.4, 0, 2.8, 6.4, 0.45);
    batcher.addGeometry('shrineRed', unitBox, hxC, stageTop + 6.0, 198.4, 0, hw - 1.8, 1.2, 0.48);
    batcher.addGeometry('roofBlue', unitBox, hxC, stageTop + 3.6, 188.65, 0, 8.6, 2.6, 0.14);
    batcher.addGeometry('woodSlat', unitBox, hxC, stageTop + 0.62, 197.6, 0, 1.25, 1.24, 0.78);
    batcher.addGeometry('lampGlow', unitBox, hxC, stageTop + 1.28, 197.6, 0, 0.45, 0.1, 0.25);
    // Stage Grand Piano (East side of stage)
    batcher.addGeometry('metalDark', unitBox, 623.6, stageTop + 0.92, 194.2, 0, 1.8, 0.28, 2.2);
    batcher.addGeometry('trimWhite', unitBox, 623.6, stageTop + 0.78, 195.1, 0, 1.4, 0.06, 0.28);
    for (const [px, pz] of [
      [-0.72, -0.85],
      [-0.72, 0.85],
      [0.72, -0.85],
      [0.72, 0.85],
    ] as const) {
      batcher.addGeometry('metalDark', unitCyl, 623.6 + px, stageTop + 0.44, 194.2 + pz, 0, 0.1, 0.88, 0.1);
    }

    // Red-Carpet Center Aisle (clear X∈[616.2..619.8] for vista spawn [618.0, 13.3, 224.0]!) + 8 Tiered Seating Rows
    batcher.addGeometry('shrineRed', unitBox, hxC, baseY + 0.13, 217.8, 0, 3.2, 0.04, 35.5);
    for (let row = 0; row < 8; row++) {
      const rz = 203.0 + row * 3.8;
      const tierY = baseY + 0.12 + row * 0.16;
      // Tiered riser platform under left & right seating wings (keeps center aisle flat!)
      for (const [wingX, wingW] of [
        [611.6, 8.2],
        [624.4, 8.2],
      ] as const) {
        if (row > 0) {
          batcher.addGeometry('woodPlank', unitBox, wingX, baseY + (row * 0.16) * 0.5, rz, 0, wingW, row * 0.16, 3.6);
        }
        batcher.addGeometry('shrineRed', unitBox, wingX, tierY + 0.36, rz, 0, wingW - 0.6, 0.22, 0.65);
        batcher.addGeometry('shrineRed', unitBox, wingX, tierY + 0.74, rz + 0.28, 0, wingW - 0.6, 0.68, 0.16);
        batcher.addGeometry('woodPlank', unitBox, wingX, tierY + 0.56, rz - 0.1, 0, wingW - 0.4, 0.12, 0.6);
      }
    }
    for (const lz of [200, 210, 220, 230]) {
      batcher.addGeometry('fluorescentTube', unitBox, 612.0, baseY + hallH - 0.4, lz, 0, 2.8, 0.12, 0.3);
      batcher.addGeometry('fluorescentTube', unitBox, 624.0, baseY + hallH - 0.4, lz, 0, 2.8, 0.12, 0.3);
    }

    collision.addBox({ cx: 606.2, cz: hzC, halfW: 0.25, halfD: hd * 0.5, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addBox({ cx: hxC, cz: 188.2, halfW: hw * 0.5, halfD: 0.25, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addBox({ cx: 610.5, cz: 239.8, halfW: 4.5, halfD: 0.25, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addBox({ cx: 625.5, cz: 239.8, halfW: 4.5, halfD: 0.25, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addBox({ cx: 629.8, cz: 199.5, halfW: 0.25, halfD: 11.5, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addBox({ cx: 629.8, cz: 229.5, halfW: 0.25, halfD: 10.5, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + hallH, surface: 'Retaining Wall' });
    collision.addPitchedRoof({ cx: hxC, cz: hzC, halfW: hw * 0.5 + 0.9, halfD: hd * 0.5 + 0.9, cosA: 1, sinA: 0, eaveY: baseY + hallH, ridgeY: baseY + hallH + 3.6, ridgeAlongZ: true });

    // ------------------------------------------------------------------------
    // 6. North Athletic Running Track & Turf Sports Pitch (X∈[610..728], Z∈[148..184])
    // ------------------------------------------------------------------------
    batcher.addGeometry('trackClay', unitBox, 669, baseY + 0.05, 166, 0, 116, 0.1, 36);
    batcher.addGeometry('turfGreen', unitBox, 669, baseY + 0.08, 166, 0, 86, 0.1, 22);
    for (const gx of [627, 711]) {
      batcher.addGeometry('trimWhite', unitBox, gx, baseY + 1.25, 162.5, 0, 0.12, 2.4, 0.12);
      batcher.addGeometry('trimWhite', unitBox, gx, baseY + 1.25, 169.5, 0, 0.12, 2.4, 0.12);
      batcher.addGeometry('trimWhite', unitBox, gx, baseY + 2.45, 166, 0, 0.12, 0.12, 7.1);
    }

    // Register all 3 University buildings on Minimap & Tactical Map!
    minimapBuildings.push(
      { x: 670, z: 250, w: bw, d: bd, angle: 0 },
      { x: exC, z: ezC, w: ew, d: ed, angle: 0 },
      { x: hxC, z: hzC, w: hw, d: hd, angle: 0 },
    );
  }
  addShiozakiUniversity();

  // A7. Suga Shrine Steps ("須賀神社" — Iconic Red-Handrail Stairway, Shrine Pillar, Retaining Fence & Sanctuary, Image 1!)
  function addSugaShrineSteps() {
    const cx = -95;
    const zStart = -530.0;
    const zEnd = -564.0;
    const yBottom = 55.5;
    const yTop = 68.5;
    const stairW = 7.6;

    // 1. 32 Concrete Stair Treads + South Forecourt Apron joining Suga Shrine Loop (-95, -525)
    batcher.addGeometry('stoneWall', unitBox, cx, yBottom - 0.16, zStart + 3.2, 0, 9.6, 0.32, 7.6);
    collision.addBox({
      cx,
      cz: zStart + 3.2,
      halfW: 4.8,
      halfD: 3.8,
      cosA: 1,
      sinA: 0,
      minY: yBottom - 0.6,
      maxY: yBottom,
      surface: 'Stairs',
      noHorizontalBlock: true,
    });
    const steps = 32;
    const stepDepth = (zStart - zEnd) / steps;
    const stepRise = (yTop - yBottom) / steps;
    for (let st = 0; st < steps; st++) {
      const sz = zStart - (st + 0.5) * stepDepth;
      const sy = yBottom + (st + 1) * stepRise;
      batcher.addGeometry('concreteWall', unitBox, cx, sy - 0.14, sz, 0, stairW, 0.28, stepDepth + 0.12);
      batcher.addGeometry('stoneWall', unitBox, cx, sy - 0.3, sz + stepDepth * 0.48, 0, stairW, 0.08, 0.08);
      collision.addBox({
        cx,
        cz: sz,
        halfW: stairW * 0.5,
        halfD: stepDepth * 0.65,
        cosA: 1,
        sinA: 0,
        minY: sy - 1.2,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }

    // 2. Iconic Twin Crimson-Red Pipe Handrails (Left Edge, Center Divider, Right Edge — Image 1!)
    const climbLen = Math.hypot(zStart - zEnd, yTop - yBottom);
    const climbAngle = Math.atan2(yTop - yBottom, zStart - zEnd); // pitch rising toward -Z
    for (const rx of [cx - 3.6, cx, cx + 3.6]) {
      batcher.addGeometry('shrineRed', unitBox, rx, (yBottom + yTop) * 0.5 + 0.92, (zStart + zEnd) * 0.5, 0, 0.09, 0.09, climbLen, climbAngle);
      batcher.addGeometry('shrineRed', unitBox, rx, (yBottom + yTop) * 0.5 + 0.52, (zStart + zEnd) * 0.5, 0, 0.06, 0.06, climbLen, climbAngle);
      for (let p = 0; p <= 8; p++) {
        const t = p / 8;
        const pz = THREE.MathUtils.lerp(zStart - 0.3, zEnd + 0.3, t);
        const py = THREE.MathUtils.lerp(yBottom, yTop, t);
        batcher.addGeometry('shrineRed', unitCyl, rx, py + 0.48, pz, 0, 0.08, 0.96, 0.08);
      }
    }

    // 3. Left Utility Pole with Vertical Blue/Yellow Japanese Notice Plaque + Overhead Wires (Image 1!)
    const poleX = cx - 4.5;
    const poleZ = zStart + 0.8;
    batcher.addGeometry('concreteWall', unitCyl, poleX, yBottom + 5.2, poleZ, 0, 0.32, 10.4, 0.32);
    batcher.addGeometry('metalDark', unitBox, poleX, yBottom + 8.9, poleZ, 0, 1.4, 0.14, 0.14);
    batcher.addGeometry('metalDark', unitBox, poleX + 0.25, yBottom + 7.9, poleZ, 0, 0.45, 0.65, 0.45);
    batcher.addGeometry('metalDark', unitBox, poleX + 1.2, yBottom + 7.3, poleZ - 0.2, 0, 2.2, 0.12, 0.22);
    const poleNoticeMat = new THREE.MeshStandardMaterial({ map: textures.poleNotice, roughness: 0.52 });
    const shrinePillarMat = new THREE.MeshStandardMaterial({ map: textures.shrinePillar, roughness: 0.78 });
    disposableMats.push(poleNoticeMat, shrinePillarMat);
    const poleNoticeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 2.35), poleNoticeMat);
    poleNoticeMesh.position.set(poleX + 0.17, yBottom + 2.2, poleZ + 0.08);
    poleNoticeMesh.rotation.y = 0.25;
    scene.add(poleNoticeMesh);
    disposableGeos.push(poleNoticeMesh.geometry);

    // 4. Right Foreground Carved Stone Shrine Pillar ("須賀神社") on Rounded Granite Boulder (Image 1!)
    const pilX = cx + 5.0;
    const pilZ = zStart + 0.4;
    batcher.addGeometry('stoneWall', unitBox, pilX, yBottom + 0.42, pilZ, 0, 2.1, 0.84, 1.8);
    batcher.addGeometry('stuccoWarm', unitBox, pilX, yBottom + 2.1, pilZ, 0, 0.72, 2.65, 0.72);
    const pillarFace = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.25), shrinePillarMat);
    pillarFace.position.set(pilX, yBottom + 2.12, pilZ + 0.37);
    scene.add(pillarFace);
    disposableGeos.push(pillarFace.geometry);
    collision.addBox({ cx: pilX, cz: pilZ, halfW: 0.9, halfD: 0.85, cosA: 1, sinA: 0, minY: yBottom, maxY: yBottom + 3.4, surface: 'Retaining Wall' });

    // 5. Right Stepped Stone Retaining Walls, Angled Concrete Cap Blocks & Chain-Link Fence (Image 1!)
    for (let tier = 0; tier < 6; tier++) {
      const tz = zStart - 2.6 - tier * 5.2;
      const ty = THREE.MathUtils.lerp(yBottom + 1.4, yTop + 0.8, tier / 5);
      const tx = cx + 4.8 + tier * 0.35;
      batcher.addGeometry('stoneWall', unitBox, tx, ty - 1.6, tz, 0, 2.4, 3.6, 5.4);
      batcher.addGeometry('concreteWall', unitBox, tx - 0.85, ty + 0.45, tz, 0, 0.75, 0.9, 5.1, 0.24);
      batcher.addGeometry('stainless', unitCyl, tx - 0.55, ty + 1.9, tz + 1.8, 0, 0.06, 2.4, 0.06);
      batcher.addGeometry('chainLink', unitPlane, tx - 0.55, ty + 1.9, tz, Math.PI / 2, 5.2, 2.1, 1);
      collision.addBox({ cx: tx, cz: tz, halfW: 1.2, halfD: 2.7, cosA: 1, sinA: 0, minY: ty - 3.4, maxY: ty + 1.2, surface: 'Retaining Wall' });
    }
    // Flanking Left Hillside Apartment & Right Upper Wood-Cream Building + Overhanging Tree Foliage
    batcher.addGeometry('concreteWall', unitBox, cx - 8.6, yBottom + 4.4, zStart - 10.5, 0, 8.2, 11.2, 18.0);
    batcher.addGeometry('trimWhite', unitBox, cx - 4.4, yBottom + 4.2, zStart - 10.5, 0, 0.9, 0.18, 15.0);
    batcher.addGeometry('metalDark', unitBox, cx - 4.0, yBottom + 4.85, zStart - 10.5, 0, 0.08, 1.0, 15.0);
    batcher.addGeometry('window', unitBox, cx - 4.45, yBottom + 5.8, zStart - 10.5, 0, 0.12, 1.8, 11.0);
    collision.addBox({ cx: cx - 8.6, cz: zStart - 10.5, halfW: 4.1, halfD: 9.0, cosA: 1, sinA: 0, minY: yBottom, maxY: yBottom + 10.0, surface: 'Retaining Wall' });

    batcher.addGeometry('woodSlat', unitBox, cx + 11.8, yTop + 1.6, zEnd + 10.5, 0, 8.8, 8.2, 15.0);
    batcher.addGeometry('schoolCream', unitBox, cx + 11.8, yTop + 4.8, zEnd + 10.5, 0, 9.0, 2.2, 15.2);
    batcher.addGeometry('window', unitBox, cx + 7.35, yTop + 2.8, zEnd + 10.5, 0, 0.12, 2.1, 11.0);
    collision.addBox({ cx: cx + 11.8, cz: zEnd + 10.5, halfW: 4.4, halfD: 7.5, cosA: 1, sinA: 0, minY: yTop - 3, maxY: yTop + 6.0, surface: 'Retaining Wall' });

    const sugaTreeMat = new THREE.MeshStandardMaterial({ color: 0x3b8a44, roughness: 0.8 });
    disposableMats.push(sugaTreeMat);
    for (const [ftx, fty, ftz, r] of [
      [cx + 6.8, yTop + 2.5, zStart - 18, 4.2],
      [cx + 5.4, yTop + 3.8, zEnd + 4, 4.6],
      [cx - 6.8, yTop + 3.2, zEnd + 3, 3.6],
    ] as const) {
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), sugaTreeMat);
      foliage.position.set(ftx, fty, ftz);
      foliage.scale.set(1.15, 0.85, 1.15);
      foliage.castShadow = !isSoftwareGl;
      scene.add(foliage);
      disposableGeos.push(foliage.geometry);
    }

    // 6. Upper Suga Shrine Terrace Plaza, Vermilion Torii Gate, Stone Lanterns & Sanctuary Pavilion (Z∈[-592..-564])
    batcher.addGeometry('alleyStone', unitBox, cx, yTop + 0.04, zEnd - 14.0, 0, 24.0, 0.14, 28.0);
    // Vermilion Torii Gate framing top of steps
    batcher.addGeometry('shrineRed', unitCyl, cx - 2.6, yTop + 2.4, zEnd - 3.5, 0, 0.34, 4.8, 0.34);
    batcher.addGeometry('shrineRed', unitCyl, cx + 2.6, yTop + 2.4, zEnd - 3.5, 0, 0.34, 4.8, 0.34);
    batcher.addGeometry('shrineRed', unitBox, cx, yTop + 4.75, zEnd - 3.5, 0, 7.6, 0.42, 0.45);
    batcher.addGeometry('shrineRed', unitBox, cx, yTop + 3.85, zEnd - 3.5, 0, 6.2, 0.28, 0.32);
    // Enterable Wooden Suga Shrine Haiden Pavilion (Z∈[-588..-578])
    batcher.addGeometry('stoneWall', unitBox, cx, yTop + 0.35, -583.0, 0, 11.4, 0.7, 9.2);
    batcher.addGeometry('woodSlat', unitBox, cx, yTop + 2.5, -587.2, 0, 10.6, 3.8, 0.35);
    batcher.addGeometry('woodSlat', unitBox, cx - 5.1, yTop + 2.5, -583.0, 0, 0.35, 3.8, 8.6);
    batcher.addGeometry('woodSlat', unitBox, cx + 5.1, yTop + 2.5, -583.0, 0, 0.35, 3.8, 8.6);
    batcher.addGeometry('roofCharcoal', unitGable, cx, yTop + 4.4, -583.0, Math.PI / 2, 10.2, 2.8, 12.2);
    batcher.addGeometry('woodPlank', unitBox, cx, yTop + 1.05, -579.5, 0, 2.2, 0.72, 0.95);
    batcher.addGeometry('lampGlow', unitBox, cx - 3.6, yTop + 2.2, -576.0, 0, 0.45, 0.55, 0.45);
    batcher.addGeometry('lampGlow', unitBox, cx + 3.6, yTop + 2.2, -576.0, 0, 0.45, 0.55, 0.45);
    batcher.addGeometry('stoneWall', unitBox, cx - 3.6, yTop + 1.0, -576.0, 0, 0.65, 2.0, 0.65);
    batcher.addGeometry('stoneWall', unitBox, cx + 3.6, yTop + 1.0, -576.0, 0, 0.65, 2.0, 0.65);
    collision.addBox({ cx, cz: -583.0, halfW: 5.7, halfD: 4.6, cosA: 1, sinA: 0, minY: yTop, maxY: yTop + 0.7, surface: 'Rooftop' });
    collision.addBox({ cx, cz: -587.2, halfW: 5.3, halfD: 0.25, cosA: 1, sinA: 0, minY: yTop, maxY: yTop + 4.4, surface: 'Retaining Wall' });
    collision.addPitchedRoof({ cx, cz: -583.0, halfW: 6.1, halfD: 5.1, cosA: 1, sinA: 0, eaveY: yTop + 4.4, ridgeY: yTop + 7.2, ridgeAlongZ: false });

    minimapBuildings.push({ x: cx, z: -583.0, w: 11.4, d: 9.2, angle: 0 });
  }
  addSugaShrineSteps();

  // A8. Corner 7-Eleven Konbini Ground Floor & 4-Story Concrete Apartment Block (X=238, Z=-224, Image 3!)
  function addKonbiniCornerBlock() {
    const cx = 238.0;
    const cz = -224.0;
    const bw = 14.0;
    const bd = 12.0;
    const baseY = getTerrainHeight(cx, cz);
    const gfH = 3.65;
    const upperH = 3.25;
    const totalH = gfH + 3 * upperH; // 13.4m
    const x0 = cx - bw * 0.5; // 231.0
    const x1 = cx + bw * 0.5; // 245.0
    const z0 = cz - bd * 0.5; // -230.0
    const z1 = cz + bd * 0.5; // -218.0

    // 1. Storefront Sidewalk Pad & Yellow Tactile Paving Tiles along Corner Curb (Image 3!)
    batcher.addGeometry('alleyStone', unitBox, cx - 1.2, baseY + 0.04, cz + 1.2, 0, bw + 4.8, 0.14, bd + 4.8);
    batcher.addGeometry('warningYellow', unitBox, cx, baseY + 0.11, z1 + 1.55, 0, bw + 2.8, 0.04, 0.42);
    batcher.addGeometry('warningYellow', unitBox, x0 - 1.55, baseY + 0.11, cz, 0, 0.42, 0.04, bd + 2.4);

    // Painted White Pedestrian Crosswalk at Intersection Curb [233.5, -211.0]
    for (let s = 0; s < 5; s++) {
      batcher.addGeometry('trimWhite', unitBox, 230.5 + s * 1.45, baseY + 0.05, -210.8, 0, 0.65, 0.03, 2.4);
    }

    // 2. Ground Floor Enterable 7-Eleven Konbini Storefront + Interior
    batcher.addGeometry('counterStone', unitBox, cx, baseY + 0.08, cz, 0, bw - 0.3, 0.1, bd - 0.3);
    batcher.addGeometry('concreteWall', unitBox, cx, baseY + gfH * 0.5, z0 + 0.18, 0, bw, gfH, 0.35);
    batcher.addGeometry('concreteWall', unitBox, x1 - 0.18, baseY + gfH * 0.5, cz, 0, 0.35, gfH, bd);
    collision.addBox({ cx, cz: z0 + 0.18, halfW: bw * 0.5, halfD: 0.22, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + gfH, surface: 'Retaining Wall' });
    collision.addBox({ cx: x1 - 0.18, cz, halfW: 0.22, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + gfH, surface: 'Retaining Wall' });

    // South Storefront Wall (Z = z1) with Wide Open Sliding Glass Doors [235.2..238.4] + Brick Corner Piers
    batcher.addGeometry('stuccoWarm', unitBox, x0 + 0.45, baseY + gfH * 0.5, z1 - 0.18, 0, 0.9, gfH, 0.35);
    batcher.addGeometry('stuccoWarm', unitBox, x1 - 0.45, baseY + gfH * 0.5, z1 - 0.18, 0, 0.9, gfH, 0.35);
    batcher.addGeometry('classroomGlass', unitBox, 233.3, baseY + 1.65, z1 - 0.16, 0, 3.4, 2.6, 0.08);
    batcher.addGeometry('classroomGlass', unitBox, 241.5, baseY + 1.65, z1 - 0.16, 0, 5.2, 2.6, 0.08);
    batcher.addGeometry('classroomGlass', unitBox, x0 + 0.16, baseY + 1.65, cz + 1.4, 0, 0.08, 2.6, 7.6);
    batcher.addGeometry('concreteWall', unitBox, x0 + 0.18, baseY + gfH * 0.5, z0 + 2.1, 0, 0.35, gfH, 4.2);
    collision.addBox({ cx: x0 + 0.18, cz: z0 + 2.1, halfW: 0.22, halfD: 2.1, cosA: 1, sinA: 0, minY: baseY, maxY: baseY + gfH, surface: 'Retaining Wall' });

    // 7-Eleven Signature Tricolor Canopy Banner Wrapping South & West Corner (Image 3!)
    const konbiniMat = new THREE.MeshStandardMaterial({
      map: textures.konbiniSign,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.konbiniSign,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const sign30Mat = new THREE.MeshStandardMaterial({
      map: textures.speedSign30,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.45,
    });
    disposableMats.push(konbiniMat, sign30Mat);
    const kbFront = new THREE.Mesh(new THREE.PlaneGeometry(bw + 0.4, 1.05), konbiniMat);
    kbFront.position.set(cx, baseY + gfH - 0.35, z1 + 0.28);
    const kbSide = new THREE.Mesh(new THREE.PlaneGeometry(bd + 0.4, 1.05), konbiniMat);
    kbSide.position.set(x0 - 0.28, baseY + gfH - 0.35, cz);
    kbSide.rotation.y = -Math.PI / 2;
    scene.add(kbFront, kbSide);
    disposableGeos.push(kbFront.geometry, kbSide.geometry);
    batcher.addGeometry('trimWhite', unitBox, cx, baseY + gfH - 0.35, z1 + 0.05, 0, bw + 0.5, 1.12, 0.42);
    batcher.addGeometry('trimWhite', unitBox, x0 - 0.05, baseY + gfH - 0.35, cz, 0, 0.42, 1.12, bd + 0.5);

    // Furnished Glowing Konbini Interior (Checkout Counter, Snack Gondolas, Drink Coolers, Bright Ceiling Lights!)
    batcher.addGeometry('counterStone', unitBox, 242.6, baseY + 0.52, -222.5, 0, 1.1, 0.98, 5.2);
    batcher.addGeometry('tvScreen', unitBox, 242.5, baseY + 1.24, -221.2, 0, 0.36, 0.4, 0.52);
    batcher.addGeometry('clapboardBlue', unitBox, cx - 0.5, baseY + 1.2, z0 + 0.65, 0, 9.8, 2.3, 0.72);
    batcher.addGeometry('lampGlow', unitBox, cx - 0.5, baseY + 1.55, z0 + 1.04, 0, 9.4, 1.65, 0.06);
    for (const ax of [234.6, 238.2]) {
      batcher.addGeometry('woodPlank', unitBox, ax, baseY + 0.85, -224.2, 0, 0.85, 1.55, 4.4);
      batcher.addGeometry('laundryCoral', unitBox, ax, baseY + 1.35, -224.2, 0, 0.92, 0.32, 4.1);
    }
    for (const lx of [234.2, 238.2, 242.0]) {
      batcher.addGeometry('fluorescentTube', unitBox, lx, baseY + gfH - 0.25, cz + 0.6, 0, 0.24, 0.08, 7.6);
    }

    // 3. Upper 3 Concrete Apartment Corridor Stories (2F–4F with Lit Corridor Balconies & Vertical Drainpipes, Image 3!)
    for (let fl = 0; fl < 3; fl++) {
      const fy = baseY + gfH + fl * upperH;
      // Floor slab & recessed main living block
      batcher.addGeometry('concreteWall', unitBox, cx, fy - 0.1, cz, 0, bw + 0.4, 0.22, bd + 0.4);
      batcher.addGeometry('concreteWall', unitBox, cx + 1.1, fy + upperH * 0.5, cz - 1.1, 0, bw - 2.2, upperH, bd - 2.2);
      // Open-air concrete balcony corridor parapet on South & West faces
      batcher.addGeometry('concreteWall', unitBox, cx, fy + 0.58, z1 - 0.14, 0, bw + 0.2, 1.16, 0.26);
      batcher.addGeometry('concreteWall', unitBox, x0 + 0.14, fy + 0.58, cz, 0, 0.26, 1.16, bd + 0.2);
      // Corridor ceiling fluorescent lights (`Image 3`)!
      for (const lx of [233.5, 238.0, 242.5]) {
        batcher.addGeometry('fluorescentTube', unitBox, lx, fy + upperH - 0.22, z1 - 1.0, 0, 1.4, 0.08, 0.18);
      }
      batcher.addGeometry('window', unitBox, cx + 1.1, fy + 1.65, z1 - 2.22, 0, bw - 3.6, 1.45, 0.08);
      collision.addBox({ cx, cz, halfW: bw * 0.5, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: fy - 0.2, maxY: fy + 0.04, surface: 'Rooftop' });
      collision.addBox({ cx: cx + 1.1, cz: cz - 1.1, halfW: (bw - 2.2) * 0.5, halfD: (bd - 2.2) * 0.5, cosA: 1, sinA: 0, minY: fy, maxY: fy + upperH - 0.1, surface: 'Retaining Wall' });
    }
    // Roof slab + Vertical Grey Drainpipes running down concrete piers + East Exterior Staircase (`Image 3`!)
    batcher.addGeometry('concreteWall', unitBox, cx, baseY + totalH, cz, 0, bw + 0.5, 0.35, bd + 0.5);
    collision.addBox({ cx, cz, halfW: bw * 0.5, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: baseY + totalH - 0.2, maxY: baseY + totalH + 0.2, surface: 'Rooftop' });
    for (const px of [231.2, 237.8, 244.8]) {
      batcher.addGeometry('stainless', unitCyl, px, baseY + totalH * 0.5, z1 + 0.16, 0, 0.12, totalH, 0.12);
    }
    for (let fl = 0; fl < 4; fl++) {
      const fBase = fl === 0 ? baseY : baseY + gfH + (fl - 1) * upperH;
      const fRise = fl === 0 ? gfH : upperH;
      const steps = 8;
      for (let st = 0; st < steps; st++) {
        const sy = fBase + ((st + 1) / steps) * fRise;
        const sz = z0 + 1.5 + (st / steps) * (bd - 3.0);
        batcher.addGeometry('metalDark', unitBox, x1 + 0.9, sy - 0.08, sz, 0, 1.6, 0.16, 1.2);
        collision.addBox({ cx: x1 + 0.9, cz: sz, halfW: 0.8, halfD: 0.7, cosA: 1, sinA: 0, minY: fBase, maxY: sy, surface: 'Stairs', noHorizontalBlock: true });
      }
      batcher.addGeometry('metalDark', unitBox, x1 + 0.85, fBase + fRise - 0.08, z1 - 0.8, 0, 1.8, 0.16, 1.8);
      collision.addBox({ cx: x1 + 0.85, cz: z1 - 0.8, halfW: 0.9, halfD: 0.9, cosA: 1, sinA: 0, minY: fBase + fRise - 0.2, maxY: fBase + fRise + 0.04, surface: 'Balcony' });
    }

    // 4. Sidewalk Props (Red Japan Post Mailbox, 30/No-Parking Sign, Delivery Crates, Exhaust Duct & Bikes, Image 3!)
    // Red double-slot Japan Post mailbox (`郵便ポスト`) at South-West corner
    batcher.addGeometry('metalDark', unitCyl, 232.6, baseY + 0.35, z1 + 1.25, 0, 0.22, 0.7, 0.22);
    batcher.addGeometry('shrineRed', unitBox, 232.6, baseY + 0.96, z1 + 1.25, 0, 0.68, 0.72, 0.56);
    batcher.addGeometry('trimWhite', unitBox, 232.6, baseY + 1.16, z1 + 1.54, 0, 0.42, 0.08, 0.04);

    // Pole with "30" speed limit + No-Parking sign
    batcher.addGeometry('stainless', unitCyl, 230.2, baseY + 1.65, z1 + 1.75, 0, 0.08, 3.3, 0.08);
    const sign30Mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.36), sign30Mat);
    sign30Mesh.position.set(230.2, baseY + 2.65, z1 + 1.82);
    scene.add(sign30Mesh);
    disposableGeos.push(sign30Mesh.geometry);

    // Stacked blue/green delivery crates + grey exhaust pipe elbow & AC unit + parked bikes on West sidewalk
    batcher.addGeometry('netGreen', unitBox, x0 - 0.55, baseY + 0.42, -226.4, 0, 0.65, 0.75, 0.85);
    batcher.addGeometry('roofBlue', unitBox, x0 - 0.55, baseY + 0.92, -226.4, 0, 0.6, 0.35, 0.8);
    batcher.addGeometry('stainless', unitCyl, x0 - 0.38, baseY + 1.65, -227.5, 0, 0.22, 2.8, 0.22);
    batcher.addGeometry('trimWhite', unitBox, x0 - 0.48, baseY + 0.6, -228.5, 0, 0.52, 0.88, 0.95);
    for (const bz of [-221.2, -222.1]) {
      batcher.addGeometry('metalDark', unitCyl, x0 - 0.75, baseY + 0.34, bz, Math.PI / 2, 0.58, 0.08, 0.58, Math.PI / 2);
      batcher.addGeometry('metalDark', unitCyl, x0 - 1.65, baseY + 0.34, bz, Math.PI / 2, 0.58, 0.08, 0.58, Math.PI / 2);
      batcher.addGeometry('clapboardBlue', unitBox, x0 - 1.2, baseY + 0.66, bz, 0, 0.95, 0.08, 0.08);
    }

    minimapBuildings.push({ x: cx, z: cz, w: bw, d: bd, angle: 0 });
  }
  addKonbiniCornerBlock();

  // A9. Higashiyama Uphill Lane, Machiya Pottery Shop, Traffic Cones & 4-Story Corner Apartment (Image 2!)
  function addHigashiyamaSlope() {
    // 1. 4-Story Dual-Tone Corner Apartment at the Curve (X=322, Z=-287, angled down street)
    const ax = 322.0;
    const az = -287.0;
    const ang = -0.58;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const aY = getTerrainHeight(ax, az);
    const aw = 14.2;
    const ad = 10.6;
    const lowerH = 6.2; // brown brick tile lower 2 floors
    const upperH = 6.2; // off-white stucco upper 2 floors

    const toApt = (lx: number, lz: number): [number, number] => [
      ax + lx * cosA + lz * sinA,
      az - lx * sinA + lz * cosA,
    ];

    // Brown tile 1F–2F + White stucco 3F–4F + Pitched Charcoal Roof + Rooftop TV Yagi Antennas (`Image 2`!)
    batcher.addGeometry('woodSlat', unitBox, ax, aY + lowerH * 0.5, az, ang, aw, lowerH, ad);
    batcher.addGeometry('stuccoWarm', unitBox, ax, aY + lowerH + upperH * 0.5, az, ang, aw, upperH, ad);
    batcher.addGeometry('roofCharcoal', unitGable, ax, aY + lowerH + upperH, az, ang, aw + 0.9, 2.2, ad + 0.9);
    // Stepped cantilevered balconies on South-Southwest street face
    for (let fl = 1; fl < 4; fl++) {
      const by = aY + fl * 3.1;
      const [bx, bz] = toApt(0, ad * 0.5 + 0.55);
      batcher.addGeometry(fl >= 2 ? 'trimWhite' : 'woodSlat', unitBox, bx, by + 0.5, bz, ang, aw - 1.2, 1.0, 1.1);
      batcher.addGeometry('window', unitBox, bx, by + 1.7, bz - 0.52, ang, aw - 2.4, 1.4, 0.14);
    }
    // Dual rooftop Yagi TV antennas
    for (const [tx, tz] of [
      [-3.5, -1.5],
      [3.5, 1.0],
    ] as const) {
      const [rx, rz] = toApt(tx, tz);
      const roofY = aY + lowerH + upperH + 1.8;
      batcher.addGeometry('stainless', unitCyl, rx, roofY + 1.4, rz, 0, 0.08, 2.8, 0.08);
      batcher.addGeometry('stainless', unitBox, rx, roofY + 2.4, rz, ang, 1.8, 0.06, 0.06);
      batcher.addGeometry('stainless', unitBox, rx, roofY + 2.4, rz, ang, 0.06, 0.06, 1.4);
    }
    collision.addBox({ cx: ax, cz: az, halfW: aw * 0.5, halfD: ad * 0.5, cosA, sinA, minY: aY, maxY: aY + lowerH + upperH, surface: 'Retaining Wall' });
    collision.addPitchedRoof({ cx: ax, cz: az, halfW: aw * 0.5 + 0.45, halfD: ad * 0.5 + 0.45, cosA, sinA, eaveY: aY + lowerH + upperH, ridgeY: aY + lowerH + upperH + 2.2, ridgeAlongZ: false });
    minimapBuildings.push({ x: ax, z: az, w: aw, d: ad, angle: ang });

    // 2. Left Uphill Traditional Machiya Shops + Vertical Pottery Kanji Sign ("窯陶芸館", Image 2!)
    const potteryMat = new THREE.MeshStandardMaterial({ map: textures.potterySign, roughness: 0.55 });
    disposableMats.push(potteryMat);
    for (const [mx, mz, mh, isPottery] of [
      [278.5, -255.0, 7.2, true],
      [288.5, -262.5, 6.4, false],
      [298.5, -270.0, 6.4, false],
    ] as const) {
      const my = getTerrainHeight(mx, mz);
      batcher.addGeometry('yakisugiWall', unitBox, mx, my + mh * 0.5, mz, -0.62, 8.6, mh, 7.6);
      batcher.addGeometry('koshiScreen', unitBox, mx + 2.3, my + 1.5, mz + 3.1, -0.62, 6.2, 2.6, 0.16);
      batcher.addGeometry('roofCharcoal', unitGable, mx, my + mh, mz, -0.62, 9.4, 1.9, 8.4);
      batcher.addGeometry('indoorLeaf', unitBox, mx + 2.8, my + 0.45, mz + 3.6, 0, 0.65, 0.75, 0.65);
      collision.addBox({ cx: mx, cz: mz, halfW: 4.3, halfD: 3.8, cosA: Math.cos(-0.62), sinA: Math.sin(-0.62), minY: my, maxY: my + mh, surface: 'Retaining Wall' });
      minimapBuildings.push({ x: mx, z: mz, w: 8.6, d: 7.6, angle: -0.62 });
      if (isPottery) {
        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 2.2), potteryMat);
        signMesh.position.set(mx + 3.1, my + 4.4, mz + 3.55);
        signMesh.rotation.y = -0.62;
        scene.add(signMesh);
        disposableGeos.push(signMesh.geometry);
      }
    }

    // 3. Right Uphill Curb Details: 4 Red Traffic Cones, Blue Boss Vending Machine & Stone Wall (Image 2!)
    for (let c = 0; c < 4; c++) {
      const t = c / 3;
      const tcx = THREE.MathUtils.lerp(285.0, 297.5, t);
      const tcz = THREE.MathUtils.lerp(-241.5, -250.0, t);
      const tcy = getTerrainHeight(tcx, tcz);
      batcher.addGeometry('shrineRed', unitCyl, tcx, tcy + 0.36, tcz, 0, 0.24, 0.72, 0.24);
      batcher.addGeometry('trimWhite', unitCyl, tcx, tcy + 0.42, tcz, 0, 0.2, 0.14, 0.2);
    }
    const vmx = 301.2;
    const vmz = -252.8;
    const vmy = getTerrainHeight(vmx, vmz);
    batcher.addGeometry('vending', unitBox, vmx, vmy + 1.0, vmz, -0.62, 1.25, 2.0, 0.85);
    batcher.addGeometry('stoneWall', unitBox, 306.5, vmy + 2.4, -251.5, -0.62, 22.0, 5.2, 1.8);
    collision.addBox({ cx: 306.5, cz: -251.5, halfW: 11.0, halfD: 0.9, cosA: Math.cos(-0.62), sinA: Math.sin(-0.62), minY: vmy - 1, maxY: vmy + 5.0, surface: 'Retaining Wall' });
  }
  addHigashiyamaSlope();

  // A10. Shiozaki Chūō Downtown City District (X∈[348, 574], Z∈[32, 278])
  //      4-Lane Boulevard, Crosswalks, Traffic Signal Gantries, Walkable Skywalk Overpass,
  //      9-Story Glass Skyscraper & Square Mall, City Hall w/ Helipad, Business Hotel & Cafe,
  //      Neon Pencil Shopping Buildings, 3-Level Parking Deck, Street Trees, Bus Stops & Taxis
  function addDowntownCityDistrict() {
    const cityTreesMat = new THREE.MeshStandardMaterial({ color: 0x459448, roughness: 0.8 });
    const cityTrunkMat = new THREE.MeshStandardMaterial({ color: 0x574133, roughness: 0.9 });
    const billboardMat = new THREE.MeshStandardMaterial({
      map: textures.cityBillboardA,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.cityBillboardA,
      emissiveIntensity: 0.32,
      roughness: 0.38,
    });
    const neonVertMat = new THREE.MeshStandardMaterial({
      map: textures.cityNeonVertical,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.cityNeonVertical,
      emissiveIntensity: 0.42,
      roughness: 0.35,
    });
    const helipadMat = new THREE.MeshStandardMaterial({ map: textures.cityHelipad, roughness: 0.78 });
    disposableMats.push(cityTreesMat, cityTrunkMat, billboardMat, neonVertMat, helipadMat);

    // Helper: Sidewalk City Block Slab + Curb Rim
    const addCityBlockPad = (bx: number, bz: number, bw: number, bd: number) => {
      const py = getTerrainHeight(bx, bz);
      batcher.addGeometry('alleyStone', unitBox, bx, py - 0.16, bz, 0, bw, 0.56, bd);
      batcher.addGeometry('concreteWall', unitBox, bx, py - 0.18, bz, 0, bw + 0.18, 0.5, bd + 0.18);
      collision.addBox({
        cx: bx,
        cz: bz,
        halfW: bw * 0.5,
        halfD: bd * 0.5,
        cosA: 1,
        sinA: 0,
        minY: py - 0.8,
        maxY: py + 0.12,
        surface: 'Street',
        noHorizontalBlock: true,
      });
      return py + 0.12;
    };

    // Helper: Painted White Pedestrian Zebra Crosswalk & Stop Line
    const addZebraCrosswalk = (cx: number, cz: number, length: number, alongZ: boolean) => {
      const cy = getTerrainHeight(cx, cz) + 0.05;
      const stripes = Math.max(4, Math.floor(length / 1.45));
      for (let i = 0; i < stripes; i++) {
        const off = (i - (stripes - 1) * 0.5) * 1.45;
        if (alongZ) {
          batcher.addGeometry('trimWhite', unitBox, cx + off, cy, cz, 0, 0.65, 0.03, 2.8);
        } else {
          batcher.addGeometry('trimWhite', unitBox, cx, cy, cz + off, 0, 2.8, 0.03, 0.65);
        }
      }
    };

    // Helper: 4-Way Japanese Traffic Signal Pole & Arm (信号機)
    const addTrafficSignal = (px: number, pz: number, armAngle: number, isGreen: boolean) => {
      const py = getTerrainHeight(px, pz);
      const cosA = Math.cos(armAngle);
      const sinA = Math.sin(armAngle);
      batcher.addGeometry('stainless', unitCyl, px, py + 2.9, pz, 0, 0.24, 5.8, 0.24);
      const ax = px + cosA * 2.1;
      const az = pz - sinA * 2.1;
      batcher.addGeometry('stainless', unitBox, ax, py + 5.4, az, armAngle, 4.2, 0.16, 0.16);
      // Signal box & 3 colored lamps
      const bx = px + cosA * 3.1;
      const bz = pz - sinA * 3.1;
      batcher.addGeometry('metalDark', unitBox, bx, py + 5.05, bz, armAngle, 1.45, 0.48, 0.34);
      batcher.addGeometry(isGreen ? 'signalGreen' : 'signalRed', unitCyl, bx, py + 5.05, bz, 0, 0.24, 0.38, 0.24);
      // Pedestrian signal box lower on pole
      batcher.addGeometry('metalDark', unitBox, px + cosA * 0.35, py + 2.75, pz - sinA * 0.35, armAngle, 0.32, 0.58, 0.28);
      batcher.addGeometry(isGreen ? 'signalGreen' : 'signalRed', unitBox, px + cosA * 0.5, py + 2.75, pz - sinA * 0.5, armAngle, 0.08, 0.22, 0.18);
    };

    // Helper: Sleek Urban Cobrahead Dual-Arm Boulevard Streetlamp
    const addUrbanStreetlamp = (lx: number, lz: number, yaw: number) => {
      const ly = getTerrainHeight(lx, lz);
      batcher.addGeometry('metalDark', unitCyl, lx, ly + 3.8, lz, 0, 0.2, 7.6, 0.2);
      batcher.addGeometry('metalDark', unitBox, lx, ly + 7.55, lz, yaw, 2.6, 0.14, 0.14);
      batcher.addGeometry('lampGlow', unitBox, lx + Math.cos(yaw) * 1.1, ly + 7.45, lz - Math.sin(yaw) * 1.1, yaw, 0.65, 0.14, 0.32);
      batcher.addGeometry('lampGlow', unitBox, lx - Math.cos(yaw) * 1.1, ly + 7.45, lz + Math.sin(yaw) * 1.1, yaw, 0.65, 0.14, 0.32);
    };

    // Helper: Urban Sidewalk Street Tree in Concrete Planter
    const addStreetTree = (tx: number, tz: number, heightScale = 1.0) => {
      const ty = getTerrainHeight(tx, tz) + 0.1;
      batcher.addGeometry('stoneWall', unitBox, tx, ty + 0.2, tz, 0, 1.75, 0.4, 1.75);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 3.4 * heightScale, 7), cityTrunkMat);
      trunk.position.set(tx, ty + 1.7 * heightScale, tz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * heightScale, 1), cityTreesMat);
      crown.position.set(tx, ty + 4.1 * heightScale, tz);
      crown.scale.set(1.15, 1.05, 1.15);
      crown.castShadow = !isSoftwareGl;
      scene.add(trunk, crown);
      disposableGeos.push(trunk.geometry, crown.geometry);
    };

    // Helper: Parked Urban Sedan or Yellow Coastal Taxi
    const addUrbanCar = (cx: number, cz: number, yaw: number, isTaxi: boolean) => {
      const cy = getTerrainHeight(cx, cz) + 0.04;
      const bodyBucket = isTaxi ? 'taxiYellow' : 'clapboardBlue';
      batcher.addGeometry(bodyBucket, unitBox, cx, cy + 0.56, cz, yaw, 1.82, 0.68, 4.3);
      batcher.addGeometry(bodyBucket, unitBox, cx, cy + 1.15, cz, yaw, 1.56, 0.58, 2.35);
      batcher.addGeometry('window', unitBox, cx, cy + 1.16, cz, yaw, 1.6, 0.44, 2.05);
      if (isTaxi) {
        batcher.addGeometry('lampGlow', unitBox, cx, cy + 1.52, cz, yaw, 0.45, 0.16, 0.25);
      }
      const cosA = Math.cos(yaw);
      const sinA = Math.sin(yaw);
      for (const [wx, wz] of [
        [-0.86, 1.28],
        [0.86, 1.28],
        [-0.86, -1.28],
        [0.86, -1.28],
      ] as const) {
        batcher.addGeometry('metalDark', unitCyl, cx + wx * cosA + wz * sinA, cy + 0.32, cz - wx * sinA + wz * cosA, yaw, 0.62, 0.22, 0.62, 0, Math.PI / 2);
      }
    };

    // 1. Lay out 6 Core Urban Sidewalk City Blocks + Outer Avenue Blocks
    const sw1Y = addCityBlockPad(426.5, 180.5, 50.0, 54.0); // City Hall & Civic Plaza
    const se1Y = addCityBlockPad(496.0, 180.5, 54.0, 54.0); // Grand Tower & Square Mall
    const nw1Y = addCityBlockPad(426.5, 109.5, 50.0, 54.0); // Ekimae Business Hotel & Cafe
    const ne1Y = addCityBlockPad(496.0, 109.5, 54.0, 54.0); // Neon Shōtengai Pencil Buildings
    const sw2Y = addCityBlockPad(426.5, 244.0, 50.0, 42.0); // Harbor Tower Apartments
    const se2Y = addCityBlockPad(496.0, 246.0, 54.0, 46.0); // Bayfront Mall & Bus Terminal
    const nw2Y = addCityBlockPad(426.5, 52.0, 50.0, 28.0);  // North Urban Condo Block
    const ne2Y = addCityBlockPad(496.0, 52.0, 54.0, 28.0);  // 3-Level Urban Parking Deck

    // 2. Crosswalks, Stop Lines & 4-Way Traffic Signal Gantries at Main Downtown Crossroads
    for (const [ix, iz, wNS, wEW] of [
      [460, 145, 12.2, 10.6],
      [460, 215, 12.2, 9.4],
      [460, 75, 12.2, 8.6],
      [395, 145, 8.2, 10.6],
      [530, 145, 8.2, 10.6],
    ] as const) {
      addZebraCrosswalk(ix, iz - 8.4, wNS, true);
      addZebraCrosswalk(ix, iz + 8.4, wNS, true);
      addZebraCrosswalk(ix - 9.2, iz, wEW, false);
      addZebraCrosswalk(ix + 9.2, iz, wEW, false);
    }
    // Traffic light gantries at the two primary Chūō Boulevard intersections
    addTrafficSignal(451.5, 152.8, Math.PI * 0.5, true);
    addTrafficSignal(468.5, 137.2, -Math.PI * 0.5, true);
    addTrafficSignal(451.5, 137.2, 0, false);
    addTrafficSignal(468.5, 152.8, Math.PI, false);
    addTrafficSignal(451.5, 222.0, Math.PI * 0.5, true);
    addTrafficSignal(468.5, 208.0, -Math.PI * 0.5, true);

    // 3. Iconic Walkable Steel Pedestrian Overpass ("塩崎駅前歩道橋" at Z=178 spanning X=448..472 over Chūō Blvd!)
    const ovZ = 178.0;
    const ovBaseY = getTerrainHeight(460, ovZ);
    const deckY = ovBaseY + 5.65;
    batcher.addGeometry('trimWhite', unitBox, 460.0, deckY - 0.18, ovZ, 0, 22.8, 0.36, 3.6);
    batcher.addGeometry('asphaltDark', unitBox, 460.0, deckY + 0.02, ovZ, 0, 22.4, 0.06, 3.2);
    batcher.addGeometry('stainless', unitBox, 460.0, deckY + 0.65, ovZ - 1.72, 0, 22.8, 1.15, 0.1);
    batcher.addGeometry('stainless', unitBox, 460.0, deckY + 0.65, ovZ + 1.72, 0, 22.8, 1.15, 0.1);
    collision.addBox({ cx: 460.0, cz: ovZ, halfW: 11.4, halfD: 1.8, cosA: 1, sinA: 0, minY: deckY - 0.4, maxY: deckY + 0.05, surface: 'Parkour Bridge', noHorizontalBlock: false });
    // Support pillars & dual walkable staircases descending South along West & East sidewalks
    for (const sx of [449.4, 470.6]) {
      batcher.addGeometry('stainless', unitCyl, sx, ovBaseY + 2.8, ovZ, 0, 0.46, 5.6, 0.46);
      batcher.addGeometry('trimWhite', unitBox, sx, deckY - 0.18, ovZ + 1.6, 0, 2.4, 0.36, 2.6);
      collision.addBox({ cx: sx, cz: ovZ + 1.6, halfW: 1.2, halfD: 1.3, cosA: 1, sinA: 0, minY: deckY - 0.4, maxY: deckY + 0.05, surface: 'Parkour Bridge', noHorizontalBlock: true });
      const steps = 14;
      for (let st = 0; st < steps; st++) {
        const t = (st + 0.5) / steps;
        const sy = THREE.MathUtils.lerp(deckY, ovBaseY + 0.12, t);
        const sz = ovZ + 2.8 + t * 9.8;
        batcher.addGeometry('concreteWall', unitBox, sx, sy - 0.12, sz, 0, 2.2, 0.24, 0.82);
        collision.addBox({ cx: sx, cz: sz, halfW: 1.1, halfD: 0.45, cosA: 1, sinA: 0, minY: ovBaseY, maxY: sy, surface: 'Stairs', noHorizontalBlock: true });
      }
      batcher.addGeometry('stainless', unitBox, sx - 1.05, (deckY + ovBaseY) * 0.5 + 0.6, ovZ + 7.7, 0, 0.08, 0.1, 10.6, 0.52);
      batcher.addGeometry('stainless', unitBox, sx + 1.05, (deckY + ovBaseY) * 0.5 + 0.6, ovZ + 7.7, 0, 0.08, 0.1, 10.6, 0.52);
    }

    // 4. SE Hero Block: Shiozaki Grand Tower & Square Mall (3F Enterable Atrium Podium + 9-Story Glass Skyscraper, [496, 180.5])
    {
      const bx = 496.0;
      const bz = 180.5;
      const podW = 42.0;
      const podD = 42.0;
      const podH = 10.2; // 3 commercial floors
      const towW = 24.0;
      const towD = 22.0;
      const towH = 21.0; // +6 upper glass tower floors -> 31.2m tall landmark!

      // Enterable ground-floor mall atrium lobby facing Chūō Boulevard (West face X=475)
      batcher.addGeometry('counterStone', unitBox, bx, se1Y + 0.05, bz, 0, podW, 0.1, podD);
      batcher.addGeometry('officePanel', unitBox, bx + 6.0, se1Y + podH * 0.5, bz, 0, podW - 12.0, podH, podD - 0.4);
      batcher.addGeometry('officePanel', unitBox, bx, se1Y + podH * 0.5, bz - podD * 0.5 + 0.3, 0, podW, podH, 0.6);
      batcher.addGeometry('officePanel', unitBox, bx, se1Y + podH * 0.5, bz + podD * 0.5 - 0.3, 0, podW, podH, 0.6);
      // West entrance glass arcade pillars + wide open doorway X=475, Z∈[176..185]
      batcher.addGeometry('officePanel', unitBox, 475.3, se1Y + podH * 0.5, 167.5, 0, 0.6, podH, 16.0);
      batcher.addGeometry('officePanel', unitBox, 475.3, se1Y + podH * 0.5, 193.5, 0, 0.6, podH, 16.0);
      batcher.addGeometry('officePanel', unitBox, 475.3, se1Y + 7.2, bz, 0, 0.6, 6.0, 10.0);
      batcher.addGeometry('classroomGlass', unitBox, 475.2, se1Y + 6.6, bz, 0, 0.12, 4.4, podD - 4.0);
      // Mall Interior: Polished atrium floor, display island, warm pendant orbs & interior stairs up to 2F balcony!
      batcher.addGeometry('woodPlank', unitBox, 480.5, se1Y + 0.55, 174.0, 0, 2.2, 1.0, 5.2);
      batcher.addGeometry('lampGlow', unitCyl, 480.5, se1Y + 5.8, bz, 0, 1.4, 0.45, 1.4);
      for (let st = 0; st < 10; st++) {
        const sy = se1Y + ((st + 1) / 10) * 3.6;
        const sz = 186.0 + st * 0.65;
        batcher.addGeometry('woodPlank', unitBox, 481.5, sy - 0.1, sz, 0, 2.4, 0.2, 0.72);
        collision.addBox({ cx: 481.5, cz: sz, halfW: 1.2, halfD: 0.4, cosA: 1, sinA: 0, minY: se1Y, maxY: sy, surface: 'Stairs', noHorizontalBlock: true });
      }
      // Podium roof deck (y = se1Y + podH)
      batcher.addGeometry('concreteWall', unitBox, bx, se1Y + podH - 0.18, bz, 0, podW + 0.8, 0.36, podD + 0.8);
      collision.addBox({ cx: bx, cz: bz, halfW: podW * 0.5, halfD: podD * 0.5, cosA: 1, sinA: 0, minY: se1Y + podH - 0.4, maxY: se1Y + podH, surface: 'Rooftop' });
      collision.addBox({ cx: bx + 6.0, cz: bz, halfW: (podW - 12.0) * 0.5, halfD: podD * 0.5, cosA: 1, sinA: 0, minY: se1Y, maxY: se1Y + podH, surface: 'Retaining Wall' });
      collision.addBox({ cx: 475.3, cz: 167.5, halfW: 0.35, halfD: 8.0, cosA: 1, sinA: 0, minY: se1Y, maxY: se1Y + podH, surface: 'Retaining Wall' });
      collision.addBox({ cx: 475.3, cz: 193.5, halfW: 0.35, halfD: 8.0, cosA: 1, sinA: 0, minY: se1Y, maxY: se1Y + podH, surface: 'Retaining Wall' });

      // "SHIOZAKI SQUARE" Illuminated Facade Billboard above Mall Entrance
      const mallSign = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 4.2), billboardMat);
      mallSign.position.set(474.75, se1Y + 7.4, bz);
      mallSign.rotation.y = -Math.PI / 2;
      scene.add(mallSign);
      disposableGeos.push(mallSign.geometry);

      // 9-Story Glass Curtain-Wall Skyscraper Shaft rising from Podium Roof
      const towBase = se1Y + podH;
      const tx = bx + 4.0;
      batcher.addGeometry('glassCurtain', unitBox, tx, towBase + towH * 0.5, bz, 0, towW, towH, towD);
      // Vertical architectural corner fins + horizontal parapet + rooftop HVAC + glowing beacon spire
      for (const cxOff of [-towW * 0.5, 0, towW * 0.5]) {
        batcher.addGeometry('metalDark', unitBox, tx + cxOff, towBase + towH * 0.5, bz + towD * 0.5 + 0.12, 0, 0.45, towH, 0.35);
        batcher.addGeometry('metalDark', unitBox, tx + cxOff, towBase + towH * 0.5, bz - towD * 0.5 - 0.12, 0, 0.45, towH, 0.35);
      }
      batcher.addGeometry('concreteWall', unitBox, tx, towBase + towH + 0.45, bz, 0, towW + 0.6, 0.9, towD + 0.6);
      batcher.addGeometry('acUnit', unitBox, tx - 5.0, towBase + towH + 1.8, bz - 4.0, 0, 5.2, 2.2, 4.4);
      batcher.addGeometry('stainless', unitCyl, tx + 5.5, towBase + towH + 4.8, bz + 3.5, 0, 0.18, 8.2, 0.18);
      batcher.addGeometry('signalRed', unitCyl, tx + 5.5, towBase + towH + 9.0, bz + 3.5, 0, 0.32, 0.38, 0.32);
      collision.addBox({ cx: tx, cz: bz, halfW: towW * 0.5, halfD: towD * 0.5, cosA: 1, sinA: 0, minY: towBase, maxY: towBase + towH + 0.9, surface: 'Rooftop' });
      minimapBuildings.push({ x: bx, z: bz, w: podW, d: podD, angle: 0 });
    }

    // 5. SW Hero Block: Shiozaki City Hall, Civic Plaza & Rooftop Helipad ([426.5, 180.5])
    {
      const bx = 420.5;
      const bz = 180.5;
      const bw = 28.0;
      const bd = 40.0;
      const hallH = 19.2; // 6-story modern civic hall
      // Open East Civic Plaza fronting Chūō Blvd (X ∈ [435..451]) with Clock Pillar & Benches
      batcher.addGeometry('counterStone', unitBox, 443.0, sw1Y + 0.04, bz, 0, 15.0, 0.08, 46.0);
      batcher.addGeometry('stainless', unitBox, 444.5, sw1Y + 3.2, 166.0, 0, 0.85, 6.4, 0.85);
      batcher.addGeometry('lampGlow', unitCyl, 444.5, sw1Y + 5.4, 166.0, 0, 1.05, 0.25, 1.05);
      for (const pz of [174, 186, 196]) {
        batcher.addGeometry('woodPlank', unitBox, 442.5, sw1Y + 0.42, pz, 0, 0.75, 0.1, 2.4);
      }
      // City Hall Main 6-Story Building + Pillared Ground-Floor Colonnade
      batcher.addGeometry('officePanel', unitBox, bx - 1.5, sw1Y + hallH * 0.5 + 1.8, bz, 0, bw - 3.0, hallH - 3.6, bd);
      batcher.addGeometry('glassCurtain', unitBox, bx + bw * 0.5 - 1.4, sw1Y + hallH * 0.5 + 2.0, bz, 0, 3.2, hallH - 4.0, bd - 6.0);
      for (let zCol = bz - 16; zCol <= bz + 16; zCol += 8) {
        batcher.addGeometry('concreteWall', unitBox, bx + bw * 0.5 - 0.6, sw1Y + 2.1, zCol, 0, 1.1, 4.2, 1.1);
      }
      // Rooftop Helipad ("H") & Parapet
      const roofY = sw1Y + hallH;
      batcher.addGeometry('concreteWall', unitBox, bx - 1.0, roofY + 0.25, bz, 0, bw + 0.6, 0.5, bd + 0.6);
      const hpMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 14.0), helipadMat);
      hpMesh.rotation.x = -Math.PI / 2;
      hpMesh.position.set(bx - 1.0, roofY + 0.52, bz);
      scene.add(hpMesh);
      disposableGeos.push(hpMesh.geometry);
      collision.addBox({ cx: bx - 1.0, cz: bz, halfW: bw * 0.5, halfD: bd * 0.5, cosA: 1, sinA: 0, minY: sw1Y, maxY: roofY + 0.5, surface: 'Rooftop' });
      minimapBuildings.push({ x: bx - 1.0, z: bz, w: bw, d: bd, angle: 0 });
    }

    // 6. NW Hero Block: Shiozaki Ekimae Business Hotel (7-Story Tower) + Enterable Corner Urban Cafe ([426.5, 109.5])
    {
      const hx = 423.0;
      const hz = 104.0;
      const hw = 36.0;
      const hd = 32.0;
      const hh = 23.8; // 7-story sleek hotel/office block
      batcher.addGeometry('officePanel', unitBox, hx, nw1Y + hh * 0.5, hz, 0, hw, hh, hd);
      batcher.addGeometry('glassCurtain', unitBox, hx + hw * 0.5 - 0.1, nw1Y + hh * 0.52, hz, 0, 0.28, hh - 4.2, hd - 4.0);
      batcher.addGeometry('concreteWall', unitBox, hx, nw1Y + hh + 0.4, hz, 0, hw + 0.6, 0.8, hd + 0.6);
      batcher.addGeometry('acUnit', unitBox, hx - 6.0, nw1Y + hh + 1.5, hz - 4.0, 0, 5.0, 1.8, 4.0);
      collision.addBox({ cx: hx, cz: hz, halfW: hw * 0.5, halfD: hd * 0.5, cosA: 1, sinA: 0, minY: nw1Y, maxY: nw1Y + hh + 0.8, surface: 'Rooftop' });
      minimapBuildings.push({ x: hx, z: hz, w: hw, d: hd, angle: 0 });

      // Ground-Floor Enterable Corner Cafe Pavilion facing Chūō x Station Intersection ([443.5, 128.5])
      const cfx = 443.5;
      const cfz = 128.5;
      batcher.addGeometry('woodPlank', unitBox, cfx, nw1Y + 0.05, cfz, 0, 10.4, 0.1, 10.4);
      batcher.addGeometry('woodSlat', unitBox, cfx - 5.0, nw1Y + 1.85, cfz, 0, 0.3, 3.6, 10.2);
      batcher.addGeometry('woodSlat', unitBox, cfx, nw1Y + 1.85, cfz - 5.0, 0, 10.2, 3.6, 0.3);
      batcher.addGeometry('awningRed', unitBox, cfx, nw1Y + 3.45, cfz + 5.6, 0, 10.6, 0.22, 2.2, 0.24);
      batcher.addGeometry('concreteWall', unitBox, cfx, nw1Y + 3.75, cfz, 0, 10.8, 0.35, 10.8);
      batcher.addGeometry('counterStone', unitBox, cfx - 2.6, nw1Y + 0.55, cfz - 1.8, 0, 4.2, 1.0, 1.1);
      batcher.addGeometry('lampGlow', unitCyl, cfx, nw1Y + 3.25, cfz, 0, 0.8, 0.35, 0.8);
      // Sidewalk patio cafe tables
      for (const txOff of [-2.4, 2.4]) {
        batcher.addGeometry('trimWhite', unitCyl, cfx + txOff, nw1Y + 0.72, cfz + 6.4, 0, 1.1, 0.08, 1.1);
        batcher.addGeometry('metalDark', unitCyl, cfx + txOff, nw1Y + 0.36, cfz + 6.4, 0, 0.12, 0.72, 0.12);
      }
      collision.addBox({ cx: cfx, cz: cfz, halfW: 5.4, halfD: 5.4, cosA: 1, sinA: 0, minY: nw1Y + 3.45, maxY: nw1Y + 3.9, surface: 'Rooftop', noHorizontalBlock: true });
    }

    // 7. NE Hero Block: Chūō Neon Shopping & Commercial Pencil Buildings (4 Tight Multi-Story Buildings, [496, 109.5])
    {
      const pencilDefs = [
        { cx: 479.0, cz: 124.5, w: 14.0, d: 15.0, h: 17.5, bucket: 'danchiWall', neon: 'neonPink', signSide: -1 },
        { cx: 479.0, cz: 106.5, w: 14.0, d: 16.0, h: 14.2, bucket: 'stuccoWarm', neon: 'neonCyan', signSide: -1 },
        { cx: 479.0, cz: 90.0, w: 14.0, d: 14.0, h: 20.4, bucket: 'officePanel', neon: 'neonAmber', signSide: -1 },
        { cx: 506.0, cz: 109.5, w: 28.0, d: 44.0, h: 16.0, bucket: 'concreteWall', neon: 'neonCyan', signSide: 1 },
      ] as const;

      for (const pb of pencilDefs) {
        batcher.addGeometry(pb.bucket, unitBox, pb.cx, ne1Y + pb.h * 0.5, pb.cz, 0, pb.w, pb.h, pb.d);
        batcher.addGeometry('window', unitBox, pb.cx + pb.signSide * (pb.w * 0.5 + 0.05), ne1Y + pb.h * 0.55, pb.cz, 0, 0.12, pb.h * 0.72, pb.d * 0.72);
        batcher.addGeometry('concreteWall', unitBox, pb.cx, ne1Y + pb.h + 0.25, pb.cz, 0, pb.w + 0.4, 0.5, pb.d + 0.4);
        batcher.addGeometry(pb.neon, unitBox, pb.cx + pb.signSide * (pb.w * 0.5 + 0.52), ne1Y + pb.h * 0.52, pb.cz + pb.d * 0.25, 0, 0.32, pb.h * 0.52, 0.85);
        collision.addBox({ cx: pb.cx, cz: pb.cz, halfW: pb.w * 0.5, halfD: pb.d * 0.5, cosA: 1, sinA: 0, minY: ne1Y, maxY: ne1Y + pb.h + 0.5, surface: 'Rooftop' });
        minimapBuildings.push({ x: pb.cx, z: pb.cz, w: pb.w, d: pb.d, angle: 0 });
      }
      // Vertical Japanese Shopping District Signboard projecting toward Chūō Blvd
      const vSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.2), neonVertMat);
      vSign.position.set(471.4, ne1Y + 9.2, 124.5);
      vSign.rotation.y = -Math.PI / 2;
      const vSign2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.2), neonVertMat);
      vSign2.position.set(471.4, ne1Y + 11.4, 90.0);
      vSign2.rotation.y = -Math.PI / 2;
      scene.add(vSign, vSign2);
      disposableGeos.push(vSign.geometry, vSign2.geometry);

      // Ground-floor colorful shop awnings along Chūō Blvd East Sidewalk
      for (const [az, col] of [
        [124.5, 'awningRed'],
        [106.5, 'roofTeal'],
        [90.0, 'roofBlue'],
      ] as const) {
        batcher.addGeometry(col, unitBox, 471.0, ne1Y + 3.1, az, 0, 2.0, 0.22, 12.0, 0, 0.22);
        batcher.addGeometry('lampGlow', unitBox, 471.95, ne1Y + 1.65, az, 0, 0.1, 2.4, 9.5);
      }
      // Exterior steel fire-escape stairs between Pencil Building 1 & 2 (Parkour access!)
      for (let fl = 0; fl < 4; fl++) {
        const fy = ne1Y + fl * 3.5;
        for (let st = 0; st < 7; st++) {
          const sy = fy + ((st + 1) / 7) * 3.5;
          const sx = 472.4 + (st / 7) * 4.5;
          batcher.addGeometry('metalDark', unitBox, sx, sy - 0.08, 115.6, 0, 0.8, 0.14, 1.3);
          collision.addBox({ cx: sx, cz: 115.6, halfW: 0.45, halfD: 0.65, cosA: 1, sinA: 0, minY: fy, maxY: sy, surface: 'Stairs', noHorizontalBlock: true });
        }
      }
    }

    // 8. Bayfront Downtown Apartment & Retail Blocks + Bus Terminal + 3-Level Parking Garage
    // South-West Bayfront Block ([426.5, 244])
    for (const [ax, az, aw, ad, ah, bucket] of [
      [414.0, 244.0, 20.0, 32.0, 14.4, 'danchiWall'],
      [439.0, 244.0, 20.0, 32.0, 17.2, 'stuccoWarm'],
      [482.0, 246.0, 20.0, 34.0, 15.8, 'officePanel'],
      [508.0, 246.0, 22.0, 34.0, 12.8, 'clapboardBlue'],
      [414.0, 52.0, 20.0, 20.0, 14.0, 'danchiWall'],
      [439.0, 52.0, 20.0, 20.0, 16.8, 'officePanel'],
    ] as const) {
      const ay = getTerrainHeight(ax, az) + 0.12;
      batcher.addGeometry(bucket, unitBox, ax, ay + ah * 0.5, az, 0, aw, ah, ad);
      batcher.addGeometry('window', unitBox, ax, ay + ah * 0.52, az + ad * 0.5 + 0.05, 0, aw * 0.78, ah * 0.74, 0.12);
      batcher.addGeometry('window', unitBox, ax, ay + ah * 0.52, az - ad * 0.5 - 0.05, 0, aw * 0.78, ah * 0.74, 0.12);
      batcher.addGeometry('concreteWall', unitBox, ax, ay + ah + 0.25, az, 0, aw + 0.5, 0.5, ad + 0.5);
      // Ground-floor glass retail front & awnings on bayfront blocks
      if (az > 200) {
        batcher.addGeometry('lampGlow', unitBox, ax, ay + 1.5, az + ad * 0.5 + 0.08, 0, aw * 0.75, 2.2, 0.1);
        batcher.addGeometry('roofTeal', unitBox, ax, ay + 2.85, az + ad * 0.5 + 0.85, 0, aw * 0.85, 0.2, 1.6, 0.22);
      }
      collision.addBox({ cx: ax, cz: az, halfW: aw * 0.5, halfD: ad * 0.5, cosA: 1, sinA: 0, minY: ay, maxY: ay + ah + 0.5, surface: 'Rooftop' });
      minimapBuildings.push({ x: ax, z: az, w: aw, d: ad, angle: 0 });
    }

    // Outer West & East Avenue Mid-Rise Edge Buildings framing the Urban Grid
    for (const [ox, oz, ow, od, oh, bucket] of [
      [372.0, 180.0, 18.0, 42.0, 12.6, 'danchiWall'],
      [372.0, 110.0, 18.0, 42.0, 13.8, 'stuccoWarm'],
      [554.0, 180.0, 22.0, 42.0, 14.5, 'officePanel'],
      [554.0, 110.0, 22.0, 42.0, 13.2, 'danchiWall'],
    ] as const) {
      const oy = addCityBlockPad(ox, oz, ow + 6, od + 6);
      batcher.addGeometry(bucket, unitBox, ox, oy + oh * 0.5, oz, 0, ow, oh, od);
      batcher.addGeometry('window', unitBox, ox + (ox < 460 ? ow * 0.5 + 0.05 : -ow * 0.5 - 0.05), oy + oh * 0.52, oz, 0, 0.12, oh * 0.74, od * 0.78);
      batcher.addGeometry('concreteWall', unitBox, ox, oy + oh + 0.2, oz, 0, ow + 0.4, 0.4, od + 0.4);
      collision.addBox({ cx: ox, cz: oz, halfW: ow * 0.5, halfD: od * 0.5, cosA: 1, sinA: 0, minY: oy, maxY: oy + oh + 0.4, surface: 'Rooftop' });
      minimapBuildings.push({ x: ox, z: oz, w: ow, d: od, angle: 0 });
    }

    // 9. NE Uptown Block: Walkable 3-Level Urban Parking Garage ([496, 52])
    {
      const px = 496.0;
      const pz = 52.0;
      const pw = 42.0;
      const pd = 22.0;
      const lvlH = 3.2;
      for (let lv = 0; lv < 3; lv++) {
        const ly = ne2Y + lv * lvlH;
        batcher.addGeometry('concreteWall', unitBox, px, ly + 0.16, pz, 0, pw, 0.32, pd);
        batcher.addGeometry('concreteWall', unitBox, px, ly + 0.65, pz + pd * 0.5 - 0.15, 0, pw, 0.9, 0.28);
        batcher.addGeometry('concreteWall', unitBox, px, ly + 0.65, pz - pd * 0.5 + 0.15, 0, pw, 0.9, 0.28);
        collision.addBox({ cx: px, cz: pz, halfW: pw * 0.5, halfD: pd * 0.5, cosA: 1, sinA: 0, minY: ly, maxY: ly + 0.32, surface: 'Rooftop', noHorizontalBlock: lv < 2 });
        if (lv < 2) {
          for (const cxOff of [-16, 0, 16]) {
            batcher.addGeometry('concreteWall', unitBox, px + cxOff, ly + lvlH * 0.5, pz - 8, 0, 0.7, lvlH, 0.7);
            batcher.addGeometry('concreteWall', unitBox, px + cxOff, ly + lvlH * 0.5, pz + 8, 0, 0.7, lvlH, 0.7);
          }
          // Walkable interior vehicle ramp connecting decks on West end
          for (let r = 0; r < 8; r++) {
            const ry = ly + ((r + 1) / 8) * lvlH;
            const rx = px - 14.0 + r * 2.2;
            batcher.addGeometry('asphaltDark', unitBox, rx, ry - 0.1, pz - 4.5, 0, 2.4, 0.2, 4.4);
            collision.addBox({ cx: rx, cz: pz - 4.5, halfW: 1.25, halfD: 2.2, cosA: 1, sinA: 0, minY: ly, maxY: ry, surface: 'Stairs', noHorizontalBlock: true });
          }
        }
      }
      // Rooftop parked cars on parking deck level 3
      addUrbanCar(px + 8.0, pz + 5.0, Math.PI * 0.5, false);
      addUrbanCar(px + 14.0, pz + 5.0, Math.PI * 0.5, true);
      minimapBuildings.push({ x: px, z: pz, w: pw, d: pd, angle: 0 });
    }

    // 10. Downtown Boulevard Streetlamps, Ginkgo Street Trees, Bus Shelters, Vending Machines & Urban Taxis
    for (let z = 62; z <= 262; z += 32) {
      addUrbanStreetlamp(451.8, z, 0);
      addUrbanStreetlamp(468.2, z, Math.PI);
    }
    for (let x = 365; x <= 555; x += 32) {
      if (Math.abs(x - 460) < 12) continue;
      addUrbanStreetlamp(x, 137.5, Math.PI / 2);
      addUrbanStreetlamp(x, 152.5, -Math.PI / 2);
    }
    for (const tz of [95, 125, 165, 195, 232, 256]) {
      addStreetTree(450.2, tz, 1.05);
      addStreetTree(469.8, tz, 1.05);
    }
    // Harbor-front City Bus Terminal Shelter & Benches (Z=269)
    for (const bsx of [424, 496]) {
      const bsy = getTerrainHeight(bsx, 269.5);
      batcher.addGeometry('stainless', unitBox, bsx, bsy + 1.35, 269.5, 0, 6.2, 2.6, 0.14);
      batcher.addGeometry('classroomGlass', unitBox, bsx, bsy + 1.35, 269.6, 0, 5.8, 2.3, 0.08);
      batcher.addGeometry('roofTeal', unitBox, bsx, bsy + 2.7, 270.4, 0, 6.6, 0.16, 2.4);
      batcher.addGeometry('woodPlank', unitBox, bsx, bsy + 0.5, 270.2, 0, 4.4, 0.1, 0.6);
    }
    // Street-level Vending Machines & Red Mailboxes
    batcher.addGeometry('vending', unitBox, 449.2, sw1Y + 1.0, 162.0, -Math.PI / 2, 1.3, 2.0, 0.85);
    batcher.addGeometry('vending', unitBox, 471.2, ne1Y + 1.0, 132.0, Math.PI / 2, 1.3, 2.0, 0.85);
    batcher.addGeometry('shrineRed', unitBox, 449.2, nw1Y + 0.72, 134.0, 0, 0.65, 1.35, 0.55);

    // Parked Urban Taxis & Sedans along Chūō Boulevard & Station Ave!
    addUrbanCar(455.8, 198.0, 0, true);
    addUrbanCar(455.8, 189.0, 0, true);
    addUrbanCar(464.2, 118.0, Math.PI, false);
    addUrbanCar(464.2, 102.0, Math.PI, true);
    addUrbanCar(432.0, 149.2, Math.PI / 2, false);
    addUrbanCar(502.0, 140.8, -Math.PI / 2, true);
  }
  addDowntownCityDistrict();

  // --------------------------------------------------------------------------
  // 9C. Shiozaki Grand Central 4-Track Terminal & Dual-Track Monorail Loop
  // --------------------------------------------------------------------------
  const monorailCurve = buildMonorailLoopCurve();
  interface AnimatedHeavyTrain {
    group: THREE.Group;
    trackZ: number;
    direction: 1 | -1;
    speed: number;
    phase: number;
  }
  interface AnimatedMonorailTrain {
    cars: THREE.Group[];
    direction: 1 | -1;
    lateralOffset: number;
    speed: number;
    phase: number;
  }
  const heavyRailTrains: AnimatedHeavyTrain[] = [];
  const monorailTrains: AnimatedMonorailTrain[] = [];

  function addGrandCentralAndMonorailSystem() {
    const cx = 460.0;
    const groundY = 14.52;
    const viaductY = 20.5;
    const platformTopY = 21.05;
    const skybridgeY = 26.0;
    const monoDeckY = 26.8;

    const stationSignMat = new THREE.MeshBasicMaterial({ map: textures.stationSign });
    const depBoardMat = new THREE.MeshBasicMaterial({ map: textures.departureBoard });
    const tactilePlatMat = new THREE.MeshStandardMaterial({
      map: textures.tactileYellow,
      roughness: 0.72,
      metalness: 0.05,
    });
    const barrelGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbfe8ff,
      transparent: true,
      opacity: 0.25,
      roughness: 0.08,
      metalness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposableMats.push(stationSignMat, depBoardMat, tactilePlatMat, barrelGlassMat);

    // 1. Station Ground Concourse Floor & South Plaza Forecourt (X=396..524, Z=-48..14)
    batcher.addGeometry('alleyStone', unitBox, cx, groundY - 0.25, -17.0, 0, 128.0, 0.5, 62.0);
    batcher.addGeometry('concreteWall', unitBox, cx, groundY - 0.52, -17.0, 0, 130.0, 0.14, 64.0);
    collision.addBox({
      cx,
      cz: -17.0,
      halfW: 64.0,
      halfD: 31.0,
      cosA: 1,
      sinA: 0,
      minY: groundY - 0.6,
      maxY: groundY,
      surface: 'Street',
      noHorizontalBlock: true,
    });
    minimapBuildings.push({ x: cx, z: -28.0, w: 124, d: 40, angle: 0 });

    // South Plaza Planter Beds, Lamp Posts & Station Forecourt Taxis
    for (const pxOff of [-44, -26, 26, 44]) {
      batcher.addGeometry('stoneWall', unitBox, cx + pxOff, groundY + 0.3, 6.5, 0, 7.5, 0.6, 3.2);
      batcher.addGeometry('scrubOlive', unitBox, cx + pxOff, groundY + 0.72, 6.5, 0, 6.8, 0.36, 2.5);
      batcher.addGeometry('metalDark', unitCyl, cx + pxOff + 4.4, groundY + 3.2, 7.5, 0, 0.18, 6.4, 0.18);
      batcher.addGeometry('lampGlow', unitBox, cx + pxOff + 4.4, groundY + 6.45, 7.5, 0, 0.75, 0.22, 0.42);
    }

    // 2. South Grand Entrance Curtain Wall, Central Marquee Portal & Illuminated Clock
    // Framing glazed curtain walls leaving wide 24m open central entrance (X=448..472) & West entrance
    for (const wx of [416.0, 504.0]) {
      batcher.addGeometry('concreteWall', unitBox, wx, groundY + 3.0, -4.4, 0, 34.0, 6.0, 0.8);
      batcher.addGeometry('glassCurtain', unitBox, wx, groundY + 3.0, -4.3, 0, 30.0, 4.8, 0.92);
      collision.addBox({
        cx: wx,
        cz: -4.4,
        halfW: 17.0,
        halfD: 0.45,
        cosA: 1,
        sinA: 0,
        minY: groundY,
        maxY: groundY + 6.0,
        surface: 'Retaining Wall',
      });
    }
    // North outer station back enclosure wall (Z=-47.2, with twin side portals)
    batcher.addGeometry('officePanel', unitBox, cx, groundY + 3.0, -47.2, 0, 122.0, 6.0, 0.8);
    batcher.addGeometry('glassCurtain', unitBox, cx, groundY + 3.0, -47.1, 0, 110.0, 4.2, 0.92);
    collision.addBox({
      cx,
      cz: -47.2,
      halfW: 61.0,
      halfD: 0.45,
      cosA: 1,
      sinA: 0,
      minY: groundY,
      maxY: groundY + 6.0,
      surface: 'Retaining Wall',
    });

    // Monumental Entrance Canopy & Signboard over South Forecourt
    batcher.addGeometry('trimWhite', unitBox, cx, groundY + 6.2, -1.6, 0, 38.0, 0.9, 6.4);
    batcher.addGeometry('metalDark', unitBox, cx - 15.0, groundY + 3.1, 1.0, 0, 0.55, 6.2, 0.55);
    batcher.addGeometry('metalDark', unitBox, cx + 15.0, groundY + 3.1, 1.0, 0, 0.55, 6.2, 0.55);
    const frontSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(28.0, 4.4), stationSignMat);
    frontSignMesh.position.set(cx, groundY + 6.9, 1.65);
    scene.add(frontSignMesh);
    disposableGeos.push(frontSignMesh.geometry);

    // Grand Facade Station Clock Tower Ring above Marquee
    batcher.addGeometry('trimWhite', unitCyl, cx, groundY + 11.4, -3.6, 0, 4.4, 0.65, 4.4, Math.PI / 2);
    batcher.addGeometry('lampGlow', unitCyl, cx, groundY + 11.4, -3.32, 0, 3.6, 0.2, 3.6, Math.PI / 2);
    batcher.addGeometry('metalDark', unitBox, cx, groundY + 12.1, -3.15, 0, 0.22, 1.4, 0.12);
    batcher.addGeometry('metalDark', unitBox, cx + 0.55, groundY + 11.4, -3.15, 0, 1.1, 0.18, 0.12);

    // 3. Level 1 Ground Concourse Hall: Colonnade Pillars, Ticket Counters, IC Turnstiles, Shops & LED Boards
    for (let px = 402; px <= 518; px += 14.5) {
      for (const pz of [-9.5, -28.0, -44.5]) {
        batcher.addGeometry('stainless', unitCyl, px, groundY + 3.0, pz, 0, 0.72, 6.0, 0.72);
      }
    }
    // Hanging & Wall Live LED Departure Boards inside Concourse
    const concourseDepMain = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 4.8), depBoardMat);
    concourseDepMain.position.set(cx, groundY + 4.25, -13.2);
    const concourseDepBack = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 4.8), depBoardMat);
    concourseDepBack.position.set(cx, groundY + 4.25, -13.4);
    concourseDepBack.rotation.y = Math.PI;
    scene.add(concourseDepMain, concourseDepBack);
    disposableGeos.push(concourseDepMain.geometry, concourseDepBack.geometry);

    // Concourse Ticket Booth Hall (West Wing X=408..424, Z=-18..-10)
    batcher.addGeometry('officePanel', unitBox, 415.0, groundY + 1.8, -12.0, 0, 14.0, 3.6, 4.6);
    batcher.addGeometry('counterStone', unitBox, 415.0, groundY + 0.55, -14.8, 0, 13.6, 1.1, 1.2);
    batcher.addGeometry('lampGlow', unitBox, 415.0, groundY + 2.8, -14.35, 0, 12.4, 0.75, 0.18);
    batcher.addGeometry('neonCyan', unitBox, 415.0, groundY + 3.4, -14.4, 0, 13.2, 0.32, 0.24);
    collision.addBox({
      cx: 415.0,
      cz: -12.5,
      halfW: 7.0,
      halfD: 2.8,
      cosA: 1,
      sinA: 0,
      minY: groundY,
      maxY: groundY + 3.6,
      surface: 'Retaining Wall',
    });

    // Automated IC Card Turnstile Gate Array (across central concourse Z=-21.5)
    for (let gx = 445.0; gx <= 475.0; gx += 2.2) {
      if (Math.abs(gx - 460.0) < 2.1) continue; // Wide center accessibility aisle
      batcher.addGeometry('stainless', unitBox, gx, groundY + 0.55, -21.5, 0, 0.34, 1.1, 2.2);
      batcher.addGeometry('neonCyan', unitBox, gx, groundY + 1.12, -20.5, 0, 0.26, 0.08, 0.36);
      batcher.addGeometry('signalGreen', unitBox, gx, groundY + 0.85, -20.4, 0, 0.18, 0.18, 0.08);
    }

    // 4 Enterable Concourse Retail Shops (Ekiben Bento, Central Bakery, Coffee Stand, News & Books)
    const shopDefs = [
      { sx: 414.0, sz: -37.0, col: 'shrineRed', trim: 'awningRed' },
      { sx: 444.0, sz: -37.0, col: 'roofTeal', trim: 'neonCyan' },
      { sx: 476.0, sz: -37.0, col: 'woodPlank', trim: 'neonAmber' },
      { sx: 506.0, sz: -37.0, col: 'roofBlue', trim: 'neonPink' },
    ] as const;
    for (const sh of shopDefs) {
      batcher.addGeometry(sh.col, unitBox, sh.sx, groundY + 1.85, sh.sz - 2.6, 0, 12.2, 3.7, 4.4);
      batcher.addGeometry('lampGlow', unitBox, sh.sx, groundY + 1.9, sh.sz - 0.35, 0, 11.2, 2.4, 0.14);
      batcher.addGeometry('counterStone', unitBox, sh.sx, groundY + 0.55, sh.sz + 0.2, 0, 11.8, 1.1, 1.0);
      batcher.addGeometry(sh.trim, unitBox, sh.sx, groundY + 3.45, sh.sz + 0.55, 0, 12.4, 0.42, 1.8, 0.18);
      collision.addBox({
        cx: sh.sx,
        cz: sh.sz - 1.5,
        halfW: 6.1,
        halfD: 2.8,
        cosA: 1,
        sinA: 0,
        minY: groundY,
        maxY: groundY + 3.7,
        surface: 'Retaining Wall',
      });
    }

    // Concourse Waiting Benches & Central Clock Kiosk
    for (const bx of [436.0, 484.0]) {
      for (const bz of [-16.0, -29.0]) {
        batcher.addGeometry('woodPlank', unitBox, bx, groundY + 0.48, bz, 0, 4.8, 0.12, 1.1);
        batcher.addGeometry('metalDark', unitBox, bx - 1.8, groundY + 0.24, bz, 0, 0.2, 0.48, 0.8);
        batcher.addGeometry('metalDark', unitBox, bx + 1.8, groundY + 0.24, bz, 0, 0.2, 0.48, 0.8);
      }
    }

    // 4 Walkable Grand Staircases inside Island Platform Stairwells (Concourse y=14.52 -> Platforms y=21.05)
    const stairDefs = [
      { xStart: 416.0, xEnd: 428.0, platZ: -19.5 },
      { xStart: 504.0, xEnd: 492.0, platZ: -19.5 },
      { xStart: 416.0, xEnd: 428.0, platZ: -36.5 },
      { xStart: 504.0, xEnd: 492.0, platZ: -36.5 },
    ];
    for (const st of stairDefs) {
      const steps = 16;
      const dirSign = st.xEnd > st.xStart ? 1 : -1;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = THREE.MathUtils.lerp(groundY, platformTopY, t);
        const sx = THREE.MathUtils.lerp(st.xStart, st.xEnd, t);
        batcher.addGeometry('counterStone', unitBox, sx, sy - 0.18, st.platZ, 0, 0.85, 0.36, 3.0);
        collision.addBox({
          cx: sx,
          cz: st.platZ,
          halfW: 0.52,
          halfD: 1.5,
          cosA: 1,
          sinA: 0,
          minY: groundY,
          maxY: sy,
          surface: 'Stairs',
          noHorizontalBlock: true,
        });
      }
      // Handrails flanking each grand staircase
      const midX = (st.xStart + st.xEnd) * 0.5;
      const midY = (groundY + platformTopY) * 0.5 + 0.82;
      const runLen = Math.abs(st.xEnd - st.xStart);
      const pitchAng = Math.atan2(platformTopY - groundY, runLen) * dirSign;
      batcher.addGeometry('stainless', unitBox, midX, midY, st.platZ - 1.55, 0, runLen + 0.8, 0.12, 0.1, 0, pitchAng);
      batcher.addGeometry('stainless', unitBox, midX, midY, st.platZ + 1.55, 0, runLen + 0.8, 0.12, 0.1, 0, pitchAng);
    }

    // 4. Level 2 Heavy Rail Viaduct Deck, 4 Parallel Tracks & 2 Walkable Island Platforms
    const viaductStartX = 160.0;
    const viaductEndX = 780.0;
    const viaductLen = viaductEndX - viaductStartX;
    const viaductMidX = (viaductStartX + viaductEndX) * 0.5;
    // Outer solid viaduct outside station (X=160..403 and 517..780) + track strips inside station
    batcher.addGeometry('concreteWall', unitBox, 281.5, viaductY - 0.55, -28.0, 0, 243.0, 1.1, 36.0);
    batcher.addGeometry('concreteWall', unitBox, 648.5, viaductY - 0.55, -28.0, 0, 263.0, 1.1, 36.0);
    for (const [cz, cw] of [
      [-13.5, 7.0],
      [-28.0, 10.8],
      [-42.5, 7.0],
    ] as const) {
      batcher.addGeometry('concreteWall', unitBox, cx, viaductY - 0.55, cz, 0, 114.0, 1.1, cw);
    }
    batcher.addGeometry('trimWhite', unitBox, viaductMidX, viaductY + 0.15, -10.2, 0, viaductLen, 0.7, 0.45);
    batcher.addGeometry('trimWhite', unitBox, viaductMidX, viaductY + 0.15, -45.8, 0, viaductLen, 0.7, 0.45);

    // Concrete Viaduct Twin Support Piers outside Station Building (X < 394 or X > 526)
    for (let px = 176; px <= 764; px += 36) {
      if (px > 390 && px < 530) continue;
      for (const pz of [-17.5, -38.5]) {
        const pyGround = getTerrainHeight(px, pz);
        if (viaductY - pyGround < 2.2) continue;
        const nearRd = getNearestRoadSample(roads, px, pz);
        if (nearRd.dist < nearRd.road.width * 0.5 + 1.8) continue;
        const pierH = viaductY - pyGround + 2.0;
        batcher.addGeometry('concreteWall', unitBox, px, pyGround + pierH * 0.5 - 1.2, pz, 0, 2.2, pierH, 2.4);
      }
      // Crosshead beam tying the twin piers
      const minG = Math.min(getTerrainHeight(px, -17.5), getTerrainHeight(px, -38.5));
      if (viaductY - minG > 2.2) {
        batcher.addGeometry('concreteWall', unitBox, px, viaductY - 1.45, -28.0, 0, 2.4, 1.1, 30.0);
      }
    }

    // 4 Parallel Heavy Rail Tracks (Z = -14.5, -24.5, -31.5, -41.5)
    const heavyTrackZs = [-14.5, -24.5, -31.5, -41.5];
    for (const tz of heavyTrackZs) {
      // Crushed stone ballast strip
      batcher.addGeometry('stoneWall', unitBox, viaductMidX, viaductY + 0.1, tz, 0, viaductLen, 0.2, 3.2);
      // Twin steel running rails
      batcher.addGeometry('metalDark', unitBox, viaductMidX, viaductY + 0.3, tz - 0.72, 0, viaductLen, 0.16, 0.12);
      batcher.addGeometry('metalDark', unitBox, viaductMidX, viaductY + 0.3, tz + 0.72, 0, viaductLen, 0.16, 0.12);
      // Cross ties / sleepers along entire viaduct
      for (let sx = viaductStartX + 1.5; sx <= viaductEndX - 1.5; sx += 2.2) {
        batcher.addGeometry('woodPlank', unitBox, sx, viaductY + 0.22, tz, 0, 0.36, 0.1, 2.3);
      }
    }
    // Overhead Electrified Catenary Portal Gantries & Track Block Signals every 44m
    for (let gx = 190; gx <= 750; gx += 44) {
      if (gx >= 398 && gx <= 522) continue; // Inside vaulted train shed
      batcher.addGeometry('metalDark', unitBox, gx, viaductY + 3.2, -10.6, 0, 0.4, 6.4, 0.4);
      batcher.addGeometry('metalDark', unitBox, gx, viaductY + 3.2, -45.4, 0, 0.4, 6.4, 0.4);
      batcher.addGeometry('metalDark', unitBox, gx, viaductY + 6.2, -28.0, 0, 0.35, 0.35, 35.2);
      batcher.addGeometry(gx % 88 === 14 ? 'signalGreen' : 'signalRed', unitCyl, gx + 0.3, viaductY + 5.2, -16.5, 0, 0.26, 0.35, 0.26);
    }

    // Monumental 4-Track Mountain Tunnel Portals framing both ends of Heavy Rail Viaduct (X=160 & X=780)
    for (const portalX of [viaductStartX + 1.5, viaductEndX - 1.5]) {
      for (const pierZ of [-8.8, -19.5, -28.0, -36.5, -47.2]) {
        batcher.addGeometry('stoneWall', unitBox, portalX, viaductY + 3.8, pierZ, 0, 6.4, 8.2, 2.2);
      }
      batcher.addGeometry('concreteWall', unitBox, portalX, viaductY + 8.6, -28.0, 0, 6.8, 2.4, 41.2);
      batcher.addGeometry('trimWhite', unitBox, portalX, viaductY + 9.95, -28.0, 0, 7.4, 0.55, 42.0);
      batcher.addGeometry('metalDark', unitBox, portalX, viaductY + 3.6, -28.0, 0, 5.2, 7.2, 37.2);
    }

    // 2 Wide Walkable Island Platforms (Z=-19.5 for Tracks 1/2, Z=-36.5 for Tracks 3/4) with clean stairwells
    const platZs = [-19.5, -36.5];
    for (const pz of platZs) {
      // Platform slabs segmented around the two 12m stairwells ([416..428] and [492..504]) + side walkways
      for (const [segStart, segEnd] of [
        [403.0, 416.0],
        [428.0, 492.0],
        [504.0, 517.0],
      ] as const) {
        const segMid = (segStart + segEnd) * 0.5;
        const segW = segEnd - segStart;
        batcher.addGeometry('concreteWall', unitBox, segMid, platformTopY - 0.65, pz, 0, segW, 1.3, 6.2);
        collision.addBox({
          cx: segMid,
          cz: pz,
          halfW: segW * 0.5,
          halfD: 3.1,
          cosA: 1,
          sinA: 0,
          minY: viaductY,
          maxY: platformTopY,
          surface: 'Street',
          noHorizontalBlock: true,
        });
      }
      // Side walkways & stairwell balustrades alongside the two stairwells ([416..428], [492..504])
      for (const swMid of [422.0, 498.0]) {
        for (const zSide of [pz - 2.35, pz + 2.35]) {
          batcher.addGeometry('concreteWall', unitBox, swMid, platformTopY - 0.65, zSide, 0, 12.0, 1.3, 1.5);
          collision.addBox({
            cx: swMid,
            cz: zSide,
            halfW: 6.0,
            halfD: 0.75,
            cosA: 1,
            sinA: 0,
            minY: viaductY,
            maxY: platformTopY,
            surface: 'Street',
            noHorizontalBlock: true,
          });
        }
        batcher.addGeometry('stainless', unitBox, swMid, platformTopY + 0.55, pz - 1.55, 0, 12.0, 1.0, 0.08);
        batcher.addGeometry('stainless', unitBox, swMid, platformTopY + 0.55, pz + 1.55, 0, 12.0, 1.0, 0.08);
      }
      // Textured yellow tactile warning tiles along both edges of each Island Platform
      const tacGeoN = new THREE.PlaneGeometry(113.0, 0.48);
      const tacMeshN = new THREE.Mesh(tacGeoN, tactilePlatMat);
      tacMeshN.rotation.x = -Math.PI / 2;
      tacMeshN.position.set(cx, platformTopY + 0.015, pz - 2.68);
      const tacMeshS = new THREE.Mesh(tacGeoN, tactilePlatMat);
      tacMeshS.rotation.x = -Math.PI / 2;
      tacMeshS.position.set(cx, platformTopY + 0.015, pz + 2.68);
      scene.add(tacMeshN, tacMeshS);
      disposableGeos.push(tacGeoN);

      // Platform Benches, Totem Signs & Suspended LED Departure Indicators
      for (const txOff of [-22, -8, 12, 26]) {
        batcher.addGeometry('woodPlank', unitBox, cx + txOff, platformTopY + 0.46, pz, 0, 3.8, 0.12, 0.95);
        batcher.addGeometry('stainless', unitBox, cx + txOff + 4.5, platformTopY + 1.4, pz, 0, 0.16, 2.8, 0.16);
        batcher.addGeometry('neonCyan', unitBox, cx + txOff + 4.5, platformTopY + 2.45, pz, 0, 2.6, 0.65, 0.24);
      }
    }

    // 5. Soaring Vaulted Steel-and-Glass Barrel Arch Train Shed (X=398..522, Z=-47..-9, y=20.5..37.5m)
    const shedStartX = 398.0;
    const shedEndX = 522.0;
    const shedCenterZ = -28.0;
    const archHalfSpanZ = 19.0;
    const archRiseY = 17.0;
    const ribCount = 11;
    const archSegs = 14;

    for (let r = 0; r < ribCount; r++) {
      const rx = THREE.MathUtils.lerp(shedStartX, shedEndX, r / (ribCount - 1));
      // Vertical perimeter steel columns supporting the arch spring-line
      batcher.addGeometry('metalDark', unitBox, rx, groundY + 3.0, -9.0, 0, 0.68, 6.2, 0.68);
      batcher.addGeometry('metalDark', unitBox, rx, groundY + 3.0, -47.0, 0, 0.68, 6.2, 0.68);

      for (let s = 0; s < archSegs; s++) {
        const a1 = (s / archSegs) * Math.PI;
        const a2 = ((s + 1) / archSegs) * Math.PI;
        const z1 = shedCenterZ - Math.cos(a1) * archHalfSpanZ;
        const y1 = viaductY + Math.sin(a1) * archRiseY;
        const z2 = shedCenterZ - Math.cos(a2) * archHalfSpanZ;
        const y2 = viaductY + Math.sin(a2) * archRiseY;
        const mz = (z1 + z2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const segLen = Math.hypot(z2 - z1, y2 - y1);
        const segPitch = Math.atan2(y2 - y1, z2 - z1);
        // Deep steel arch rib + inner stainless chord
        batcher.addGeometry('metalDark', unitBox, rx, my, mz, 0, 0.58, 0.82, segLen + 0.25, -segPitch);
        batcher.addGeometry('stainless', unitBox, rx, my - 0.45, mz, 0, 0.36, 0.24, segLen + 0.15, -segPitch);
      }
    }

    // Longitudinal Steel Purlins & Continuous Translucent Curved Glass Skylight Barrel Vault
    const shedLenX = shedEndX - shedStartX;
    for (let p = 1; p < archSegs; p++) {
      const ap = (p / archSegs) * Math.PI;
      const pz = shedCenterZ - Math.cos(ap) * archHalfSpanZ;
      const py = viaductY + Math.sin(ap) * archRiseY;
      batcher.addGeometry('stainless', unitBox, cx, py + 0.15, pz, 0, shedLenX, 0.24, 0.24);
    }

    // Smooth single-mesh arched barrel glass canopy
    {
      const rSegs = 28;
      const xSegs = 12;
      const pos: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      for (let ix = 0; ix <= xSegs; ix++) {
        const vx = THREE.MathUtils.lerp(shedStartX, shedEndX, ix / xSegs);
        for (let ir = 0; ir <= rSegs; ir++) {
          const ang = (ir / rSegs) * Math.PI;
          const vz = shedCenterZ - Math.cos(ang) * (archHalfSpanZ + 0.22);
          const vy = viaductY + Math.sin(ang) * (archRiseY + 0.22);
          pos.push(vx, vy, vz);
          uvs.push(ix / xSegs, ir / rSegs);
        }
      }
      for (let ix = 0; ix < xSegs; ix++) {
        for (let ir = 0; ir < rSegs; ir++) {
          const a = ix * (rSegs + 1) + ir;
          const b = (ix + 1) * (rSegs + 1) + ir;
          const c = (ix + 1) * (rSegs + 1) + (ir + 1);
          const d = ix * (rSegs + 1) + (ir + 1);
          idx.push(a, b, d, b, c, d);
        }
      }
      const barrelGeo = new THREE.BufferGeometry();
      barrelGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      barrelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      barrelGeo.setIndex(idx);
      barrelGeo.computeVertexNormals();
      const barrelMesh = new THREE.Mesh(barrelGeo, barrelGlassMat);
      scene.add(barrelMesh);
      disposableGeos.push(barrelGeo);
    }

    // 6. Level 3 Cross-Platform Overpass Skybridge (X=460, Z=-37.5..-6.0, y=26.0) & Transfer Stairs
    batcher.addGeometry('trimWhite', unitBox, cx, skybridgeY - 0.18, -21.8, 0, 5.4, 0.36, 32.0);
    batcher.addGeometry('counterStone', unitBox, cx, skybridgeY + 0.02, -21.8, 0, 5.0, 0.06, 31.6);
    batcher.addGeometry('classroomGlass', unitBox, cx - 2.6, skybridgeY + 0.72, -21.8, 0, 0.1, 1.35, 31.6);
    batcher.addGeometry('classroomGlass', unitBox, cx + 2.6, skybridgeY + 0.72, -21.8, 0, 0.1, 1.35, 31.6);
    collision.addBox({
      cx,
      cz: -21.8,
      halfW: 2.7,
      halfD: 16.0,
      cosA: 1,
      sinA: 0,
      minY: skybridgeY - 0.4,
      maxY: skybridgeY + 0.05,
      surface: 'Parkour Bridge',
      noHorizontalBlock: true,
    });
    // Transfer stairs dropping from Skybridge (X=460, y=26.0) onto Island Platforms (y=21.05)
    for (const [pz, dirX] of [
      [-19.5, -1],
      [-36.5, 1],
    ] as const) {
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = THREE.MathUtils.lerp(skybridgeY, platformTopY, t);
        const sx = cx + dirX * (2.8 + t * 8.4);
        batcher.addGeometry('stainless', unitBox, sx, sy - 0.12, pz, 0, 0.8, 0.24, 2.2);
        collision.addBox({
          cx: sx,
          cz: pz,
          halfW: 0.45,
          halfD: 1.1,
          cosA: 1,
          sinA: 0,
          minY: platformTopY,
          maxY: sy,
          surface: 'Stairs',
          noHorizontalBlock: true,
        });
      }
    }

    // 7. Dual-Track Elevated Coastal Monorail Viaduct Loop & 3 Sky-Stations
    const monoSamples = 280;
    const beamOffset = 2.35; // Dual parallel guideway beams (±2.35m)
    const _mP1 = new THREE.Vector3();
    const _mP2 = new THREE.Vector3();
    const _mForward = new THREE.Vector3();
    const _mRight = new THREE.Vector3();

    for (let i = 0; i < monoSamples; i++) {
      const u1 = i / monoSamples;
      const u2 = ((i + 1) % monoSamples) / monoSamples;
      monorailCurve.getPointAt(u1, _mP1);
      monorailCurve.getPointAt(u2, _mP2);

      _mForward.subVectors(_mP2, _mP1);
      const segLen = _mForward.length();
      if (segLen < 0.1) continue;

      const mx = (_mP1.x + _mP2.x) * 0.5;
      const my = (_mP1.y + _mP2.y) * 0.5;
      const mz = (_mP1.z + _mP2.z) * 0.5;

      const horizLen = Math.hypot(_mForward.x, _mForward.z) || 1;
      const yaw = Math.atan2(_mForward.x, _mForward.z);
      const pitch = -Math.asin(THREE.MathUtils.clamp(_mForward.y / segLen, -0.95, 0.95));

      _mRight.set(-_mForward.z / horizLen, 0, _mForward.x / horizLen);

      // Build Twin Parallel Monorail Box-Girder Guideway Beams
      for (const side of [-1, 1] as const) {
        const bx = mx + _mRight.x * beamOffset * side;
        const bz = mz + _mRight.z * beamOffset * side;
        batcher.addGeometry('concreteWall', unitBox, bx, my - 0.65, bz, yaw, 0.88, 1.32, segLen + 0.35, pitch);
        batcher.addGeometry('metalDark', unitBox, bx, my + 0.04, bz, yaw, 0.42, 0.1, segLen + 0.35, pitch);
      }

      // Sculpted Y-Pier Columns anchoring Dual Beams cleanly to terrain every ~38m
      if (i % 10 === 0) {
        const nearRoad = getNearestRoadSample(roads, mx, mz);
        if (nearRoad.dist >= nearRoad.road.width * 0.5 + 1.8) {
          const terrainBaseY = getTerrainHeight(mx, mz);
          if (my - terrainBaseY > 3.0) {
            const stemTopY = my - 1.45;
            const stemH = stemTopY - (terrainBaseY - 1.5);
            batcher.addGeometry('concreteWall', unitBox, mx, terrainBaseY - 1.5 + stemH * 0.5, mz, yaw, 1.8, stemH, 1.6);
            batcher.addGeometry('concreteWall', unitBox, mx, stemTopY + 0.25, mz, yaw, 6.2, 0.9, 1.75);
          }
        }
      }
    }

    // Helper: Build Walkable Elevated Monorail Sky-Station (Dual Side/Island Deck + Canopy + Access Stairs)
    const addMonorailSkyStation = (
      sx: number,
      deckY: number,
      sz: number,
      yaw: number,
      hasSouthStair: boolean,
      stairSideSign = 1,
      stairBaseYOverride?: number,
    ) => {
      const cosA = Math.cos(yaw);
      const sinA = Math.sin(yaw);
      // Center island boarding platform fitting cleanly between ±2.35m guideway beams
      batcher.addGeometry('trimWhite', unitBox, sx, deckY - 0.18, sz, yaw, 2.2, 0.36, 56.0);
      batcher.addGeometry('roofTeal', unitBox, sx, deckY + 4.35, sz, yaw, 9.6, 0.28, 56.0);
      batcher.addGeometry('lampGlow', unitBox, sx, deckY + 4.15, sz, yaw, 0.7, 0.12, 48.0);
      for (const lz of [-20, 0, 20]) {
        const px = sx + lz * sinA;
        const pz = sz + lz * cosA;
        batcher.addGeometry('stainless', unitCyl, px, deckY + 2.15, pz, 0, 0.3, 4.3, 0.3);
      }
      collision.addBox({
        cx: sx,
        cz: sz,
        halfW: 1.15,
        halfD: 28.0,
        cosA,
        sinA,
        minY: deckY - 0.4,
        maxY: deckY,
        surface: 'Parkour Bridge',
        noHorizontalBlock: true,
      });

      if (hasSouthStair) {
        const lxEnd = 5.4 * stairSideSign;
        const baseGroundY =
          stairBaseYOverride ?? getTerrainHeight(sx + lxEnd * cosA - 18.0 * sinA, sz - lxEnd * sinA - 18.0 * cosA);
        const stairsCount = Math.max(14, Math.round((deckY - baseGroundY) * 2.2));
        for (let k = 0; k < stairsCount; k++) {
          const t = (k + 0.5) / stairsCount;
          const stepY = THREE.MathUtils.lerp(baseGroundY, deckY, t);
          const localSide = THREE.MathUtils.lerp(lxEnd, 1.5 * stairSideSign, t);
          const localFwd = THREE.MathUtils.lerp(-18.0, -3.0, t);
          const wx = sx + localSide * cosA + localFwd * sinA;
          const wz = sz - localSide * sinA + localFwd * cosA;
          batcher.addGeometry('concreteWall', unitBox, wx, stepY - 0.15, wz, yaw, 2.8, 0.32, 1.12);
          batcher.addGeometry('stainless', unitBox, wx + 1.3 * cosA, stepY + 0.45, wz - 1.3 * sinA, yaw, 0.08, 0.9, 0.9);
          batcher.addGeometry('stainless', unitBox, wx - 1.3 * cosA, stepY + 0.45, wz + 1.3 * sinA, yaw, 0.08, 0.9, 0.9);
          collision.addBox({
            cx: wx,
            cz: wz,
            halfW: 1.45,
            halfD: 0.72,
            cosA,
            sinA,
            minY: baseGroundY - 0.3,
            maxY: stepY,
            surface: 'Stairs',
            noHorizontalBlock: true,
          });
        }
      }
    };

    // Sky-Station 1: Grand Central Monorail Transfer Deck (X=460, Z=-6, yaw=PI/2 along X, y=26.8m)
    addMonorailSkyStation(460.0, monoDeckY, -6.0, Math.PI * 0.5, false);
    // Link Skybridge (Z=-6.0, y=26.0) up 3 steps onto Grand Central Monorail Platform (y=26.8)
    for (let st = 0; st < 4; st++) {
      const t = (st + 0.5) / 4;
      const sy = THREE.MathUtils.lerp(skybridgeY, monoDeckY, t);
      const sz = -7.8 + t * 1.4;
      batcher.addGeometry('counterStone', unitBox, cx, sy - 0.1, sz, 0, 3.2, 0.2, 0.45);
      collision.addBox({
        cx,
        cz: sz,
        halfW: 1.6,
        halfD: 0.25,
        cosA: 1,
        sinA: 0,
        minY: skybridgeY,
        maxY: sy,
        surface: 'Stairs',
        noHorizontalBlock: true,
      });
    }

    // Sky-Station 2: University West Gate Monorail Station (X=579, Z=255, y=22.6m)
    addMonorailSkyStation(579.0, 22.6, 255.0, 0, true, 1);
    // Sky-Station 3: Harbor Pier Waterfront Monorail Station (X=63, Z=260, y=16.1m) + Harbor Pier Apron
    batcher.addGeometry('stoneWall', unitBox, 54.0, 2.48, 264.6, 0, 22.0, 0.36, 7.6);
    collision.addBox({ cx: 54.0, cz: 264.6, halfW: 11.0, halfD: 3.8, cosA: 1, sinA: 0, minY: 1.0, maxY: 2.66, surface: 'Parkour Bridge', noHorizontalBlock: true });
    addMonorailSkyStation(63.0, 16.1, 260.0, Math.PI * 0.5, true, -1, 2.66);

    // 8. Build Heavy Rail / Shinkansen Express Trains (Multiple Parallel Tracks!)
    const trainGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.85 });
    const trainHeadLightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 1.5,
    });
    const trainTailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 1.2,
    });
    const shinkansenWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.3 });
    const shinkansenBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.35 });
    const expressEmeraldMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.3, metalness: 0.28 });
    const expressCrimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.3 });
    const expressSilverMat = new THREE.MeshStandardMaterial({ color: 0xdbe3eb, roughness: 0.25, metalness: 0.58 });
    const monoBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.25 });
    const monoStripeMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.3 });
    disposableMats.push(
      trainGlassMat,
      trainHeadLightMat,
      trainTailMat,
      shinkansenWhiteMat,
      shinkansenBlueMat,
      expressEmeraldMat,
      expressCrimsonMat,
      expressSilverMat,
      monoBodyMat,
      monoStripeMat,
    );

    const buildHeavyTrainConsist = (
      primaryMat: THREE.Material,
      accentMat: THREE.Material,
      carCount: number,
    ): THREE.Group => {
      const consist = new THREE.Group();
      const carLen = 15.2;
      const gap = 0.7;
      for (let i = 0; i < carCount; i++) {
        const lx = (i - (carCount - 1) * 0.5) * (carLen + gap);
        const car = new THREE.Group();
        car.position.x = lx;
        const body = new THREE.Mesh(new THREE.BoxGeometry(carLen, 2.85, 2.85), primaryMat);
        body.position.y = 1.9;
        body.castShadow = !isSoftwareGl;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.04, 0.42, 2.9), accentMat);
        stripe.position.y = 1.35;
        const winBand = new THREE.Mesh(new THREE.BoxGeometry(carLen - 1.2, 0.92, 2.9), trainGlassMat);
        winBand.position.y = 2.25;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.5, 0.38, 2.45), expressSilverMat);
        roof.position.y = 3.5;
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 2.2), batchMaterials.metalDark);
        b1.position.set(-4.6, 0.42, 0);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 2.2), batchMaterials.metalDark);
        b2.position.set(4.6, 0.42, 0);
        car.add(body, stripe, winBand, roof, b1, b2);
        if (i === carCount - 1) {
          const nose = new THREE.Mesh(new THREE.ConeGeometry(1.42, 4.4, 12), primaryMat);
          nose.rotation.z = -Math.PI / 2;
          nose.scale.set(1.0, 1.0, 0.95);
          nose.position.set(carLen * 0.5 + 2.0, 1.55, 0);
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, 1.8), trainHeadLightMat);
          hl.position.set(carLen * 0.5 + 3.4, 1.25, 0);
          car.add(nose, hl);
        }
        if (i === 0) {
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 1.8), trainTailMat);
          tail.position.set(-carLen * 0.5 - 0.08, 1.35, 0);
          car.add(tail);
        }
        car.children.forEach((c) => {
          if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
        });
        consist.add(car);
      }
      return consist;
    };

    // Moving Track 1 Shinkansen (Eastbound), Moving Track 2 Emerald Express (Westbound), Moving Track 4 Crimson Limited (Eastbound)
    const trainT1 = buildHeavyTrainConsist(shinkansenWhiteMat, shinkansenBlueMat, 4);
    trainT1.position.y = viaductY + 0.3;
    scene.add(trainT1);
    heavyRailTrains.push({ group: trainT1, trackZ: -14.5, direction: 1, speed: 34.0, phase: 0.15 });

    const trainT2 = buildHeavyTrainConsist(expressSilverMat, expressEmeraldMat, 4);
    trainT2.position.y = viaductY + 0.3;
    trainT2.rotation.y = Math.PI;
    scene.add(trainT2);
    heavyRailTrains.push({ group: trainT2, trackZ: -24.5, direction: -1, speed: 27.0, phase: 0.55 });

    const trainT4 = buildHeavyTrainConsist(expressCrimsonMat, shinkansenWhiteMat, 3);
    trainT4.position.y = viaductY + 0.3;
    scene.add(trainT4);
    heavyRailTrains.push({ group: trainT4, trackZ: -41.5, direction: 1, speed: 23.0, phase: 0.82 });

    // Stationary 3-Car Commuter Local Train Parked for Boarding on Track 3 (X=460, Z=-31.5)
    const trainT3Parked = buildHeavyTrainConsist(expressSilverMat, expressEmeraldMat, 3);
    trainT3Parked.position.set(460.0, viaductY + 0.3, -31.5);
    scene.add(trainT3Parked);

    // 9. Build 2 Articulated Opposite-Direction 4-Car Monorail Loop Trains
    const buildMonorailTrainCars = (accent: THREE.Material): THREE.Group[] => {
      const cars: THREE.Group[] = [];
      for (let i = 0; i < 4; i++) {
        const car = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, 2.25, 8.6), monoBodyMat);
        body.position.y = 1.25;
        body.castShadow = !isSoftwareGl;
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.72, 8.4), batchMaterials.metalDark);
        skirt.position.y = -0.1;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.34, 8.65), accent);
        stripe.position.y = 0.65;
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.92, 7.6), trainGlassMat);
        win.position.y = 1.48;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 8.2), expressSilverMat);
        roof.position.y = 2.45;
        car.add(body, skirt, stripe, win, roof);
        if (i === 0) {
          const headLight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.14), trainHeadLightMat);
          headLight.position.set(0, 0.85, 4.35);
          car.add(headLight);
        }
        if (i === 3) {
          const tailLight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.14), trainTailMat);
          tailLight.position.set(0, 0.85, -4.35);
          car.add(tailLight);
        }
        car.children.forEach((c) => {
          if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
        });
        scene.add(car);
        cars.push(car);
      }
      return cars;
    };

    monorailTrains.push({
      cars: buildMonorailTrainCars(monoStripeMat),
      direction: 1,
      lateralOffset: beamOffset,
      speed: 0.015,
      phase: 0.0,
    });
    monorailTrains.push({
      cars: buildMonorailTrainCars(expressCrimsonMat),
      direction: -1,
      lateralOffset: -beamOffset,
      speed: 0.015,
      phase: 0.5,
    });
  }
  addGrandCentralAndMonorailSystem();

  function pickDistrictStyle(hx: number, hz: number): HouseStyle {
    const r = rand();
    // 1. Old Town / Kamakura West / Switchbacks: Traditional Yakisugi Machiya & Kawara Townhouses
    if (hx < -80) {
      if (r < 0.46) return 'machiya';
      if (r < 0.78) return 'kawaraTrad';
      if (r < 0.9) return 'coastalBlue';
      return 'parkourFlat';
    }
    // 2. Harbor Waterfront / Ajisai Promenade: 1980s Pastel Danchi Apartments & Seaside Blue
    if (hz > 175) {
      if (r < 0.36) return 'danchi';
      if (r < 0.66) return 'coastalBlue';
      if (r < 0.84) return 'machiya';
      return 'modernTeal';
    }
    // 3. East Coastal Villas & Enomura Island: Modern Glass Hillside Villas & Teal Homes
    if (hx >= 260 || Math.hypot(hx - ISLAND_CENTER.x, hz - ISLAND_CENTER.z) < 165) {
      if (r < 0.44) return 'villa';
      if (r < 0.78) return 'modernTeal';
      if (r < 0.92) return 'coastalBlue';
      return 'kawaraTrad';
    }
    // 4. Central Terrace Gables & Mid-Town: Parkour Rooftops + Mixed Japanese Eras
    if (r < 0.26) return 'parkourFlat';
    if (r < 0.5) return 'villa';
    if (r < 0.75) return 'machiya';
    return 'coastalBlue';
  }

  // B. Dense Terrace Gables Parkour Cluster (Stepped houses spaced for jumping house-to-house!)
  const parkourGridOriginX = 68;
  const parkourGridOriginZ = 52;
  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 5; gz++) {
      const hx = parkourGridOriginX + gx * 13.4 + (gz % 2) * 2.2;
      const hz = parkourGridOriginZ + gz * 13.2 + (rand() - 0.5) * 1.6;
      if (!canPlaceHouse(hx, hz, 6.2)) continue;
      const styles: HouseStyle[] = ['parkourFlat', 'villa', 'machiya', 'danchi', 'modernTeal'];
      const st = styles[(gx + gz) % styles.length];
      const floors = st === 'danchi' ? 3 : (gx + gz) % 3 === 0 ? 3 : 2;
      addCoastalHouse(hx, hz, (rand() - 0.5) * 0.25, st, 8.8, 8.2, floors);
    }
  }

  // C. Narrow Gali & Hillside Alley Houses (flanking intimate pedestrian lanes with authentic machiya!)
  for (const road of roads) {
    if (!road.isAlley) continue;
    for (let i = 6; i < road.samples.length - 6; i += 7) {
      const s = road.samples[i];
      const angle = Math.atan2(s.tx, s.tz);
      const nx = -s.tz;
      const nz = s.tx;
      for (const side of [-1, 1] as const) {
        if (rand() < 0.12) continue;
        const hx = s.x + nx * 7.6 * side;
        const hz = s.z + nz * 7.6 * side;
        if (canPlaceHouse(hx, hz, 5.1)) {
          const st: HouseStyle = rand() > 0.35 ? 'machiya' : rand() > 0.4 ? 'kawaraTrad' : 'parkourFlat';
          addCoastalHouse(hx, hz, angle + (side === 1 ? Math.PI : 0), st, 7.4, 8.0, rand() > 0.42 ? 2 : 3);
        }
      }
    }
  }

  // D. Street-hugging Houses along all Major Roads (dense coastal & hillside town fabric!)
  for (const road of roads) {
    if (road.isAlley) continue;
    const step = road.id === 'harbor-blvd' ? 5 : 6;
    for (let i = 5; i < road.samples.length - 5; i += step) {
      const s = road.samples[i];
      const angle = Math.atan2(s.tx, s.tz);
      const nx = -s.tz;
      const nz = s.tx;
      const offset = road.width * 0.5 + 8.0 + rand() * 3.2;

      for (const side of [-1, 1] as const) {
        if (rand() < 0.14) continue;
        const hx = s.x + nx * offset * side;
        const hz = s.z + nz * offset * side;
        if (!canPlaceHouse(hx, hz, 5.8)) continue;
        const st = pickDistrictStyle(hx, hz);
        const floors = st === 'danchi' ? (rand() > 0.28 ? 3 : 2) : rand() > 0.6 ? 3 : rand() > 0.22 ? 2 : 1;
        addCoastalHouse(
          hx,
          hz,
          angle + (side === 1 ? Math.PI : 0) + (rand() - 0.5) * 0.14,
          st,
          st === 'danchi' ? 9.4 + rand() * 1.8 : 7.6 + rand() * 2.8,
          7.0 + rand() * 2.4,
          floors,
        );
      }
    }
  }

  // E. Dense Neighborhood Fill across the 2km x 2km City Blocks, Outer Coastal Villages & Hillsides
  for (let attempt = 0; attempt < 4200 && placedHouses.length < 980; attempt++) {
    const x = (rand() - 0.5) * 1760;
    const z = -790 + rand() * 1240;
    if (!canPlaceHouse(x, z, 5.8)) continue;
    const nearest = getNearestRoadSample(roads, x, z);
    const angle = Math.atan2(nearest.tx, nearest.tz);
    const st = pickDistrictStyle(x, z);
    const floors = st === 'danchi' ? (rand() > 0.32 ? 3 : 2) : rand() > 0.64 ? 3 : rand() > 0.25 ? 2 : 1;
    addCoastalHouse(
      x,
      z,
      angle + (rand() - 0.5) * 0.28,
      st,
      st === 'danchi' ? 9.2 + rand() * 2.0 : 7.4 + rand() * 3.1,
      7.0 + rand() * 2.5,
      floors,
    );
  }

  // Island Villas & Seaside Cottages near Lighthouse
  for (let a = 0; a < 30; a++) {
    const theta = (a / 30) * Math.PI * 2;
    const rad = 34 + rand() * 68;
    const ix = ISLAND_CENTER.x + Math.cos(theta) * rad;
    const iz = ISLAND_CENTER.z + Math.sin(theta) * rad;
    if (canPlaceHouse(ix, iz, 5.4)) {
      const st: HouseStyle = a % 3 === 0 ? 'villa' : a % 2 === 0 ? 'modernTeal' : 'machiya';
      addCoastalHouse(ix, iz, -theta, st, 8.0, 7.2, a % 4 === 0 ? 3 : 2);
    }
  }

  // --------------------------------------------------------------------------
  // 10. Parkour Rooftop Bridges & Walkable Plank Connectors Between Houses
  // --------------------------------------------------------------------------
  for (let i = 0; i < placedHouses.length; i++) {
    const hA = placedHouses[i];
    for (let j = i + 1; j < placedHouses.length; j++) {
      const hB = placedHouses[j];
      const dist = Math.hypot(hB.x - hA.x, hB.z - hA.z);
      if (dist > 11.0 && dist < 17.5 && Math.abs(hA.roofTopY - hB.roofTopY) < 2.2) {
        // Connect ~35% of nearby houses with wooden parkour catwalks across alleys!
        if (((i * 17 + j * 31) % 10) < 4) {
          const mx = (hA.x + hB.x) * 0.5;
          const mz = (hA.z + hB.z) * 0.5;
          const by = Math.min(hA.roofTopY, hB.roofTopY) - 0.4;
          const span = dist - 4.2;
          if (span < 3.0) continue;
          const angle = Math.atan2(hB.x - hA.x, hB.z - hA.z);
          batcher.addGeometry('woodPlank', unitBox, mx, by, mz, angle, 1.55, 0.24, span);
          collision.addBox({
            cx: mx,
            cz: mz,
            halfW: 0.85,
            halfD: span * 0.5,
            cosA: Math.cos(angle),
            sinA: Math.sin(angle),
            minY: by - 0.15,
            maxY: by + 0.14,
            surface: 'Parkour Bridge',
            noHorizontalBlock: true,
          });
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 11. Overhead Utility Poles, Streetlamps, Convex Mirrors & Power Lines
  // --------------------------------------------------------------------------
  const wirePositions: number[] = [];
  for (const road of roads) {
    if (road.id.startsWith('city-')) continue;
    const poleStep = road.isAlley ? 14 : 11;
    let prevTopX = 0;
    let prevTopY = 0;
    let prevTopZ = 0;
    let hasPrev = false;

    for (let i = 2; i < road.samples.length - 2; i += poleStep) {
      const s = road.samples[i];
      const angle = Math.atan2(s.tx, s.tz);
      const nx = -s.tz;
      const nz = s.tx;
      const side = road.id === 'kamakura-descent' || road.id === 'ajisai-slope' ? 1 : -1;
      const px = s.x + nx * (road.width * 0.5 + 0.95) * side;
      const pz = s.z + nz * (road.width * 0.5 + 0.95) * side;

      // Never place utility poles inside intersecting roads or railway crossings
      const otherRoad = getNearestRoadSample(roads, px, pz, road.id);
      if (otherRoad.dist < otherRoad.road.width * 0.5 + 2.0) continue;
      if (Math.abs(px - 250) < 9 && Math.abs(pz - 203) < 6) continue;

      const py = getTerrainHeight(px, pz);

      // Concrete utility pole
      const poleH = 8.8;
      batcher.addGeometry('concreteWall', unitCyl, px, py + poleH * 0.5, pz, 0, 0.26, poleH, 0.26);
      // Crossbar
      batcher.addGeometry('metalDark', unitBox, px, py + poleH - 0.6, pz, angle, 1.8, 0.12, 0.12);
      // Streetlamp arm & bulb
      batcher.addGeometry('lampGlow', unitBox, px - nx * 0.7 * side, py + 5.8, pz - nz * 0.7 * side, angle, 0.55, 0.22, 0.35);

      const topX = px;
      const topY = py + poleH - 0.5;
      const topZ = pz;

      // Catenary sagging power lines between consecutive poles (Images 1 & 3!)
      if (hasPrev && Math.hypot(topX - prevTopX, topZ - prevTopZ) < 65) {
        const subSegs = 6;
        for (const wireOffset of [-0.65, 0, 0.65]) {
          const ox = Math.cos(angle) * wireOffset;
          const oz = -Math.sin(angle) * wireOffset;
          for (let k = 0; k < subSegs; k++) {
            const t1 = k / subSegs;
            const t2 = (k + 1) / subSegs;
            const sag1 = Math.sin(t1 * Math.PI) * 0.95;
            const sag2 = Math.sin(t2 * Math.PI) * 0.95;
            wirePositions.push(
              THREE.MathUtils.lerp(prevTopX, topX, t1) + ox,
              THREE.MathUtils.lerp(prevTopY, topY, t1) - sag1,
              THREE.MathUtils.lerp(prevTopZ, topZ, t1) + oz,
              THREE.MathUtils.lerp(prevTopX, topX, t2) + ox,
              THREE.MathUtils.lerp(prevTopY, topY, t2) - sag2,
              THREE.MathUtils.lerp(prevTopZ, topZ, t2) + oz,
            );
          }
        }
      }
      prevTopX = topX;
      prevTopY = topY;
      prevTopZ = topZ;
      hasPrev = true;
    }
  }

  // Extra photo-matched diagonal power lines for Ajisai Tram Crossing (Download 9) & Yūyake Hilltop Steps (Download 11)
  const addCatenarySpan = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, sag = 0.65) => {
    const segs = 6;
    for (let k = 0; k < segs; k++) {
      const t1 = k / segs;
      const t2 = (k + 1) / segs;
      wirePositions.push(
        THREE.MathUtils.lerp(x1, x2, t1),
        THREE.MathUtils.lerp(y1, y2, t1) - Math.sin(t1 * Math.PI) * sag,
        THREE.MathUtils.lerp(z1, z2, t1),
        THREE.MathUtils.lerp(x1, x2, t2),
        THREE.MathUtils.lerp(y1, y2, t2) - Math.sin(t2 * Math.PI) * sag,
        THREE.MathUtils.lerp(z1, z2, t2),
      );
    }
  };
  // Ajisai Crossing: tall upper-left pole lines sweeping diagonally across the ocean sky
  addCatenarySpan(245.5, 31.6, 166, 260.4, 29.2, 184, 0.75);
  addCatenarySpan(245.5, 31.0, 166, 260.4, 28.6, 184, 0.85);
  addCatenarySpan(245.5, 29.4, 178, 265.0, 24.5, 214, 0.9);
  // Yūyake Hilltop Steps: dramatic diagonal power lines slicing down along the staircase into Old Town Gali
  for (let w = 0; w < 5; w++) {
    addCatenarySpan(-170.2 - w * 0.55, 50.8 + w * 0.25, -145, -184.2 - w * 0.35, 34.4, -102, 0.35);
    addCatenarySpan(-184.2 - w * 0.35, 34.4, -102, -191.5 - w * 0.25, 28.6, -65, 0.55);
  }

  if (wirePositions.length > 0) {
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.78 });
    const wireLines = new THREE.LineSegments(wireGeo, wireMat);
    scene.add(wireLines);
    disposableGeos.push(wireGeo);
    disposableMats.push(wireMat);
  }

  // Convex Orange Street Mirrors at sharp curves (Image 1 & 3 signature detail!)
  const mirrorPoleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.05, metalness: 0.95 });
  disposableMats.push(mirrorPoleMat, mirrorGlassMat);
  const westSwitchRoad = findRoad('west-switchback');
  const eastLoopRoad = findRoad('east-villas-loop');
  const ajisaiRoad = findRoad('ajisai-slope');
  const harborRoad = findRoad('harbor-blvd');
  const gali1 = findRoad('old-town-gali-1');
  const mirrorSpots = [
    kamakuraRoad?.samples[112],
    kamakuraRoad?.samples[142],
    kamakuraRoad?.samples[166],
    westSwitchRoad?.samples[65],
    westSwitchRoad?.samples[125],
    westSwitchRoad?.samples[185],
    eastLoopRoad?.samples[45],
    eastLoopRoad?.samples[80],
    ajisaiRoad?.samples[48],
    gali1?.samples[22],
    harborRoad?.samples[75],
    harborRoad?.samples[145],
  ];
  for (const s of mirrorSpots) {
    if (!s) continue;
    const mx = s.x + s.tz * 5.6;
    const mz = s.z - s.tx * 5.6;
    const roadClear = getNearestRoadSample(roads, mx, mz);
    if (roadClear.dist < roadClear.road.width * 0.5 + 1.2) continue;
    const my = getTerrainHeight(mx, mz);
    const grp = new THREE.Group();
    grp.position.set(mx, my, mz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), mirrorPoleMat);
    pole.position.y = 1.6;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16), mirrorPoleMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.95;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.46, 16), mirrorGlassMat);
    glass.position.set(0, 2.95, 0.08);
    grp.add(pole, rim, glass);
    grp.rotation.y = Math.atan2(-s.tx, -s.tz);
    scene.add(grp);
    grp.children.forEach((c) => {
      if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
    });
  }

  // 11B. Japanese Micro-Street Utility: Green/Yellow Roadside Recycling Cage Nets
  let placedCages = 0;
  for (const road of roads) {
    if (road.id.startsWith('city-')) continue;
    const step = road.isAlley ? 18 : 26;
    for (let i = 10; i < road.samples.length - 10 && placedCages < 44; i += step) {
      const s = road.samples[i];
      const angle = Math.atan2(s.tx, s.tz);
      const side = (i % 2 === 0 ? 1 : -1) as 1 | -1;
      const cx = s.x - s.tz * (road.width * 0.5 + 1.45) * side;
      const cz = s.z + s.tx * (road.width * 0.5 + 1.45) * side;
      const near = getNearestRoadSample(roads, cx, cz);
      if (near.dist < near.road.width * 0.5 + 1.05) continue;
      if (Math.abs(cx - 250) < 12 && Math.abs(cz - 203) < 9) continue;
      const cy = getTerrainHeight(cx, cz);
      if (cy < 2.6) continue;

      // Yellow metal corner posts + folded green/yellow mesh recycling net + sorted garbage bags
      batcher.addGeometry('warningYellow', unitBox, cx, cy + 0.48, cz, angle, 1.32, 0.92, 0.78);
      batcher.addGeometry('netGreen', unitBox, cx, cy + 0.5, cz, angle, 1.24, 0.84, 0.72);
      batcher.addGeometry('laundryWhite', unitCyl, cx - s.tx * 0.24, cy + 0.28, cz - s.tz * 0.24, 0, 0.36, 0.44, 0.36);
      batcher.addGeometry('laundryBlue', unitCyl, cx + s.tx * 0.24, cy + 0.26, cz + s.tz * 0.24, 0, 0.34, 0.4, 0.34);
      placedCages++;
    }
  }

  // 11C. Rich City & Roadside Infrastructure: Garden Property Walls, W-Beam Highway Guardrails,
  //      Bus Stops, Vending/Post Boxes, Scenic Overlook Gazebos & High-Voltage Steel Pylons
  {
    // (1) Residential Low Masonry & Stone Garden Boundary Walls framing streets & neighborhood lots
    let placedGardenWalls = 0;
    for (const road of roads) {
      if (road.id.startsWith('city-') || road.id === 'anime-slope') continue;
      const step = road.isAlley ? 6 : 8;
      for (let i = 6; i < road.samples.length - 6 && placedGardenWalls < 340; i += step) {
        const s = road.samples[i];
        const next = road.samples[Math.min(road.samples.length - 1, i + step)];
        const segLen = Math.hypot(next.x - s.x, next.z - s.z);
        if (segLen < 2.5 || segLen > 14) continue;
        const mx = (s.x + next.x) * 0.5;
        const mz = (s.z + next.z) * 0.5;
        const angle = Math.atan2(next.x - s.x, next.z - s.z);
        const nx = -(next.z - s.z) / segLen;
        const nz = (next.x - s.x) / segLen;

        for (const side of [-1, 1] as const) {
          if (rand() < 0.36) continue;
          const wx = mx + nx * (road.width * 0.5 + 1.45) * side;
          const wz = mz + nz * (road.width * 0.5 + 1.45) * side;
          if (wx > 584 && wx < 754 && wz > 128 && wz < 316) continue;
          if (Math.abs(wx - 250) < 13 && Math.abs(wz - 203) < 9) continue;
          if (wx > -196 && wx < -166 && wz > -156 && wz < -98) continue;
          const otherRd = getNearestRoadSample(roads, wx, wz, road.id);
          if (otherRd.dist < otherRd.road.width * 0.5 + 2.4) continue;
          const wy = getTerrainHeight(wx, wz);
          if (wy < 2.8) continue;
          const hOut = getTerrainHeight(wx + nx * 3.5 * side, wz + nz * 3.5 * side);
          if (road.hasRetainingWall && (hOut > wy + 0.45 || hOut < wy - 2.1)) continue;

          const wallStyle = (i + (side === 1 ? 1 : 0)) % 3;
          const wallBucket = wallStyle === 0 ? 'stoneWall' : wallStyle === 1 ? 'concreteWall' : 'stuccoWarm';
          const wallH = wallStyle === 2 ? 1.55 : 1.25;
          batcher.addGeometry(wallBucket, unitBox, wx, wy + wallH * 0.5 - 0.15, wz, angle, 0.42, wallH, segLen * 0.86);
          batcher.addGeometry('trimWhite', unitBox, wx, wy + wallH - 0.08, wz, angle, 0.5, 0.14, segLen * 0.88);
          if (wallStyle === 1) {
            batcher.addGeometry('woodSlat', unitBox, wx, wy + wallH + 0.22, wz, angle, 0.16, 0.44, segLen * 0.82);
          }
          collision.addBox({
            cx: wx,
            cz: wz,
            halfW: 0.28,
            halfD: segLen * 0.44,
            cosA: Math.cos(angle),
            sinA: Math.sin(angle),
            minY: wy - 0.5,
            maxY: wy + wallH + 0.1,
            surface: 'Retaining Wall',
          });
          placedGardenWalls++;
        }
      }
    }

    // (2) Steel W-Beam Highway Guardrails ("ガードレール") along Steep Mountain & Cliff Outer Curves
    const guardrailIds = new Set([
      'west-switchback',
      'east-villas-loop',
      'nw-mountain-highway',
      'nw-cliff-coastal-road',
      'ne-highland-express',
      'east-coast-bypass',
      'sw-cliffside-terrace',
      'ne-overlook-ridge-road',
    ]);
    for (const road of roads) {
      if (!guardrailIds.has(road.id)) continue;
      for (let i = 4; i < road.samples.length - 4; i += 2) {
        const s = road.samples[i];
        const next = road.samples[i + 2];
        const segLen = Math.hypot(next.x - s.x, next.z - s.z);
        if (segLen < 1.5 || segLen > 20) continue;
        const mx = (s.x + next.x) * 0.5;
        const mz = (s.z + next.z) * 0.5;
        const angle = Math.atan2(next.x - s.x, next.z - s.z);
        const nx = -(next.z - s.z) / segLen;
        const nz = (next.x - s.x) / segLen;
        const roadY = sampleGroundY(mx, mz);

        for (const side of [-1, 1] as const) {
          const dropY = getTerrainHeight(mx + nx * (road.width * 0.5 + 4.5) * side, mz + nz * (road.width * 0.5 + 4.5) * side);
          if (dropY > roadY - 0.75) continue;
          const gx = mx + nx * (road.width * 0.5 + 1.15) * side;
          const gz = mz + nz * (road.width * 0.5 + 1.15) * side;
          // Check ALL roads (including tight switchback inner curves of self) so guardrails never jut into asphalt lanes
          const nearestRd = getNearestRoadSample(roads, gx, gz);
          const reqClear = nearestRd.road.id === road.id ? road.width * 0.5 + 0.72 : nearestRd.road.width * 0.5 + 1.65;
          if (nearestRd.dist < reqClear) continue;

          batcher.addGeometry('trimWhite', unitBox, gx, roadY + 0.62, gz, angle, 0.14, 0.28, segLen + 0.2);
          batcher.addGeometry('stainless', unitCyl, gx, roadY + 0.36, gz, 0, 0.1, 0.78, 0.1);
          collision.addBox({
            cx: gx,
            cz: gz,
            halfW: 0.14,
            halfD: segLen * 0.48,
            cosA: Math.cos(angle),
            sinA: Math.sin(angle),
            minY: roadY - 0.4,
            maxY: roadY + 0.85,
            surface: 'Retaining Wall',
          });
        }
      }
    }

    // (3) Covered Municipal Bus Stops ("バス停") + Timetable Pillars + Benches at 12 District Hubs
    const busStopHubs: Array<{ roadId: string; idx: number; side: 1 | -1 }> = [
      { roadId: 'harbor-blvd', idx: 44, side: -1 },
      { roadId: 'harbor-blvd', idx: 102, side: -1 },
      { roadId: 'harbor-blvd', idx: 168, side: -1 },
      { roadId: 'harbor-blvd', idx: 215, side: -1 },
      { roadId: 'west-switchback', idx: 95, side: 1 },
      { roadId: 'east-villas-loop', idx: 112, side: -1 },
      { roadId: 'terrace-ave', idx: 95, side: -1 },
      { roadId: 'kamakura-descent', idx: 92, side: -1 },
      { roadId: 'higashiyama-konbini-ave', idx: 82, side: 1 },
      { roadId: 'nw-mountain-highway', idx: 120, side: 1 },
      { roadId: 'ne-highland-express', idx: 125, side: -1 },
      { roadId: 'island-loop-road', idx: 52, side: 1 },
    ];
    for (const hub of busStopHubs) {
      const rd = findRoad(hub.roadId);
      const s = rd.samples[Math.min(rd.samples.length - 1, hub.idx)];
      if (!s) continue;
      const angle = Math.atan2(s.tx, s.tz);
      const nx = -s.tz;
      const nz = s.tx;
      const bx = s.x + nx * (rd.width * 0.5 + 1.85) * hub.side;
      const bz = s.z + nz * (rd.width * 0.5 + 1.85) * hub.side;
      const by = getTerrainHeight(bx, bz);
      if (by < 2.2) continue;

      batcher.addGeometry('stoneWall', unitBox, bx, by + 0.06, bz, angle, 2.1, 0.16, 4.6);
      batcher.addGeometry('roofTeal', unitBox, bx, by + 2.55, bz, angle, 2.2, 0.16, 4.8);
      batcher.addGeometry('classroomGlass', unitBox, bx + nx * 0.85 * hub.side, by + 1.32, bz + nz * 0.85 * hub.side, angle, 0.08, 2.3, 4.3);
      batcher.addGeometry('stainless', unitCyl, bx + nx * 0.85 * hub.side + s.tx * 2.1, by + 1.28, bz + nz * 0.85 * hub.side + s.tz * 2.1, 0, 0.1, 2.55, 0.1);
      batcher.addGeometry('stainless', unitCyl, bx + nx * 0.85 * hub.side - s.tx * 2.1, by + 1.28, bz + nz * 0.85 * hub.side - s.tz * 2.1, 0, 0.1, 2.55, 0.1);
      batcher.addGeometry('woodPlank', unitBox, bx + nx * 0.3 * hub.side, by + 0.48, bz + nz * 0.3 * hub.side, angle, 0.55, 0.1, 2.6);
      const signX = bx - s.tx * 2.7;
      const signZ = bz - s.tz * 2.7;
      batcher.addGeometry('stainless', unitCyl, signX, by + 1.35, signZ, 0, 0.09, 2.7, 0.09);
      batcher.addGeometry('lampGlow', unitCyl, signX, by + 2.35, signZ, angle + Math.PI * 0.5, 0.58, 0.12, 0.58, Math.PI * 0.5);
    }

    // (4) Vending Machines & Classic Red Japanese Post Boxes along Neighborhood Streets
    let placedStreetProps = 0;
    for (const road of roads) {
      if (road.id.startsWith('city-')) continue;
      for (let i = 12; i < road.samples.length - 12 && placedStreetProps < 28; i += 34) {
        const s = road.samples[i];
        const angle = Math.atan2(s.tx, s.tz);
        const side = (i % 2 === 0 ? 1 : -1) as 1 | -1;
        const px = s.x - s.tz * (road.width * 0.5 + 1.5) * side;
        const pz = s.z + s.tx * (road.width * 0.5 + 1.5) * side;
        const near = getNearestRoadSample(roads, px, pz);
        if (near.dist < near.road.width * 0.5 + 1.1) continue;
        if (Math.abs(px - 250) < 12 && Math.abs(pz - 203) < 9) continue;
        const py = getTerrainHeight(px, pz);
        if (py < 2.8) continue;

        batcher.addGeometry('vending', unitBox, px, py + 0.98, pz, angle, 0.9, 1.96, 1.35);
        if (placedStreetProps % 2 === 0) {
          const pbx = px + s.tx * 1.45;
          const pbz = pz + s.tz * 1.45;
          batcher.addGeometry('stainless', unitCyl, pbx, py + 0.45, pbz, 0, 0.16, 0.9, 0.16);
          batcher.addGeometry('shrineRed', unitBox, pbx, py + 1.15, pbz, angle, 0.52, 0.72, 0.52);
        }
        placedStreetProps++;
      }
    }

    // (5) 3 Scenic Coastal & Highland Overlook Parks with Timber Gazebos, Stone Plazas & Benches
    const overlookParks: Array<{ x: number; z: number; yaw: number }> = [
      { x: -348, z: 262, yaw: 0.25 },
      { x: 312, z: -206, yaw: -0.55 },
      { x: -162, z: -485, yaw: 0.18 },
    ];
    for (const pk of overlookParks) {
      const py = getTerrainHeight(pk.x, pk.z);
      const cosA = Math.cos(pk.yaw);
      const sinA = Math.sin(pk.yaw);
      batcher.addGeometry('stoneWall', unitBox, pk.x, py - 0.1, pk.z, pk.yaw, 14.0, 1.4, 12.0);
      batcher.addGeometry('alleyStone', unitBox, pk.x, py + 0.62, pk.z, pk.yaw, 13.4, 0.12, 11.4);
      for (const [lx, lz] of [
        [-2.2, -2.2],
        [2.2, -2.2],
        [-2.2, 2.2],
        [2.2, 2.2],
      ] as const) {
        const cx = pk.x + lx * cosA + lz * sinA;
        const cz = pk.z - lx * sinA + lz * cosA;
        batcher.addGeometry('woodSlat', unitCyl, cx, py + 2.35, cz, 0, 0.24, 3.4, 0.24);
      }
      batcher.addGeometry('roofBlue', unitGable, pk.x, py + 4.05, pk.z, pk.yaw, 6.2, 1.55, 6.2);
      batcher.addGeometry('woodPlank', unitBox, pk.x - 4.2 * cosA, py + 1.05, pk.z + 4.2 * sinA, pk.yaw, 0.75, 0.14, 2.8);
      batcher.addGeometry('woodPlank', unitBox, pk.x + 4.2 * cosA, py + 1.05, pk.z - 4.2 * sinA, pk.yaw, 0.75, 0.14, 2.8);
      batcher.addGeometry('metalDark', unitCyl, pk.x + 5.2 * cosA, py + 2.2, pk.z - 5.2 * sinA, 0, 0.14, 3.2, 0.14);
      batcher.addGeometry('lampGlow', unitBox, pk.x + 5.2 * cosA, py + 3.9, pk.z - 5.2 * sinA, pk.yaw, 0.48, 0.48, 0.48);
      collision.addBox({ cx: pk.x, cz: pk.z, halfW: 7.0, halfD: 6.0, cosA, sinA, minY: py - 1.0, maxY: py + 0.7, surface: 'Street', noHorizontalBlock: true });
    }

    // (6) High-Voltage Steel Lattice Transmission Pylons ("鉄塔") + Ridge Skyline Cables along Mountain Spine
    const pylonCoords: [number, number][] = [
      [-640, -640],
      [-390, -700],
      [-140, -670],
      [140, -650],
      [410, -700],
      [660, -620],
    ];
    const pylonWirePos: number[] = [];
    for (let p = 0; p < pylonCoords.length; p++) {
      const [px, pz] = pylonCoords[p];
      const py = getTerrainHeight(px, pz);
      const pylonH = 34.0;
      for (const [lx, lz] of [
        [-2.4, -2.4],
        [2.4, -2.4],
        [-2.4, 2.4],
        [2.4, 2.4],
      ] as const) {
        batcher.addGeometry('concreteWall', unitBox, px + lx, py + 0.8, pz + lz, 0, 1.1, 2.0, 1.1);
        batcher.addGeometry('stainless', unitBox, px + lx * 0.55, py + pylonH * 0.5, pz + lz * 0.55, 0, 0.34, pylonH, 0.34, lz * 0.04, -lx * 0.04);
      }
      for (const barY of [9, 17, 25, 31]) {
        const w = THREE.MathUtils.lerp(4.4, 1.8, barY / pylonH);
        batcher.addGeometry('stainless', unitBox, px, py + barY, pz, 0, w, 0.32, 0.32);
        batcher.addGeometry('stainless', unitBox, px, py + barY, pz, 0, 0.32, 0.32, w);
      }
      batcher.addGeometry('stainless', unitBox, px, py + 26.5, pz, 0, 0.6, 0.45, 13.5);
      batcher.addGeometry('stainless', unitBox, px, py + 31.8, pz, 0, 0.6, 0.45, 10.5);
      batcher.addGeometry('signalRed', unitCyl, px, py + pylonH + 0.5, pz, 0, 0.35, 0.48, 0.35);

      if (p > 0) {
        const [qx, qz] = pylonCoords[p - 1];
        const qy = getTerrainHeight(qx, qz);
        for (const zOff of [-5.2, 5.2]) {
          for (const armOffset of [0, 5.3]) {
            const sag = 4.6;
            const segs = 10;
            const yBase = armOffset === 0 ? 26.4 : 31.7;
            const zSpan = armOffset === 0 ? zOff : zOff * 0.78;
            for (let k = 0; k < segs; k++) {
              const t1 = k / segs;
              const t2 = (k + 1) / segs;
              pylonWirePos.push(
                THREE.MathUtils.lerp(qx, px, t1),
                THREE.MathUtils.lerp(qy + yBase, py + yBase, t1) - Math.sin(t1 * Math.PI) * sag,
                THREE.MathUtils.lerp(qz + zSpan, pz + zSpan, t1),
                THREE.MathUtils.lerp(qx, px, t2),
                THREE.MathUtils.lerp(qy + yBase, py + yBase, t2) - Math.sin(t2 * Math.PI) * sag,
                THREE.MathUtils.lerp(qz + zSpan, pz + zSpan, t2),
              );
            }
          }
        }
      }
    }
    if (pylonWirePos.length > 0) {
      const pWireGeo = new THREE.BufferGeometry();
      pWireGeo.setAttribute('position', new THREE.Float32BufferAttribute(pylonWirePos, 3));
      const pWireMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.72 });
      const pWireLines = new THREE.LineSegments(pWireGeo, pWireMat);
      scene.add(pWireLines);
      disposableGeos.push(pWireGeo);
      disposableMats.push(pWireMat);
    }
  }

  // Flush all batched static city geometry into scene
  const batchedMeshes = batcher.flushIntoScene(scene, batchMaterials, castShadowBuckets);
  batchedMeshes.forEach((m) => disposableGeos.push(m.geometry));

  // --------------------------------------------------------------------------
  // 12. Real Multi-Part Botanical Trees (Broadleaf, Sakura, Pines & Palms), Shrubs & Kei Vehicles
  // --------------------------------------------------------------------------
  const mergeNonIndexedParts = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const prepped = parts.map((raw) => {
      const g = raw.index ? raw.toNonIndexed() : raw.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      for (const key of Object.keys(g.attributes)) {
        if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
      }
      raw.dispose();
      return g;
    });
    const merged = mergeGeometries(prepped, false);
    prepped.forEach((p) => p.dispose());
    return merged ?? new THREE.BoxGeometry(1, 1, 1);
  };

  // Species A: Natural Multi-Forked Broadleaf & Sakura Trees (1,800 instanced)
  const broadTrunkGeo = (() => {
    const root = new THREE.CylinderGeometry(0.24, 0.44, 1.5, 7);
    root.translate(0, 0.75, 0);
    const stem = new THREE.CylinderGeometry(0.16, 0.26, 3.0, 7);
    stem.translate(0, 2.2, 0);
    const limbA = new THREE.CylinderGeometry(0.08, 0.14, 1.8, 6);
    limbA.rotateZ(0.48);
    limbA.translate(-0.48, 3.65, 0.14);
    const limbB = new THREE.CylinderGeometry(0.08, 0.14, 1.7, 6);
    limbB.rotateZ(-0.44);
    limbB.rotateY(1.1);
    limbB.translate(0.45, 3.55, -0.2);
    return mergeNonIndexedParts([root, stem, limbA, limbB]);
  })();

  const broadCrownGeo = (() => {
    const main = new THREE.DodecahedronGeometry(1.75, 1);
    main.scale(1.18, 0.88, 1.15);
    main.translate(0, 4.9, 0);
    const top = new THREE.DodecahedronGeometry(1.25, 1);
    top.scale(1.05, 0.85, 1.05);
    top.translate(0.15, 5.85, -0.1);
    const side1 = new THREE.DodecahedronGeometry(1.32, 1);
    side1.scale(1.15, 0.82, 1.1);
    side1.translate(-1.08, 4.35, 0.45);
    const side2 = new THREE.DodecahedronGeometry(1.28, 1);
    side2.scale(1.12, 0.84, 1.12);
    side2.translate(1.02, 4.45, -0.45);
    const side3 = new THREE.DodecahedronGeometry(1.15, 1);
    side3.scale(1.1, 0.8, 1.08);
    side3.translate(-0.25, 4.4, -1.05);
    return mergeNonIndexedParts([main, top, side1, side2, side3]);
  })();

  // Species B: Tiered Japanese Mountain Pines / Cedars (1,200 instanced)
  const pineTrunkGeo = (() => {
    const stem = new THREE.CylinderGeometry(0.14, 0.36, 5.4, 7);
    stem.translate(0, 2.7, 0);
    const root = new THREE.CylinderGeometry(0.28, 0.48, 1.1, 7);
    root.translate(0, 0.55, 0);
    return mergeNonIndexedParts([root, stem]);
  })();

  const pineCrownGeo = (() => {
    const t1 = new THREE.ConeGeometry(2.05, 2.1, 7);
    t1.translate(0, 3.35, 0);
    const t2 = new THREE.ConeGeometry(1.72, 2.0, 7);
    t2.rotateY(0.45);
    t2.translate(0.06, 4.55, -0.05);
    const t3 = new THREE.ConeGeometry(1.32, 1.85, 7);
    t3.rotateY(0.95);
    t3.translate(-0.05, 5.75, 0.04);
    const t4 = new THREE.ConeGeometry(0.84, 1.45, 7);
    t4.translate(0, 6.75, 0);
    return mergeNonIndexedParts([t1, t2, t3, t4]);
  })();

  // Species C: Coastal Waterfront Palms (400 instanced along beaches, pier, harbor & island)
  const palmTrunkGeo = (() => {
    const s1 = new THREE.CylinderGeometry(0.22, 0.34, 2.4, 7);
    s1.rotateZ(0.06);
    s1.translate(-0.08, 1.2, 0);
    const s2 = new THREE.CylinderGeometry(0.18, 0.23, 2.5, 7);
    s2.rotateZ(0.14);
    s2.translate(-0.34, 3.55, 0);
    const s3 = new THREE.CylinderGeometry(0.13, 0.18, 2.2, 7);
    s3.rotateZ(0.08);
    s3.translate(-0.56, 5.75, 0);
    return mergeNonIndexedParts([s1, s2, s3]);
  })();

  const palmCrownGeo = (() => {
    const parts: THREE.BufferGeometry[] = [];
    const frondCount = 7;
    for (let f = 0; f < frondCount; f++) {
      const yaw = (f / frondCount) * Math.PI * 2 + 0.2;
      const frond = new THREE.BoxGeometry(0.58, 0.09, 2.65);
      frond.translate(0, 0, 1.25);
      frond.rotateX(0.32 + (f % 2) * 0.14);
      frond.rotateY(yaw);
      frond.translate(-0.62, 6.82, 0);
      parts.push(frond);
    }
    const heart = new THREE.DodecahedronGeometry(0.48, 0);
    heart.translate(-0.62, 6.72, 0);
    parts.push(heart);
    return mergeNonIndexedParts(parts);
  })();

  const applyFoliageSubsurfaceWindShader = (mat: THREE.MeshStandardMaterial, swayStartY: number, swayAmp: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = worldShaderUniforms.uTime;
      shader.uniforms.uSunDir = worldShaderUniforms.uSunDir;
      shader.uniforms.uSunColor = worldShaderUniforms.uSunColor;
      shader.uniforms.uShaderMix = worldShaderUniforms.uShaderMix;
      shader.uniforms.uAestheticBoost = worldShaderUniforms.uAestheticBoost;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uShaderMix;
           varying vec3 vFolWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 folOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
           #else
             vec3 folOrigin = vec3(0.0);
           #endif
           float swayW = smoothstep(${swayStartY.toFixed(2)}, ${(swayStartY + 3.2).toFixed(2)}, transformed.y);
           float breeze = sin(folOrigin.x * 0.11 + folOrigin.z * 0.09 + uTime * 1.55 + transformed.y * 0.4)
                        + cos(folOrigin.z * 0.15 - uTime * 1.15) * 0.45;
           transformed.x += breeze * ${swayAmp.toFixed(3)} * swayW * uShaderMix;
           transformed.z += breeze * ${(swayAmp * 0.65).toFixed(3)} * swayW * uShaderMix;
           #ifdef USE_INSTANCING
             vFolWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
           #else
             vFolWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           #endif`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDir;
           uniform vec3 uSunColor;
           uniform float uShaderMix;
           uniform float uAestheticBoost;
           varying vec3 vFolWorldPos;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 fViewDir = normalize(cameraPosition - vFolWorldPos);
           float backlit = pow(clamp(dot(fViewDir, -uSunDir), 0.0, 1.0), 2.4);
           float sssAmt = (0.14 + uAestheticBoost * 0.24) * uShaderMix;
           totalEmissiveRadiance += diffuseColor.rgb * uSunColor * backlit * sssAmt;`,
        );
    };
  };

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  applyFoliageSubsurfaceWindShader(crownMat, 2.2, 0.13);
  disposableGeos.push(broadTrunkGeo, broadCrownGeo, pineTrunkGeo, pineCrownGeo, palmTrunkGeo, palmCrownGeo);
  disposableMats.push(trunkMat, palmTrunkMat, crownMat);

  const broadTreeMax = Math.round(1800 * treeScale);
  const pineTreeMax = Math.round(1200 * treeScale);
  const palmTreeMax = Math.round(400 * treeScale);

  const broadTrunkInst = new THREE.InstancedMesh(broadTrunkGeo, trunkMat, broadTreeMax);
  const broadCrownInst = new THREE.InstancedMesh(broadCrownGeo, crownMat, broadTreeMax);
  const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineTreeMax);
  const pineCrownInst = new THREE.InstancedMesh(pineCrownGeo, crownMat, pineTreeMax);
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmTreeMax);
  const palmCrownInst = new THREE.InstancedMesh(palmCrownGeo, crownMat, palmTreeMax);

  for (const inst of [broadCrownInst, pineCrownInst, palmCrownInst]) {
    inst.castShadow = foliageCastShadow;
    inst.receiveShadow = true;
  }

  const dummy = new THREE.Object3D();
  const broadleafPalette = [
    new THREE.Color(0x2f7d44),
    new THREE.Color(0x3f8f4d),
    new THREE.Color(0x4b9952),
    new THREE.Color(0x639c44),
    new THREE.Color(0xf4b2c7), // Sakura cherry blossom accents
  ];
  const pinePalette = [
    new THREE.Color(0x1f5331),
    new THREE.Color(0x255f39),
    new THREE.Color(0x2e6b3d),
    new THREE.Color(0x1b472b),
  ];
  const palmPalette = [
    new THREE.Color(0x3b8e46),
    new THREE.Color(0x4ba04e),
    new THREE.Color(0x55a846),
  ];

  const isTreeSpotClear = (tx: number, tz: number): number | null => {
    const ty = getTerrainHeight(tx, tz);
    if (ty < 2.2) return null;
    const near = getNearestRoadSample(roads, tx, tz);
    if (near.dist < near.road.width * 0.5 + 2.8) return null;
    if (tx > 586 && tx < 754 && tz > 128 && tz < 320) return null;
    if (tx > -126 && tx < -64 && tz > -608 && tz < -514) return null;
    if (tx > 214 && tx < 262 && tz > -240 && tz < -192) return null;
    if (tx > 266 && tx < 344 && tz > -298 && tz < -236) return null;
    if (tx > 344 && tx < 580 && tz > 24 && tz < 288) return null;
    if (tx > 380 && tx < 540 && tz > -66 && tz < 22) return null;
    if (tx > 160 && tx < 780 && tz > -50 && tz < -10) return null;
    if (tx > -204 && tx < -158 && tz > -167 && tz < -96) return null;
    if (tx > -342 && tx < -288 && tz > 354 && tz < 444) return null;

    for (let h = 0; h < placedHouses.length; h++) {
      const hb = placedHouses[h];
      if (Math.abs(tx - hb.x) < hb.w * 0.62 && Math.abs(tz - hb.z) < hb.d * 0.62) return null;
    }
    return ty;
  };

  let placedBroad = 0;
  let placedPine = 0;
  let placedPalm = 0;

  // First plant coastal palms along beaches, Harbor Boulevard bayside strip & Enomura Island
  for (let tries = 0; tries < 2400 && placedPalm < palmTreeMax; tries++) {
    const onIsland = tries % 5 === 0;
    const tx = onIsland ? ISLAND_CENTER.x + (rand() - 0.5) * 230 : (rand() - 0.5) * 1820;
    const tz = onIsland ? ISLAND_CENTER.z + (rand() - 0.5) * 230 : getCoastZ(tx) - 8 - rand() * 52;
    const ty = isTreeSpotClear(tx, tz);
    if (ty === null || ty > 16.5) continue;
    const sc = 0.85 + rand() * 0.45;
    dummy.position.set(tx, ty - 0.15, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.3), sc);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(placedPalm, dummy.matrix);
    palmCrownInst.setMatrixAt(placedPalm, dummy.matrix);
    palmCrownInst.setColorAt(placedPalm, palmPalette[placedPalm % palmPalette.length]);
    placedPalm++;
  }

  // Next populate dense Broadleaf, Sakura & Highland Mountain Pine forests across the 2km x 2km world
  for (let tries = 0; tries < 14000 && (placedBroad < broadTreeMax || placedPine < pineTreeMax); tries++) {
    const tx = (rand() - 0.5) * 1950;
    const tz = -940 + rand() * 1760;
    const ty = isTreeSpotClear(tx, tz);
    if (ty === null) continue;

    const wantPine = (ty > 26 || (ty > 16 && rand() > 0.52)) && placedPine < pineTreeMax;
    const sc = 0.8 + rand() * 0.55;
    dummy.position.set(tx, ty - 0.18, tz);
    dummy.rotation.set((rand() - 0.5) * 0.04, rand() * Math.PI * 2, (rand() - 0.5) * 0.04);
    dummy.scale.set(sc, sc * (0.88 + rand() * 0.38), sc);
    dummy.updateMatrix();

    if (wantPine) {
      pineTrunkInst.setMatrixAt(placedPine, dummy.matrix);
      pineCrownInst.setMatrixAt(placedPine, dummy.matrix);
      pineCrownInst.setColorAt(placedPine, pinePalette[placedPine % pinePalette.length]);
      placedPine++;
    } else if (placedBroad < broadTreeMax) {
      broadTrunkInst.setMatrixAt(placedBroad, dummy.matrix);
      broadCrownInst.setMatrixAt(placedBroad, dummy.matrix);
      const isSakura = placedBroad % 9 === 0;
      broadCrownInst.setColorAt(placedBroad, broadleafPalette[isSakura ? 4 : placedBroad % 4]);
      placedBroad++;
    }
  }

  for (const [ti, ci, count] of [
    [broadTrunkInst, broadCrownInst, placedBroad],
    [pineTrunkInst, pineCrownInst, placedPine],
    [palmTrunkInst, palmCrownInst, placedPalm],
  ] as const) {
    ti.count = count;
    ci.count = count;
    ti.instanceMatrix.needsUpdate = true;
    ci.instanceMatrix.needsUpdate = true;
    if (ci.instanceColor) ci.instanceColor.needsUpdate = true;
    ti.computeBoundingSphere();
    ci.computeBoundingSphere();
    scene.add(ti, ci);
  }

  // Hydrangea & Coastal Bushes along roadside retaining walls (doubled density for lush edges!)
  const bushCount = 950;
  const bushGeo = new THREE.DodecahedronGeometry(0.85, 1);
  bushGeo.translate(0, 0.55, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  applyFoliageSubsurfaceWindShader(bushMat, 0.25, 0.06);
  disposableGeos.push(bushGeo);
  disposableMats.push(bushMat);
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  const bushPalette = [
    new THREE.Color(0x3a8244),
    new THREE.Color(0x529954),
    new THREE.Color(0x7ca6e8), // blue hydrangea
    new THREE.Color(0xb896e8), // lavender hydrangea
    new THREE.Color(0xf0a6b8), // coastal pink bloom
  ];

  let placedBushes = 0;
  for (const road of roads) {
    for (let i = 3; i < road.samples.length - 3 && placedBushes < bushCount; i += 3) {
      if (rand() < 0.34) continue;
      const s = road.samples[i];
      const side = rand() > 0.5 ? 1 : -1;
      const bx = s.x - s.tz * (road.width * 0.5 + 1.2) * side;
      const bz = s.z + s.tx * (road.width * 0.5 + 1.2) * side;
      if (bx > 588 && bx < 752 && bz > 130 && bz < 312) continue;
      if (bx > 344 && bx < 580 && bz > 24 && bz < 288) continue;
      const nearAny = getNearestRoadSample(roads, bx, bz);
      if (nearAny.dist < nearAny.road.width * 0.5 + 1.0) continue;
      const by = getTerrainHeight(bx, bz);
      if (by < 2.2) continue;
      const sc = 0.75 + rand() * 0.65;
      dummy.position.set(bx, by - 0.1, bz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc * 1.2, sc, sc * 1.2);
      dummy.updateMatrix();
      bushInst.setMatrixAt(placedBushes, dummy.matrix);
      bushInst.setColorAt(placedBushes, bushPalette[placedBushes % bushPalette.length]);
      placedBushes++;
    }
  }
  bushInst.count = placedBushes;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  scene.add(bushInst);

  // Stratified White Limestone & Slate Coastal Rock Boulders (Shorelines, Sea Cove & Steep Ridges)
  const boulderCount = 240;
  const boulderGeo = new THREE.DodecahedronGeometry(1.15, 1);
  boulderGeo.scale(1.38, 0.68, 1.08);
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.02 });
  disposableGeos.push(boulderGeo);
  disposableMats.push(boulderMat);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  boulderInst.castShadow = foliageCastShadow;
  boulderInst.receiveShadow = true;

  let placedBoulders = 0;
  const whiteLimestoneCols = [new THREE.Color(0xefeae0), new THREE.Color(0xe3dccb), new THREE.Color(0xd7cfbc)];
  const coastalSlateCols = [new THREE.Color(0x88857c), new THREE.Color(0x75736c), new THREE.Color(0x9b9589)];

  for (let tries = 0; tries < 3600 && placedBoulders < boulderCount; tries++) {
    // Bias half of boulders around White Cliff Arches, Miharashi Cove, and coastal rocks
    const inWhiteCove = tries < 1300;
    const rx = inWhiteCove ? -680 + rand() * 340 : (rand() - 0.5) * 1800;
    const rz = inWhiteCove ? 310 + rand() * 210 : -720 + rand() * 1450;
    const ry = getTerrainHeight(rx, rz);
    if (ry < WATER_LEVEL - 0.5 || ry > 56) continue;
    if (rx > 586 && rx < 754 && rz > 128 && rz < 322) continue;
    const nearRoad = getNearestRoadSample(roads, rx, rz);
    if (nearRoad.dist < nearRoad.road.width * 0.5 + 3.2) continue;

    // Outside the cove shorelines, prefer rocky slopes or beaches
    if (!inWhiteCove && ry > 3.8) {
      const slopeApprox =
        Math.abs(getTerrainHeight(rx + 3, rz) - getTerrainHeight(rx - 3, rz)) +
        Math.abs(getTerrainHeight(rx, rz + 3) - getTerrainHeight(rx, rz - 3));
      if (slopeApprox < 2.2) continue;
    }

    let overlapsHouse = false;
    for (let h = 0; h < placedHouses.length; h++) {
      const hb = placedHouses[h];
      if (Math.abs(rx - hb.x) < hb.w * 0.65 && Math.abs(rz - hb.z) < hb.d * 0.65) {
        overlapsHouse = true;
        break;
      }
    }
    if (overlapsHouse) continue;

    const sc = (0.75 + rand() * 1.85) * (inWhiteCove ? 1.15 : 1.0);
    dummy.position.set(rx, ry + sc * 0.14, rz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(sc, sc * (0.72 + rand() * 0.45), sc * (0.85 + rand() * 0.35));
    dummy.updateMatrix();
    boulderInst.setMatrixAt(placedBoulders, dummy.matrix);
    const isWhiteZone = (rx < -420 && rz > 270) || (rx < -280 && rz > 340);
    const palette = isWhiteZone ? whiteLimestoneCols : coastalSlateCols;
    boulderInst.setColorAt(placedBoulders, palette[placedBoulders % palette.length]);
    placedBoulders++;
  }
  boulderInst.count = placedBoulders;
  boulderInst.instanceMatrix.needsUpdate = true;
  if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  scene.add(boulderInst);

  // Mediterranean / Coastal Olive-Pine Maquis Scrub Cushions blanketing Cliff Bluffs (Image 132f89b1 realism!)
  const scrubCount = Math.round(260 * treeScale);
  const scrubGeo = new THREE.DodecahedronGeometry(1.35, 1);
  scrubGeo.scale(1.42, 0.56, 1.32);
  const scrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.01 });
  disposableGeos.push(scrubGeo);
  disposableMats.push(scrubMat);
  const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);
  scrubInst.castShadow = foliageCastShadow;
  scrubInst.receiveShadow = true;

  const scrubColors = [
    new THREE.Color(0x3a642f),
    new THREE.Color(0x4b7438),
    new THREE.Color(0x557d3e),
    new THREE.Color(0x2f5327),
  ];
  let placedScrub = 0;
  for (let tries = 0; tries < 3200 && placedScrub < scrubCount; tries++) {
    const onBluff = tries < 1800;
    const sx = onBluff ? -650 + rand() * 260 : (rand() - 0.5) * 1650;
    const sz = onBluff ? 290 + rand() * 145 : -680 + rand() * 1160;
    const sy = getTerrainHeight(sx, sz);
    if (sy < 6.5 || sy > 76) continue;
    if (sx > 586 && sx < 754 && sz > 128 && sz < 322) continue;
    if (sx > 344 && sx < 580 && sz > 24 && sz < 288) continue;
    const nearRoad = getNearestRoadSample(roads, sx, sz);
    if (nearRoad.dist < nearRoad.road.width * 0.5 + 3.0) continue;

    let overlapsHouse = false;
    for (let h = 0; h < placedHouses.length; h++) {
      const hb = placedHouses[h];
      if (Math.abs(sx - hb.x) < hb.w * 0.65 && Math.abs(sz - hb.z) < hb.d * 0.65) {
        overlapsHouse = true;
        break;
      }
    }
    if (overlapsHouse) continue;

    const sc = 0.8 + rand() * 1.15;
    dummy.position.set(sx, sy + 0.15, sz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(sc, sc * (0.75 + rand() * 0.4), sc * (0.9 + rand() * 0.3));
    dummy.updateMatrix();
    scrubInst.setMatrixAt(placedScrub, dummy.matrix);
    scrubInst.setColorAt(placedScrub, scrubColors[placedScrub % scrubColors.length]);
    placedScrub++;
  }
  scrubInst.count = placedScrub;
  scrubInst.instanceMatrix.needsUpdate = true;
  if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true;
  scrubInst.computeBoundingSphere();
  scene.add(scrubInst);

  // 12B. Optimized 3D Instanced Swaying Grass (3-card 60° star clumps for 40% less overdraw + quality-scaled budgets)
  const grassWindUniforms = { uTime: { value: 0 } };
  const createLushGrassClumpGeo = (width: number, height: number): THREE.BufferGeometry => {
    const cards: Array<{ ang: number; ox: number; oz: number; scale: number }> = [
      { ang: 0, ox: 0, oz: 0, scale: 1.0 },
      { ang: Math.PI / 3, ox: 0, oz: 0, scale: 1.0 },
      { ang: (2 * Math.PI) / 3, ox: 0, oz: 0, scale: 1.0 },
    ];
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let p = 0; p < cards.length; p++) {
      const c = cards[p];
      const hw = width * 0.5 * c.scale;
      const h = height * (0.85 + (p % 2) * 0.2);
      const ca = Math.cos(c.ang);
      const sa = Math.sin(c.ang);
      const baseVert = p * 4;
      positions.push(
        c.ox - hw * ca, 0, c.oz - hw * sa,
        c.ox + hw * ca, 0, c.oz + hw * sa,
        c.ox + hw * ca * 1.15, h, c.oz + hw * sa * 1.15,
        c.ox - hw * ca * 1.15, h, c.oz - hw * sa * 1.15,
      );
      for (let k = 0; k < 4; k++) {
        normals.push(0, 1, 0);
      }
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const grassClumpGeo = createLushGrassClumpGeo(2.65, 0.88);
  const nearGrassGeo = createLushGrassClumpGeo(2.05, 0.82);
  const flowerClumpGeo = createLushGrassClumpGeo(1.75, 0.78);
  disposableGeos.push(grassClumpGeo, nearGrassGeo, flowerClumpGeo);

  const applyGrassWindShader = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassWindUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
           #else
             vec3 instOrigin = vec3(0.0);
           #endif
           float hWeight = clamp(transformed.y * 1.45, 0.0, 1.0);
           float swayPhase = instOrigin.x * 0.16 + instOrigin.z * 0.13 + uTime * 2.3;
           float gust = sin(instOrigin.x * 0.042 - uTime * 0.85 + instOrigin.z * 0.036) * 0.5 + 0.5;
           float bend = (sin(swayPhase) * 0.11 + cos(swayPhase * 1.65) * 0.045) * (0.6 + gust * 0.75) * hWeight * hWeight;
           transformed.x += bend;
           transformed.z += bend * 0.65;`,
        );
    };
  };

  const grassTuftMat = new THREE.MeshStandardMaterial({
    map: textures.grassTuft,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });
  const flowerTuftMat = new THREE.MeshStandardMaterial({
    map: textures.flowerTuft,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
  });
  applyGrassWindShader(grassTuftMat);
  applyGrassWindShader(flowerTuftMat);
  disposableMats.push(grassTuftMat, flowerTuftMat);

  // Pre-bake 1024x1024 (2m precision) O(1) grass suitability mask covering [-1024, +1024)
  const MASK_RES = 1024;
  const MASK_HALF = 1024;
  const MASK_CELL = (MASK_HALF * 2) / MASK_RES; // 2.0m
  const grassMask = new Uint8Array(MASK_RES * MASK_RES);

  for (let bz = 0; bz < 512; bz++) {
    const wz = -MASK_HALF + (bz + 0.5) * 4;
    if (wz < -960 || wz > 840) continue;
    for (let bx = 0; bx < 512; bx++) {
      const wx = -MASK_HALF + (bx + 0.5) * 4;
      if (wx < -960 || wx > 960) continue;
      if (wx > 342 && wx < 582 && wz > 22 && wz < 290) continue;
      if (wx > 584 && wx < 756 && wz > 126 && wz < 324) continue;
      if (wx > -128 && wx < -62 && wz > -610 && wz < -512) continue;
      if (wx > 212 && wx < 264 && wz > -242 && wz < -190) continue;
      if (wx > 264 && wx < 346 && wz > -300 && wz < -234) continue;
      if (wx > -204 && wx < -158 && wz > -167 && wz < -96) continue;
      if (wx > -342 && wx < -288 && wz > 354 && wz < 444) continue;
      if (wx > 162 && wx < 338 && Math.abs(wz - 203) < 10) continue;
      if (wx > 380 && wx < 540 && wz > -66 && wz < 22) continue;
      if (wx > 160 && wx < 780 && wz > -50 && wz < -10) continue;

      const gy = sampleTerrainMeshY(wx, wz);
      if (gy < 2.2) continue;
      if (wx > -732 && wx < -433 && wz > 320 && wz < 542 && gy < 6.2) continue;
      const slopeApprox =
        Math.hypot(sampleTerrainMeshY(wx + 4, wz) - gy, sampleTerrainMeshY(wx, wz + 4) - gy) * 0.25;
      if (slopeApprox > 0.85) continue;

      const gx0 = bx * 2;
      const gz0 = bz * 2;
      grassMask[gz0 * MASK_RES + gx0] = 1;
      grassMask[gz0 * MASK_RES + gx0 + 1] = 1;
      grassMask[(gz0 + 1) * MASK_RES + gx0] = 1;
      grassMask[(gz0 + 1) * MASK_RES + gx0 + 1] = 1;
    }
  }

  const clearMaskCircle = (cx: number, cz: number, rad: number) => {
    const minIx = Math.max(0, Math.floor((cx - rad + MASK_HALF) / MASK_CELL));
    const maxIx = Math.min(MASK_RES - 1, Math.floor((cx + rad + MASK_HALF) / MASK_CELL));
    const minIz = Math.max(0, Math.floor((cz - rad + MASK_HALF) / MASK_CELL));
    const maxIz = Math.min(MASK_RES - 1, Math.floor((cz + rad + MASK_HALF) / MASK_CELL));
    const r2 = rad * rad;
    for (let iz = minIz; iz <= maxIz; iz++) {
      const wz = -MASK_HALF + (iz + 0.5) * MASK_CELL;
      const dz = wz - cz;
      for (let ix = minIx; ix <= maxIx; ix++) {
        const wx = -MASK_HALF + (ix + 0.5) * MASK_CELL;
        const dx = wx - cx;
        if (dx * dx + dz * dz <= r2) {
          grassMask[iz * MASK_RES + ix] = 0;
        }
      }
    }
  };

  for (const road of roads) {
    // Generous curb + shoulder clearance so zero grass ever intrudes onto asphalt or sidewalks
    const rad = road.width * 0.5 + (road.isDirt ? 1.5 : 2.35);
    for (let i = 0; i < road.samples.length; i++) {
      const sm = road.samples[i];
      clearMaskCircle(sm.x, sm.z, rad);
    }
  }

  for (let h = 0; h < placedHouses.length; h++) {
    const hb = placedHouses[h];
    const rad = Math.hypot(hb.w, hb.d) * 0.45 + 0.9;
    clearMaskCircle(hb.x, hb.z, rad);
  }

  // O(1) instant terrain-mesh lookup (~50x faster than analytical fbm, eliminates racing stutter)
  const isGrassSpotFast = (gx: number, gz: number): number | null => {
    const ix = Math.floor((gx + MASK_HALF) / MASK_CELL);
    const iz = Math.floor((gz + MASK_HALF) / MASK_CELL);
    if (ix < 0 || ix >= MASK_RES || iz < 0 || iz >= MASK_RES) return null;
    if (grassMask[iz * MASK_RES + ix] === 0) return null;
    const gy = sampleTerrainMeshY(gx, gz);
    if (gy < 2.2) return null;
    return gy;
  };

  const grassTintPalette = [
    new THREE.Color(0xdcf0c4),
    new THREE.Color(0xc5e4a8),
    new THREE.Color(0xeef2b8),
    new THREE.Color(0xb2d894),
    new THREE.Color(0xd0eaaf),
  ];

  // Layer A: Dense map-wide lush grass clumps blanketing the entire 2km x 2km hills & roadsides
  const grassCount = lowBudget ? 9500 : medBudget ? 16000 : ultraBudget ? 32000 : 24000;
  const grassInst = new THREE.InstancedMesh(grassClumpGeo, grassTuftMat, grassCount);
  grassInst.receiveShadow = !lowBudget;

  let placedGrass = 0;
  for (let tries = 0; tries < grassCount * 2.6 && placedGrass < grassCount; tries++) {
    let gx: number;
    let gz: number;
    if (tries % 3 === 0 && roads.length > 0) {
      const rd = roads[tries % roads.length];
      const sm = rd.samples[(tries * 7) % rd.samples.length];
      const side = tries % 2 === 0 ? 1 : -1;
      const distOut = rd.width * 0.5 + 2.8 + rand() * 22.0;
      gx = sm.x - sm.tz * distOut * side + (rand() - 0.5) * 4.5;
      gz = sm.z + sm.tx * distOut * side + (rand() - 0.5) * 4.5;
    } else {
      gx = (rand() - 0.5) * 1880;
      gz = -920 + rand() * 1720;
    }
    const gy = isGrassSpotFast(gx, gz);
    if (gy === null) continue;
    const scXZ = 1.0 + rand() * 0.95;
    const scY = 0.8 + rand() * 0.9;
    dummy.position.set(gx, gy - 0.08, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scXZ, scY, scXZ);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    grassInst.setColorAt(placedGrass, grassTintPalette[placedGrass % grassTintPalette.length]);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  scene.add(grassInst);

  // Layer B: Full 360-degree Camera-Local Lush Meadow Carpet (strictly sized > pi * R^2 so hills never cut off bald)
  const nearGrassMax = lowBudget ? 2400 : medBudget ? 4000 : ultraBudget ? 7200 : 5400;
  const nearGrassInst = new THREE.InstancedMesh(nearGrassGeo, grassTuftMat, nearGrassMax);
  nearGrassInst.receiveShadow = !lowBudget;
  nearGrassInst.frustumCulled = false;
  scene.add(nearGrassInst);

  let lastNearGrassX = Infinity;
  let lastNearGrassZ = Infinity;
  const NEAR_STEP = lowBudget ? 1.24 : medBudget ? 1.12 : ultraBudget ? 0.96 : 1.02;
  const NEAR_RADIUS_CELLS = lowBudget ? 26 : medBudget ? 34 : ultraBudget ? 46 : 40;
  const NEAR_MAX_DIST = NEAR_RADIUS_CELLS * NEAR_STEP;
  const NEAR_FADE_START = NEAR_MAX_DIST * 0.74;

  const hash2D = (ix: number, iz: number, salt: number): number => {
    let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const updateNearGrassCarpet = (cx: number, cz: number) => {
    lastNearGrassX = cx;
    lastNearGrassZ = cz;
    const baseIx = Math.round(cx / NEAR_STEP);
    const baseIz = Math.round(cz / NEAR_STEP);
    let count = 0;

    for (let dz = -NEAR_RADIUS_CELLS; dz <= NEAR_RADIUS_CELLS && count < nearGrassMax; dz++) {
      const iz = baseIz + dz;
      for (let dx = -NEAR_RADIUS_CELLS; dx <= NEAR_RADIUS_CELLS && count < nearGrassMax; dx++) {
        const ix = baseIx + dx;
        const jx = (hash2D(ix, iz, 1) - 0.5) * NEAR_STEP * 0.92;
        const jz = (hash2D(ix, iz, 2) - 0.5) * NEAR_STEP * 0.92;
        const gx = ix * NEAR_STEP + jx;
        const gz = iz * NEAR_STEP + jz;
        const dist = Math.hypot(gx - cx, gz - cz);
        if (dist > NEAR_MAX_DIST) continue;

        const gy = isGrassSpotFast(gx, gz);
        if (gy === null) continue;

        const edgeFade =
          dist > NEAR_FADE_START
            ? Math.max(0.08, 1 - (dist - NEAR_FADE_START) / (NEAR_MAX_DIST - NEAR_FADE_START))
            : 1.0;
        const scXZ = (0.94 + hash2D(ix, iz, 3) * 0.68) * edgeFade;
        const scY = (0.82 + hash2D(ix, iz, 4) * 0.78) * edgeFade;
        const yaw = hash2D(ix, iz, 5) * Math.PI * 2;
        const colIdx = Math.floor(hash2D(ix, iz, 6) * grassTintPalette.length);

        dummy.position.set(gx, gy - 0.08, gz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(scXZ, scY, scXZ);
        dummy.updateMatrix();
        nearGrassInst.setMatrixAt(count, dummy.matrix);
        nearGrassInst.setColorAt(count, grassTintPalette[colIdx]);
        count++;
      }
    }
    nearGrassInst.count = count;
    nearGrassInst.instanceMatrix.needsUpdate = true;
    if (nearGrassInst.instanceColor) nearGrassInst.instanceColor.needsUpdate = true;
  };
  updateNearGrassCarpet(0, 120);

  // Layer C: Rich Wildflower & Clover Clusters across fields, hills & roadsides
  const flowerCount = lowBudget ? 1800 : medBudget ? 3000 : ultraBudget ? 6200 : 4600;
  const flowerInst = new THREE.InstancedMesh(flowerClumpGeo, flowerTuftMat, flowerCount);
  flowerInst.receiveShadow = !lowBudget;

  let placedFlowers = 0;
  for (let tries = 0; tries < flowerCount * 3 && placedFlowers < flowerCount; tries++) {
    let fx: number;
    let fz: number;
    if (tries % 2 === 0 && roads.length > 0) {
      const rd = roads[tries % roads.length];
      const sm = rd.samples[(tries * 11) % rd.samples.length];
      const side = tries % 4 === 0 ? 1 : -1;
      const distOut = rd.width * 0.5 + 2.8 + rand() * 20.0;
      fx = sm.x - sm.tz * distOut * side + (rand() - 0.5) * 4.2;
      fz = sm.z + sm.tx * distOut * side + (rand() - 0.5) * 4.2;
    } else {
      fx = (rand() - 0.5) * 1840;
      fz = -900 + rand() * 1700;
    }
    const fy = isGrassSpotFast(fx, fz);
    if (fy === null) continue;
    const sc = 0.85 + rand() * 0.78;
    dummy.position.set(fx, fy - 0.07, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.42), sc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    placedFlowers++;
  }
  flowerInst.count = placedFlowers;
  flowerInst.instanceMatrix.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  scene.add(flowerInst);

  // Hero Overhanging Tree Canopy framing Top-Left & Top-Right + Hydrangea Flowerbed (shared geometry!)
  const heroFoliageMat = new THREE.MeshStandardMaterial({ color: 0x3b8a3f, roughness: 0.78 });
  const heroFlowerColors = [0xf2a7be, 0x8bb6f2, 0xc3a3f0, 0xf7e38d];
  const heroFlowerMats = heroFlowerColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }),
  );
  const sharedDodecaGeo = new THREE.DodecahedronGeometry(1, 1);
  disposableGeos.push(sharedDodecaGeo);
  disposableMats.push(heroFoliageMat, ...heroFlowerMats);

  // Top-left & top-right overhanging leafy branches framing the Hero Slope sky
  for (const [bx, byOffset, bz, sc] of [
    [-7.5, 6.8, 72.5, 2.8],
    [-4.2, 7.6, 74.0, 2.2],
    [8.2, 6.8, 73.0, 2.7],
    [5.0, 7.8, 74.5, 2.1],
  ]) {
    const fy = getTerrainHeight(0, bz) + byOffset;
    const canopy = new THREE.Mesh(sharedDodecaGeo, heroFoliageMat);
    canopy.position.set(bx, fy, bz);
    canopy.scale.set(sc * 1.4, sc * 0.75, sc * 1.1);
    scene.add(canopy);
  }

  // Lush colorful hydrangea flowerbed spilling along the bottom-right sidewalk of Hero Slope
  for (let i = 0; i < 28; i++) {
    const fx = 5.4 + (i % 4) * 1.1 + (rand() - 0.5) * 0.6;
    const fz = 74 + Math.floor(i / 4) * 2.4 + (rand() - 0.5) * 0.8;
    const fy = getTerrainHeight(fx, fz);
    const sc = 0.65 + (i % 3) * 0.18;
    const shrub = new THREE.Mesh(
      sharedDodecaGeo,
      i % 2 === 0 ? heroFoliageMat : heroFlowerMats[i % heroFlowerMats.length],
    );
    shrub.position.set(fx, fy + 0.45, fz);
    shrub.scale.setScalar(sc);
    scene.add(shrub);
  }

  // Iconic White Kei Van driving downhill on the Hero Slope (exact position & angle in Image 2!)
  const keiGroup = new THREE.Group();
  const keiBodyMat = new THREE.MeshStandardMaterial({ color: 0xfafcff, roughness: 0.22, metalness: 0.25 });
  const keiGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.85 });
  const keiTireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const keiTailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4 });
  disposableMats.push(keiBodyMat, keiGlassMat, keiTireMat, keiTailMat);

  const vanBase = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.92, 3.45), keiBodyMat);
  vanBase.position.y = 0.7;
  vanBase.castShadow = !isSoftwareGl;
  const vanCabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.82, 2.85), keiBodyMat);
  vanCabin.position.set(0, 1.5, -0.05);
  vanCabin.castShadow = !isSoftwareGl;
  const vanGlass = new THREE.Mesh(new THREE.BoxGeometry(1.63, 0.58, 2.55), keiGlassMat);
  vanGlass.position.set(0, 1.5, -0.05);
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), keiTailMat);
  tailL.position.set(-0.62, 0.88, -1.73);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), keiTailMat);
  tailR.position.set(0.62, 0.88, -1.73);
  keiGroup.add(vanBase, vanCabin, vanGlass, tailL, tailR);
  for (const [wx, wz] of [[-0.82, 1.05], [0.82, 1.05], [-0.82, -1.05], [0.82, -1.05]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12), keiTireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.32, wz);
    keiGroup.add(wheel);
  }
  keiGroup.children.forEach((c) => {
    if (c instanceof THREE.Mesh) disposableGeos.push(c.geometry);
  });
  const vanX = 1.6;
  const vanZ = 114;
  const vanY = getTerrainHeight(vanX, vanZ) + 0.14;
  keiGroup.position.set(vanX, vanY, vanZ);
  keiGroup.rotation.set(0.18, 0.06, 0, 'YXZ');
  scene.add(keiGroup);

  // --------------------------------------------------------------------------
  // 12C. Flocking Coastal Seagulls & Skyline Birds (Articulated Wing-Flap + Soaring Glide)
  // --------------------------------------------------------------------------
  interface FlyingBird {
    root: THREE.Group;
    wingL: THREE.Group;
    wingR: THREE.Group;
    centerX: number;
    centerZ: number;
    baseY: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    flapFreq: number;
    glideSeed: number;
    ampY: number;
  }

  const flyingBirds: FlyingBird[] = [];
  const birdBodyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
  const birdWingSlateMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65 });
  const birdBeakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
  const birdDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  disposableMats.push(birdBodyWhiteMat, birdWingSlateMat, birdBeakMat, birdDarkMat);

  const birdBodyGeo = new THREE.BoxGeometry(0.24, 0.18, 0.78);
  const birdTailGeo = new THREE.BoxGeometry(0.32, 0.04, 0.28);
  const birdBeakGeo = new THREE.ConeGeometry(0.055, 0.22, 5);
  birdBeakGeo.rotateX(Math.PI / 2);
  const birdWingInnerGeo = new THREE.BoxGeometry(0.68, 0.045, 0.34);
  const birdWingTipGeo = new THREE.BoxGeometry(0.56, 0.035, 0.22);
  disposableGeos.push(birdBodyGeo, birdTailGeo, birdBeakGeo, birdWingInnerGeo, birdWingTipGeo);

  const birdFlocks: Array<{ cx: number; cz: number; baseY: number; rx: number; rz: number; count: number; speed: number; isDark: boolean }> = [
    { cx: 55, cz: 340, baseY: 34, rx: 115, rz: 78, count: 9, speed: 0.19, isDark: false },   // Harbor Pier Seagulls
    { cx: -540, cz: 435, baseY: 42, rx: 120, rz: 85, count: 8, speed: -0.17, isDark: false }, // Emerald Cove Seagulls
    { cx: 465, cz: 660, baseY: 48, rx: 95, rz: 95, count: 8, speed: 0.21, isDark: false },   // Lighthouse Island Flock
    { cx: 0, cz: 105, baseY: 56, rx: 110, rz: 75, count: 8, speed: 0.16, isDark: true },     // Hero Bay Skyline Swallows
    { cx: 460, cz: 135, baseY: 74, rx: 125, rz: 90, count: 8, speed: -0.15, isDark: true },  // Downtown Chūō High Soarers
    { cx: 670, cz: 225, baseY: 54, rx: 95, rz: 80, count: 7, speed: 0.18, isDark: false },   // University Campus Flock
    { cx: -115, cz: -460, baseY: 98, rx: 140, rz: 105, count: 8, speed: -0.14, isDark: true }, // Pine Ridge Mountain Hawks/Kites
  ];

  for (let f = 0; f < birdFlocks.length; f++) {
    const fl = birdFlocks[f];
    const bodyMat = fl.isDark ? birdDarkMat : birdBodyWhiteMat;
    const wingMat = fl.isDark ? birdDarkMat : birdWingSlateMat;
    for (let b = 0; b < fl.count; b++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(birdBodyGeo, bodyMat);
      const tail = new THREE.Mesh(birdTailGeo, wingMat);
      tail.position.set(0, 0.02, -0.46);
      const beak = new THREE.Mesh(birdBeakGeo, birdBeakMat);
      beak.position.set(0, 0.01, 0.48);

      const wingL = new THREE.Group();
      wingL.position.set(-0.1, 0.04, 0.04);
      const wLIn = new THREE.Mesh(birdWingInnerGeo, bodyMat);
      wLIn.position.set(-0.34, 0, -0.02);
      const wLTip = new THREE.Mesh(birdWingTipGeo, wingMat);
      wLTip.position.set(-0.92, 0.02, -0.1);
      wLTip.rotation.y = 0.24;
      wingL.add(wLIn, wLTip);

      const wingR = new THREE.Group();
      wingR.position.set(0.1, 0.04, 0.04);
      const wRIn = new THREE.Mesh(birdWingInnerGeo, bodyMat);
      wRIn.position.set(0.34, 0, -0.02);
      const wRTip = new THREE.Mesh(birdWingTipGeo, wingMat);
      wRTip.position.set(0.92, 0.02, -0.1);
      wRTip.rotation.y = -0.24;
      wingR.add(wRIn, wRTip);

      root.add(body, tail, beak, wingL, wingR);
      const sc = fl.isDark ? 1.15 + (b % 3) * 0.18 : 1.05 + (b % 3) * 0.14;
      root.scale.setScalar(sc);
      scene.add(root);

      const orbitRatio = b / fl.count;
      flyingBirds.push({
        root,
        wingL,
        wingR,
        centerX: fl.cx + ((b % 3) - 1) * 12,
        centerZ: fl.cz + ((b % 2) * 2 - 1) * 10,
        baseY: fl.baseY + (b - fl.count * 0.5) * 2.2,
        rx: fl.rx * (0.86 + (b % 3) * 0.11),
        rz: fl.rz * (0.86 + ((b + 1) % 3) * 0.11),
        speed: fl.speed * (0.92 + (b % 4) * 0.05),
        phase: orbitRatio * Math.PI * 2 + f * 0.7,
        flapFreq: 7.4 + (b % 5) * 0.65,
        glideSeed: b * 1.9 + f * 2.3,
        ampY: 2.2 + (b % 3) * 0.9,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 13. Update Loop & Atmosphere Switcher
  // --------------------------------------------------------------------------
  const _tramPos = new THREE.Vector3();
  const _tramTan = new THREE.Vector3();

  let underwaterFogActive = false;

  function applyCurrentFog() {
    if (!(scene.fog instanceof THREE.FogExp2)) return;
    if (underwaterFogActive) {
      scene.fog.color.setHex(0x0d748d);
      scene.fog.density = 0.026;
    } else {
      const atmo = ATMOSPHERE_PRESETS[currentTod];
      scene.fog.color.setHex(atmo.fogColor);
      scene.fog.density = atmo.fogDensity;
    }
  }

  function setUnderwaterFog(underwater: boolean) {
    if (underwaterFogActive === underwater) return;
    underwaterFogActive = underwater;
    applyCurrentFog();
  }

  const _sunBaseOffset = new THREE.Vector3(...initialAtmo.sunPosition);
  let lastCoastTramYaw = 0;
  let lastCoastTramSpeed = 12;
  let lastCoastTramStopped = false;
  const _prevCoastTramPos = new THREE.Vector3();
  const monorailLeadPositions: Array<{ x: number; z: number }> = monorailTrains.map(() => ({ x: 460, z: -6 }));

  function setAtmosphere(tod: TimeOfDay) {
    currentTod = tod;
    const atmo = ATMOSPHERE_PRESETS[tod];
    const readySky = loadedSkyTextures[tod];
    if (readySky) {
      skyMat.map = readySky;
      skyMat.needsUpdate = true;
    } else {
      const nextFallback = createSkyTexture(atmo);
      skyMat.map = nextFallback;
      skyMat.needsUpdate = true;
      fallbackSkyTexture.dispose();
      fallbackSkyTexture = nextFallback;
    }

    applyCurrentFog();

    _sunBaseOffset.set(...atmo.sunPosition);
    sunLight.color.setHex(atmo.sunColor);
    sunLight.intensity = atmo.sunIntensity;
    sunLight.position.copy(sunLight.target.position).add(_sunBaseOffset);

    hemiLight.color.setHex(atmo.hemiSky);
    hemiLight.groundColor.setHex(atmo.hemiGround);
    hemiLight.intensity = atmo.hemiIntensity;

    oceanBounceLight.intensity = tod === 'night' ? 0.08 : tod === 'sunset' ? 0.28 : 0.45;
    oceanBounceLight.color.setHex(tod === 'night' ? 0x264470 : tod === 'sunset' ? 0xffa878 : 0x8fd6ff);

    waterUniforms.uShallowColor.value.setHex(atmo.waterShallow);
    waterUniforms.uDeepColor.value.setHex(atmo.waterDeep);
    waterUniforms.uSunDir.value.set(...atmo.sunPosition).normalize();
    waterUniforms.uSkyColor.value.setHex(atmo.hemiSky);
    worldShaderUniforms.uSunDir.value.set(...atmo.sunPosition).normalize();
    worldShaderUniforms.uSkyReflectColor.value.setHex(atmo.hemiSky);
    worldShaderUniforms.uSunColor.value.setHex(atmo.sunColor);

    windowMat.emissiveIntensity = atmo.windowEmissive;
    lampGlowMat.emissiveIntensity = atmo.lampEmissive;

    const isNight = tod === 'night';
    // Warm golden interior lighting & shoji sunbeam response across Noon / Morning / Sunset / Night
    interiorPointLightA.intensity = isNight ? 3.2 : tod === 'sunset' ? 2.4 : tod === 'morning' ? 0.65 : 0.35;
    interiorPointLightB.intensity = isNight ? 3.4 : tod === 'sunset' ? 2.8 : tod === 'morning' ? 0.8 : 0.45;
    interiorPointLightUni.intensity = isNight ? 2.8 : tod === 'sunset' ? 2.1 : tod === 'morning' ? 1.15 : 0.85;
    interiorPointLightUni.color.setHex(isNight || tod === 'sunset' ? 0xffbb6e : 0xfff1d6);
    interiorPointLightCity.intensity = isNight ? 3.5 : tod === 'sunset' ? 2.6 : tod === 'morning' ? 1.1 : 0.8;
    (batchMaterials.neonCyan as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.2 : tod === 'sunset' ? 1.4 : 0.72;
    (batchMaterials.neonPink as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.2 : tod === 'sunset' ? 1.4 : 0.72;
    (batchMaterials.neonAmber as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.2 : tod === 'sunset' ? 1.4 : 0.72;
    (batchMaterials.vending as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 1.15 : tod === 'sunset' ? 0.65 : 0.22;
    const sunbeamMat = batchMaterials.sunbeamShaft as THREE.MeshBasicMaterial;
    sunbeamMat.opacity = isNight ? 0.0 : tod === 'sunset' ? 0.22 : tod === 'morning' ? 0.14 : 0.08;
    sunbeamMat.color.setHex(tod === 'sunset' ? 0xffb85c : tod === 'morning' ? 0xfff0c2 : 0xffeaa8);
    (batchMaterials.koshiScreen as THREE.MeshStandardMaterial).emissiveIntensity =
      isNight ? 1.15 : tod === 'sunset' ? 0.72 : tod === 'morning' ? 0.14 : 0.06;
    (batchMaterials.shojiWall as THREE.MeshStandardMaterial).emissiveIntensity =
      isNight ? 1.05 : tod === 'sunset' ? 0.68 : tod === 'morning' ? 0.18 : 0.12;

    renderer.toneMappingExposure = atmo.exposure;
  }

  function setShaderStyle(style: ShaderStyle) {
    currentShaderStyle = style;
    worldShaderUniforms.uShaderMix.value = style === 'original' ? 0.0 : 1.0;
    worldShaderUniforms.uAestheticBoost.value = style === 'aesthetic' ? 1.0 : style === 'realistic' ? 0.35 : 0.0;
  }

  function getSunPosition() {
    return sunLight.position;
  }

  function getTrainTransform(outPos: THREE.Vector3) {
    outPos.copy(tramGroup.position);
    return {
      yaw: lastCoastTramYaw,
      speed: lastCoastTramSpeed,
      stopped: lastCoastTramStopped,
    };
  }

  function getMinimapDynamicState(): MinimapDynamicState {
    return {
      coastTramX: tramGroup.position.x,
      coastTramZ: tramGroup.position.z,
      hillTramX: hillsideTramGroup.position.x,
      hillTramZ: hillsideTramGroup.position.z,
      monorails: monorailLeadPositions,
    };
  }

  const shadowTexelSnap = (shadowExtent * 2) / Math.max(256, shadowMapSize);

  function update(
    timeSec: number,
    dt: number,
    camX?: number,
    camZ?: number,
    followX?: number,
    followZ?: number,
  ) {
    waterUniforms.uTime.value = timeSec;
    grassWindUniforms.uTime.value = timeSec;
    worldShaderUniforms.uTime.value = timeSec;

    // Follow player/camera with crisp texel-snapped directional shadow frustum across the entire 2km x 2km world
    if (shadowsEnabled && (followX !== undefined || camX !== undefined)) {
      const fx = followX ?? camX ?? 0;
      const fz = followZ ?? camZ ?? 0;
      const sx = Math.round(fx / shadowTexelSnap) * shadowTexelSnap;
      const sz = Math.round(fz / shadowTexelSnap) * shadowTexelSnap;
      sunLight.target.position.set(sx, 12, sz);
      sunLight.target.updateMatrixWorld();
      sunLight.position.set(sx + _sunBaseOffset.x, 12 + _sunBaseOffset.y, sz + _sunBaseOffset.z);
    }

    if (camX !== undefined && camZ !== undefined) {
      if (Math.hypot(camX - lastNearGrassX, camZ - lastNearGrassZ) > 9.5) {
        updateNearGrassCarpet(camX, camZ);
      }
    }

    // True wave-surface floating physics (distance-culled beyond 440m for smooth high-speed open-world racing)
    const refShipCamX = camX ?? 0;
    const refShipCamZ = camZ ?? 0;
    for (let i = 0; i < floatingVessels.length; i++) {
      const v = floatingVessels[i];
      let vx = v.baseX;
      let vz = v.baseZ;
      let yaw = v.baseYaw + Math.sin(timeSec * 0.32 + v.phase) * 0.055;

      if (v.cruisePath) {
        const cp = v.cruisePath;
        const theta = timeSec * cp.speed + v.phase;
        vx = cp.centerX + Math.cos(theta) * cp.rx;
        vz = cp.centerZ + Math.sin(theta) * cp.rz;
        const dx = -Math.sin(theta) * cp.rx * cp.speed;
        const dz = Math.cos(theta) * cp.rz * cp.speed;
        yaw = Math.atan2(dx, dz);
      }

      if (Math.abs(vx - refShipCamX) + Math.abs(vz - refShipCamZ) > 520) {
        if (v.cruisePath) {
          v.group.position.set(vx, WATER_LEVEL + v.floatOffset, vz);
          v.group.rotation.set(0, yaw, 0, 'YXZ');
        }
        continue;
      }

      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const hCenter = getOceanWaveHeight(vx, vz, timeSec, WATER_LEVEL);
      const hBow = getOceanWaveHeight(vx + sinY * v.halfLen, vz + cosY * v.halfLen, timeSec, WATER_LEVEL);
      const hStern = getOceanWaveHeight(vx - sinY * v.halfLen, vz - cosY * v.halfLen, timeSec, WATER_LEVEL);
      const hPort = getOceanWaveHeight(vx - cosY * v.halfBeam, vz + sinY * v.halfBeam, timeSec, WATER_LEVEL);
      const hStbd = getOceanWaveHeight(vx + cosY * v.halfBeam, vz - sinY * v.halfBeam, timeSec, WATER_LEVEL);

      const pitch = Math.atan2(hStern - hBow, Math.max(0.8, v.halfLen * 2)) * 1.1;
      const roll = Math.atan2(hPort - hStbd, Math.max(0.8, v.halfBeam * 2)) * 1.15;

      v.group.position.set(vx, hCenter + v.floatOffset, vz);
      v.group.rotation.set(pitch, yaw, roll, 'YXZ');
    }

    // Smooth back-and-forth coastal Enoden tram motion along the shoreline tracks (follows terrain/viaduct slope!)
    _prevCoastTramPos.copy(tramGroup.position);
    const rawCos = Math.cos(timeSec * 0.045);
    const cycle = (Math.sin(timeSec * 0.045) + 1) * 0.5;
    const u = 0.08 + cycle * 0.84;
    tramCurve.getPointAt(u, _tramPos);
    tramCurve.getTangentAt(u, _tramTan);
    tramGroup.position.set(_tramPos.x, _tramPos.y + 0.22, _tramPos.z);
    const dirSignCoast = rawCos >= 0 ? 1 : -1;
    lastCoastTramYaw = Math.atan2(_tramTan.x * dirSignCoast, _tramTan.z * dirSignCoast);
    const tramPitch = -Math.asin(THREE.MathUtils.clamp(_tramTan.y, -0.5, 0.5));
    tramGroup.rotation.set(tramPitch, Math.atan2(_tramTan.x, _tramTan.z), 0, 'YXZ');
    if (dt > 0.001) {
      lastCoastTramSpeed = _prevCoastTramPos.distanceTo(tramGroup.position) / dt;
      lastCoastTramStopped = lastCoastTramSpeed < 0.8;
    }

    // Second Enoden tram passing right across the Ajisai Tram Crossing slope!
    const hCycle = (Math.sin(timeSec * 0.11) + 1) * 0.5;
    const hu = 0.18 + hCycle * 0.64;
    hillsideTramCurve.getPointAt(hu, _tramPos);
    hillsideTramCurve.getTangentAt(hu, _tramTan);
    hillsideTramGroup.position.set(_tramPos.x, _tramPos.y + 0.22, _tramPos.z);
    hillsideTramGroup.rotation.y = Math.atan2(_tramTan.x, _tramTan.z);

    // Multi-track Shinkansen & Express Trains gliding across Grand Central viaduct (Tracks 1, 2 & 4)
    const railSpan = 600.0;
    for (let i = 0; i < heavyRailTrains.length; i++) {
      const ht = heavyRailTrains[i];
      const prog = ((timeSec * ht.speed) / railSpan + ht.phase) % 1;
      const xPos = ht.direction === 1 ? 160.0 + prog * railSpan : 760.0 - prog * railSpan;
      ht.group.position.set(xPos, 20.8, ht.trackZ);
    }

    // Opposite-direction Articulated 4-Car Coastal Monorail Loop Trains
    const monoLoopLen = monorailCurve.getLength();
    const carStepU = 9.3 / monoLoopLen;
    for (let m = 0; m < monorailTrains.length; m++) {
      const mt = monorailTrains[m];
      const leadU = (((timeSec * mt.speed * mt.direction + mt.phase) % 1) + 1) % 1;
      for (let c = 0; c < mt.cars.length; c++) {
        const carU = (((leadU - mt.direction * c * carStepU) % 1) + 1) % 1;
        monorailCurve.getPointAt(carU, _tramPos);
        monorailCurve.getTangentAt(carU, _tramTan);
        const horizLen = Math.hypot(_tramTan.x, _tramTan.z) || 1;
        const rx = -_tramTan.z / horizLen;
        const rz = _tramTan.x / horizLen;
        const car = mt.cars[c];
        const cxPos = _tramPos.x + rx * mt.lateralOffset;
        const czPos = _tramPos.z + rz * mt.lateralOffset;
        car.position.set(cxPos, _tramPos.y + 0.14, czPos);
        if (c === 0) {
          monorailLeadPositions[m].x = cxPos;
          monorailLeadPositions[m].z = czPos;
        }
        const dirSign = mt.direction;
        const yaw = Math.atan2(_tramTan.x * dirSign, _tramTan.z * dirSign);
        const pitch = -Math.asin(THREE.MathUtils.clamp(_tramTan.y * dirSign, -0.95, 0.95));
        car.rotation.set(pitch, yaw, 0, 'YXZ');
      }
    }

    // Flocking Seagulls & Coastal Skyline Birds (soaring elliptical orbits + bank + flap/glide cycles)
    const refCamX = camX ?? 0;
    const refCamZ = camZ ?? 0;
    for (let i = 0; i < flyingBirds.length; i++) {
      const bird = flyingBirds[i];
      const theta = timeSec * bird.speed + bird.phase;
      const bx = bird.centerX + Math.cos(theta) * bird.rx;
      const bz = bird.centerZ + Math.sin(theta) * bird.rz;
      const by = bird.baseY + Math.sin(theta * 2.0 + bird.glideSeed) * bird.ampY;

      const vx = -Math.sin(theta) * bird.rx * bird.speed;
      const vz = Math.cos(theta) * bird.rz * bird.speed;
      const vy = Math.cos(theta * 2.0 + bird.glideSeed) * 2.0 * bird.speed * bird.ampY;
      const yaw = Math.atan2(vx, vz);
      const speedHoriz = Math.hypot(vx, vz) || 1;
      const pitch = -Math.atan2(vy, speedHoriz);
      const bank = (bird.speed > 0 ? -0.26 : 0.26) + Math.sin(timeSec * 0.9 + bird.glideSeed) * 0.07;

      bird.root.position.set(bx, by, bz);
      bird.root.rotation.set(pitch, yaw, bank, 'YXZ');

      // Distance-cull wing-flap math for distant flocks beyond 280m
      if (Math.abs(bx - refCamX) + Math.abs(bz - refCamZ) < 340) {
        const glideWave = Math.sin(timeSec * 0.65 + bird.glideSeed);
        const flapBlend = glideWave > 0.25 ? 0.14 : 1.0;
        const wingAng = Math.sin(timeSec * bird.flapFreq + bird.glideSeed) * 0.52 * flapBlend + (1.0 - flapBlend) * 0.1;
        bird.wingL.rotation.z = -wingAng;
        bird.wingR.rotation.z = wingAng;
      }
    }
  }

  function dispose() {
    isDisposed = true;
    fallbackSkyTexture.dispose();
    textures.dispose();
    disposableTexs.forEach((t) => t.dispose());
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  }

  return {
    roads,
    minimapBuildings,
    collision,
    textures,
    update,
    setAtmosphere,
    setShaderStyle,
    getSunPosition,
    setUnderwaterFog,
    getTrainTransform,
    getMinimapDynamicState,
    sampleGroundY,
    dispose,
  };
}
