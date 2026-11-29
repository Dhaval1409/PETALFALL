import * as THREE from 'three';
import {
  LOBBY_GRASS_TUFT_URL,
  LOBBY_SAKURA_FLOWER_URL,
  PLINTH_GRASS_TOP_URL,
  PLINTH_STONE_RIM_URL,
} from './dayNightCycle';

export interface LobbyGardenPlinth {
  group: THREE.Group;
  update: (elapsedTime: number, dayFactor: number, goldenFactor: number) => void;
  dispose: () => void;
}

/** Deterministic PRNG so the flower & grass arrangement looks curated every launch */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Loads a foliage/flower PNG sprite and guarantees crisp transparency:
 * - If the PNG already has an alpha channel (transparent corners), preserves it verbatim.
 * - If an AI generator exported an opaque white/black/checkerboard background, border flood-fill
 *   strips the outer background cleanly without eating into green blades or white flower petals.
 */
function loadCutoutSpriteTexture(
  url: string,
  maxAniso: number,
  onReady: (tex: THREE.CanvasTexture) => void,
): () => void {
  let cancelled = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (cancelled) return;
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;

    // Sample the 4 corners to check if the image already has real PNG transparency
    const cornerIndices = [
      0,
      (size - 1) * 4,
      (size - 1) * size * 4,
      ((size - 1) * size + (size - 1)) * 4,
    ];
    let hasNativeAlpha = false;
    for (const idx of cornerIndices) {
      if (data[idx + 3] < 40) {
        hasNativeAlpha = true;
        break;
      }
    }

    if (!hasNativeAlpha) {
      // Flood-fill from all 4 borders removing neutral background (white, near-white, checkerboard grey, or pure black)
      const visited = new Uint8Array(size * size);
      const queue = new Int32Array(size * size);
      let head = 0;
      let tail = 0;

      // Detect if background is light (white / grey checkerboard) vs dark (black)
      const topLeftLum =
        (data[0] * 0.299 + data[1] * 0.587 + data[2] * 0.114);
      const isDarkBg = topLeftLum < 45;

      const isBgPixel = (p: number): boolean => {
        const i = p * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;
        if (isDarkBg) {
          return maxC < 44 && sat < 24;
        }
        // Light solid or checkerboard grey/white background (low saturation, high brightness)
        return minC > 168 && sat < 26;
      };

      const pushIfBg = (x: number, y: number) => {
        const p = y * size + x;
        if (visited[p]) return;
        if (isBgPixel(p)) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < size; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, size - 1);
      }
      for (let y = 0; y < size; y++) {
        pushIfBg(0, y);
        pushIfBg(size - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        data[p * 4 + 3] = 0;
        const x = p % size;
        const y = (p - x) / size;
        if (x > 0) pushIfBg(x - 1, y);
        if (x < size - 1) pushIfBg(x + 1, y);
        if (y > 0) pushIfBg(x, y - 1);
        if (y < size - 1) pushIfBg(x, y + 1);
      }

      // Softly feather 1px fringe pixels directly touching removed background
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const p = y * size + x;
          if (visited[p]) continue;
          if (
            visited[p - 1] ||
            visited[p + 1] ||
            visited[p - size] ||
            visited[p + size]
          ) {
            const i = p * 4;
            const maxC = Math.max(data[i], data[i + 1], data[i + 2]);
            const minC = Math.min(data[i], data[i + 1], data[i + 2]);
            if (!isDarkBg && minC > 195 && maxC - minC < 38) {
              data[i + 3] = 0;
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    onReady(tex);
  };
  img.src = url;
  return () => {
    cancelled = true;
  };
}

/** Two intersecting upright quads (X-cross) grounded at y = 0 for lush 360° foliage cards */
function createCrossedQuadGeometry(width: number, height: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const positions = new Float32Array([
    // Quad A (along X)
    -hw, 0, 0,
     hw, 0, 0,
     hw, height, 0,
    -hw, height, 0,
    // Quad B (along Z, 90° rotated)
    0, 0, -hw,
    0, 0,  hw,
    0, height,  hw,
    0, height, -hw,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Instant fallback painted meadow texture until plinth_grass_top.png finishes loading */
function createMeadowFallbackTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const bg = ctx.createRadialGradient(half, half, 12, half, half, half);
  bg.addColorStop(0, '#78a852');
  bg.addColorStop(0.65, '#558b3a');
  bg.addColorStop(1, '#3b6428');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Instant fallback mossy stone texture until plinth_stone_rim.png finishes loading */
function createStoneFallbackTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#8ca07a');
  grad.addColorStop(0.35, '#959180');
  grad.addColorStop(1, '#68695c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createLobbyGardenPlinth(maxAniso: number): LobbyGardenPlinth {
  const group = new THREE.Group();
  const rng = mulberry32(20261129);
  let disposed = false;

  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  // 1. Custom plinth_grass_top.png on circular pedestal top (with instant procedural fallback)
  const meadowFallbackTex = createMeadowFallbackTexture(maxAniso);
  let customMeadowTex: THREE.Texture | null = null;
  const meadowMat = new THREE.MeshStandardMaterial({
    map: meadowFallbackTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  texLoader.load(PLINTH_GRASS_TOP_URL, (loaded) => {
    if (disposed) {
      loaded.dispose();
      return;
    }
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = maxAniso;
    customMeadowTex = loaded;
    meadowMat.map = loaded;
    meadowMat.needsUpdate = true;
  });

  const meadowTopGeo = new THREE.CircleGeometry(2.56, 56);
  meadowTopGeo.rotateX(-Math.PI / 2);
  const meadowTopMesh = new THREE.Mesh(meadowTopGeo, meadowMat);
  meadowTopMesh.position.y = 0.004;
  meadowTopMesh.receiveShadow = true;
  group.add(meadowTopMesh);

  // 2. Custom plinth_stone_rim.png wrapping the curved dais collar & stepped stone base
  const stoneFallbackTex = createStoneFallbackTexture(maxAniso);
  let customStoneTex: THREE.Texture | null = null;
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneFallbackTex,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });

  texLoader.load(PLINTH_STONE_RIM_URL, (loaded) => {
    if (disposed) {
      loaded.dispose();
      return;
    }
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = THREE.RepeatWrapping;
    loaded.wrapT = THREE.ClampToEdgeWrapping;
    loaded.repeat.set(6, 1);
    loaded.anisotropy = maxAniso;
    customStoneTex = loaded;
    stoneMat.map = loaded;
    stoneMat.needsUpdate = true;
  });

  const upperCollarGeo = new THREE.CylinderGeometry(2.58, 2.71, 0.248, 56, 1, true);
  const upperCollarMesh = new THREE.Mesh(upperCollarGeo, stoneMat);
  upperCollarMesh.position.y = -0.118;
  upperCollarMesh.receiveShadow = true;
  group.add(upperCollarMesh);

  const rimStoneGeo = new THREE.TorusGeometry(2.58, 0.056, 12, 64);
  rimStoneGeo.rotateX(Math.PI / 2);
  const rimStoneMesh = new THREE.Mesh(rimStoneGeo, stoneMat);
  rimStoneMesh.position.y = -0.022;
  rimStoneMesh.receiveShadow = true;
  group.add(rimStoneMesh);

  const lowerStepGeo = new THREE.CylinderGeometry(3.08, 3.26, 0.168, 56);
  const lowerStepMesh = new THREE.Mesh(lowerStepGeo, stoneMat);
  lowerStepMesh.position.y = -0.318;
  lowerStepMesh.receiveShadow = true;
  group.add(lowerStepMesh);

  const foliageSwayGroup = new THREE.Group();
  group.add(foliageSwayGroup);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // 3. Instanced Crossed-Quad Grass Tufts using custom lobby_grass_tuft.png
  const GRASS_TUFT_COUNT = 88;
  const grassCardGeo = createCrossedQuadGeometry(0.62, 0.44);
  const grassCardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    alphaTest: 0.36,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const grassCardInst = new THREE.InstancedMesh(grassCardGeo, grassCardMat, GRASS_TUFT_COUNT);
  grassCardInst.receiveShadow = true;
  grassCardInst.visible = false; // shown cleanly the instant sprite cutout finishes loading

  for (let i = 0; i < GRASS_TUFT_COUNT; i++) {
    let r: number;
    let yBase: number;
    let scaleXZ: number;
    let scaleY: number;

    if (i < 42) {
      // Lush ring around outer edge of upper pedestal (keeps r < 1.25 clear under shoes)
      const angle = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.24;
      r = 1.42 + rng() * 1.02;
      yBase = -0.015;
      scaleXZ = 0.62 + rng() * 0.42;
      scaleY = 0.56 + (r - 1.42) * 0.32 + rng() * 0.25;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    } else if (i < 62) {
      // Mossy stone ledge tufts
      const angle = ((i - 42) / 20) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      r = 2.76 + rng() * 0.32;
      yBase = -0.25;
      scaleXZ = 0.68 + rng() * 0.38;
      scaleY = 0.66 + rng() * 0.35;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    } else {
      // Natural garden grass hugging the stone dais base on the plaza
      const angle = ((i - 62) / 26) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      r = 3.25 + rng() * 0.72;
      yBase = -0.405;
      scaleXZ = 0.76 + rng() * 0.48;
      scaleY = 0.72 + rng() * 0.42;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    }

    dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    grassCardInst.setMatrixAt(i, dummy.matrix);

    // Subtle sunlit luminance variation so tufts feel hand-placed
    const lum = 0.88 + rng() * 0.18;
    tmpColor.setRGB(lum, lum, lum * 0.96);
    grassCardInst.setColorAt(i, tmpColor);
  }
  grassCardInst.instanceMatrix.needsUpdate = true;
  if (grassCardInst.instanceColor) grassCardInst.instanceColor.needsUpdate = true;
  foliageSwayGroup.add(grassCardInst);

  // 4. Instanced Crossed-Quad Sakura & Wildflower Clusters using lobby_sakura_flower_cluster.png
  const FLOWER_CLUSTER_COUNT = 42;
  const flowerCardGeo = createCrossedQuadGeometry(0.56, 0.50);
  const flowerCardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    alphaTest: 0.34,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const flowerCardInst = new THREE.InstancedMesh(flowerCardGeo, flowerCardMat, FLOWER_CLUSTER_COUNT);
  flowerCardInst.visible = false;

  for (let i = 0; i < FLOWER_CLUSTER_COUNT; i++) {
    let r: number;
    let yBase: number;
    let sc: number;

    if (i < 22) {
      // Nestled around the pedestal top meadow ring
      const angle = (i / 22) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      r = 1.56 + rng() * 0.88;
      yBase = -0.015;
      sc = 0.62 + rng() * 0.38;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    } else if (i < 31) {
      // Along the stepped mossy stone ledge
      const angle = ((i - 22) / 9) * Math.PI * 2 + (rng() - 0.5) * 0.32;
      r = 2.8 + rng() * 0.28;
      yBase = -0.25;
      sc = 0.66 + rng() * 0.34;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    } else {
      // Blooming around the stone base on the terrace
      const angle = ((i - 31) / 11) * Math.PI * 2 + (rng() - 0.5) * 0.34;
      r = 3.32 + rng() * 0.68;
      yBase = -0.405;
      sc = 0.78 + rng() * 0.42;
      dummy.position.set(Math.cos(angle) * r, yBase, Math.sin(angle) * r);
    }

    dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
    dummy.scale.set(sc, sc * (0.88 + rng() * 0.26), sc);
    dummy.updateMatrix();
    flowerCardInst.setMatrixAt(i, dummy.matrix);
  }
  flowerCardInst.instanceMatrix.needsUpdate = true;
  foliageSwayGroup.add(flowerCardInst);

  let grassSpriteTex: THREE.CanvasTexture | null = null;
  let flowerSpriteTex: THREE.CanvasTexture | null = null;

  const cancelGrassLoad = loadCutoutSpriteTexture(LOBBY_GRASS_TUFT_URL, maxAniso, (tex) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    grassSpriteTex = tex;
    grassCardMat.map = tex;
    grassCardMat.needsUpdate = true;
    grassCardInst.visible = true;
  });

  const cancelFlowerLoad = loadCutoutSpriteTexture(LOBBY_SAKURA_FLOWER_URL, maxAniso, (tex) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    flowerSpriteTex = tex;
    flowerCardMat.map = tex;
    flowerCardMat.needsUpdate = true;
    flowerCardInst.visible = true;
  });

  // Reusable colors for smooth zero-GC Day/Sunset/Night lighting sync
  const _dayTint = new THREE.Color(0xffffff);
  const _nightTint = new THREE.Color(0x33446b);
  const _goldenTint = new THREE.Color(0xffd7b3);
  const _blended = new THREE.Color(0xffffff);

  const update = (elapsedTime: number, dayFactor: number, goldenFactor: number) => {
    // Subtle mountain breeze swaying grass tufts & sakura blooms
    foliageSwayGroup.rotation.z = Math.sin(elapsedTime * 1.35) * 0.01;
    foliageSwayGroup.rotation.x = Math.cos(elapsedTime * 1.05) * 0.007;

    _blended.copy(_nightTint).lerp(_dayTint, dayFactor);
    if (goldenFactor > 0.01) {
      _blended.lerp(_goldenTint, goldenFactor * 0.36);
    }
    meadowMat.color.copy(_blended);
    stoneMat.color.copy(_blended);
    grassCardMat.color.copy(_blended);
    flowerCardMat.color.copy(_blended);
  };

  const dispose = () => {
    disposed = true;
    cancelGrassLoad();
    cancelFlowerLoad();
    meadowTopGeo.dispose();
    meadowMat.dispose();
    meadowFallbackTex.dispose();
    customMeadowTex?.dispose();
    upperCollarGeo.dispose();
    rimStoneGeo.dispose();
    lowerStepGeo.dispose();
    stoneMat.dispose();
    stoneFallbackTex.dispose();
    customStoneTex?.dispose();
    grassCardGeo.dispose();
    grassCardMat.dispose();
    grassSpriteTex?.dispose();
    flowerCardGeo.dispose();
    flowerCardMat.dispose();
    flowerSpriteTex?.dispose();
  };

  return { group, update, dispose };
}
