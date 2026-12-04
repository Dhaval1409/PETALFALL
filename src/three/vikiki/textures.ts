import * as THREE from 'three';
import { AtmosphereConfig } from './mapConfig';

export interface WorldTextures {
  asphalt: THREE.CanvasTexture;
  alleyStone: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  roofTileBlue: THREE.CanvasTexture;
  roofTileTeal: THREE.CanvasTexture;
  roofTileCharcoal: THREE.CanvasTexture;
  roofTileTerracotta: THREE.CanvasTexture;
  stuccoWarm: THREE.CanvasTexture;
  clapboardBlue: THREE.CanvasTexture;
  woodSlat: THREE.CanvasTexture;
  windowDay: THREE.CanvasTexture;
  windowGlow: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  roadMarkingDiamond: THREE.CanvasTexture;
  roadMarkingStop: THREE.CanvasTexture;
  manholeCover: THREE.CanvasTexture;
  miharashiSign: THREE.CanvasTexture;
  tactileYellow: THREE.CanvasTexture;
  ramenNoren: THREE.CanvasTexture;
  ramenLantern: THREE.CanvasTexture;
  vendingMachine: THREE.CanvasTexture;
  tatamiMat: THREE.CanvasTexture;
  shojiScreen: THREE.CanvasTexture;
  interiorArt: THREE.CanvasTexture;
  limestoneCliff: THREE.CanvasTexture;
  yakisugiWood: THREE.CanvasTexture;
  koshiLattice: THREE.CanvasTexture;
  danchiTile: THREE.CanvasTexture;
  futonStripe: THREE.CanvasTexture;
  crosswalkStripe: THREE.CanvasTexture;
  roadSpeed30: THREE.CanvasTexture;
  mailboxBank: THREE.CanvasTexture;
  classroomChalkboard: THREE.CanvasTexture;
  corkBoard: THREE.CanvasTexture;
  studentLockers: THREE.CanvasTexture;
  rooftopGreen: THREE.CanvasTexture;
  chainLinkFence: THREE.CanvasTexture;
  uniSign: THREE.CanvasTexture;
  runningTrack: THREE.CanvasTexture;
  konbiniSign: THREE.CanvasTexture;
  poleNotice: THREE.CanvasTexture;
  shrinePillar: THREE.CanvasTexture;
  speedSign30: THREE.CanvasTexture;
  potterySign: THREE.CanvasTexture;
  glassCurtainWall: THREE.CanvasTexture;
  officeConcreteTile: THREE.CanvasTexture;
  cityBillboardA: THREE.CanvasTexture;
  cityNeonVertical: THREE.CanvasTexture;
  cityHelipad: THREE.CanvasTexture;
  grassGround: THREE.CanvasTexture;
  grassTuft: THREE.CanvasTexture;
  flowerTuft: THREE.CanvasTexture;
  stationSign: THREE.CanvasTexture;
  departureBoard: THREE.CanvasTexture;
  schoolZoneRoad: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldTextures(maxAnisotropy: number): WorldTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Coastal Asphalt with Crisp White Edge Lines & Center Dashed Line
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#3f454f';
  asphCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 50 + Math.floor(Math.random() * 35);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear tracks
  asphCtx.fillStyle = 'rgba(28, 32, 38, 0.22)';
  asphCtx.fillRect(105, 0, 58, 512);
  asphCtx.fillRect(349, 0, 58, 512);
  // Crisp white edge lines
  asphCtx.fillStyle = '#f1f5f9';
  asphCtx.fillRect(22, 0, 12, 512);
  asphCtx.fillRect(478, 0, 12, 512);
  // Dashed center line
  asphCtx.fillStyle = '#f8fafc';
  asphCtx.fillRect(251, 24, 10, 196);
  asphCtx.fillRect(251, 280, 10, 196);
  const asphalt = finalizeTexture(asphC, 1, 1, aniso);

  // 2. Narrow Gali Stone-Paved Alley
  const [alleyC, alleyCtx] = makeCanvas(256, 256);
  alleyCtx.fillStyle = '#6c727a';
  alleyCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c <= cols; c++) {
      const shade = 102 + Math.floor(Math.random() * 26);
      alleyCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      alleyCtx.fillRect(c * 64 + offset + 2, r * 32 + 2, 60, 28);
    }
  }
  // Side drainage gutter strips
  alleyCtx.fillStyle = '#474e57';
  alleyCtx.fillRect(0, 0, 16, 256);
  alleyCtx.fillRect(240, 0, 16, 256);
  const alleyStone = finalizeTexture(alleyC, 1, 1, aniso);

  // 3. Tall Concrete Retaining Wall (Formwork panels + tie holes + coastal moss at base)
  const [concC, concCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#9aa1a8';
  concCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 128) {
      const g = 148 + Math.floor(Math.random() * 16);
      concCtx.fillStyle = `rgb(${g},${g + 2},${g + 4})`;
      concCtx.fillRect(x + 1, y + 1, 126, 62);
      // Tie-rod holes
      concCtx.fillStyle = '#646b73';
      concCtx.beginPath();
      concCtx.arc(x + 28, y + 32, 3, 0, Math.PI * 2);
      concCtx.arc(x + 100, y + 32, 3, 0, Math.PI * 2);
      concCtx.fill();
    }
  }
  // Subtle vertical rain streak weathering & mossy bottom
  const mossGrad = concCtx.createLinearGradient(0, 410, 0, 512);
  mossGrad.addColorStop(0, 'rgba(62, 84, 58, 0)');
  mossGrad.addColorStop(1, 'rgba(54, 76, 48, 0.45)');
  concCtx.fillStyle = mossGrad;
  concCtx.fillRect(0, 410, 512, 102);
  const concreteWall = finalizeTexture(concC, 2, 1, aniso);

  // 4. Stacked Coastal Stone Masonry (Garden walls & traditional terraces)
  const [stoneC, stoneCtx] = makeCanvas(512, 512);
  stoneCtx.fillStyle = '#5f5b53';
  stoneCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 10; r++) {
    const h = 51.2;
    let x = -(r % 2) * 38;
    while (x < 512) {
      const w = 68 + Math.floor(Math.random() * 34);
      const tone = 115 + Math.floor(Math.random() * 38);
      stoneCtx.fillStyle = `rgb(${tone + 6},${tone + 2},${tone - 6})`;
      stoneCtx.fillRect(x + 2, r * h + 2, w - 4, h - 4);
      x += w;
    }
  }
  const stoneWall = finalizeTexture(stoneC, 2, 1, aniso);

  // 5. Roof Tile Generator (Kawara wave tiles)
  function makeRoofTexture(baseHex: string, highlightHex: string, shadowHex: string): THREE.CanvasTexture {
    const [rc, rctx] = makeCanvas(256, 256);
    rctx.fillStyle = baseHex;
    rctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      rctx.fillStyle = shadowHex;
      rctx.fillRect(0, y + 27, 256, 5);
      for (let x = 0; x < 256; x += 24) {
        rctx.fillStyle = highlightHex;
        rctx.fillRect(x + 4, y + 3, 12, 22);
        rctx.fillStyle = shadowHex;
        rctx.fillRect(x + 20, y, 4, 32);
      }
    }
    return finalizeTexture(rc, 3, 3, aniso);
  }

  const roofTileBlue = makeRoofTexture('#2f4f73', '#3f6794', '#1d344e');
  const roofTileTeal = makeRoofTexture('#1b6d6e', '#26898a', '#10494b');
  const roofTileCharcoal = makeRoofTexture('#374151', '#4b5563', '#1f2937');
  const roofTileTerracotta = makeRoofTexture('#a64d36', '#c26146', '#783220');

  // 6. House Wall Textures
  const [stuccoC, stuccoCtx] = makeCanvas(256, 256);
  stuccoCtx.fillStyle = '#f2ece1';
  stuccoCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 225 + Math.floor(Math.random() * 24);
    stuccoCtx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
    stuccoCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const stuccoWarm = finalizeTexture(stuccoC, 2, 2, aniso);

  const [clapC, clapCtx] = makeCanvas(256, 256);
  clapCtx.fillStyle = '#5f94c4';
  clapCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 18) {
    clapCtx.fillStyle = '#73a6d4';
    clapCtx.fillRect(0, y, 256, 14);
    clapCtx.fillStyle = '#40709c';
    clapCtx.fillRect(0, y + 14, 256, 4);
  }
  const clapboardBlue = finalizeTexture(clapC, 2, 2, aniso);

  const [woodC, woodCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#6f4e37';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 22) {
    const t = 96 + Math.floor(Math.random() * 24);
    woodCtx.fillStyle = `rgb(${t + 16},${t - 6},${t - 24})`;
    woodCtx.fillRect(x, 0, 19, 256);
    woodCtx.fillStyle = '#452e1e';
    woodCtx.fillRect(x + 19, 0, 3, 256);
  }
  const woodSlat = finalizeTexture(woodC, 2, 1, aniso);

  // 7. Window Textures (Day & Warm Sunset Glow)
  function makeWindowTex(glow: boolean): THREE.CanvasTexture {
    const [wc, wctx] = makeCanvas(128, 128);
    wctx.fillStyle = glow ? '#ffcb77' : '#315375';
    wctx.fillRect(0, 0, 128, 128);
    if (!glow) {
      const grad = wctx.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, '#74a9d8');
      grad.addColorStop(0.5, '#3b648c');
      grad.addColorStop(1, '#1e364f');
      wctx.fillStyle = grad;
      wctx.fillRect(6, 6, 116, 116);
    } else {
      const grad = wctx.createRadialGradient(64, 64, 10, 64, 64, 70);
      grad.addColorStop(0, '#fff2c2');
      grad.addColorStop(1, '#e8963e');
      wctx.fillStyle = grad;
      wctx.fillRect(6, 6, 116, 116);
    }
    // Window frame & cross mullions
    wctx.fillStyle = '#e5e7eb';
    wctx.fillRect(0, 0, 128, 7);
    wctx.fillRect(0, 121, 128, 7);
    wctx.fillRect(0, 0, 7, 128);
    wctx.fillRect(121, 0, 7, 128);
    wctx.fillRect(61, 0, 6, 128);
    wctx.fillRect(0, 61, 128, 6);
    return finalizeTexture(wc, 1, 1, aniso);
  }
  const windowDay = makeWindowTex(false);
  const windowGlow = makeWindowTex(true);

  // 8. Wooden Parkour Planks
  const [plankC, plankCtx] = makeCanvas(256, 256);
  plankCtx.fillStyle = '#9c6e44';
  plankCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    plankCtx.fillStyle = '#b08052';
    plankCtx.fillRect(0, y + 2, 256, 28);
    plankCtx.fillStyle = '#5c3c22';
    plankCtx.fillRect(0, y + 30, 256, 2);
  }
  const woodPlank = finalizeTexture(plankC, 1, 1, aniso);

  // 9. Japanese Road Diamond Marking (like Image 1!)
  const [markC, markCtx] = makeCanvas(256, 256);
  markCtx.clearRect(0, 0, 256, 256);
  markCtx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  markCtx.lineWidth = 18;
  markCtx.beginPath();
  markCtx.moveTo(128, 24);
  markCtx.lineTo(208, 128);
  markCtx.lineTo(128, 232);
  markCtx.lineTo(48, 128);
  markCtx.closePath();
  markCtx.stroke();
  const roadMarkingDiamond = finalizeTexture(markC, 1, 1, aniso);
  roadMarkingDiamond.wrapS = THREE.ClampToEdgeWrapping;
  roadMarkingDiamond.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Japanese Railway Crossing Road Marking (White Arrow + 止まれ + Yellow Stop Line)
  const [stopC, stopCtx] = makeCanvas(256, 512);
  stopCtx.clearRect(0, 0, 256, 512);
  // Yellow crossing stop bar at the front edge
  stopCtx.fillStyle = 'rgba(245, 194, 66, 0.94)';
  stopCtx.fillRect(16, 442, 224, 24);
  // White secondary bar
  stopCtx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  stopCtx.fillRect(28, 398, 200, 14);
  // Forward arrow
  stopCtx.beginPath();
  stopCtx.moveTo(128, 246);
  stopCtx.lineTo(172, 306);
  stopCtx.lineTo(146, 306);
  stopCtx.lineTo(146, 376);
  stopCtx.lineTo(110, 376);
  stopCtx.lineTo(110, 306);
  stopCtx.lineTo(84, 306);
  stopCtx.closePath();
  stopCtx.fill();
  // Bold kanji/kana road text blocks ("止まれ" stylized road paint)
  stopCtx.font = 'bold 54px sans-serif';
  stopCtx.textAlign = 'center';
  stopCtx.fillText('止', 128, 92);
  stopCtx.fillText('ま', 128, 152);
  stopCtx.fillText('れ', 128, 212);
  const roadMarkingStop = finalizeTexture(stopC, 1, 1, aniso);
  roadMarkingStop.wrapS = THREE.ClampToEdgeWrapping;
  roadMarkingStop.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Round Cast-Iron Manhole Cover (for Yūyake Hilltop Steps mid-landing)
  const [mhC, mhCtx] = makeCanvas(256, 256);
  mhCtx.clearRect(0, 0, 256, 256);
  mhCtx.fillStyle = '#4a4d52';
  mhCtx.beginPath();
  mhCtx.arc(128, 128, 118, 0, Math.PI * 2);
  mhCtx.fill();
  mhCtx.strokeStyle = '#2d3034';
  mhCtx.lineWidth = 10;
  mhCtx.stroke();
  mhCtx.strokeStyle = '#686d75';
  mhCtx.lineWidth = 4;
  mhCtx.beginPath();
  mhCtx.arc(128, 128, 92, 0, Math.PI * 2);
  mhCtx.stroke();
  mhCtx.beginPath();
  mhCtx.arc(128, 128, 52, 0, Math.PI * 2);
  mhCtx.stroke();
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    mhCtx.beginPath();
    mhCtx.moveTo(128 + Math.cos(ang) * 52, 128 + Math.sin(ang) * 52);
    mhCtx.lineTo(128 + Math.cos(ang) * 92, 128 + Math.sin(ang) * 92);
    mhCtx.stroke();
  }
  const manholeCover = finalizeTexture(mhC, 1, 1, aniso);
  manholeCover.wrapS = THREE.ClampToEdgeWrapping;
  manholeCover.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Miharashi-tei Seaside Diner Signboard ("御食事 おのみもの 見晴亭")
  const [signC, signCtx] = makeCanvas(512, 160);
  signCtx.fillStyle = '#e7e8ec';
  signCtx.fillRect(0, 0, 512, 160);
  // Subtle aged board border & metal trim
  signCtx.strokeStyle = '#64748b';
  signCtx.lineWidth = 10;
  signCtx.strokeRect(5, 5, 502, 150);
  // Subtle weather patina
  const signGrad = signCtx.createLinearGradient(0, 0, 0, 160);
  signGrad.addColorStop(0, 'rgba(148,163,184,0.16)');
  signGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
  signGrad.addColorStop(1, 'rgba(100,116,139,0.2)');
  signCtx.fillStyle = signGrad;
  signCtx.fillRect(0, 0, 512, 160);
  // Left red-brown menu text: "御食事 / おのみもの"
  signCtx.fillStyle = '#8b2f24';
  signCtx.font = 'bold 26px serif';
  signCtx.textAlign = 'center';
  signCtx.fillText('御食事', 86, 68);
  signCtx.font = 'bold 22px serif';
  signCtx.fillText('おのみもの', 86, 110);
  // Bold dark calligraphy title: "見晴亭"
  signCtx.fillStyle = '#18202c';
  signCtx.font = 'bold 82px serif';
  signCtx.fillText('見', 214, 112);
  signCtx.fillText('晴', 324, 112);
  signCtx.fillText('亭', 432, 112);
  const miharashiSign = finalizeTexture(signC, 1, 1, aniso);
  miharashiSign.wrapS = THREE.ClampToEdgeWrapping;
  miharashiSign.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Yellow Tactile Paving Tiles (Tenji Blocks for Miharashi Sea Stairs)
  const [tacC, tacCtx] = makeCanvas(256, 128);
  tacCtx.fillStyle = '#d48d28';
  tacCtx.fillRect(0, 0, 256, 128);
  // Tile seams
  tacCtx.strokeStyle = '#8c5a14';
  tacCtx.lineWidth = 4;
  for (let tx = 0; tx <= 256; tx += 64) {
    tacCtx.beginPath();
    tacCtx.moveTo(tx, 0);
    tacCtx.lineTo(tx, 128);
    tacCtx.stroke();
  }
  // Tactile bump dots
  for (let gx = 10; gx < 256; gx += 16) {
    for (let gy = 10; gy < 128; gy += 16) {
      tacCtx.fillStyle = '#a36413';
      tacCtx.beginPath();
      tacCtx.arc(gx + 1.5, gy + 1.5, 4.2, 0, Math.PI * 2);
      tacCtx.fill();
      tacCtx.fillStyle = '#f0ab41';
      tacCtx.beginPath();
      tacCtx.arc(gx, gy, 3.8, 0, Math.PI * 2);
      tacCtx.fill();
    }
  }
  const tactileYellow = finalizeTexture(tacC, 2, 1, aniso);

  // 14. Red Japanese Ramen Noren Curtain ("ラ ー メ ン")
  const [norenC, norenCtx] = makeCanvas(512, 192);
  norenCtx.fillStyle = '#c84228';
  norenCtx.fillRect(0, 0, 512, 192);
  // Subtle fabric panel slits & vertical fold shading
  for (let p = 0; p < 4; p++) {
    const px = p * 128;
    const g = norenCtx.createLinearGradient(px, 0, px + 128, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.14)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0.16)');
    norenCtx.fillStyle = g;
    norenCtx.fillRect(px, 0, 128, 192);
    if (p > 0) {
      norenCtx.fillStyle = '#3c130c';
      norenCtx.fillRect(px - 2, 42, 4, 150);
    }
  }
  norenCtx.fillStyle = '#fdf8ef';
  norenCtx.font = 'bold 82px sans-serif';
  norenCtx.textAlign = 'center';
  norenCtx.textBaseline = 'middle';
  const norenChars = ['ラ', 'ー', 'メ', 'ン'];
  for (let p = 0; p < 4; p++) {
    norenCtx.fillText(norenChars[p], p * 128 + 64, 102);
  }
  const ramenNoren = finalizeTexture(norenC, 1, 1, aniso);
  ramenNoren.wrapS = THREE.ClampToEdgeWrapping;
  ramenNoren.wrapT = THREE.ClampToEdgeWrapping;

  // 15. Glowing Red Chochin Paper Lantern ("ラーメン")
  const [lanC, lanCtx] = makeCanvas(256, 256);
  const lanGrad = lanCtx.createLinearGradient(0, 0, 0, 256);
  lanGrad.addColorStop(0, '#c23616');
  lanGrad.addColorStop(0.5, '#f05428');
  lanGrad.addColorStop(1, '#b82e12');
  lanCtx.fillStyle = lanGrad;
  lanCtx.fillRect(0, 0, 256, 256);
  lanCtx.strokeStyle = 'rgba(80, 14, 6, 0.45)';
  lanCtx.lineWidth = 3;
  for (let y = 20; y < 256; y += 22) {
    lanCtx.beginPath();
    lanCtx.moveTo(0, y);
    lanCtx.lineTo(256, y);
    lanCtx.stroke();
  }
  lanCtx.fillStyle = '#18181b';
  lanCtx.font = 'bold 42px sans-serif';
  lanCtx.textAlign = 'center';
  ['ラ', 'ー', 'メ', 'ン'].forEach((ch, idx) => {
    lanCtx.fillText(ch, 128, 56 + idx * 48);
  });
  const ramenLantern = finalizeTexture(lanC, 1, 1, aniso);

  // 16. Blue Japanese Mt. Fuji Drink Vending Machine Front
  const [vmC, vmCtx] = makeCanvas(256, 512);
  vmCtx.fillStyle = '#0e66c2';
  vmCtx.fillRect(0, 0, 256, 512);
  // White/Mt Fuji left & lower decorative artwork
  vmCtx.fillStyle = '#e0f2fe';
  vmCtx.beginPath();
  vmCtx.moveTo(14, 185);
  vmCtx.lineTo(44, 125);
  vmCtx.lineTo(74, 185);
  vmCtx.closePath();
  vmCtx.fill();
  // Illuminated upper drink display window
  vmCtx.fillStyle = '#f8fafc';
  vmCtx.fillRect(72, 24, 166, 258);
  vmCtx.strokeStyle = '#1e3a8a';
  vmCtx.lineWidth = 5;
  vmCtx.strokeRect(72, 24, 166, 258);
  const canColors = ['#ef4444', '#22c55e', '#f59e0b', '#38bdf8', '#f97316', '#ec4899'];
  for (let row = 0; row < 4; row++) {
    const ry = 36 + row * 62;
    vmCtx.fillStyle = '#cbd5e1';
    vmCtx.fillRect(76, ry + 42, 158, 6);
    for (let col = 0; col < 6; col++) {
      vmCtx.fillStyle = canColors[(row * 3 + col) % canColors.length];
      vmCtx.fillRect(82 + col * 25, ry + 4, 18, 36);
      vmCtx.fillStyle = '#ffffff';
      vmCtx.fillRect(84 + col * 25, ry + 10, 14, 6);
    }
  }
  // Lower Mt. Fuji graphic panel + dispensing slot
  vmCtx.fillStyle = '#dbeafe';
  vmCtx.fillRect(72, 306, 166, 86);
  vmCtx.fillStyle = '#1d4ed8';
  vmCtx.beginPath();
  vmCtx.moveTo(86, 386);
  vmCtx.lineTo(155, 326);
  vmCtx.lineTo(224, 386);
  vmCtx.closePath();
  vmCtx.fill();
  vmCtx.fillStyle = '#ffffff';
  vmCtx.beginPath();
  vmCtx.moveTo(132, 346);
  vmCtx.lineTo(155, 326);
  vmCtx.lineTo(178, 346);
  vmCtx.closePath();
  vmCtx.fill();
  // Pickup bin
  vmCtx.fillStyle = '#0f172a';
  vmCtx.fillRect(36, 418, 186, 56);
  const vendingMachine = finalizeTexture(vmC, 1, 1, aniso);
  vendingMachine.wrapS = THREE.ClampToEdgeWrapping;
  vendingMachine.wrapT = THREE.ClampToEdgeWrapping;

  // 17. Woven Japanese Tatami Floor Mats (soft igusa grass + dark cloth heri borders)
  const [tatC, tatCtx] = makeCanvas(256, 256);
  tatCtx.fillStyle = '#b4b882';
  tatCtx.fillRect(0, 0, 256, 256);
  // Two rectangular tatami mats side-by-side in tile
  for (const [mx, my, mw, mh] of [
    [0, 0, 128, 256],
    [128, 0, 128, 128],
    [128, 128, 128, 128],
  ] as const) {
    const g = tatCtx.createLinearGradient(mx, my, mx + mw, my + mh);
    g.addColorStop(0, '#c0c48e');
    g.addColorStop(1, '#a9ad76');
    tatCtx.fillStyle = g;
    tatCtx.fillRect(mx + 2, my + 2, mw - 4, mh - 4);
    // Fine woven straw grain lines
    tatCtx.fillStyle = 'rgba(92, 96, 56, 0.14)';
    for (let s = 6; s < (mw === 128 && mh === 256 ? mw : mh); s += 6) {
      if (mh === 256) {
        tatCtx.fillRect(mx + s, my + 4, 1, mh - 8);
      } else {
        tatCtx.fillRect(mx + 4, my + s, mw - 8, 1);
      }
    }
    // Dark green-indigo heri cloth border
    tatCtx.fillStyle = '#2c4033';
    tatCtx.fillRect(mx, my, 6, mh);
    tatCtx.fillRect(mx + mw - 6, my, 6, mh);
    tatCtx.strokeStyle = '#6f7348';
    tatCtx.lineWidth = 2;
    tatCtx.strokeRect(mx + 1, my + 1, mw - 2, mh - 2);
  }
  const tatamiMat = finalizeTexture(tatC, 2, 2, aniso);

  // 18. Translucent Japanese Shoji Sliding Door Screen
  const [shjC, shjCtx] = makeCanvas(256, 256);
  shjCtx.fillStyle = '#fbf6ea';
  shjCtx.fillRect(0, 0, 256, 256);
  const shjGrad = shjCtx.createRadialGradient(128, 110, 10, 128, 128, 150);
  shjGrad.addColorStop(0, 'rgba(255, 249, 232, 0.96)');
  shjGrad.addColorStop(1, 'rgba(229, 217, 192, 0.92)');
  shjCtx.fillStyle = shjGrad;
  shjCtx.fillRect(0, 0, 256, 256);
  // Warm cedar kumiko wooden lattice grid
  shjCtx.fillStyle = '#7c5334';
  shjCtx.fillRect(0, 0, 256, 12);
  shjCtx.fillRect(0, 244, 256, 12);
  shjCtx.fillRect(0, 0, 12, 256);
  shjCtx.fillRect(244, 0, 12, 256);
  for (let gx = 64; gx < 256; gx += 64) {
    shjCtx.fillRect(gx - 3, 0, 6, 256);
  }
  for (let gy = 48; gy < 256; gy += 48) {
    shjCtx.fillRect(0, gy - 2, 256, 4);
  }
  // Solid cedar kick panel at bottom
  shjCtx.fillStyle = '#8b5e3c';
  shjCtx.fillRect(10, 198, 236, 48);
  const shojiScreen = finalizeTexture(shjC, 1, 1, aniso);

  // 19. Framed Japanese Coastal Wall Art Print
  const [artC, artCtx] = makeCanvas(256, 192);
  artCtx.fillStyle = '#4e3624';
  artCtx.fillRect(0, 0, 256, 192);
  artCtx.fillStyle = '#f8f4ea';
  artCtx.fillRect(14, 14, 228, 164);
  const skyA = artCtx.createLinearGradient(0, 24, 0, 120);
  skyA.addColorStop(0, '#5ea9e6');
  skyA.addColorStop(1, '#fde6c2');
  artCtx.fillStyle = skyA;
  artCtx.fillRect(24, 24, 208, 102);
  // Distant mountain + sun disc + sea
  artCtx.fillStyle = '#f97316';
  artCtx.beginPath();
  artCtx.arc(182, 56, 18, 0, Math.PI * 2);
  artCtx.fill();
  artCtx.fillStyle = '#3b6482';
  artCtx.beginPath();
  artCtx.moveTo(42, 126);
  artCtx.lineTo(106, 68);
  artCtx.lineTo(170, 126);
  artCtx.closePath();
  artCtx.fill();
  artCtx.fillStyle = '#1f7ca8';
  artCtx.fillRect(24, 126, 208, 42);
  const interiorArt = finalizeTexture(artC, 1, 1, aniso);
  interiorArt.wrapS = THREE.ClampToEdgeWrapping;
  interiorArt.wrapT = THREE.ClampToEdgeWrapping;

  // 20. Stratified White-Ochre Limestone Sea Cliff Texture (matching coastal sea-arch photo!)
  const [limeC, limeCtx] = makeCanvas(512, 512);
  limeCtx.fillStyle = '#e7e2d4';
  limeCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 10) {
    const bandTone = 212 + Math.floor(Math.sin(y * 0.08) * 18 + Math.random() * 14);
    const warmShift = Math.random() > 0.72 ? 12 : 0;
    limeCtx.fillStyle = `rgb(${Math.min(248, bandTone + warmShift)},${Math.min(242, bandTone + Math.floor(warmShift * 0.4))},${Math.max(176, bandTone - 14 - warmShift)})`;
    limeCtx.fillRect(0, y, 512, 9);
    limeCtx.fillStyle = 'rgba(130, 118, 96, 0.24)';
    limeCtx.fillRect(0, y + 8, 512, 2);
  }
  // Vertical ochre iron-mineral weathering streaks down cliff face
  for (let s = 0; s < 36; s++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 220;
    const sw = 4 + Math.random() * 14;
    const sh = 120 + Math.random() * 240;
    const g = limeCtx.createLinearGradient(sx, sy, sx, sy + sh);
    g.addColorStop(0, 'rgba(176, 134, 78, 0.36)');
    g.addColorStop(0.5, 'rgba(154, 124, 88, 0.22)');
    g.addColorStop(1, 'rgba(154, 124, 88, 0)');
    limeCtx.fillStyle = g;
    limeCtx.fillRect(sx, sy, sw, sh);
  }
  // Fine chalky grain
  for (let i = 0; i < 4000; i++) {
    const shade = 205 + Math.floor(Math.random() * 44);
    limeCtx.fillStyle = `rgba(${shade},${shade - 4},${shade - 12},0.32)`;
    limeCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const limestoneCliff = finalizeTexture(limeC, 2, 2, aniso);

  // 21. Yakisugi Charred Cedar Cladding (Traditional Machiya Townhouses)
  const [yakC, yakCtx] = makeCanvas(256, 256);
  yakCtx.fillStyle = '#2b2421';
  yakCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const c = 38 + Math.floor(Math.random() * 16);
    yakCtx.fillStyle = `rgb(${c + 6},${c + 1},${c - 2})`;
    yakCtx.fillRect(x, 0, 14, 256);
    yakCtx.fillStyle = '#171311';
    yakCtx.fillRect(x + 14, 0, 2, 256);
  }
  const yakisugiWood = finalizeTexture(yakC, 2, 1, aniso);

  // 22. Machiya Koshi Wooden Lattice Screen
  const [kshC, kshCtx] = makeCanvas(256, 256);
  kshCtx.fillStyle = '#332419';
  kshCtx.fillRect(0, 0, 256, 256);
  const kshGrad = kshCtx.createLinearGradient(0, 0, 0, 256);
  kshGrad.addColorStop(0, 'rgba(255, 206, 130, 0.36)');
  kshGrad.addColorStop(1, 'rgba(130, 82, 42, 0.12)');
  kshCtx.fillStyle = kshGrad;
  kshCtx.fillRect(10, 10, 236, 236);
  kshCtx.fillStyle = '#5c3c24';
  for (let x = 0; x < 256; x += 14) {
    kshCtx.fillRect(x, 0, 7, 256);
  }
  kshCtx.fillRect(0, 0, 256, 12);
  kshCtx.fillRect(0, 240, 256, 16);
  kshCtx.fillRect(0, 120, 256, 8);
  const koshiLattice = finalizeTexture(kshC, 1, 1, aniso);

  // 23. 1980s Pastel Danchi Apartment Mosaic Tile
  const [danC, danCtx] = makeCanvas(256, 256);
  danCtx.fillStyle = '#c8d6d1';
  danCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 32) {
      const n = 196 + Math.floor(Math.random() * 18);
      danCtx.fillStyle = `rgb(${n - 6},${n + 4},${n + 2})`;
      danCtx.fillRect(x + 1, y + 1, 30, 14);
    }
  }
  const danchiTile = finalizeTexture(danC, 3, 2, aniso);

  // 24. Blue & White Cotton Futon Fabric (for airing over balcony railings)
  const [futC, futCtx] = makeCanvas(128, 128);
  futCtx.fillStyle = '#eff6ff';
  futCtx.fillRect(0, 0, 128, 128);
  futCtx.fillStyle = '#3b82f6';
  for (let x = 0; x < 128; x += 16) {
    futCtx.fillRect(x, 0, 8, 128);
  }
  futCtx.fillStyle = 'rgba(29, 78, 216, 0.25)';
  futCtx.fillRect(0, 58, 128, 12);
  const futonStripe = finalizeTexture(futC, 1, 1, aniso);

  // 25. Pedestrian Crosswalk Zebra Stripes
  const [cwC, cwCtx] = makeCanvas(256, 128);
  cwCtx.clearRect(0, 0, 256, 128);
  cwCtx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  for (let x = 14; x < 244; x += 42) {
    cwCtx.fillRect(x, 10, 24, 108);
  }
  const crosswalkStripe = finalizeTexture(cwC, 1, 1, aniso);
  crosswalkStripe.wrapS = THREE.ClampToEdgeWrapping;
  crosswalkStripe.wrapT = THREE.ClampToEdgeWrapping;

  // 26. White Japanese Speed Limit ("30") Pavement Stencil
  const [spC, spCtx] = makeCanvas(256, 256);
  spCtx.clearRect(0, 0, 256, 256);
  spCtx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  spCtx.lineWidth = 12;
  spCtx.beginPath();
  spCtx.arc(128, 128, 96, 0, Math.PI * 2);
  spCtx.stroke();
  spCtx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  spCtx.font = 'bold 94px sans-serif';
  spCtx.textAlign = 'center';
  spCtx.textBaseline = 'middle';
  spCtx.fillText('30', 128, 132);
  const roadSpeed30 = finalizeTexture(spC, 1, 1, aniso);
  roadSpeed30.wrapS = THREE.ClampToEdgeWrapping;
  roadSpeed30.wrapT = THREE.ClampToEdgeWrapping;

  // 27. Stainless Danchi Apartment Mailbox Bank
  const [mbC, mbCtx] = makeCanvas(256, 128);
  mbCtx.fillStyle = '#94a3b8';
  mbCtx.fillRect(0, 0, 256, 128);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const bx = 8 + c * 61;
      const by = 8 + r * 38;
      mbCtx.fillStyle = '#cbd5e1';
      mbCtx.fillRect(bx, by, 56, 33);
      mbCtx.fillStyle = '#1e293b';
      mbCtx.fillRect(bx + 8, by + 9, 40, 5);
      mbCtx.fillStyle = '#f8fafc';
      mbCtx.fillRect(bx + 12, by + 19, 20, 8);
    }
  }
  const mailboxBank = finalizeTexture(mbC, 1, 1, aniso);
  mailboxBank.wrapS = THREE.ClampToEdgeWrapping;
  mailboxBank.wrapT = THREE.ClampToEdgeWrapping;

  // 28. Japanese School Green Chalkboard with Chalk Diagrams & Wood Tray
  const [cbC, cbCtx] = makeCanvas(512, 192);
  cbCtx.fillStyle = '#8b5e3c';
  cbCtx.fillRect(0, 0, 512, 192);
  cbCtx.fillStyle = '#1b4736';
  cbCtx.fillRect(10, 10, 492, 166);
  // Subtle chalk dust smudge
  const cbGrad = cbCtx.createRadialGradient(250, 95, 20, 250, 95, 240);
  cbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  cbGrad.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  cbCtx.fillStyle = cbGrad;
  cbCtx.fillRect(10, 10, 492, 166);
  // Chalk formulas & horizontal divider
  cbCtx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  cbCtx.lineWidth = 2;
  cbCtx.beginPath();
  cbCtx.moveTo(40, 128);
  cbCtx.lineTo(180, 128);
  cbCtx.moveTo(60, 52);
  cbCtx.quadraticCurveTo(115, 118, 168, 48);
  cbCtx.stroke();
  cbCtx.fillStyle = 'rgba(248, 250, 252, 0.78)';
  cbCtx.font = 'bold 20px sans-serif';
  cbCtx.fillText('汐崎海岸大学  Coastal Studies', 210, 56);
  cbCtx.font = '16px monospace';
  cbCtx.fillText('y = a sin(kx - wt) + h', 215, 96);
  cbCtx.fillStyle = 'rgba(253, 224, 71, 0.85)';
  cbCtx.fillText('4/14  海風・文学論', 215, 134);
  // Chalk tray + white/yellow chalk sticks at bottom
  cbCtx.fillStyle = '#cbd5e1';
  cbCtx.fillRect(10, 174, 492, 10);
  cbCtx.fillStyle = '#ffffff';
  cbCtx.fillRect(36, 168, 22, 6);
  cbCtx.fillStyle = '#fde047';
  cbCtx.fillRect(66, 168, 18, 6);
  const classroomChalkboard = finalizeTexture(cbC, 1, 1, aniso);
  classroomChalkboard.wrapS = THREE.ClampToEdgeWrapping;
  classroomChalkboard.wrapT = THREE.ClampToEdgeWrapping;

  // 29. Pinned Cork Bulletin Board
  const [ckC, ckCtx] = makeCanvas(256, 256);
  ckCtx.fillStyle = '#9ca3af';
  ckCtx.fillRect(0, 0, 256, 256);
  ckCtx.fillStyle = '#c49a6c';
  ckCtx.fillRect(8, 8, 240, 240);
  for (let i = 0; i < 1600; i++) {
    const shade = 148 + Math.floor(Math.random() * 44);
    ckCtx.fillStyle = `rgb(${shade},${Math.floor(shade * 0.78)},${Math.floor(shade * 0.52)})`;
    ckCtx.fillRect(10 + Math.random() * 236, 10 + Math.random() * 236, 2, 2);
  }
  const flyers: [number, number, number, number, string][] = [
    [24, 26, 62, 82, '#fef9c3'],
    [98, 24, 58, 76, '#fce7f3'],
    [168, 30, 60, 84, '#e0f2fe'],
    [32, 132, 68, 86, '#dcfce7'],
    [118, 126, 64, 78, '#ffffff'],
    [188, 138, 46, 64, '#fef3c7'],
  ];
  for (const [fx, fy, fw, fh, col] of flyers) {
    ckCtx.fillStyle = 'rgba(0,0,0,0.16)';
    ckCtx.fillRect(fx + 3, fy + 3, fw, fh);
    ckCtx.fillStyle = col;
    ckCtx.fillRect(fx, fy, fw, fh);
    ckCtx.fillStyle = '#64748b';
    ckCtx.fillRect(fx + 8, fy + 16, fw - 16, 4);
    ckCtx.fillRect(fx + 8, fy + 26, fw - 22, 4);
    ckCtx.fillStyle = '#ef4444';
    ckCtx.beginPath();
    ckCtx.arc(fx + fw * 0.5, fy + 7, 3.5, 0, Math.PI * 2);
    ckCtx.fill();
  }
  const corkBoard = finalizeTexture(ckC, 1, 1, aniso);
  corkBoard.wrapS = THREE.ClampToEdgeWrapping;
  corkBoard.wrapT = THREE.ClampToEdgeWrapping;

  // 30. Student Classroom Cubby Lockers (Image 2 left/back wall!)
  const [lkC, lkCtx] = makeCanvas(512, 256);
  lkCtx.fillStyle = '#d4d0c5';
  lkCtx.fillRect(0, 0, 512, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      const lx = 8 + c * 62;
      const ly = 8 + r * 60;
      lkCtx.fillStyle = '#e5e0d5';
      lkCtx.fillRect(lx, ly, 56, 54);
      lkCtx.strokeStyle = '#9e998d';
      lkCtx.lineWidth = 2;
      lkCtx.strokeRect(lx, ly, 56, 54);
      // Keyhole/number plate
      lkCtx.fillStyle = '#334155';
      lkCtx.fillRect(lx + 40, ly + 8, 9, 12);
      lkCtx.fillStyle = '#64748b';
      lkCtx.fillRect(lx + 42, ly + 28, 5, 16);
    }
  }
  const studentLockers = finalizeTexture(lkC, 1, 1, aniso);

  // 31. Waterproof Sea-Green Japanese School Rooftop Terrace (Okujo Image 3!)
  const [rgC, rgCtx] = makeCanvas(256, 256);
  rgCtx.fillStyle = '#4c7f67';
  rgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const g = 115 + Math.floor(Math.random() * 24);
    rgCtx.fillStyle = `rgba(${g - 42},${g},${g - 22},0.35)`;
    rgCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  rgCtx.strokeStyle = 'rgba(34, 58, 46, 0.36)';
  rgCtx.lineWidth = 2;
  for (let k = 0; k < 256; k += 64) {
    rgCtx.beginPath();
    rgCtx.moveTo(k, 0);
    rgCtx.lineTo(k, 256);
    rgCtx.moveTo(0, k);
    rgCtx.lineTo(256, k);
    rgCtx.stroke();
  }
  const rooftopGreen = finalizeTexture(rgC, 8, 3, aniso);

  // 32. Galvanized Diamond Chain-Link Safety Fence (Transparent Mesh for Rooftop Terrace Image 3!)
  const [clC, clCtx] = makeCanvas(256, 256);
  clCtx.clearRect(0, 0, 256, 256);
  clCtx.strokeStyle = '#9aa8a4';
  clCtx.lineWidth = 3.2;
  const step = 28;
  for (let i = -256; i <= 512; i += step) {
    clCtx.beginPath();
    clCtx.moveTo(i, 0);
    clCtx.lineTo(i + 256, 256);
    clCtx.stroke();

    clCtx.beginPath();
    clCtx.moveTo(i, 0);
    clCtx.lineTo(i - 256, 256);
    clCtx.stroke();
  }
  // Horizontal steel tension wire bars
  clCtx.strokeStyle = '#6f7e7a';
  clCtx.lineWidth = 6;
  for (const hy of [14, 128, 242]) {
    clCtx.beginPath();
    clCtx.moveTo(0, hy);
    clCtx.lineTo(256, hy);
    clCtx.stroke();
  }
  const chainLinkFence = finalizeTexture(clC, 4, 1, aniso, false);

  // 33. Shiozaki Coastal University Grand Gate Banner Sign (1024x256)
  const [usC, usCtx] = makeCanvas(1024, 256);
  usCtx.fillStyle = '#0f2744';
  usCtx.fillRect(0, 0, 1024, 256);
  usCtx.strokeStyle = '#d4af37';
  usCtx.lineWidth = 10;
  usCtx.strokeRect(10, 10, 1004, 236);
  usCtx.fillStyle = '#d4af37';
  usCtx.beginPath();
  usCtx.arc(108, 128, 56, 0, Math.PI * 2);
  usCtx.fill();
  usCtx.fillStyle = '#0f2744';
  usCtx.font = 'bold 52px serif';
  usCtx.textAlign = 'center';
  usCtx.fillText('文', 108, 146);
  usCtx.fillStyle = '#ffffff';
  usCtx.font = 'bold 74px serif';
  usCtx.fillText('汐 崎 海 岸 大 学', 562, 114);
  usCtx.fillStyle = '#93c5fd';
  usCtx.font = 'bold 30px sans-serif';
  usCtx.fillText('SHIOZAKI COASTAL UNIVERSITY  •  MAIN CAMPUS', 562, 186);
  const uniSign = finalizeTexture(usC, 1, 1, aniso);
  uniSign.wrapS = THREE.ClampToEdgeWrapping;
  uniSign.wrapT = THREE.ClampToEdgeWrapping;

  // 33B. School Zone Road Stencil ("文 SCHOOL ZONE")
  const [szC, szCtx] = makeCanvas(256, 512);
  szCtx.clearRect(0, 0, 256, 512);
  szCtx.strokeStyle = '#facc15';
  szCtx.lineWidth = 14;
  szCtx.strokeRect(18, 28, 220, 456);
  szCtx.fillStyle = '#facc15';
  szCtx.font = 'bold 124px serif';
  szCtx.textAlign = 'center';
  szCtx.fillText('文', 128, 198);
  szCtx.font = 'bold 42px sans-serif';
  szCtx.fillText('SCHOOL', 128, 306);
  szCtx.fillText('ZONE', 128, 368);
  szCtx.font = 'bold 48px sans-serif';
  szCtx.fillText('学 校', 128, 444);
  const schoolZoneRoad = finalizeTexture(szC, 1, 1, aniso);
  schoolZoneRoad.wrapS = THREE.ClampToEdgeWrapping;
  schoolZoneRoad.wrapT = THREE.ClampToEdgeWrapping;

  // 34. Red Clay Athletic Running Track Lanes
  const [rtC, rtCtx] = makeCanvas(256, 256);
  rtCtx.fillStyle = '#a84b38';
  rtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const shade = 140 + Math.floor(Math.random() * 34);
    rtCtx.fillStyle = `rgba(${shade},${Math.floor(shade * 0.44)},${Math.floor(shade * 0.34)},0.3)`;
    rtCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  rtCtx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  for (let x = 24; x < 256; x += 52) {
    rtCtx.fillRect(x, 0, 5, 256);
  }
  const runningTrack = finalizeTexture(rtC, 4, 4, aniso);

  // 35. 7-Eleven Style Konbini Striped Fascia Signboard (Image 3)
  const [kbC, kbCtx] = makeCanvas(512, 128);
  kbCtx.fillStyle = '#ffffff';
  kbCtx.fillRect(0, 0, 512, 128);
  kbCtx.fillStyle = '#f97316';
  kbCtx.fillRect(0, 14, 512, 26);
  kbCtx.fillStyle = '#16a34a';
  kbCtx.fillRect(0, 48, 512, 32);
  kbCtx.fillStyle = '#dc2626';
  kbCtx.fillRect(0, 88, 512, 24);
  kbCtx.fillStyle = '#ffffff';
  kbCtx.fillRect(184, 6, 144, 116);
  kbCtx.strokeStyle = '#cbd5e1';
  kbCtx.lineWidth = 3;
  kbCtx.strokeRect(186, 8, 140, 112);
  kbCtx.fillStyle = '#ea580c';
  kbCtx.font = 'bold 68px sans-serif';
  kbCtx.textAlign = 'center';
  kbCtx.fillText('7', 256, 74);
  kbCtx.fillStyle = '#15803d';
  kbCtx.font = 'bold 20px sans-serif';
  kbCtx.fillText('ELEVEN', 256, 98);
  kbCtx.fillStyle = '#dc2626';
  kbCtx.font = 'bold 13px sans-serif';
  kbCtx.fillText('24時間営業 OPEN', 256, 114);
  const konbiniSign = finalizeTexture(kbC, 1, 1, aniso);
  konbiniSign.wrapS = THREE.ClampToEdgeWrapping;
  konbiniSign.wrapT = THREE.ClampToEdgeWrapping;

  // 36. Japanese Utility Pole Blue/Yellow Vertical Notice Sign (Image 1)
  const [pnC, pnCtx] = makeCanvas(128, 512);
  pnCtx.fillStyle = '#e2e8f0';
  pnCtx.fillRect(0, 0, 128, 512);
  pnCtx.fillStyle = '#1d4ed8';
  pnCtx.fillRect(8, 14, 112, 210);
  pnCtx.fillStyle = '#f8fafc';
  pnCtx.font = 'bold 24px sans-serif';
  pnCtx.textAlign = 'center';
  for (const [ch, idx] of [
    ['明', 0],
    ['治', 1],
    ['神', 2],
    ['宮', 3],
    ['外', 4],
    ['苑', 5],
  ] as const) {
    pnCtx.fillText(ch, 64, 52 + idx * 28);
  }
  pnCtx.fillStyle = '#fef08a';
  pnCtx.fillRect(8, 250, 112, 246);
  pnCtx.fillStyle = '#1e293b';
  pnCtx.font = 'bold 18px sans-serif';
  pnCtx.fillText('この先階段', 64, 295);
  pnCtx.fillText('車両通行止', 64, 332);
  pnCtx.fillStyle = '#dc2626';
  pnCtx.fillRect(22, 360, 84, 12);
  pnCtx.fillStyle = '#1e293b';
  pnCtx.font = '15px sans-serif';
  pnCtx.fillText('須賀町 8', 64, 415);
  const poleNotice = finalizeTexture(pnC, 1, 1, aniso);
  poleNotice.wrapS = THREE.ClampToEdgeWrapping;
  poleNotice.wrapT = THREE.ClampToEdgeWrapping;

  // 37. Carved Granite Shrine Pillar ("須賀神社", Image 1)
  const [spPC, spPCtx] = makeCanvas(128, 384);
  spPCtx.fillStyle = '#cbc3b4';
  spPCtx.fillRect(0, 0, 128, 384);
  spPCtx.strokeStyle = '#9b917f';
  spPCtx.lineWidth = 6;
  spPCtx.strokeRect(12, 16, 104, 352);
  spPCtx.fillStyle = '#b7ae9c';
  spPCtx.fillRect(24, 32, 80, 320);
  spPCtx.fillStyle = '#332e26';
  spPCtx.font = 'bold 54px serif';
  spPCtx.textAlign = 'center';
  for (const [ch, idx] of [
    ['須', 0],
    ['賀', 1],
    ['神', 2],
    ['社', 3],
  ] as const) {
    spPCtx.fillText(ch, 64, 102 + idx * 72);
  }
  const shrinePillar = finalizeTexture(spPC, 1, 1, aniso);
  shrinePillar.wrapS = THREE.ClampToEdgeWrapping;
  shrinePillar.wrapT = THREE.ClampToEdgeWrapping;

  // 38. Japanese Street Pole Speed Limit "30" + No Parking Sign Pair (Image 3)
  const [s30C, s30Ctx] = makeCanvas(128, 256);
  s30Ctx.clearRect(0, 0, 128, 256);
  // Top circle: 30 Speed Limit
  s30Ctx.fillStyle = '#ffffff';
  s30Ctx.beginPath();
  s30Ctx.arc(64, 62, 52, 0, Math.PI * 2);
  s30Ctx.fill();
  s30Ctx.strokeStyle = '#dc2626';
  s30Ctx.lineWidth = 12;
  s30Ctx.stroke();
  s30Ctx.fillStyle = '#1d4ed8';
  s30Ctx.font = 'bold 50px sans-serif';
  s30Ctx.textAlign = 'center';
  s30Ctx.textBaseline = 'middle';
  s30Ctx.fillText('30', 64, 64);
  // Bottom circle: No Parking
  s30Ctx.fillStyle = '#1d4ed8';
  s30Ctx.beginPath();
  s30Ctx.arc(64, 190, 50, 0, Math.PI * 2);
  s30Ctx.fill();
  s30Ctx.strokeStyle = '#dc2626';
  s30Ctx.lineWidth = 12;
  s30Ctx.stroke();
  s30Ctx.beginPath();
  s30Ctx.moveTo(30, 156);
  s30Ctx.lineTo(98, 224);
  s30Ctx.stroke();
  const speedSign30 = finalizeTexture(s30C, 1, 1, aniso);
  speedSign30.wrapS = THREE.ClampToEdgeWrapping;
  speedSign30.wrapT = THREE.ClampToEdgeWrapping;

  // 39. Vertical Kanji Shop Sign ("窯陶芸館", Image 2)
  const [ptC, ptCtx] = makeCanvas(128, 384);
  ptCtx.fillStyle = '#f1e7d6';
  ptCtx.fillRect(0, 0, 128, 384);
  ptCtx.strokeStyle = '#4a3728';
  ptCtx.lineWidth = 6;
  ptCtx.strokeRect(8, 8, 112, 368);
  ptCtx.fillStyle = '#1e293b';
  ptCtx.font = 'bold 52px serif';
  ptCtx.textAlign = 'center';
  for (const [ch, idx] of [
    ['窯', 0],
    ['陶', 1],
    ['芸', 2],
    ['館', 3],
  ] as const) {
    ptCtx.fillText(ch, 64, 96 + idx * 76);
  }
  const potterySign = finalizeTexture(ptC, 1, 1, aniso);
  potterySign.wrapS = THREE.ClampToEdgeWrapping;
  potterySign.wrapT = THREE.ClampToEdgeWrapping;

  // 40. Modern Skyscraper Reflective Glass Curtain Wall
  const [gcC, gcCtx] = makeCanvas(256, 256);
  const gcGrad = gcCtx.createLinearGradient(0, 0, 256, 256);
  gcGrad.addColorStop(0, '#36688a');
  gcGrad.addColorStop(0.5, '#5ca0c8');
  gcGrad.addColorStop(1, '#264b68');
  gcCtx.fillStyle = gcGrad;
  gcCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const gx = col * 64 + 4;
      const gy = row * 64 + 6;
      const lit = (row * 7 + col * 11) % 5 === 0;
      gcCtx.fillStyle = lit ? 'rgba(254, 240, 178, 0.72)' : 'rgba(186, 230, 253, 0.24)';
      gcCtx.fillRect(gx, gy, 56, 44);
      // Dark spandrel floor band
      gcCtx.fillStyle = '#1e293b';
      gcCtx.fillRect(col * 64, row * 64 + 52, 64, 12);
      // Vertical steel mullion
      gcCtx.fillStyle = '#334155';
      gcCtx.fillRect(col * 64, row * 64, 4, 64);
    }
  }
  const glassCurtainWall = finalizeTexture(gcC, 2, 3, aniso);

  // 41. Urban Corporate Office Modular Panel Cladding
  const [ocC, ocCtx] = makeCanvas(256, 256);
  ocCtx.fillStyle = '#d5dce3';
  ocCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    ocCtx.fillStyle = '#bcc6d1';
    ocCtx.fillRect(0, r * 64, 256, 3);
    for (let c = 0; c < 4; c++) {
      ocCtx.fillStyle = '#9aa6b5';
      ocCtx.fillRect(c * 64, r * 64, 2, 64);
      // Recessed office window pane
      ocCtx.fillStyle = '#294866';
      ocCtx.fillRect(c * 64 + 8, r * 64 + 14, 48, 34);
      ocCtx.fillStyle = (r + c * 3) % 4 === 0 ? 'rgba(255, 232, 168, 0.65)' : 'rgba(147, 197, 253, 0.28)';
      ocCtx.fillRect(c * 64 + 11, r * 64 + 17, 42, 26);
    }
  }
  const officeConcreteTile = finalizeTexture(ocC, 2, 2, aniso);

  // 42. Downtown Mall / Department Store Facade Sign ("SHIOZAKI SQUARE / 塩崎駅前ビル")
  const [cdbC, cdbCtx] = makeCanvas(512, 192);
  cdbCtx.fillStyle = '#0f172a';
  cdbCtx.fillRect(0, 0, 512, 192);
  cdbCtx.fillStyle = '#0284c7';
  cdbCtx.fillRect(10, 10, 492, 18);
  cdbCtx.fillStyle = '#f59e0b';
  cdbCtx.fillRect(10, 164, 492, 18);
  cdbCtx.fillStyle = '#f8fafc';
  cdbCtx.font = 'bold 46px sans-serif';
  cdbCtx.textAlign = 'center';
  cdbCtx.fillText('SHIOZAKI SQUARE', 256, 90);
  cdbCtx.fillStyle = '#93c5fd';
  cdbCtx.font = 'bold 28px sans-serif';
  cdbCtx.fillText('塩崎駅前百貨店 · CAFE · GALLERY', 256, 138);
  const cityBillboardA = finalizeTexture(cdbC, 1, 1, aniso);
  cityBillboardA.wrapS = THREE.ClampToEdgeWrapping;
  cityBillboardA.wrapT = THREE.ClampToEdgeWrapping;

  // 43. Vertical Downtown Japanese Commercial Sign ("カラオケ · 居酒屋 · 書店")
  const [cnC, cnCtx] = makeCanvas(128, 512);
  cnCtx.fillStyle = '#1e1b4b';
  cnCtx.fillRect(0, 0, 128, 512);
  cnCtx.strokeStyle = '#38bdf8';
  cnCtx.lineWidth = 8;
  cnCtx.strokeRect(8, 8, 112, 496);
  cnCtx.fillStyle = '#facc15';
  cnCtx.font = 'bold 46px sans-serif';
  cnCtx.textAlign = 'center';
  for (const [ch, idx] of [
    ['塩', 0],
    ['崎', 1],
    ['商', 2],
    ['店', 3],
    ['街', 4],
  ] as const) {
    cnCtx.fillText(ch, 64, 88 + idx * 88);
  }
  const cityNeonVertical = finalizeTexture(cnC, 1, 1, aniso);
  cityNeonVertical.wrapS = THREE.ClampToEdgeWrapping;
  cityNeonVertical.wrapT = THREE.ClampToEdgeWrapping;

  // 44. Rooftop Helipad Pad Texture
  const [hpC, hpCtx] = makeCanvas(256, 256);
  hpCtx.fillStyle = '#475569';
  hpCtx.fillRect(0, 0, 256, 256);
  hpCtx.strokeStyle = '#facc15';
  hpCtx.lineWidth = 14;
  hpCtx.beginPath();
  hpCtx.arc(128, 128, 96, 0, Math.PI * 2);
  hpCtx.stroke();
  hpCtx.fillStyle = '#f8fafc';
  hpCtx.fillRect(78, 66, 22, 124);
  hpCtx.fillRect(156, 66, 22, 124);
  hpCtx.fillRect(78, 117, 100, 22);
  const cityHelipad = finalizeTexture(hpC, 1, 1, aniso);
  cityHelipad.wrapS = THREE.ClampToEdgeWrapping;
  cityHelipad.wrapT = THREE.ClampToEdgeWrapping;

  // 45. Seamless Multi-Tone Realistic Grass & Meadow Turf Texture
  const [ggC, ggCtx] = makeCanvas(512, 512);
  ggCtx.fillStyle = '#c8d6bd';
  ggCtx.fillRect(0, 0, 512, 512);
  // Subtle organic earth & lush patches (wrapped across edges for seamless tiling)
  for (let i = 0; i < 160; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 18 + Math.random() * 44;
    const isLight = i % 3 === 0;
    const isEarth = i % 7 === 0;
    ggCtx.fillStyle = isEarth
      ? 'rgba(146, 134, 108, 0.22)'
      : isLight
        ? 'rgba(222, 238, 198, 0.28)'
        : 'rgba(138, 168, 118, 0.24)';
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        if (px + ox + rad < 0 || px + ox - rad > 512 || py + oy + rad < 0 || py + oy - rad > 512) continue;
        ggCtx.beginPath();
        ggCtx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ggCtx.fill();
      }
    }
  }
  // Thousands of fine grass blades & dry straw highlights
  for (let i = 0; i < 11000; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const len = 5 + Math.random() * 11;
    const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.9;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const tone = i % 9 === 0 ? 'rgba(232, 224, 175, 0.52)' : i % 3 === 0 ? 'rgba(116, 146, 94, 0.55)' : 'rgba(202, 224, 176, 0.48)';
    ggCtx.strokeStyle = tone;
    ggCtx.lineWidth = 1 + (i % 2) * 0.6;
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        if (bx + ox < -16 || bx + ox > 528 || by + oy < -16 || by + oy > 528) continue;
        ggCtx.beginPath();
        ggCtx.moveTo(bx + ox, by + oy);
        ggCtx.lineTo(bx + ox + dx, by + oy + dy);
        ggCtx.stroke();
      }
    }
  }
  const grassGround = finalizeTexture(ggC, 1, 1, aniso);

  // 46. Alpha-Cutout 3D Grass Blade Cluster Card (256x256)
  const [gtC, gtCtx] = makeCanvas(256, 256);
  gtCtx.clearRect(0, 0, 256, 256);
  const drawBladeCluster = (ctx: CanvasRenderingContext2D, withFlowers: boolean) => {
    const bladeCount = 86;
    for (let i = 0; i < bladeCount; i++) {
      const t = i / (bladeCount - 1);
      const baseX = 8 + t * 240 + Math.sin(i * 19.7) * 5.5;
      const height = 115 + ((i * 53) % 132);
      const lean = Math.sin(i * 4.3) * 44;
      const baseW = 4.6 + (i % 4) * 1.35;
      const grad = ctx.createLinearGradient(baseX, 256, baseX + lean, 256 - height);
      grad.addColorStop(0, '#183a19');
      grad.addColorStop(0.38, i % 3 === 0 ? '#326a29' : '#3d7930');
      grad.addColorStop(0.76, i % 4 === 0 ? '#6ca844' : '#579439');
      grad.addColorStop(1, i % 5 === 0 ? '#bad968' : '#8ec453');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX - baseW, 256);
      ctx.quadraticCurveTo(baseX + lean * 0.42 - baseW * 0.36, 256 - height * 0.56, baseX + lean, 256 - height);
      ctx.quadraticCurveTo(baseX + lean * 0.42 + baseW * 0.36, 256 - height * 0.56, baseX + baseW, 256);
      ctx.closePath();
      ctx.fill();
    }
    if (withFlowers) {
      const flowerColors = ['#fffbeb', '#fde047', '#f9a8d4', '#93c5fd', '#e9d5ff'];
      for (let f = 0; f < 14; f++) {
        const fx = 22 + f * 16.2 + Math.sin(f * 3.7) * 7;
        const fy = 46 + ((f * 43) % 102);
        const fCol = flowerColors[f % flowerColors.length];
        ctx.fillStyle = fCol;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 5.8, fy + Math.sin(pa) * 5.8, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  drawBladeCluster(gtCtx, false);
  const grassTuft = finalizeTexture(gtC, 1, 1, aniso);
  grassTuft.wrapS = THREE.ClampToEdgeWrapping;
  grassTuft.wrapT = THREE.ClampToEdgeWrapping;

  // 47. Alpha-Cutout Wildflower & Clover Grass Tuft Card (256x256)
  const [ftC, ftCtx] = makeCanvas(256, 256);
  ftCtx.clearRect(0, 0, 256, 256);
  drawBladeCluster(ftCtx, true);
  const flowerTuft = finalizeTexture(ftC, 1, 1, aniso);
  flowerTuft.wrapS = THREE.ClampToEdgeWrapping;
  flowerTuft.wrapT = THREE.ClampToEdgeWrapping;

  // 48. Grand Central Station Facade Marquee Sign (1024x256)
  const [ssC, ssCtx] = makeCanvas(1024, 256);
  ssCtx.fillStyle = '#0f2238';
  ssCtx.fillRect(0, 0, 1024, 256);
  ssCtx.strokeStyle = '#d4af37';
  ssCtx.lineWidth = 8;
  ssCtx.strokeRect(10, 10, 1004, 236);
  ssCtx.fillStyle = '#14b8a6';
  ssCtx.fillRect(28, 34, 18, 188);
  ssCtx.fillRect(978, 34, 18, 188);
  ssCtx.fillStyle = '#f8fafc';
  ssCtx.textAlign = 'center';
  ssCtx.font = 'bold 68px sans-serif';
  ssCtx.fillText('新塩崎駅   SHIOZAKI GRAND CENTRAL', 512, 118);
  ssCtx.fillStyle = '#7dd3fc';
  ssCtx.font = 'bold 28px monospace';
  ssCtx.fillText('RAIL TRACKS 1–4   •   COASTAL MONORAIL LOOP   •   DOWNTOWN & HARBOR', 512, 188);
  const stationSign = finalizeTexture(ssC, 1, 1, aniso);
  stationSign.wrapS = THREE.ClampToEdgeWrapping;
  stationSign.wrapT = THREE.ClampToEdgeWrapping;

  // 49. Live Station LED Departure Matrix Board (1024x512)
  const [dbC, dbCtx] = makeCanvas(1024, 512);
  dbCtx.fillStyle = '#090e17';
  dbCtx.fillRect(0, 0, 1024, 512);
  dbCtx.strokeStyle = '#334155';
  dbCtx.lineWidth = 10;
  dbCtx.strokeRect(8, 8, 1008, 496);
  dbCtx.fillStyle = '#1e293b';
  dbCtx.fillRect(20, 20, 984, 72);
  dbCtx.fillStyle = '#38bdf8';
  dbCtx.font = 'bold 34px monospace';
  dbCtx.textAlign = 'left';
  dbCtx.fillText('DEPARTURES / 発車案内  —  SHIOZAKI CENTRAL', 44, 68);

  const depRows: Array<[string, string, string, string, string]> = [
    ['TRK 1', 'SHINKANSEN', '12:04', 'BAYSIDE EXPRESS (EAST)', '#4ade80'],
    ['TRK 2', 'RAPID', '12:07', 'SHIOZAKI HARBOR & WEST', '#facc15'],
    ['TRK 3', 'LOCAL', 'AT PLT', 'COASTAL COMMUTER STOP', '#fb923c'],
    ['TRK 4', 'LIMITED EXP', '12:12', 'ENOMURA OCEAN LINE', '#38bdf8'],
    ['MONO A', 'LOOP CW', 'ON TIME', 'UNIVERSITY -> HARBOR PIER', '#2dd4bf'],
    ['MONO B', 'LOOP CCW', 'ON TIME', 'HARBOR PIER -> UNIVERSITY', '#a78bfa'],
  ];
  depRows.forEach(([trk, cls, tm, dest, col], idx) => {
    const ry = 132 + idx * 60;
    dbCtx.fillStyle = '#111827';
    dbCtx.fillRect(26, ry - 36, 972, 48);
    dbCtx.fillStyle = col;
    dbCtx.font = 'bold 26px monospace';
    dbCtx.fillText(trk, 44, ry);
    dbCtx.fillStyle = '#e2e8f0';
    dbCtx.fillText(cls, 165, ry);
    dbCtx.fillStyle = '#fbbf24';
    dbCtx.fillText(tm, 365, ry);
    dbCtx.fillStyle = '#f8fafc';
    dbCtx.fillText(dest, 505, ry);
  });
  const departureBoard = finalizeTexture(dbC, 1, 1, aniso);
  departureBoard.wrapS = THREE.ClampToEdgeWrapping;
  departureBoard.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphalt,
    alleyStone,
    concreteWall,
    stoneWall,
    roofTileBlue,
    roofTileTeal,
    roofTileCharcoal,
    roofTileTerracotta,
    stuccoWarm,
    clapboardBlue,
    woodSlat,
    windowDay,
    windowGlow,
    woodPlank,
    roadMarkingDiamond,
    roadMarkingStop,
    manholeCover,
    miharashiSign,
    tactileYellow,
    ramenNoren,
    ramenLantern,
    vendingMachine,
    tatamiMat,
    shojiScreen,
    interiorArt,
    limestoneCliff,
    yakisugiWood,
    koshiLattice,
    danchiTile,
    futonStripe,
    crosswalkStripe,
    roadSpeed30,
    mailboxBank,
    classroomChalkboard,
    corkBoard,
    studentLockers,
    rooftopGreen,
    chainLinkFence,
    uniSign,
    runningTrack,
    konbiniSign,
    poleNotice,
    shrinePillar,
    speedSign30,
    potterySign,
    glassCurtainWall,
    officeConcreteTile,
    cityBillboardA,
    cityNeonVertical,
    cityHelipad,
    grassGround,
    grassTuft,
    flowerTuft,
    stationSign,
    departureBoard,
    schoolZoneRoad,
    dispose: () => {
      asphalt.dispose();
      alleyStone.dispose();
      concreteWall.dispose();
      stoneWall.dispose();
      roofTileBlue.dispose();
      roofTileTeal.dispose();
      roofTileCharcoal.dispose();
      roofTileTerracotta.dispose();
      stuccoWarm.dispose();
      clapboardBlue.dispose();
      woodSlat.dispose();
      windowDay.dispose();
      windowGlow.dispose();
      woodPlank.dispose();
      roadMarkingDiamond.dispose();
      roadMarkingStop.dispose();
      manholeCover.dispose();
      miharashiSign.dispose();
      tactileYellow.dispose();
      ramenNoren.dispose();
      ramenLantern.dispose();
      vendingMachine.dispose();
      tatamiMat.dispose();
      shojiScreen.dispose();
      interiorArt.dispose();
      limestoneCliff.dispose();
      yakisugiWood.dispose();
      koshiLattice.dispose();
      danchiTile.dispose();
      futonStripe.dispose();
      crosswalkStripe.dispose();
      roadSpeed30.dispose();
      mailboxBank.dispose();
      classroomChalkboard.dispose();
      corkBoard.dispose();
      studentLockers.dispose();
      rooftopGreen.dispose();
      chainLinkFence.dispose();
      uniSign.dispose();
      runningTrack.dispose();
      konbiniSign.dispose();
      poleNotice.dispose();
      shrinePillar.dispose();
      speedSign30.dispose();
      potterySign.dispose();
      glassCurtainWall.dispose();
      officeConcreteTile.dispose();
      cityBillboardA.dispose();
      cityNeonVertical.dispose();
      cityHelipad.dispose();
      grassGround.dispose();
      grassTuft.dispose();
      flowerTuft.dispose();
      stationSign.dispose();
      departureBoard.dispose();
      schoolZoneRoad.dispose();
    },
  };
}

// Procedural Anime Sky Dome Texture with towering sunlit summer cumulus clouds (or starlit coastal night)
export function createSkyTexture(atmo: AtmosphereConfig): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);

  // Sky vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, atmo.skyTop);
  grad.addColorStop(0.32, atmo.skyMid);
  grad.addColorStop(0.51, atmo.skyHorizon);
  grad.addColorStop(1.0, atmo.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (atmo.id === 'night') {
    // Crisp starfield across upper night sky hemisphere
    for (let i = 0; i < 650; i++) {
      const sx = ((Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1 + 1) % 1;
      const sy = ((Math.sin(i * 269.5 + 183.3) * 19191.2317) % 1 + 1) % 1;
      const px = sx * 1024;
      const py = sy * 230;
      const fade = Math.max(0, 1 - py / 235);
      const r = i % 19 === 0 ? 1.8 : i % 5 === 0 ? 1.2 : 0.75;
      const alpha = (0.35 + (i % 7) * 0.09) * fade;
      ctx.fillStyle = i % 11 === 0 ? `rgba(186, 224, 255, ${alpha})` : `rgba(248, 250, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soft moon disc & cool silver halo
    const moonX = 720;
    const moonY = 118;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 130);
    moonGlow.addColorStop(0, 'rgba(225, 240, 255, 0.92)');
    moonGlow.addColorStop(0.22, 'rgba(148, 188, 245, 0.32)');
    moonGlow.addColorStop(1, 'rgba(30, 58, 108, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = '#eef6ff';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 11, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark midnight coastal clouds along horizon
    for (let i = 0; i < 14; i++) {
      const cx = (i / 14) * 1024 + Math.sin(i * 3.9) * 24;
      const baseY = 252;
      for (let p = 0; p < 6; p++) {
        const px = cx + (p - 3) * 24;
        const tower = Math.sin((p / 5) * Math.PI);
        const py = baseY - tower * 24;
        const r = 18 + tower * 22;
        ctx.fillStyle = 'rgba(18, 32, 58, 0.55)';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // Sun halo for sunset or bright summer day
  const sunX = atmo.id === 'sunset' ? 760 : atmo.id === 'noon' ? 740 : 320;
  const sunY = atmo.id === 'sunset' ? 235 : 130;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 180);
  if (atmo.id === 'sunset') {
    sunGrad.addColorStop(0, 'rgba(255, 248, 210, 0.98)');
    sunGrad.addColorStop(0.25, 'rgba(255, 198, 108, 0.55)');
    sunGrad.addColorStop(1, 'rgba(255, 170, 90, 0)');
  } else {
    sunGrad.addColorStop(0, 'rgba(255, 255, 242, 0.92)');
    sunGrad.addColorStop(0.3, 'rgba(255, 248, 225, 0.35)');
    sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Towering sunlit cumulus clouds along the horizon band (y ≈ 160..255)
  const cloudCount = atmo.id === 'morning' ? 22 : 18;
  const cloudTint =
    atmo.id === 'sunset'
      ? 'rgba(255, 226, 196, 0.76)'
      : atmo.id === 'morning'
        ? 'rgba(244, 249, 255, 0.65)'
        : 'rgba(255, 255, 255, 0.96)';
  const cloudShadow =
    atmo.id === 'sunset'
      ? 'rgba(182, 134, 146, 0.45)'
      : atmo.id === 'morning'
        ? 'rgba(180, 200, 224, 0.38)'
        : 'rgba(148, 192, 240, 0.55)';

  for (let i = 0; i < cloudCount; i++) {
    const cx = (i / cloudCount) * 1024 + Math.sin(i * 4.7) * 20;
    const baseY = 252;
    const isHeroTower = i % 3 === 1;
    const puffs = isHeroTower ? 11 : 6 + (i % 4);
    for (let p = 0; p < puffs; p++) {
      const px = cx + (p - puffs / 2) * (isHeroTower ? 19 : 22);
      const tower = Math.sin((p / Math.max(1, puffs - 1)) * Math.PI);
      const heightBoost = isHeroTower ? 68 + (i % 2) * 28 : 26 + (i % 3) * 18;
      const py = baseY - tower * heightBoost;
      const r = (isHeroTower ? 22 : 16) + tower * (isHeroTower ? 30 : 22);

      // Soft lower shadow puff
      ctx.fillStyle = cloudShadow;
      ctx.beginPath();
      ctx.arc(px, py + 8, r, 0, Math.PI * 2);
      ctx.fill();

      // Crisp sunlit cloud puff
      ctx.fillStyle = cloudTint;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
