/**
 * PETALFALL MEMORIAL DISTRICT — Sakura City Story Expansion
 *
 * Adds three interconnected, atmospheric story landmarks in the South-West Safe Zone
 * (connected directly off Hospital Avenue via Petalfall Memorial Way):
 *
 *   1. 🚉 Petalfall Train Station (Platform 1) — Where the boy waits every night
 *      - Elevated rain-slick Platform 1, pink overhead neon tubes, hanging Japanese sign,
 *        "Where did you go... Soyaaaa ? ♡" chalk pillar, 12:15 vintage station clock,
 *        parked 3-car night commuter train on steel rails, tribute light-box,
 *        and the waiting boy sitting on the wooden bench holding SOYAAAA's missing poster.
 *
 *   2. 💌 Memory Wall — Hundreds of letters & missing posters of SOYAAAA
 *      - Sweeping brick-and-concrete memorial amphitheater wall with 200+ instanced
 *        handwritten letters & sealed envelopes, 30+ weathered SOYAAAA missing posters,
 *        catenary golden-pink fairy lights, and a flickering candle & offering ledge.
 *
 *   3. 🪑 The Empty Bench — A special bench with SOYAAAA's photograph, teddy bear, and rose
 *      - Intimate circular sakura sanctuary ringed by weeping cherry trees & drifting petals,
 *        ornate dark-teak & wrought-iron bench holding a framed portrait of SOYAAAA,
 *        a 3D plush teddy bear with crimson satin bow, and a sculpted velvet red rose.
 */
import * as THREE from 'three';
import type { SakuraBuildContext } from './sakuraTextures';
import { RobloxCharacterRig } from './robloxRig';
import { createZeroPose } from '../types/rig';

/**
 * Swappable texture slot registry.
 * Already wired to the uploaded SOYAAAA artwork + rich procedural textures;
 * drop custom generated image URLs/paths here anytime to override any surface.
 */
export const PETALFALL_TEXTURE_SLOTS = {
  missingPoster: '/assets/aistudio/file_000000004994821195916904b57f33c2_a2977a8c.png',
  stationTributeBanner: '/assets/aistudio/file_0000000099908211a62e1c7bf961d2db_acadf5c8.png',
  stationPlatformTile: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858596/stationPlatformTile.jpg',
  stationOverheadSign: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858600/stationOverheadSign.jpg',
  pillarChalkNote: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858608/pillarChalkNote.jpg',
  stationClockFace: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858615/stationClockFace.jpg',
  memoryWallBrick: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858621/memoryWallBrick.jpg',
  loveLetterAtlas: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858625/loveLetterAtlas.jpg',
  soyaaaaPhotoFrame: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858636/soyaaaaPhotoFrame.jpg',
  emptyBenchWood: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858659/emptyBenchWood.png',
  teddyPlushFabric: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858631/teddyPlushFabric.jpg',
  rosePetalVelvet: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858641/rosePetalVelvet.jpg',
  trainSideLivery: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795858673/trainSideLivery.png',
  trainFrontCab: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860573/trainFrontCab.png',
  memorialRoadPaving: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860580/memorialRoadPaving.png',
  sanctuaryStoneFloor: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860591/sanctuaryStoneFloor.png',
  memoryPlazaCobble: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860566/memoryPlazaCobble.png',
  stationStairsConcrete: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860599/stationStairsConcrete.png',
  stationCanopyRoof: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860608/stationCanopyRoof.png',
  stationSteelPillar: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860634/stationSteelPillar.png',
  weatheredConcreteCurb: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860643/weatheredConcreteCurb.png',
  railTrackBallast: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860682/railTrackBallast.png',
  paperLanternTex: 'https://res.cloudinary.com/xbicmhte/image/upload/v1795860650/paperLanternTex.png',
};

export const PETALFALL_BOUNDS = {
  x0: -124,
  x1: -10,
  z0: 170,
  z1: 282,
} as const;

export function isInPetalfallDistrict(x: number, z: number, pad = 0): boolean {
  return (
    x >= PETALFALL_BOUNDS.x0 - pad &&
    x <= PETALFALL_BOUNDS.x1 + pad &&
    z >= PETALFALL_BOUNDS.z0 - pad &&
    z <= PETALFALL_BOUNDS.z1 + pad
  );
}

export function getPetalfallZoneName(x: number, z: number): string | null {
  if (!isInPetalfallDistrict(x, z)) return null;
  if (x <= -74 && z >= 190 && z <= 268) return '🚉 Petalfall Train Station';
  if (x >= -70 && x <= -26 && z >= 174 && z <= 212) return '💌 Soyaaaa Memory Wall';
  if (x >= -70 && x <= -26 && z >= 240 && z <= 278) return '🪑 The Empty Bench';
  return '🌸 Petalfall Memorial Way';
}

export interface PetalfallDistrictHandle {
  dispose: () => void;
}

// Reusable scratch matrix for zero-GC instanced animations
const _dummy = new THREE.Object3D();

export function buildPetalfallDistrict(ctx: SakuraBuildContext): PetalfallDistrictHandle {
  const {
    root,
    rr,
    rg,
    cvs,
    M,
    E,
    FM,
    BOX,
    CYL,
    SPH,
    mesh,
    bx,
    cyl,
    sph,
    flat,
    disc,
    ns,
    SURF,
    GLOWP,
    LAMPS,
    TREES,
    HOSP_ANIM,
    addB,
    addC,
    lanternLine,
  } = ctx;

  const districtGroup = new THREE.Group();
  districtGroup.name = 'PetalfallMemorialDistrict';
  root.add(districtGroup);

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTexs: THREE.Texture[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };
  const trackT = <T extends THREE.Texture>(t: T): T => {
    localTexs.push(t);
    return t;
  };

  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  const makeCanvasTex = (
    c: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
    aniso = 4,
  ): THREE.CanvasTexture => {
    const t = trackT(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    if (repeatX !== 1 || repeatY !== 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
    }
    t.needsUpdate = true;
    return t;
  };

  const optimizeCloudinarySlotUrl = (url: string, maxWidth = 512): string => {
    if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
    if (url.includes('/image/upload/f_auto') || url.includes('/image/upload/w_')) return url;
    return url.replace('/image/upload/', `/image/upload/f_auto,q_auto:good,w_${maxWidth}/`);
  };

  const loadSlotTexture = (
    slotUrl: string,
    fallback: THREE.Texture,
    repeatX = 1,
    repeatY = 1,
    maxWidth = 512,
  ): THREE.Texture => {
    if (!slotUrl) return fallback;
    const optimizedUrl = optimizeCloudinarySlotUrl(slotUrl, maxWidth);
    const tex = trackT(
      texLoader.load(optimizedUrl, (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = 2;
        if (repeatX !== 1 || repeatY !== 1) {
          loaded.wrapS = THREE.RepeatWrapping;
          loaded.wrapT = THREE.RepeatWrapping;
          loaded.repeat.set(repeatX, repeatY);
        }
        loaded.needsUpdate = true;
      }),
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    return tex;
  };

  // ===========================================================================
  // PROCEDURAL & UPLOADED TEXTURES
  // ===========================================================================

  // 1. Uploaded SOYAAAA Missing Poster (with graceful procedural fallback)
  const fallbackPosterCanvas = cvs(512, 640);
  {
    const g = fallbackPosterCanvas.getContext('2d')!;
    g.fillStyle = '#18141c';
    g.fillRect(0, 0, 512, 640);
    g.strokeStyle = '#ff6b9d';
    g.lineWidth = 8;
    g.strokeRect(18, 18, 476, 604);
    g.fillStyle = '#f8e6ec';
    g.font = '900 74px sans-serif';
    g.textAlign = 'center';
    g.fillText('MISSING', 256, 108);
    g.fillStyle = '#ff7eb3';
    g.font = 'bold 42px sans-serif';
    g.fillText('SOYAAAA ♡', 256, 478);
    g.fillStyle = '#f5d0de';
    g.font = '600 22px sans-serif';
    g.fillText('LAST SEEN: PETALFALL', 256, 545);
    g.fillText('WE NEVER STOPPED LOOKING', 256, 585);
  }
  const missingPosterTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.missingPoster,
    makeCanvasTex(fallbackPosterCanvas),
  );

  // 2. Uploaded Petalfall Station Tribute Banner
  const fallbackBannerCanvas = cvs(1024, 576);
  {
    const g = fallbackBannerCanvas.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 1024, 576);
    grd.addColorStop(0, '#190b1d');
    grd.addColorStop(1, '#361332');
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 576);
    g.fillStyle = '#ffffff';
    g.font = '900 72px sans-serif';
    g.textAlign = 'center';
    g.fillText('I STILL WAIT', 512, 260);
    g.fillStyle = '#ff6aa2';
    g.font = 'italic 40px serif';
    g.fillText('For you... Soyaaaa... ♡', 512, 330);
  }
  const stationBannerTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationTributeBanner,
    makeCanvasTex(fallbackBannerCanvas),
  );

  // 3. Framed SOYAAAA Portrait Photo (crops her smiling portrait cleanly from the uploaded poster!)
  const photoCanvas = cvs(512, 512);
  const drawDefaultPhotoCanvas = (img?: HTMLImageElement) => {
    const g = photoCanvas.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#441a35');
    bg.addColorStop(1, '#1d0e1a');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 512);
    if (img && img.naturalWidth > 0) {
      // Crop the warm smiling portrait window from the SOYAAAA missing poster
      const sx = img.naturalWidth * 0.16;
      const sy = img.naturalHeight * 0.235;
      const sw = img.naturalWidth * 0.50;
      const sh = img.naturalHeight * 0.38;
      g.drawImage(img, sx, sy, sw, sh, 20, 18, 472, 396);
    } else {
      g.fillStyle = '#ff85b3';
      g.beginPath();
      g.arc(256, 205, 110, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff5f8';
      g.font = 'italic 36px serif';
      g.textAlign = 'center';
      g.fillText('SOYAAAA ♡', 256, 215);
    }
    // Polaroid / Vintage photograph caption strip at bottom
    g.fillStyle = '#f8f0e8';
    g.fillRect(0, 418, 512, 94);
    g.fillStyle = '#2d1826';
    g.font = 'italic 700 32px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('Soyaaaa ♡', 256, 462);
    g.fillStyle = '#a13863';
    g.font = '600 17px sans-serif';
    g.fillText('PETALFALL · ALWAYS REMEMBERED', 256, 492);
  };
  drawDefaultPhotoCanvas();
  const soyaaaaPhotoTex = makeCanvasTex(photoCanvas);
  if (!PETALFALL_TEXTURE_SLOTS.soyaaaaPhotoFrame && typeof Image !== 'undefined') {
    const portraitImg = new Image();
    portraitImg.crossOrigin = 'anonymous';
    portraitImg.onload = () => {
      drawDefaultPhotoCanvas(portraitImg);
      soyaaaaPhotoTex.needsUpdate = true;
    };
    portraitImg.src = PETALFALL_TEXTURE_SLOTS.missingPoster;
  }
  const finalPhotoTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.soyaaaaPhotoFrame,
    soyaaaaPhotoTex,
  );

  // 4. Wet Dark-Slate Platform Tile Texture (rain-slick with subtle pink neon sheen)
  const platCanvas = cvs(512, 512);
  {
    const g = platCanvas.getContext('2d')!;
    g.fillStyle = '#1e202b';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const v = 26 + ((x * 7 + y * 13) % 18);
        g.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v + 12})`;
        g.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    // Subtle pink wet reflection streaks
    const rg1 = g.createRadialGradient(256, 256, 10, 256, 256, 240);
    rg1.addColorStop(0, 'rgba(255, 96, 168, 0.14)');
    rg1.addColorStop(1, 'rgba(255, 96, 168, 0)');
    g.fillStyle = rg1;
    g.fillRect(0, 0, 512, 512);
    // Raindrop speckles
    for (let i = 0; i < 350; i++) {
      g.fillStyle = 'rgba(255, 195, 224, 0.12)';
      g.fillRect(rr() * 512, rr() * 512, 2, 2);
    }
  }
  const platformTileTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationPlatformTile,
    makeCanvasTex(platCanvas, 4, 10),
    4,
    10,
  );

  // 5. Hanging Japanese Overhead Platform Sign ("🌸 ペタルフォール駅 Petalfall Station | Platform 1")
  const signCanvas = cvs(1024, 256);
  {
    const g = signCanvas.getContext('2d')!;
    g.fillStyle = '#18181f';
    g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#484a5a';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 1008, 240);
    // Pink Sakura Emblem on left
    g.save();
    g.translate(104, 128);
    g.fillStyle = '#ff6ba2';
    for (let p = 0; p < 5; p++) {
      g.save();
      g.rotate((p * Math.PI * 2) / 5);
      g.beginPath();
      g.ellipse(0, -34, 17, 32, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#ffd1e3';
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Japanese & English Station Title
    g.fillStyle = '#f8f2f5';
    g.font = 'bold 64px sans-serif';
    g.textAlign = 'left';
    g.fillText('ペタルフォール駅', 190, 118);
    g.fillStyle = '#cbd5e1';
    g.font = '600 40px sans-serif';
    g.fillText('Petalfall Station', 194, 184);

    // Vertical divider
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(740, 38, 4, 180);

    // Platform 1 badge
    g.fillStyle = '#cbd5e1';
    g.font = '600 34px sans-serif';
    g.textAlign = 'center';
    g.fillText('Platform', 874, 96);
    g.fillStyle = '#ffffff';
    g.font = '900 94px sans-serif';
    g.fillText('1', 874, 196);
  }
  const stationSignTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationOverheadSign,
    makeCanvasTex(signCanvas),
  );

  // 6. Chalk Pillar Note ("Where did you go... Soyaaaa ? ♡")
  const chalkCanvas = cvs(384, 512);
  {
    const g = chalkCanvas.getContext('2d')!;
    g.fillStyle = '#1b171f';
    g.fillRect(0, 0, 384, 512);
    // Subtle dark wood/iron grain
    for (let i = 0; i < 120; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
      g.fillRect(rr() * 384, 0, 2 + rr() * 4, 512);
    }
    g.textAlign = 'center';
    g.fillStyle = '#f5dce6';
    g.font = 'italic 44px Georgia, serif';
    g.fillText('Where', 192, 130);
    g.fillText('did you go...', 192, 198);
    g.fillStyle = '#ff6ca6';
    g.font = 'italic 700 48px Georgia, serif';
    g.fillText('Soyaaaa ?', 192, 274);
    g.strokeStyle = '#ff9ec4';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(192, 372);
    g.bezierCurveTo(136, 330, 146, 294, 192, 324);
    g.bezierCurveTo(238, 294, 248, 330, 192, 372);
    g.stroke();
  }
  const pillarChalkTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.pillarChalkNote,
    makeCanvasTex(chalkCanvas),
  );

  // 7. Vintage Station Clock Face (set to 12:15 like the reference artwork!)
  const clockCanvas = cvs(512, 512);
  {
    const g = clockCanvas.getContext('2d')!;
    g.fillStyle = '#17151c';
    g.fillRect(0, 0, 512, 512);
    g.beginPath();
    g.arc(256, 256, 232, 0, Math.PI * 2);
    const dialGrad = g.createRadialGradient(256, 240, 20, 256, 256, 232);
    dialGrad.addColorStop(0, '#f4e8ed');
    dialGrad.addColorStop(0.82, '#cfc0c8');
    dialGrad.addColorStop(1, '#8c7e88');
    g.fillStyle = dialGrad;
    g.fill();
    g.strokeStyle = '#25212b';
    g.lineWidth = 14;
    g.stroke();

    // Minute ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r0 = major ? 196 : 206;
      const r1 = 218;
      g.strokeStyle = '#1d1924';
      g.lineWidth = major ? 5 : 2;
      g.beginPath();
      g.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
      g.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
      g.stroke();
    }
    // Numbers 1..12
    g.fillStyle = '#1a1520';
    g.font = 'bold 42px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * Math.PI * 2 - Math.PI / 2;
      g.fillText(String(n), 256 + Math.cos(a) * 162, 256 + Math.sin(a) * 162);
    }
    // Hands frozen at 12:15
    g.strokeStyle = '#121018';
    g.lineCap = 'round';
    // Hour hand (slightly past 12)
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(256, 268);
    g.lineTo(260, 146);
    g.stroke();
    // Minute hand (3 o'clock / :15)
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(244, 256);
    g.lineTo(400, 256);
    g.stroke();
    g.fillStyle = '#121018';
    g.beginPath();
    g.arc(256, 256, 13, 0, Math.PI * 2);
    g.fill();
  }
  const clockFaceTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationClockFace,
    makeCanvasTex(clockCanvas),
  );

  // 8. Memory Wall Dark Weathered Brick Texture
  const brickCanvas = cvs(512, 512);
  {
    const g = brickCanvas.getContext('2d')!;
    g.fillStyle = '#1c1922';
    g.fillRect(0, 0, 512, 512);
    const bh = 32;
    const bw = 64;
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 9; col++) {
        const tone = 34 + ((row * 17 + col * 29) & 15);
        g.fillStyle = `rgb(${tone + 10}, ${tone + 4}, ${tone + 12})`;
        g.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    // Subtle pink-lavender wash at top & grime at bottom
    const wash = g.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, 'rgba(255, 110, 168, 0.14)');
    wash.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
    wash.addColorStop(1, 'rgba(10, 8, 16, 0.55)');
    g.fillStyle = wash;
    g.fillRect(0, 0, 512, 512);
  }
  const memoryBrickTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.memoryWallBrick,
    makeCanvasTex(brickCanvas, 5, 2),
    5,
    2,
  );

  // 9. Handwritten Love Letters & Sealed Envelopes Texture
  const letterCanvas = cvs(512, 512);
  {
    const g = letterCanvas.getContext('2d')!;
    g.fillStyle = '#fdf4ee';
    g.fillRect(0, 0, 512, 512);
    // Faint notebook lines
    g.strokeStyle = 'rgba(219, 112, 147, 0.24)';
    g.lineWidth = 2;
    for (let y = 78; y < 470; y += 34) {
      g.beginPath();
      g.moveTo(42, y);
      g.lineTo(470, y);
      g.stroke();
    }
    // Handwritten message lines
    g.fillStyle = '#3a2230';
    g.font = 'italic 700 30px Georgia, serif';
    g.fillText('Dear Soyaaaa ♡,', 48, 70);
    g.font = 'italic 24px Georgia, serif';
    g.fillText('Every night at Petalfall', 48, 138);
    g.fillText('Station I still wait for', 48, 174);
    g.fillText('your train to arrive...', 48, 210);
    g.fillText('The cherry blossoms fall', 48, 278);
    g.fillText('just like the day you smiled.', 48, 314);
    g.fillStyle = '#d6336c';
    g.font = 'italic 700 28px Georgia, serif';
    g.fillText('Please come back home ♡', 48, 386);
    // Wax heart seal at bottom right
    g.fillStyle = '#e11d48';
    g.beginPath();
    g.arc(426, 444, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffe4e6';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.fillText('♥', 426, 456);
    // Top tape strip
    g.fillStyle = 'rgba(244, 198, 215, 0.65)';
    g.fillRect(190, 4, 132, 28);
  }
  const letterSheetTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.loveLetterAtlas,
    makeCanvasTex(letterCanvas),
  );

  // 10. Rich Dark-Teak Bench Woodgrain Texture
  const woodCanvas = cvs(512, 256);
  {
    const g = woodCanvas.getContext('2d')!;
    g.fillStyle = '#472c22';
    g.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 4) {
      const shade = 48 + Math.floor(Math.sin(y * 0.14) * 14 + rr() * 14);
      g.fillStyle = `rgb(${shade + 24}, ${shade + 2}, ${shade - 8})`;
      g.fillRect(0, y, 512, 4);
    }
    // Rain-kissed specular streak
    g.fillStyle = 'rgba(255, 165, 206, 0.08)';
    g.fillRect(0, 0, 512, 256);
  }
  const benchWoodTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.emptyBenchWood,
    makeCanvasTex(woodCanvas, 2, 1),
    2,
    1,
  );

  // 11. Teddy Bear Soft Plush Fabric Texture
  const plushCanvas = cvs(256, 256);
  {
    const g = plushCanvas.getContext('2d')!;
    g.fillStyle = '#a86e42';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(225, 178, 128, 0.22)' : 'rgba(92, 52, 24, 0.22)';
      g.fillRect(rr() * 256, rr() * 256, 2, 3);
    }
  }
  const teddyPlushTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.teddyPlushFabric,
    makeCanvasTex(plushCanvas, 2, 2),
    2,
    2,
  );

  // 12. Velvet Crimson Rose Petal Texture
  const roseCanvas = cvs(256, 256);
  {
    const g = roseCanvas.getContext('2d')!;
    const rgRose = g.createLinearGradient(0, 256, 0, 0);
    rgRose.addColorStop(0, '#5a071b');
    rgRose.addColorStop(0.5, '#b81036');
    rgRose.addColorStop(1, '#f43f5e');
    g.fillStyle = rgRose;
    g.fillRect(0, 0, 256, 256);
  }
  const roseVelvetTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.rosePetalVelvet,
    makeCanvasTex(roseCanvas),
  );

  // 13. Night Commuter Train Exterior Livery & Lit Windows Texture
  const trainFallbackCanvas = cvs(512, 256);
  {
    const g = trainFallbackCanvas.getContext('2d')!;
    g.fillStyle = '#303344';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#d9467a';
    g.fillRect(0, 178, 512, 26);
    g.fillStyle = '#ffd6e6';
    for (let x = 28; x < 480; x += 116) {
      g.fillRect(x, 48, 86, 92);
    }
  }
  const trainSideLiveryTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.trainSideLivery,
    makeCanvasTex(trainFallbackCanvas, 3, 1),
    3,
    1,
  );

  // 14. Additional Architectural Surface Textures (Roads, Plazas, Stairs, Roof, Pillars, Ballast, Curbs, Train Cab)
  const solidFallback = (hex: string, rx = 1, ry = 1) => {
    const c = cvs(32, 32);
    const g = c.getContext('2d')!;
    g.fillStyle = hex;
    g.fillRect(0, 0, 32, 32);
    return makeCanvasTex(c, rx, ry);
  };
  const trainFrontCabTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.trainFrontCab,
    solidFallback('#262938'),
  );
  const memorialRoadMainTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.memorialRoadPaving,
    solidFallback('#2c2a3a', 18, 2.5),
    18,
    2.5,
  );
  const memorialRoadSpurTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.memorialRoadPaving,
    solidFallback('#2c2a3a', 2.4, 9),
    2.4,
    9,
  );
  const sanctuaryFloorTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.sanctuaryStoneFloor,
    solidFallback('#332e42', 7, 7),
    7,
    7,
  );
  const memoryPlazaTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.memoryPlazaCobble,
    solidFallback('#2c2a3a', 8, 4),
    8,
    4,
  );
  const stationStairsTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationStairsConcrete,
    solidFallback('#5c586d', 1, 4),
    1,
    4,
  );
  const stationCanopyTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationCanopyRoof,
    solidFallback('#1c1e28', 5, 16),
    5,
    16,
  );
  const stationPillarTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.stationSteelPillar,
    solidFallback('#222430', 1, 3),
    1,
    3,
  );
  const concreteCurbTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.weatheredConcreteCurb,
    solidFallback('#5c586d', 4, 1),
    4,
    1,
  );
  const railBallastTex = loadSlotTexture(
    PETALFALL_TEXTURE_SLOTS.railTrackBallast,
    solidFallback('#26242d', 2.5, 28),
    2.5,
    28,
  );

  // Shared materials for Petalfall District
  const darkSteelMat = trackM(
    new THREE.MeshStandardMaterial({
      map: stationPillarTex,
      roughness: 0.5,
      metalness: 0.54,
    }),
  );
  const ironScrollMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1b1c24, roughness: 0.38, metalness: 0.78 }),
  );
  const benchWoodMat = trackM(
    new THREE.MeshStandardMaterial({ map: benchWoodTex, roughness: 0.56, metalness: 0.05 }),
  );
  const platformMat = trackM(
    new THREE.MeshStandardMaterial({ map: platformTileTex, roughness: 0.28, metalness: 0.14 }),
  );
  const neonPinkMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffb3d1,
      emissive: 0xff3b8d,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    }),
  );
  const warmGlowMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffb85c,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    }),
  );
  const promenadeStoneMat = trackM(
    new THREE.MeshStandardMaterial({
      map: memorialRoadMainTex,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );
  const promenadeSpurMat = trackM(
    new THREE.MeshStandardMaterial({
      map: memorialRoadSpurTex,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );
  const memoryPlazaMat = trackM(
    new THREE.MeshStandardMaterial({
      map: memoryPlazaTex,
      roughness: 0.48,
      metalness: 0.08,
    }),
  );
  const stationStairsMat = trackM(
    new THREE.MeshStandardMaterial({
      map: stationStairsTex,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const stoneCurbMat = trackM(
    new THREE.MeshStandardMaterial({
      map: concreteCurbTex,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const brickWallMat = trackM(
    new THREE.MeshStandardMaterial({ map: memoryBrickTex, roughness: 0.88, metalness: 0.04 }),
  );
  const posterMat = trackM(
    new THREE.MeshStandardMaterial({
      map: missingPosterTex,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const goldTrimMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xe6b86a, roughness: 0.28, metalness: 0.82 }),
  );

  // Helper: place mesh inside districtGroup cleanly
  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // ===========================================================================
  // 0. CONNECTING PETALFALL MEMORIAL PROMENADE (Hospital Ave x=-6 -> Station x=-80)
  // ===========================================================================
  {
    // Main East-West stone avenue connecting Hospital Avenue to Petalfall Station
    flat(76, 9.6, -44, 0.04, 228, promenadeStoneMat);
    // Curb strips
    flat(76, 0.45, -44, 0.09, 223.0, stoneCurbMat);
    flat(76, 0.45, -44, 0.09, 233.0, stoneCurbMat);

    // North spur to Memory Wall (x = -48, z = 192..224)
    flat(8.4, 34, -48, 0.045, 208, promenadeSpurMat);
    // South spur to The Empty Bench Clearing (x = -48, z = 232..250)
    flat(8.4, 22, -48, 0.045, 241, promenadeSpurMat);

    // Entrance Memorial Archway at x = -16, z = 228
    const archGroup = new THREE.Group();
    archGroup.position.set(-16, 0, 228);
    districtGroup.add(archGroup);
    const pillarG = trackG(new THREE.BoxGeometry(0.65, 6.2, 0.65));
    addPart(archGroup, pillarG, darkSteelMat, 0, 3.1, -5.2);
    addPart(archGroup, pillarG, darkSteelMat, 0, 3.1, 5.2);
    addB(-16, 222.8, 0.9, 0.9, 6.2);
    addB(-16, 233.2, 0.9, 0.9, 6.2);

    const beamG = trackG(new THREE.BoxGeometry(0.85, 0.55, 12.2));
    addPart(archGroup, beamG, darkSteelMat, 0, 6.1, 0);
    addPart(archGroup, trackG(new THREE.BoxGeometry(0.24, 0.12, 10.6)), neonPinkMat, 0, 5.75, 0);

    // Archway overhead signboard (readable from BOTH East Hospital Ave & West Station!)
    const archSignC = cvs(1024, 192);
    const ag = archSignC.getContext('2d')!;
    ag.fillStyle = '#18111f';
    ag.fillRect(0, 0, 1024, 192);
    ag.strokeStyle = '#ff6ba2';
    ag.lineWidth = 6;
    ag.strokeRect(8, 8, 1008, 176);
    ag.fillStyle = '#ffe5f0';
    ag.font = '900 50px sans-serif';
    ag.textAlign = 'center';
    ag.fillText('🌸 PETALFALL MEMORIAL WAY 🌸', 512, 86);
    ag.fillStyle = '#ff85b3';
    ag.font = '600 30px sans-serif';
    ag.fillText('Station Platform 1  ·  Memory Wall  ·  The Empty Bench', 512, 146);
    const archSignMat = trackM(
      new THREE.MeshStandardMaterial({
        map: makeCanvasTex(archSignC),
        emissive: 0x3b132b,
        emissiveIntensity: 0.7,
        roughness: 0.4,
      }),
    );
    const archSignGeo = trackG(new THREE.PlaneGeometry(8.6, 1.55));
    addPart(archGroup, archSignGeo, archSignMat, 0.45, 5.05, 0, 0, Math.PI / 2, 0);
    addPart(archGroup, archSignGeo, archSignMat, -0.45, 5.05, 0, 0, -Math.PI / 2, 0);

    // Street lanterns along Petalfall Memorial Way
    for (let lx = -26; lx >= -70; lx -= 14) {
      if (Math.abs(lx + 48) < 7) continue;
      LAMPS.push([lx, 222.2], [lx, 233.8]);
    }
    lanternLine([-16, 5.7, 222.8], [-48, 5.5, 222.8], 6, 0.5, 0);
    lanternLine([-16, 5.7, 233.2], [-48, 5.5, 233.2], 6, 0.5, 0);
    lanternLine([-48, 5.5, 222.8], [-80, 5.5, 222.8], 6, 0.5, 0);
    lanternLine([-48, 5.5, 233.2], [-80, 5.5, 233.2], 6, 0.5, 0);

    // Framing sakura trees along the boulevard (placed safely outside paths & landmarks)
    const boulevardTrees: Array<[number, number, number]> = [
      [-24, 214, 1.25],
      [-24, 242, 1.2],
      [-34, 216, 1.1],
      [-64, 216, 1.15],
      [-64, 240, 1.18],
      [-76, 206, 1.3],
      [-76, 250, 1.3],
    ];
    boulevardTrees.forEach(([tx, tz, ts]) => {
      TREES.push({ x: tx, z: tz, s: ts });
      addC(tx, tz, 0.48 * ts);
    });
  }

  // ===========================================================================
  // 1. 🚉 PETALFALL TRAIN STATION — PLATFORM 1 (x = -118..-80, z = 196..260)
  // ===========================================================================
  let waitingBoyRig: RobloxCharacterRig | null = null;
  const waitingBoyPose = createZeroPose();
  let sharedStationNeonMat: THREE.MeshStandardMaterial | null = null;
  // Single always-visible roving PointLight (intensity modulated instead of .visible!)
  // Prevents Three.js NUM_POINT_LIGHTS GLSL shader recompilation freezes when walking in/out of Petalfall!
  const rovingDistrictLight = new THREE.PointLight(0xff6aa8, 0, 26, 1.5);
  rovingDistrictLight.position.set(-95, 4.9, 228);
  districtGroup.add(rovingDistrictLight);
  const districtLightAnchors: Array<{
    x: number;
    y: number;
    z: number;
    color: number;
    intensity: number;
    distance: number;
    maxDistSq: number;
  }> = [];

  {
    const PLAT_Y = 0.72;
    const PLAT_X0 = -104;
    const PLAT_X1 = -84;
    const PLAT_Z0 = 200;
    const PLAT_Z1 = 256;
    const PLAT_CX = (PLAT_X0 + PLAT_X1) / 2; // -94
    const PLAT_CZ = (PLAT_Z0 + PLAT_Z1) / 2; // 228
    const PLAT_W = PLAT_X1 - PLAT_X0; // 20
    const PLAT_D = PLAT_Z1 - PLAT_Z0; // 56

    // Walkable surface registration for Platform 1 & wide East stairs
    SURF.push({ k: 'f', x0: PLAT_X0, x1: PLAT_X1, z0: PLAT_Z0, z1: PLAT_Z1, y: PLAT_Y });
    SURF.push({
      k: 'r',
      x0: -84,
      x1: -79,
      z0: 220,
      z1: 236,
      ax: 'x',
      a0: -79,
      a1: -84,
      b: 0,
      H: PLAT_Y,
      n: 6,
    });

    // Platform concrete foundation + rain-slick slate deck
    bx(PLAT_W, PLAT_Y, PLAT_D, darkSteelMat, PLAT_CX, PLAT_Y / 2, PLAT_CZ);
    flat(PLAT_W - 0.15, PLAT_D - 0.15, PLAT_CX, PLAT_Y + 0.015, PLAT_CZ, platformMat);

    // Yellow tactile safety warning strip along West track edge (x = -103.35)
    const tactileMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xf5c842,
        emissive: 0x3b2c05,
        emissiveIntensity: 0.4,
        roughness: 0.65,
      }),
    );
    flat(0.55, PLAT_D - 1.2, PLAT_X0 + 0.65, PLAT_Y + 0.025, PLAT_CZ, tactileMat);

    // 6-step stone entrance staircase (East side x = -84..-79, z = 220..236)
    for (let s = 0; s < 6; s++) {
      const t = (s + 1) / 6;
      const sx = -79 - (s + 0.5) * (5 / 6);
      const sh = t * PLAT_Y;
      bx(5 / 6 + 0.05, sh, 16, stationStairsMat, sx, sh / 2, 228);
    }
    // Side low parapet walls along East platform edge outside stairs
    bx(0.42, 1.05, 19.8, darkSteelMat, -84.2, PLAT_Y + 0.52, 210);
    bx(0.42, 1.05, 19.8, darkSteelMat, -84.2, PLAT_Y + 0.52, 246);
    addB(-84.2, 210, 0.6, 19.8, 2.2);
    addB(-84.2, 246, 0.6, 19.8, 2.2);
    // North & South end railings
    bx(PLAT_W, 1.05, 0.35, darkSteelMat, PLAT_CX, PLAT_Y + 0.52, PLAT_Z0 + 0.2);
    bx(PLAT_W, 1.05, 0.35, darkSteelMat, PLAT_CX, PLAT_Y + 0.52, PLAT_Z1 - 0.2);
    addB(PLAT_CX, PLAT_Z0 + 0.2, PLAT_W, 0.5, 2.2);
    addB(PLAT_CX, PLAT_Z1 - 0.2, PLAT_W, 0.5, 2.2);

    // Steel Canopy Pillars & Pitched Weather-worn Station Roof
    const roofY = PLAT_Y + 5.1;
    const canopyMat = trackM(
      new THREE.MeshStandardMaterial({
        map: stationCanopyTex,
        roughness: 0.52,
        metalness: 0.55,
      }),
    );
    const roofBeamMat = trackM(
      new THREE.MeshStandardMaterial({
        map: stationPillarTex,
        roughness: 0.48,
        metalness: 0.62,
      }),
    );

    const pillarZs = [204, 216, 226.4, 238, 252];
    const stationPillarGeo = trackG(new THREE.BoxGeometry(0.48, 5.2, 0.48));
    pillarZs.forEach((pz) => {
      // Two rows of steel I-beam columns along platform
      addPart(districtGroup, stationPillarGeo, darkSteelMat, -98.5, PLAT_Y + 2.6, pz);
      addPart(districtGroup, stationPillarGeo, darkSteelMat, -88.5, PLAT_Y + 2.6, pz);
      addB(-98.5, pz, 0.6, 0.6, 6);
      addB(-88.5, pz, 0.6, 0.6, 6);
      // Cross steel roof girder
      bx(16.8, 0.28, 0.32, roofBeamMat, -94.2, roofY - 0.14, pz);
    });

    // Longitudinal purlins & pitched corrugated roof panels
    bx(17.6, 0.22, PLAT_D + 2, canopyMat, -94.2, roofY + 0.2, PLAT_CZ);
    bx(0.32, 0.4, PLAT_D + 2, roofBeamMat, -102.6, roofY, PLAT_CZ);
    bx(0.32, 0.4, PLAT_D + 2, roofBeamMat, -85.8, roofY, PLAT_CZ);

    // Rows of glowing PINK/MAGENTA neon ceiling strip tubes (1 shared material for zero state churn!)
    const tubeGeo = trackG(new THREE.BoxGeometry(0.18, 0.09, 3.6));
    const tubeHousingGeo = trackG(new THREE.BoxGeometry(0.32, 0.14, 3.8));
    sharedStationNeonMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xffd1e6,
        emissive: 0xff4590,
        emissiveIntensity: 3.0,
        roughness: 0.18,
      }),
    );
    for (let tz = 204; tz <= 252; tz += 6.8) {
      addPart(districtGroup, tubeHousingGeo, darkSteelMat, -94.5, roofY - 0.18, tz);
      addPart(districtGroup, tubeGeo, sharedStationNeonMat, -94.5, roofY - 0.26, tz);
      GLOWP.push(-94.5, roofY - 0.3, tz);
    }

    // Register Station canopy light anchors for the single zero-recompile roving PointLight
    districtLightAnchors.push(
      { x: -95, y: PLAT_Y + 4.2, z: 228, color: 0xff6aa8, intensity: 16, distance: 26, maxDistSq: 54 * 54 },
      { x: -96, y: PLAT_Y + 4.1, z: 212, color: 0xff84b7, intensity: 12, distance: 24, maxDistSq: 48 * 48 },
    );

    // Hanging Japanese Platform Sign: "🌸 ペタルフォール駅 Petalfall Station | Platform 1"
    const signGroup = new THREE.Group();
    signGroup.position.set(-95.6, PLAT_Y + 3.95, 228);
    // Oriented so players entering from East stairs AND standing on Platform 1 read it face-on!
    signGroup.rotation.y = Math.PI / 2;
    districtGroup.add(signGroup);

    const signMat = trackM(
      new THREE.MeshStandardMaterial({
        map: stationSignTex,
        emissive: 0x381326,
        emissiveIntensity: 0.65,
        roughness: 0.35,
      }),
    );
    addPart(signGroup, trackG(new THREE.BoxGeometry(4.4, 1.12, 0.18)), darkSteelMat, 0, 0, 0);
    const signFaceGeo = trackG(new THREE.PlaneGeometry(4.24, 0.98));
    addPart(signGroup, signFaceGeo, signMat, 0, 0, 0.1);
    addPart(signGroup, signFaceGeo, signMat, 0, 0, -0.1, 0, Math.PI, 0);
    // Suspension rods from ceiling
    const rodGeo = trackG(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8));
    addPart(signGroup, rodGeo, darkSteelMat, -1.65, 1.1, 0);
    addPart(signGroup, rodGeo, darkSteelMat, 1.65, 1.1, 0);

    // Vintage Round Station Clock (12:15) mounted beside the sign
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-95.6, PLAT_Y + 4.0, 223.4);
    clockGroup.rotation.y = Math.PI / 2;
    districtGroup.add(clockGroup);

    const clockRimGeo = trackG(new THREE.CylinderGeometry(0.74, 0.74, 0.22, 28));
    clockRimGeo.rotateX(Math.PI / 2);
    addPart(clockGroup, clockRimGeo, darkSteelMat, 0, 0, 0);
    const clockFaceGeo = trackG(new THREE.CircleGeometry(0.66, 28));
    const clockFaceMat = trackM(
      new THREE.MeshStandardMaterial({
        map: clockFaceTex,
        emissive: 0x3b2833,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    addPart(clockGroup, clockFaceGeo, clockFaceMat, 0, 0, 0.12);
    addPart(clockGroup, clockFaceGeo, clockFaceMat, 0, 0, -0.12, 0, Math.PI, 0);
    addPart(clockGroup, trackG(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8)), darkSteelMat, 0, 1.1, 0);

    // Chalk Inscription Pillar right behind the Waiting Boy's Bench ("Where did you go... Soyaaaa ? ♡")
    const chalkMat = trackM(
      new THREE.MeshStandardMaterial({
        map: pillarChalkTex,
        emissive: 0x331222,
        emissiveIntensity: 0.5,
        roughness: 0.78,
      }),
    );
    const chalkPlaneGeo = trackG(new THREE.PlaneGeometry(0.56, 0.88));
    // Mount on East-facing & South-facing sides of pillar (-98.5, 226.4) so it's crystal clear!
    addPart(districtGroup, chalkPlaneGeo, chalkMat, -98.24, PLAT_Y + 2.05, 226.4, 0, Math.PI / 2, 0);
    addPart(districtGroup, chalkPlaneGeo, chalkMat, -98.5, PLAT_Y + 2.05, 226.66, 0, 0, 0);

    // Illuminated Station Tribute Lightbox displaying the uploaded "I STILL WAIT" artwork!
    const lightboxGroup = new THREE.Group();
    lightboxGroup.position.set(-88.5, PLAT_Y + 2.35, 238);
    districtGroup.add(lightboxGroup);
    addPart(lightboxGroup, trackG(new THREE.BoxGeometry(0.28, 2.3, 3.9)), darkSteelMat, 0, 0, 0);
    const bannerMat = trackM(
      new THREE.MeshStandardMaterial({
        map: stationBannerTex,
        emissive: 0x3a1228,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    const bannerPlane = trackG(new THREE.PlaneGeometry(3.68, 2.08));
    addPart(lightboxGroup, bannerPlane, bannerMat, -0.15, 0, 0, 0, -Math.PI / 2, 0);
    addPart(lightboxGroup, bannerPlane, bannerMat, 0.15, 0, 0, 0, Math.PI / 2, 0);
    addB(-88.5, 238, 0.5, 3.9, 3.6);

    // =========================================================================
    // PLATFORM 1 WOODEN BENCH + THE WAITING BOY HOLDING SOYAAAA'S POSTER
    // =========================================================================
    const boyBenchGroup = new THREE.Group();
    boyBenchGroup.position.set(-98.4, PLAT_Y, 228.5);
    boyBenchGroup.rotation.y = Math.PI / 2; // Bench faces East (+X) across Platform 1
    districtGroup.add(boyBenchGroup);

    // Multi-part wooden slatted station bench (sized ergonomically for our R15 character at 0.38 scale)
    const SEAT_Y = 0.34;
    const slatSeatGeo = trackG(new THREE.BoxGeometry(2.8, 0.055, 0.14));
    for (let i = 0; i < 4; i++) {
      addPart(boyBenchGroup, slatSeatGeo, benchWoodMat, 0, SEAT_Y, -0.22 + i * 0.155);
    }
    const slatBackGeo = trackG(new THREE.BoxGeometry(2.8, 0.13, 0.055));
    for (let i = 0; i < 3; i++) {
      addPart(boyBenchGroup, slatBackGeo, benchWoodMat, 0, SEAT_Y + 0.2 + i * 0.16, -0.34 - i * 0.025, -0.16, 0, 0);
    }
    // Wrought-iron legs & armrests
    const legGeo = trackG(new THREE.BoxGeometry(0.08, SEAT_Y, 0.58));
    const backPostGeo = trackG(new THREE.BoxGeometry(0.08, 0.72, 0.08));
    const armGeo = trackG(new THREE.BoxGeometry(0.09, 0.06, 0.54));
    [-1.18, 0, 1.18].forEach((lx) => {
      addPart(boyBenchGroup, legGeo, ironScrollMat, lx, SEAT_Y * 0.5, 0.0);
      addPart(boyBenchGroup, backPostGeo, ironScrollMat, lx, SEAT_Y + 0.34, -0.36, -0.16, 0, 0);
    });
    [-1.18, 1.18].forEach((lx) => {
      addPart(boyBenchGroup, armGeo, ironScrollMat, lx, SEAT_Y + 0.24, 0.02);
    });
    addB(-98.4, 228.5, 0.9, 2.9, 1.5);

    // The Waiting Boy — Real R15 RobloxCharacterRig dressed as Obsidian Wolf Slayer (without Rune Greatsword)
    const AVATAR_SCALE = 0.38;
    const boyRig = new RobloxCharacterRig();
    boyRig.root.scale.setScalar(AVATAR_SCALE);
    boyRig.root.position.set(0.0, 0.0, 0.1);
    boyBenchGroup.add(boyRig.root);
    waitingBoyRig = boyRig;

    // Apply Obsidian Wolf Slayer preset look (wolf-slayer coat/pants, silver-white messy anime hair, crimson drowsy eyes, wolf ears & wolf mantle, NO Rune Greatsword)
    void boyRig.applyAppearance(
      {
        bodyType: 'boy',
        skinColor: '#f5e8de',
        hairStyle: 'messyAnime',
        hairColor: '#f1f3f6',
        faceExpression: 'crimsonDrowsy',
        shirtSrc: 'builtin:wolf-slayer-shirt',
        pantsSrc: 'builtin:wolf-slayer-pants',
      },
      4,
    );
    boyRig.setAccessories({
      wingStyle: 'none',
      wingScale: 1,
      capeStyle: 'none',
      capeColor: '#16181e',
      headphoneStyle: 'none',
      headpieceStyle: 'wolfEars',
      auraStyle: 'none',
      shoulderStyle: 'wolfMantle',
    });
    boyRig.root.traverse((obj) => {
      obj.castShadow = false;
    });

    // Initial seated pose holding SOYAAAA's Missing Poster
    waitingBoyPose.waist.x = 12;
    waitingBoyPose.neck.x = 12;
    waitingBoyPose.head.x = 18;
    waitingBoyPose.leftHip.x = -88;
    waitingBoyPose.leftHip.z = 5;
    waitingBoyPose.leftKnee.x = 84;
    waitingBoyPose.leftAnkle.x = 4;
    waitingBoyPose.rightHip.x = -88;
    waitingBoyPose.rightHip.z = -5;
    waitingBoyPose.rightKnee.x = 84;
    waitingBoyPose.rightAnkle.x = 4;
    waitingBoyPose.leftShoulder.x = -46;
    waitingBoyPose.leftShoulder.y = -22;
    waitingBoyPose.leftShoulder.z = -12;
    waitingBoyPose.leftElbow.x = -42;
    waitingBoyPose.leftWrist.x = 8;
    waitingBoyPose.rightShoulder.x = -46;
    waitingBoyPose.rightShoulder.y = 22;
    waitingBoyPose.rightShoulder.z = 12;
    waitingBoyPose.rightElbow.x = -42;
    waitingBoyPose.rightWrist.x = 8;
    boyRig.applyPose(waitingBoyPose, -0.78, 0.016, false, true);

    // SOYAAAA's Missing Poster held right between the boy's real R15 hands!
    // Mounted to waist joint (rig-local units scaled by 0.38 -> 1.12 x 1.38 = 0.425m x 0.525m world)
    const heldPosterBackMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.9 }),
    );
    const heldPosterGroup = new THREE.Group();
    heldPosterGroup.position.set(0, 0.72, 1.32);
    heldPosterGroup.rotation.set(-0.56, 0.0, 0.0);
    boyRig.joints.waist.add(heldPosterGroup);
    addPart(heldPosterGroup, trackG(new THREE.BoxGeometry(1.12, 1.38, 0.032)), heldPosterBackMat, 0, 0, 0);
    addPart(heldPosterGroup, trackG(new THREE.PlaneGeometry(1.09, 1.35)), posterMat, 0, 0, 0.02);
    addPart(heldPosterGroup, trackG(new THREE.PlaneGeometry(1.09, 1.35)), posterMat, 0, 0, -0.02, 0, Math.PI, 0);

    // =========================================================================
    // STEEL RAILS + GRAVEL BALLAST + PARKED 3-CAR NIGHT COMMUTER TRAIN (West edge)
    // =========================================================================
    const TRACK_X = -107.6;
    const ballastMat = trackM(
      new THREE.MeshStandardMaterial({
        map: railBallastTex,
        roughness: 0.94,
        metalness: 0.05,
      }),
    );
    flat(7.2, 86, TRACK_X, 0.03, PLAT_CZ, ballastMat);

    // Instanced wooden rail sleepers (48 sleepers in 1 draw call!)
    const sleeperGeo = trackG(new THREE.BoxGeometry(2.8, 0.14, 0.28));
    const sleeperMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.92 }),
    );
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, 54);
    for (let i = 0; i < 54; i++) {
      _dummy.position.set(TRACK_X, 0.09, 187 + i * 1.54);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, _dummy.matrix);
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    sleeperInst.computeBoundingSphere();
    districtGroup.add(sleeperInst);

    // Twin brushed steel rails
    const railMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x8e95a8, roughness: 0.28, metalness: 0.88 }),
    );
    bx(0.11, 0.16, 84, railMat, TRACK_X - 0.82, 0.22, PLAT_CZ);
    bx(0.11, 0.16, 84, railMat, TRACK_X + 0.82, 0.22, PLAT_CZ);

    // Parked 3-Car Atmospheric Japanese Night Train along Track 1 (custom livery + warm pink-lit windows!)
    const trainBodyMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x262938, roughness: 0.36, metalness: 0.62 }),
    );
    const trainSideMat = trackM(
      new THREE.MeshStandardMaterial({
        map: trainSideLiveryTex,
        emissive: 0xffd1e6,
        emissiveMap: trainSideLiveryTex,
        emissiveIntensity: 0.42,
        roughness: 0.34,
        metalness: 0.38,
      }),
    );
    const trainFrontCabMat = trackM(
      new THREE.MeshStandardMaterial({
        map: trainFrontCabTex,
        emissive: 0xffe6f2,
        emissiveMap: trainFrontCabTex,
        emissiveIntensity: 0.48,
        roughness: 0.34,
        metalness: 0.35,
      }),
    );

    const carCenters = [204, 223.5, 243];
    const trainSidePanelGeo = trackG(new THREE.PlaneGeometry(18.18, 2.84));
    const trainFrontCabGeo = trackG(new THREE.PlaneGeometry(3.04, 2.84));
    carCenters.forEach((cz, idx) => {
      const carG = new THREE.Group();
      carG.position.set(TRACK_X, 0.32, cz);
      districtGroup.add(carG);
      // Bogies / chassis
      addPart(carG, trackG(new THREE.BoxGeometry(2.6, 0.45, 17.8)), darkSteelMat, 0, 0.35, 0);
      // Main car shell
      addPart(carG, trackG(new THREE.BoxGeometry(3.05, 2.85, 18.2)), trainBodyMat, 0, 1.98, 0);
      // Custom night train side livery panels along Platform 1 side (+X) & far side (-X)
      addPart(carG, trainSidePanelGeo, trainSideMat, 1.535, 1.98, 0, 0, Math.PI / 2, 0);
      addPart(carG, trainSidePanelGeo, trainSideMat, -1.535, 1.98, 0, 0, -Math.PI / 2, 0);
      // Rounded roof cap + AC pods
      addPart(carG, trackG(new THREE.BoxGeometry(2.75, 0.34, 18.0)), canopyMat, 0, 3.55, 0);
      addPart(carG, trackG(new THREE.BoxGeometry(1.5, 0.32, 2.8)), roofBeamMat, 0, 3.84, -4.2);
      addPart(carG, trackG(new THREE.BoxGeometry(1.5, 0.32, 2.8)), roofBeamMat, 0, 3.84, 4.2);
      // Subtle coupler between cars
      if (idx < carCenters.length - 1) {
        addPart(carG, trackG(new THREE.BoxGeometry(1.8, 2.3, 1.4)), darkSteelMat, 0, 1.85, 9.75);
      }
      // Custom textured Front & Rear Cab Face on North & South end cars
      if (idx === 0) {
        addPart(carG, trainFrontCabGeo, trainFrontCabMat, 0, 1.98, -9.12, 0, Math.PI, 0);
      } else if (idx === carCenters.length - 1) {
        addPart(carG, trainFrontCabGeo, trainFrontCabMat, 0, 1.98, 9.12, 0, 0, 0);
      }
      addB(TRACK_X, cz, 3.4, 18.5, 4.6);
    });

    // Overhanging sakura trees flanking Petalfall Station
    [
      [-103, 195, 1.35],
      [-86, 195, 1.3],
      [-103, 261, 1.38],
      [-86, 261, 1.25],
      [-113, 214, 1.4],
      [-113, 242, 1.4],
    ].forEach(([tx, tz, ts]) => {
      TREES.push({ x: tx, z: tz, s: ts });
      addC(tx, tz, 0.45 * ts);
    });
  }

  // ===========================================================================
  // 2. 💌 MEMORY WALL — HUNDREDS OF LETTERS & MISSING POSTERS OF SOYAAAA
  //    Center: x = -48, z = 186 (facing South +Z toward Memory Plaza)
  // ===========================================================================
  const candleFlameRefs: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];

  {
    const WALL_CX = -48;
    const WALL_Z = 186;
    const WALL_W = 24;
    const WALL_H = 4.6;

    // Stone Memory Plaza directly in front of the wall
    flat(34, 15.5, WALL_CX, 0.04, WALL_Z + 7.6, memoryPlazaMat);
    flat(34.8, 0.45, WALL_CX, 0.085, WALL_Z + 15.2, stoneCurbMat);

    // Main central brick wall + concrete cap + base plinth
    bx(WALL_W, WALL_H, 0.9, brickWallMat, WALL_CX, WALL_H / 2, WALL_Z);
    bx(WALL_W + 0.5, 0.28, 1.15, stoneCurbMat, WALL_CX, WALL_H + 0.14, WALL_Z);
    bx(WALL_W + 0.4, 0.48, 1.9, stoneCurbMat, WALL_CX, 0.24, WALL_Z + 0.45);
    addB(WALL_CX, WALL_Z + 0.25, WALL_W + 0.5, 1.9, WALL_H + 0.5);

    // Left & Right angled Memorial Wing Walls framing the courtyard
    const wingLen = 7.4;
    const wingGeo = trackG(new THREE.BoxGeometry(wingLen, WALL_H - 0.35, 0.82));
    const wingCapGeo = trackG(new THREE.BoxGeometry(wingLen + 0.3, 0.25, 1.05));
    const leftWing = new THREE.Group();
    leftWing.position.set(WALL_CX - WALL_W / 2 - 2.9, 0, WALL_Z + 1.45);
    leftWing.rotation.y = 0.42;
    districtGroup.add(leftWing);
    addPart(leftWing, wingGeo, brickWallMat, 0, (WALL_H - 0.35) / 2, 0);
    addPart(leftWing, wingCapGeo, stoneCurbMat, 0, WALL_H - 0.22, 0);
    addB(WALL_CX - WALL_W / 2 - 2.9, WALL_Z + 1.45, 6.8, 2.8, WALL_H);

    const rightWing = new THREE.Group();
    rightWing.position.set(WALL_CX + WALL_W / 2 + 2.9, 0, WALL_Z + 1.45);
    rightWing.rotation.y = -0.42;
    districtGroup.add(rightWing);
    addPart(rightWing, wingGeo, brickWallMat, 0, (WALL_H - 0.35) / 2, 0);
    addPart(rightWing, wingCapGeo, stoneCurbMat, 0, WALL_H - 0.22, 0);
    addB(WALL_CX + WALL_W / 2 + 2.9, WALL_Z + 1.45, 6.8, 2.8, WALL_H);

    // Glowing Header Arch Sign above the Memory Wall
    const memHeaderC = cvs(1024, 180);
    {
      const g = memHeaderC.getContext('2d')!;
      g.fillStyle = '#18101c';
      g.fillRect(0, 0, 1024, 180);
      g.strokeStyle = '#ff6aa2';
      g.lineWidth = 6;
      g.strokeRect(8, 8, 1008, 164);
      g.fillStyle = '#fff0f6';
      g.font = '900 54px sans-serif';
      g.textAlign = 'center';
      g.fillText('💌 MEMORY WALL · LETTERS FOR SOYAAAA ♡', 512, 86);
      g.fillStyle = '#ff9ec4';
      g.font = 'italic 30px Georgia, serif';
      g.fillText('"Hundreds of letters, one promise — we never stopped looking."', 512, 142);
    }
    const memHeaderMat = trackM(
      new THREE.MeshStandardMaterial({
        map: makeCanvasTex(memHeaderC),
        emissive: 0x3b1228,
        emissiveIntensity: 0.72,
        roughness: 0.35,
      }),
    );
    bx(11.6, 1.55, 0.24, darkSteelMat, WALL_CX, WALL_H + 1.15, WALL_Z);
    addPart(districtGroup, trackG(new THREE.PlaneGeometry(11.3, 1.38)), memHeaderMat, WALL_CX, WALL_H + 1.15, WALL_Z + 0.14);
    bx(0.24, 1.0, 0.24, darkSteelMat, WALL_CX - 4.8, WALL_H + 0.45, WALL_Z);
    bx(0.24, 1.0, 0.24, darkSteelMat, WALL_CX + 4.8, WALL_H + 0.45, WALL_Z);

    // 220+ Instanced Handwritten Letters & Sealed Envelopes densely covering the Main Wall + Wings!
    const letterGeo = trackG(new THREE.PlaneGeometry(0.46, 0.56));
    const letterMat = trackM(
      new THREE.MeshStandardMaterial({
        map: letterSheetTex,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const letterColors = [
      new THREE.Color(0xfff5ee),
      new THREE.Color(0xffe1ec),
      new THREE.Color(0xfef3c7),
      new THREE.Color(0xf3e8ff),
      new THREE.Color(0xfce7f3),
    ];

    const LETTER_COUNT = 220;
    const letterInst = new THREE.InstancedMesh(letterGeo, letterMat, LETTER_COUNT);
    for (let i = 0; i < LETTER_COUNT; i++) {
      if (i < 164) {
        // Spread densely across the 24m main wall (y = 0.72..4.18)
        const lx = WALL_CX - 11.4 + rr() * 22.8;
        const ly = 0.72 + rr() * 3.45;
        // Keep a small breathing margin right over the hero central framed poster
        if (Math.abs(lx - WALL_CX) < 1.15 && ly > 1.35 && ly < 3.55) {
          _dummy.position.set(lx + (lx < WALL_CX ? -2.2 : 2.2), ly, WALL_Z + 0.47 + (i % 4) * 0.006);
        } else {
          _dummy.position.set(lx, ly, WALL_Z + 0.47 + (i % 4) * 0.006);
        }
        _dummy.rotation.set(0, 0, (rr() - 0.5) * 0.34);
      } else if (i < 192) {
        // Left angled wing wall
        const u = (rr() - 0.5) * (wingLen - 0.9);
        const ly = 0.72 + rr() * 3.1;
        const cosA = Math.cos(0.42);
        const sinA = Math.sin(0.42);
        const wx = WALL_CX - WALL_W / 2 - 2.9 + u * cosA + 0.43 * sinA;
        const wz = WALL_Z + 1.45 - u * sinA + 0.43 * cosA;
        _dummy.position.set(wx, ly, wz);
        _dummy.rotation.set(0, 0.42, (rr() - 0.5) * 0.32);
      } else {
        // Right angled wing wall
        const u = (rr() - 0.5) * (wingLen - 0.9);
        const ly = 0.72 + rr() * 3.1;
        const cosA = Math.cos(-0.42);
        const sinA = Math.sin(-0.42);
        const wx = WALL_CX + WALL_W / 2 + 2.9 + u * cosA + 0.43 * sinA;
        const wz = WALL_Z + 1.45 - u * sinA + 0.43 * cosA;
        _dummy.position.set(wx, ly, wz);
        _dummy.rotation.set(0, -0.42, (rr() - 0.5) * 0.32);
      }
      const sc = 0.72 + rr() * 0.62;
      _dummy.scale.set(sc, sc * (0.85 + rr() * 0.3), 1);
      _dummy.updateMatrix();
      letterInst.setMatrixAt(i, _dummy.matrix);
      letterInst.setColorAt(i, letterColors[i % letterColors.length]);
    }
    letterInst.instanceMatrix.needsUpdate = true;
    if (letterInst.instanceColor) letterInst.instanceColor.needsUpdate = true;
    letterInst.computeBoundingSphere();
    districtGroup.add(letterInst);

    // 32 Real Uploaded SOYAAAA Missing Posters layered over the letters (InstancedMesh = 1 draw call!)
    const wallPosterGeo = trackG(new THREE.PlaneGeometry(0.95, 1.18));
    const posterInst = new THREE.InstancedMesh(wallPosterGeo, posterMat, 32);
    for (let i = 0; i < 32; i++) {
      if (i < 24) {
        const col = i % 8;
        const row = Math.floor(i / 8);
        let px = WALL_CX - 10.4 + col * 2.96 + (rr() - 0.5) * 0.7;
        const py = 1.15 + row * 1.18 + (rr() - 0.5) * 0.26;
        if (Math.abs(px - WALL_CX) < 1.35) px += px < WALL_CX ? -1.4 : 1.4;
        _dummy.position.set(px, py, WALL_Z + 0.51 + (i % 3) * 0.006);
        _dummy.rotation.set(0, 0, (rr() - 0.5) * 0.22);
      } else if (i < 28) {
        const u = -2.2 + (i - 24) * 1.45;
        const py = 1.45 + ((i % 2) * 1.35);
        const cosA = Math.cos(0.42);
        const sinA = Math.sin(0.42);
        _dummy.position.set(
          WALL_CX - WALL_W / 2 - 2.9 + u * cosA + 0.46 * sinA,
          py,
          WALL_Z + 1.45 - u * sinA + 0.46 * cosA,
        );
        _dummy.rotation.set(0, 0.42, (rr() - 0.5) * 0.2);
      } else {
        const u = -2.2 + (i - 28) * 1.45;
        const py = 1.45 + ((i % 2) * 1.35);
        const cosA = Math.cos(-0.42);
        const sinA = Math.sin(-0.42);
        _dummy.position.set(
          WALL_CX + WALL_W / 2 + 2.9 + u * cosA + 0.46 * sinA,
          py,
          WALL_Z + 1.45 - u * sinA + 0.46 * cosA,
        );
        _dummy.rotation.set(0, -0.42, (rr() - 0.5) * 0.2);
      }
      const ps = 0.78 + rr() * 0.35;
      _dummy.scale.set(ps, ps, 1);
      _dummy.updateMatrix();
      posterInst.setMatrixAt(i, _dummy.matrix);
    }
    posterInst.instanceMatrix.needsUpdate = true;
    posterInst.computeBoundingSphere();
    districtGroup.add(posterInst);

    // Hero Centerpiece Illuminated SOYAAAA Missing Poster Shrine in the center of the Memory Wall
    addPart(districtGroup, trackG(new THREE.BoxGeometry(2.12, 2.52, 0.14)), goldTrimMat, WALL_CX, 2.48, WALL_Z + 0.5);
    addPart(districtGroup, trackG(new THREE.PlaneGeometry(1.94, 2.34)), posterMat, WALL_CX, 2.48, WALL_Z + 0.58);

    // Catenary Golden-Pink Fairy String Lights draped across the Memory Wall!
    const bulbGeo = trackG(new THREE.SphereGeometry(0.055, 8, 8));
    const bulbInst = new THREE.InstancedMesh(bulbGeo, warmGlowMat, 48);
    let bIdx = 0;
    for (let seg = 0; seg < 4; seg++) {
      const sx0 = WALL_CX - 11.8 + seg * 5.9;
      const sx1 = sx0 + 5.9;
      const curvePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 11; k++) {
        const t = k / 11;
        const bxPos = sx0 + (sx1 - sx0) * t;
        const byPos = 4.35 - Math.sin(t * Math.PI) * 0.72;
        const bzPos = WALL_Z + 0.62;
        curvePts.push(new THREE.Vector3(bxPos, byPos, bzPos));
        if (bIdx < 48) {
          _dummy.position.set(bxPos, byPos - 0.05, bzPos);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          bulbInst.setMatrixAt(bIdx++, _dummy.matrix);
        }
      }
      const wireCurve = new THREE.CatmullRomCurve3(curvePts);
      const wireGeo = trackG(new THREE.TubeGeometry(wireCurve, 14, 0.014, 5, false));
      addPart(districtGroup, wireGeo, darkSteelMat, 0, 0, 0);
    }
    bulbInst.instanceMatrix.needsUpdate = true;
    bulbInst.computeBoundingSphere();
    districtGroup.add(bulbInst);

    // Flickering Memorial Candles along the stone offering ledge (z = WALL_Z + 1.05, y = 0.48)
    const candleWaxMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xfef3e2, roughness: 0.78 }),
    );
    const flameMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xfff5c0,
        emissive: 0xff9f2e,
        emissiveIntensity: 3.4,
      }),
    );
    const flameGeo = trackG(new THREE.ConeGeometry(0.036, 0.11, 6));
    const candleXs = [
      -57.5, -55.2, -52.8, -50.6, -49.1, -48.0, -46.9, -45.4, -43.2, -40.8, -38.5,
    ];
    candleXs.forEach((cxPos, idx) => {
      const ch = 0.18 + (idx % 3) * 0.09;
      const czPos = WALL_Z + 0.96 + (idx % 2) * 0.18;
      cyl(0.055, ch, candleWaxMat, cxPos, 0.48 + ch / 2, czPos);
      const fl = addPart(districtGroup, flameGeo, flameMat, cxPos, 0.48 + ch + 0.06, czPos);
      candleFlameRefs.push({ mesh: fl, baseY: 0.48 + ch + 0.06, phase: idx * 1.7 });
      if (idx % 2 === 0) GLOWP.push(cxPos, 0.48 + ch + 0.08, czPos);
    });

    // Warm rose-amber light anchor over the Memory Wall (uses single zero-recompile roving light)
    districtLightAnchors.push({
      x: WALL_CX,
      y: 3.8,
      z: WALL_Z + 3.2,
      color: 0xffb0c8,
      intensity: 15,
      distance: 24,
      maxDistSq: 50 * 50,
    });

    // Framing sakura trees behind & beside the Memory Wall
    [
      [-66, 183, 1.3],
      [-54, 179, 1.35],
      [-42, 179, 1.35],
      [-30, 183, 1.3],
    ].forEach(([tx, tz, ts]) => {
      TREES.push({ x: tx, z: tz, s: ts });
      addC(tx, tz, 0.45 * ts);
    });
  }

  // ===========================================================================
  // 3. 🪑 THE EMPTY BENCH — SOYAAAA'S PHOTOGRAPH, 3D TEDDY BEAR & 3D RED ROSE
  //    Center: x = -48, z = 258 (Circular Sakura Sanctuary Clearing)
  // ===========================================================================
  const benchPetalInstRef: {
    inst: THREE.InstancedMesh | null;
    seeds: Array<{ x: number; y: number; z: number; sp: number; ph: number; r: number }>;
  } = { inst: null, seeds: [] };

  {
    const BENCH_CX = -48;
    const SANCTUARY_CZ = 258;
    const BENCH_Z = 260.4;

    // Circular stone sanctuary paving + inner sakura border ring
    const sanctuaryDiscMat = trackM(
      new THREE.MeshStandardMaterial({
        map: sanctuaryFloorTex,
        roughness: 0.56,
        metalness: 0.06,
      }),
    );
    disc(12.8, BENCH_CX, 0.04, SANCTUARY_CZ, sanctuaryDiscMat);
    const ringBorderGeo = trackG(new THREE.RingGeometry(12.2, 12.85, 48));
    ringBorderGeo.rotateX(-Math.PI / 2);
    addPart(districtGroup, ringBorderGeo, stoneCurbMat, BENCH_CX, 0.055, SANCTUARY_CZ);

    // Soft raised stone dais beneath The Empty Bench
    const daisMat = trackM(
      new THREE.MeshStandardMaterial({
        map: concreteCurbTex,
        roughness: 0.78,
        metalness: 0.05,
      }),
    );
    bx(4.8, 0.14, 2.7, daisMat, BENCH_CX, 0.07, BENCH_Z);

    // Hero Multi-Part Ornate Wooden Bench (facing North -Z toward players arriving from the path!)
    const emptyBench = new THREE.Group();
    emptyBench.position.set(BENCH_CX, 0.14, BENCH_Z);
    emptyBench.rotation.y = Math.PI; // Local +Z faces North (-Z world)
    districtGroup.add(emptyBench);

    const SEAT_Y = 0.52;
    // Sculpted teak wooden seat slats (5 slats)
    const seatSlatGeo = trackG(new THREE.BoxGeometry(2.75, 0.055, 0.12));
    for (let i = 0; i < 5; i++) {
      addPart(emptyBench, seatSlatGeo, benchWoodMat, 0, SEAT_Y, -0.26 + i * 0.132);
    }
    // Contoured teak wooden backrest slats (4 slats)
    const backSlatGeo = trackG(new THREE.BoxGeometry(2.75, 0.11, 0.05));
    for (let i = 0; i < 4; i++) {
      addPart(
        emptyBench,
        backSlatGeo,
        benchWoodMat,
        0,
        SEAT_Y + 0.2 + i * 0.145,
        -0.34 - i * 0.032,
        -0.2,
        0,
        0,
      );
    }
    // Ornamental scrolled wrought-iron legs, crossbars & curved armrests
    const benchLegGeo = trackG(new THREE.BoxGeometry(0.085, 0.52, 0.68));
    const benchBackIronGeo = trackG(new THREE.BoxGeometry(0.08, 0.78, 0.08));
    const armrestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, SEAT_Y + 0.02, 0.3),
      new THREE.Vector3(0, SEAT_Y + 0.25, 0.26),
      new THREE.Vector3(0, SEAT_Y + 0.28, -0.02),
      new THREE.Vector3(0, SEAT_Y + 0.22, -0.34),
    ]);
    const armrestGeo = trackG(new THREE.TubeGeometry(armrestCurve, 14, 0.035, 8, false));
    [-1.22, 0, 1.22].forEach((lx) => {
      addPart(emptyBench, benchLegGeo, ironScrollMat, lx, 0.26, 0.0);
      addPart(emptyBench, benchBackIronGeo, ironScrollMat, lx, SEAT_Y + 0.36, -0.37, -0.2, 0, 0);
    });
    [-1.22, 1.22].forEach((lx) => {
      addPart(emptyBench, armrestGeo, ironScrollMat, lx, 0, 0);
    });
    addPart(emptyBench, trackG(new THREE.BoxGeometry(2.5, 0.06, 0.06)), ironScrollMat, 0, 0.22, -0.18);
    addB(BENCH_CX, BENCH_Z, 2.95, 1.05, 1.5);

    // -------------------------------------------------------------------------
    // ITEM A ON BENCH: FRAMED PHOTOGRAPH OF SOYAAAA (left-center, tilted against backrest)
    // -------------------------------------------------------------------------
    const frameGroup = new THREE.Group();
    frameGroup.position.set(-0.56, SEAT_Y + 0.27, -0.14);
    frameGroup.rotation.set(-0.24, 0.22, 0.03);
    emptyBench.add(frameGroup);

    const walnutFrameMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x3b2218, roughness: 0.42, metalness: 0.1 }),
    );
    const photoFaceMat = trackM(
      new THREE.MeshStandardMaterial({
        map: finalPhotoTex,
        emissive: 0x26101b,
        emissiveIntensity: 0.35,
        roughness: 0.22,
      }),
    );
    const glassMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        roughness: 0.08,
        metalness: 0.25,
        depthWrite: false,
      }),
    );

    // Backing board + 4 beveled walnut frame bars + inner gold fillet + easel kickstand
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.44, 0.5, 0.03)), walnutFrameMat, 0, 0, 0);
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.46, 0.045, 0.05)), walnutFrameMat, 0, 0.24, 0.01);
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.46, 0.045, 0.05)), walnutFrameMat, 0, -0.24, 0.01);
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.045, 0.48, 0.05)), walnutFrameMat, -0.21, 0, 0.01);
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.045, 0.48, 0.05)), walnutFrameMat, 0.21, 0, 0.01);
    // Gold inner trim
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.39, 0.44, 0.035)), goldTrimMat, 0, 0, 0.008);
    // SOYAAAA Photograph + subtle glass reflection pane
    addPart(frameGroup, trackG(new THREE.PlaneGeometry(0.36, 0.41)), photoFaceMat, 0, 0, 0.028);
    addPart(frameGroup, trackG(new THREE.PlaneGeometry(0.36, 0.41)), glassMat, 0, 0, 0.033);
    // Rear easel prop leg
    addPart(frameGroup, trackG(new THREE.BoxGeometry(0.07, 0.34, 0.025)), walnutFrameMat, 0, -0.07, -0.1, 0.45, 0, 0);

    // -------------------------------------------------------------------------
    // ITEM B ON BENCH: 15-PART 3D PLUSH TEDDY BEAR (center-right, sitting sweetly!)
    // -------------------------------------------------------------------------
    const teddyGroup = new THREE.Group();
    teddyGroup.position.set(0.18, SEAT_Y + 0.03, -0.02);
    teddyGroup.rotation.y = -0.18;
    emptyBench.add(teddyGroup);

    const teddyFurMat = trackM(
      new THREE.MeshStandardMaterial({ map: teddyPlushTex, roughness: 0.92, metalness: 0.0 }),
    );
    const teddyCreamMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xe6c39c, roughness: 0.9, metalness: 0.0 }),
    );
    const teddyEyeMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x120d10, roughness: 0.14, metalness: 0.15 }),
    );
    const ribbonMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0x3b0614,
        emissiveIntensity: 0.3,
        roughness: 0.38,
      }),
    );

    // Plump torso + soft cream belly patch
    const torsoS = addPart(teddyGroup, trackG(new THREE.SphereGeometry(0.21, 16, 14)), teddyFurMat, 0, 0.21, 0);
    torsoS.scale.set(1.02, 1.12, 0.92);
    const bellyS = addPart(teddyGroup, trackG(new THREE.SphereGeometry(0.145, 14, 12)), teddyCreamMat, 0, 0.2, 0.11);
    bellyS.scale.set(0.95, 1.05, 0.6);

    // Head + round ears + inner cream ear pads + snout + button nose & eyes
    const tHead = new THREE.Group();
    tHead.position.set(0, 0.49, 0.02);
    tHead.rotation.set(0.08, 0.06, -0.08); // Gentle adorable head tilt
    teddyGroup.add(tHead);

    const headSphere = addPart(tHead, trackG(new THREE.SphereGeometry(0.175, 16, 14)), teddyFurMat, 0, 0, 0);
    headSphere.scale.set(1.06, 0.98, 1.0);
    // Ears
    [-0.14, 0.14].forEach((ex) => {
      addPart(tHead, trackG(new THREE.SphereGeometry(0.068, 12, 10)), teddyFurMat, ex, 0.14, -0.01);
      addPart(tHead, trackG(new THREE.SphereGeometry(0.04, 10, 8)), teddyCreamMat, ex, 0.14, 0.036);
    });
    // Snout & glossy nose + shiny button eyes
    const snout = addPart(tHead, trackG(new THREE.SphereGeometry(0.072, 12, 10)), teddyCreamMat, 0, -0.035, 0.145);
    snout.scale.set(1.15, 0.85, 0.82);
    addPart(tHead, trackG(new THREE.SphereGeometry(0.028, 10, 8)), teddyEyeMat, 0, -0.015, 0.205);
    addPart(tHead, trackG(new THREE.SphereGeometry(0.021, 10, 8)), teddyEyeMat, -0.068, 0.045, 0.155);
    addPart(tHead, trackG(new THREE.SphereGeometry(0.021, 10, 8)), teddyEyeMat, 0.068, 0.045, 0.155);

    // Crimson-pink satin ribbon collar & bow around the teddy bear's neck
    const collarGeo = trackG(new THREE.TorusGeometry(0.12, 0.022, 8, 20));
    collarGeo.rotateX(Math.PI / 2);
    addPart(teddyGroup, collarGeo, ribbonMat, 0, 0.365, 0.01);
    const bowLoopGeo = trackG(new THREE.ConeGeometry(0.042, 0.095, 8));
    addPart(teddyGroup, bowLoopGeo, ribbonMat, -0.048, 0.355, 0.14, 0, 0, -Math.PI / 2);
    addPart(teddyGroup, bowLoopGeo, ribbonMat, 0.048, 0.355, 0.14, 0, 0, Math.PI / 2);
    addPart(teddyGroup, trackG(new THREE.SphereGeometry(0.026, 8, 8)), ribbonMat, 0, 0.355, 0.145);

    // Chubby seated legs with cream paw pads
    [-0.13, 0.13].forEach((lx) => {
      const leg = addPart(teddyGroup, trackG(new THREE.CapsuleGeometry(0.072, 0.15, 6, 10)), teddyFurMat, lx, 0.08, 0.17, Math.PI / 2.15, lx < 0 ? 0.24 : -0.24, 0);
      void leg;
      const pad = addPart(teddyGroup, trackG(new THREE.CircleGeometry(0.056, 12)), teddyCreamMat, lx * 1.24, 0.075, 0.295, 0, lx < 0 ? 0.24 : -0.24, 0);
      void pad;
    });
    // Open cuddly arms
    [-0.21, 0.21].forEach((ax) => {
      addPart(
        teddyGroup,
        trackG(new THREE.CapsuleGeometry(0.058, 0.16, 6, 10)),
        teddyFurMat,
        ax,
        0.25,
        0.09,
        0.55,
        0,
        ax < 0 ? 0.42 : -0.42,
      );
    });

    // -------------------------------------------------------------------------
    // ITEM C ON BENCH: 3D VELVET RED ROSE + FALLEN PETALS (right side of bench)
    // -------------------------------------------------------------------------
    const roseGroup = new THREE.Group();
    roseGroup.position.set(0.68, SEAT_Y + 0.045, 0.07);
    roseGroup.rotation.set(0.06, -0.52, 0.04);
    emptyBench.add(roseGroup);

    const stemMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x1f5e32, roughness: 0.65 }),
    );
    const leafMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x26733d, roughness: 0.52, side: THREE.DoubleSide }),
    );
    const roseMat = trackM(
      new THREE.MeshStandardMaterial({
        map: roseVelvetTex,
        emissive: 0x3b0412,
        emissiveIntensity: 0.28,
        roughness: 0.42,
        side: THREE.DoubleSide,
      }),
    );

    // Curved TubeGeometry rose stem resting gracefully across the wood slats
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.01, 0.04),
      new THREE.Vector3(-0.08, 0.032, 0.01),
      new THREE.Vector3(0.09, 0.04, -0.02),
      new THREE.Vector3(0.24, 0.065, -0.01),
    ]);
    addPart(roseGroup, trackG(new THREE.TubeGeometry(stemCurve, 16, 0.011, 7, false)), stemMat, 0, 0, 0);

    // Two sculpted rose leaves along the stem
    const leafGeo = trackG(new THREE.CircleGeometry(0.055, 8));
    leafGeo.scale(1.4, 0.62, 1);
    addPart(roseGroup, leafGeo, leafMat, -0.04, 0.038, 0.06, -1.2, 0.35, 0.3);
    addPart(roseGroup, leafGeo, leafMat, 0.07, 0.045, -0.065, -1.35, -0.45, -0.25);

    // Layered 9-petal spiral velvet rosebud blossom at tip (x = 0.25, y = 0.072)
    const bloomGroup = new THREE.Group();
    bloomGroup.position.set(0.255, 0.072, -0.01);
    bloomGroup.rotation.set(0, 0, -1.32);
    roseGroup.add(bloomGroup);

    // Green calyx cup
    addPart(bloomGroup, trackG(new THREE.ConeGeometry(0.042, 0.06, 8)), stemMat, 0, -0.02, 0, Math.PI, 0, 0);
    // Tight inner crimson core bud
    addPart(bloomGroup, trackG(new THREE.SphereGeometry(0.036, 10, 10)), roseMat, 0, 0.025, 0);
    // Spiral overlapping outer rose petals (9 petals across 2 rings)
    const petalGeo = trackG(new THREE.SphereGeometry(0.048, 10, 8, 0, Math.PI, 0, Math.PI * 0.72));
    for (let p = 0; p < 9; p++) {
      const inner = p < 4;
      const angle = p * 2.399; // Golden angle spiral
      const rad = inner ? 0.022 : 0.038;
      const pm = addPart(
        bloomGroup,
        petalGeo,
        roseMat,
        Math.cos(angle) * rad,
        inner ? 0.035 : 0.025,
        Math.sin(angle) * rad,
        inner ? 0.25 : 0.55,
        -angle + Math.PI / 2,
        0,
      );
      pm.scale.set(inner ? 0.8 : 1.05, inner ? 0.95 : 1.05, 0.65);
    }

    // 3 Fallen crimson rose petals resting gently on the wooden bench slats
    const fallenPetalGeo = trackG(new THREE.CircleGeometry(0.028, 7));
    fallenPetalGeo.scale(1.3, 0.85, 1);
    addPart(emptyBench, fallenPetalGeo, roseMat, 0.52, SEAT_Y + 0.032, 0.22, -Math.PI / 2, 0, 0.4);
    addPart(emptyBench, fallenPetalGeo, roseMat, 0.88, SEAT_Y + 0.032, 0.16, -Math.PI / 2, 0, -0.8);
    addPart(emptyBench, fallenPetalGeo, roseMat, -0.22, SEAT_Y + 0.032, 0.24, -Math.PI / 2, 0, 1.1);

    // -------------------------------------------------------------------------
    // STANDING LANTERN POST + ENGRAVED MEMORIAL PLAQUE BESIDE THE EMPTY BENCH
    // -------------------------------------------------------------------------
    const postX = BENCH_CX - 2.35;
    const postZ = BENCH_Z + 0.15;
    cyl(0.08, 3.6, ironScrollMat, postX, 1.8, postZ);
    bx(0.45, 0.14, 0.45, ironScrollMat, postX, 0.07, postZ);
    bx(0.58, 0.08, 0.08, ironScrollMat, postX + 0.28, 3.45, postZ);
    bx(0.32, 0.42, 0.32, warmGlowMat, postX + 0.5, 3.16, postZ);
    bx(0.44, 0.1, 0.44, ironScrollMat, postX + 0.5, 3.4, postZ);
    addC(postX, postZ, 0.35);
    GLOWP.push(postX + 0.5, 3.16, postZ);

    // Warm romantic lantern glow anchor over The Empty Bench (uses single zero-recompile roving light)
    districtLightAnchors.push({
      x: BENCH_CX,
      y: 3.1,
      z: BENCH_Z - 0.8,
      color: 0xffb4c8,
      intensity: 13,
      distance: 18,
      maxDistSq: 44 * 44,
    });

    // Engraved Brass Plaque on a low stone plinth on the right side of the bench
    const plaqueX = BENCH_CX + 2.35;
    const plaqueZ = BENCH_Z - 0.45;
    bx(0.76, 0.92, 0.56, stoneCurbMat, plaqueX, 0.46, plaqueZ);
    addB(plaqueX, plaqueZ, 0.85, 0.65, 1.1);

    const plaqueC = cvs(512, 320);
    {
      const g = plaqueC.getContext('2d')!;
      g.fillStyle = '#241a1e';
      g.fillRect(0, 0, 512, 320);
      g.strokeStyle = '#e6b86a';
      g.lineWidth = 10;
      g.strokeRect(12, 12, 488, 296);
      g.fillStyle = '#ffe5b8';
      g.font = 'bold 34px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('THE EMPTY BENCH', 256, 78);
      g.fillStyle = '#ff85b3';
      g.font = 'italic 700 38px Georgia, serif';
      g.fillText('For Soyaaaa ♡', 256, 138);
      g.fillStyle = '#e5d4db';
      g.font = 'italic 22px Georgia, serif';
      g.fillText('Her photograph, her teddy,', 256, 198);
      g.fillText('and a single red rose —', 256, 232);
      g.fillText('saved for the day she returns.', 256, 266);
    }
    const plaqueMat = trackM(
      new THREE.MeshStandardMaterial({
        map: makeCanvasTex(plaqueC),
        emissive: 0x2b161e,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.3,
      }),
    );
    addPart(
      districtGroup,
      trackG(new THREE.PlaneGeometry(0.68, 0.42)),
      plaqueMat,
      plaqueX,
      0.96,
      plaqueZ - 0.04,
      -0.62,
      Math.PI,
      0,
    );

    // 4 Blooming Sakura Trees encircling The Empty Bench Sanctuary
    [
      [BENCH_CX - 8.6, SANCTUARY_CZ - 5.2, 1.38],
      [BENCH_CX + 8.6, SANCTUARY_CZ - 5.2, 1.38],
      [BENCH_CX - 7.8, SANCTUARY_CZ + 7.2, 1.48],
      [BENCH_CX + 7.8, SANCTUARY_CZ + 7.2, 1.48],
    ].forEach(([tx, tz, ts]) => {
      TREES.push({ x: tx, z: tz, s: ts });
      addC(tx, tz, 0.48 * ts);
    });

    // Gently drifting luminous sakura petals hovering across the Sanctuary & Station (64 instances, 1 draw call!)
    const driftPetalGeo = trackG(new THREE.CircleGeometry(0.09, 5));
    const driftPetalMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffb7d5,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const PETAL_COUNT = 64;
    const petalInst = new THREE.InstancedMesh(driftPetalGeo, driftPetalMat, PETAL_COUNT);
    petalInst.frustumCulled = false;
    const seeds: Array<{ x: number; y: number; z: number; sp: number; ph: number; r: number }> = [];
    for (let i = 0; i < PETAL_COUNT; i++) {
      const inBenchZone = i < 36;
      const cx = inBenchZone ? BENCH_CX : -94;
      const cz = inBenchZone ? SANCTUARY_CZ : 228;
      const spread = inBenchZone ? 11.5 : 14;
      seeds.push({
        x: cx + (rr() - 0.5) * spread * 2,
        y: 0.5 + rr() * 4.8,
        z: cz + (rr() - 0.5) * spread * 2,
        sp: 0.45 + rr() * 0.55,
        ph: rr() * Math.PI * 2,
        r: 0.5 + rr() * 0.8,
      });
    }
    districtGroup.add(petalInst);
    benchPetalInstRef.inst = petalInst;
    benchPetalInstRef.seeds = seeds;
  }

  // Unused ctx helper guards (keep clean imports)
  void M;
  void E;
  void FM;
  void BOX;
  void CYL;
  void SPH;
  void mesh;
  void sph;
  void ns;
  void rg;

  // ===========================================================================
  // ZERO-GC LIVE ANIMATION TICK (Registered in ctx.HOSP_ANIM)
  // ===========================================================================
  let decorTickAccum = 0;
  let lastAnchorIdx = -1;
  HOSP_ANIM.push((dt, elapsed, camX, camZ) => {
    // 0. Smoothly assign the single always-visible roving PointLight to the nearest anchor (ZERO shader recompiles!)
    if (typeof camX === 'number' && typeof camZ === 'number') {
      let bestIdx = -1;
      let bestDistSq = Infinity;
      for (let i = 0; i < districtLightAnchors.length; i++) {
        const a = districtLightAnchors[i];
        const dx = camX - a.x;
        const dz = camZ - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= a.maxDistSq && dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const a = districtLightAnchors[bestIdx];
        if (bestIdx !== lastAnchorIdx) {
          lastAnchorIdx = bestIdx;
          rovingDistrictLight.position.set(a.x, a.y, a.z);
          rovingDistrictLight.color.setHex(a.color);
          rovingDistrictLight.distance = a.distance;
        }
        // Smooth distance fade so intensity glides cleanly with zero pops
        const fade = Math.max(0, Math.min(1, 1 - (Math.sqrt(bestDistSq) / Math.sqrt(a.maxDistSq) - 0.65) / 0.35));
        rovingDistrictLight.intensity = a.intensity * fade;
      } else {
        rovingDistrictLight.intensity = 0;
      }

      const distX = camX + 68;
      const distZ = camZ - 226;
      if (distX * distX + distZ * distZ > 92 * 92) {
        return;
      }
    }

    // Throttle decorative Petalfall animations to ~30Hz for silky mobile & laptop frame pacing
    decorTickAccum += dt;
    if (decorTickAccum < 0.033) return;
    const stepDt = decorTickAccum;
    decorTickAccum = 0;

    // 1. Subtle breathing & wistful head sway on the real R15 Waiting Boy at Platform 1
    if (waitingBoyRig) {
      const breath = Math.sin(elapsed * 1.45);
      waitingBoyPose.waist.x = 12 + breath * 1.6;
      waitingBoyPose.head.x = 18 + Math.sin(elapsed * 1.1) * 2.4;
      waitingBoyPose.head.y = Math.sin(elapsed * 0.52) * 5.5;
      waitingBoyPose.head.z = Math.sin(elapsed * 0.38) * 2.2;
      waitingBoyPose.leftShoulder.x = -46 + breath * 1.1;
      waitingBoyPose.rightShoulder.x = -46 + breath * 1.1;
      waitingBoyRig.applyPose(waitingBoyPose, -0.78, stepDt, true, false);
      waitingBoyRig.updateAccessories('sit', elapsed, true, stepDt);
    }

    // 2. Soft moody pulse on Petalfall Station pink neon tube lights (1 shared material)
    if (sharedStationNeonMat) {
      sharedStationNeonMat.emissiveIntensity = 2.95 + Math.sin(elapsed * 2.2) * 0.22;
    }

    // 3. Flickering Memory Wall candles
    for (let i = 0; i < candleFlameRefs.length; i++) {
      const c = candleFlameRefs[i];
      const flick = 0.88 + Math.sin(elapsed * 9.5 + c.phase) * 0.14 + Math.cos(elapsed * 14.3 + c.phase) * 0.08;
      c.mesh.scale.set(0.95, flick, 0.95);
      c.mesh.position.y = c.baseY + (flick - 1) * 0.03;
    }

    // 4. Gently drifting sakura petals over The Empty Bench & Petalfall Station
    const pInst = benchPetalInstRef.inst;
    if (pInst) {
      const seeds = benchPetalInstRef.seeds;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        const yRange = 4.8;
        const y = 0.35 + (((s.y - elapsed * s.sp * 0.42) % yRange) + yRange) % yRange;
        const x = s.x + Math.sin(elapsed * s.sp + s.ph) * 0.85;
        const z = s.z + Math.cos(elapsed * s.sp * 0.8 + s.ph) * 0.85;
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(
          elapsed * s.sp * 1.4 + s.ph,
          elapsed * s.sp * 1.1,
          elapsed * s.sp * 0.9,
        );
        _dummy.scale.setScalar(s.r);
        _dummy.updateMatrix();
        pInst.setMatrixAt(i, _dummy.matrix);
      }
      pInst.instanceMatrix.needsUpdate = true;
    }
  });

  return {
    dispose: () => {
      waitingBoyRig?.dispose();
      waitingBoyRig = null;
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      localTexs.forEach((t) => t.dispose());
    },
  };
}
