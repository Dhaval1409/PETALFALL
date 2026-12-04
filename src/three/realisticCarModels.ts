import * as THREE from 'three';
import { CAR_SKINS, type CarSkinId, type MustangSkinId } from '../types/arena';

export type TrackGeoFn = <T extends THREE.BufferGeometry>(g: T) => T;
export type TrackMatFn = <T extends THREE.Material>(m: T) => T;
export type TrackTexFn = <T extends THREE.Texture>(t: T) => T;

export interface RealisticCarRig {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  boostFlames: THREE.Mesh[];
  groundGlow: THREE.Mesh;
  tailLightMat: THREE.MeshStandardMaterial;
  applySkin?: (skinId: MustangSkinId) => void;
}

interface ExtrudeCarOptions {
  width: number;
  bevelThickness: number;
  bevelSize: number;
  bevelSegments?: number;
  zMin: number;
  zMax: number;
  yMin: number;
  yMax: number;
  /** Optional tumblehome taper factor at top of Y (e.g. 0.24 narrows top by 24%) */
  topTaper?: number;
  /** Optional nose/tail plan-view rounding taper */
  endTaper?: number;
  /** Optional rear-quarter muscular hip bulge (for Muscle GT / Mustang) */
  rearHipBulge?: number;
}

/**
 * Extrudes a 2D automotive side profile (drawn in Z = horizontal, Y = vertical) across X = width,
 * applies smooth curved automotive tumblehome + nose rounding + rear hip swell,
 * and generates exact normalized planar UVs:
 *   - materialIndex 0 (left/right side caps): U = rear..front (Z), V = bottom..top (Y)
 *   - materialIndex 1 (top/hood/roof/trunk/nose/tail wrap): U = left..right (X), V = rear..front (Z)
 */
function createSculptedCarExtrusion(
  shape: THREE.Shape,
  opts: ExtrudeCarOptions,
  trackGeo: TrackGeoFn,
): THREE.ExtrudeGeometry {
  const geo = trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth: opts.width,
      bevelEnabled: true,
      bevelThickness: opts.bevelThickness,
      bevelSize: opts.bevelSize,
      bevelSegments: opts.bevelSegments ?? 5,
      curveSegments: 22,
    }),
  );

  // Center extrusion depth around 0, then rotate -90 deg around Y so:
  //   X = width (-W/2 .. +W/2), Y = height, Z = length (-rear .. +front)
  geo.translate(0, 0, -opts.width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  const halfW = opts.width / 2 + opts.bevelThickness;
  const zSpan = Math.max(0.001, opts.zMax - opts.zMin);
  const ySpan = Math.max(0.001, opts.yMax - opts.yMin);

  // Sculpt smooth automotive curvature (tumblehome, rounded bumper corners, muscular rear hips)
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const yNorm = THREE.MathUtils.clamp((y - opts.yMin) / ySpan, 0, 1);

    // 1. Tumblehome (taper upper body/cabin gracefully inward like a real coupe)
    if (opts.topTaper && yNorm > 0) {
      const curve = Math.pow(yNorm, 1.35);
      x *= 1 - opts.topTaper * curve;
    }

    // 2. Plan-view nose & tail bumper corner rounding
    if (opts.endTaper) {
      const frontDist = Math.max(0, (z - (opts.zMax - 0.52)) / 0.52);
      const rearDist = Math.max(0, (opts.zMin + 0.44 - z) / 0.44);
      const endCurve = Math.max(frontDist * frontDist, rearDist * rearDist);
      x *= 1 - opts.endTaper * endCurve;
    }

    // 3. Muscular rear fender hip swell (behind the door over the rear wheel arch)
    if (opts.rearHipBulge && z < -0.35 && z > -2.05) {
      const hipPhase = Math.sin(((z - -2.05) / 1.7) * Math.PI);
      const beltFactor = Math.sin(THREE.MathUtils.clamp(yNorm, 0, 1) * Math.PI);
      x *= 1 + opts.rearHipBulge * hipPhase * beltFactor;
    }

    pos.setX(i, x);
  }
  pos.needsUpdate = true;

  // Compute clean planar UVs per material group so top stripes & side vinyls wrap seamlessly
  const uv = geo.attributes.uv;
  const xMin = -halfW;
  const xSpan = Math.max(0.001, halfW * 2);

  for (const grp of geo.groups) {
    const end = grp.start + grp.count;
    for (let i = grp.start; i < end; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (grp.materialIndex === 0) {
        // Left & Right side panels: u = 0 (rear) -> 1 (front), v = 0 (bottom) -> 1 (top)
        const u = THREE.MathUtils.clamp((z - opts.zMin) / zSpan, 0, 1);
        const v = THREE.MathUtils.clamp((y - opts.yMin) / ySpan, 0, 1);
        uv.setXY(i, u, v);
      } else {
        // Top / Hood / Roof / Trunk / Front Nose / Rear Deck: u = left..right, v = rear..front
        const u = THREE.MathUtils.clamp((x - xMin) / xSpan, 0, 1);
        const v = THREE.MathUtils.clamp((z - opts.zMin) / zSpan, 0, 1);
        uv.setXY(i, u, v);
      }
    }
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createRadialGlowTexture(hexColor: string, trackTex: TrackTexFn): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, hexColor);
  grad.addColorStop(0.45, `${hexColor}88`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTireSidewallLetteringTexture(trackTex: TrackTexFn): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;

  // White racing tire sidewall lettering arcs ("SRT" & "P ZERO" like Photo 3!)
  const drawArcText = (text: string, startAngle: number, step: number, color: string) => {
    ctx.fillStyle = color;
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) {
      const a = startAngle + i * step;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -206);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
  };

  drawArcText('SRT  PERFORMANCE', -0.78, 0.105, '#f8fafc');
  drawArcText('P ZERO  RACING', Math.PI - 0.68, 0.105, '#f8fafc');

  // Twin crimson-red accent hash slashes on opposite sides (matching Photo 3!)
  for (const ang of [Math.PI / 2 - 0.14, Math.PI / 2 + 0.08, -Math.PI / 2 - 0.14, -Math.PI / 2 + 0.08]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-5, -222, 10, 28);
    ctx.restore();
  }
  ctx.restore();

  const tex = trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBadgeTexture(
  text: string,
  bgHex: string,
  fgHex: string,
  accentHex: string | null,
  trackTex: TrackTexFn,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  if (bgHex !== 'transparent') {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 96);
  } else {
    ctx.clearRect(0, 0, 256, 96);
  }
  if (accentHex) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 84);
  }
  ctx.fillStyle = fgHex;
  ctx.font = 'italic 900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 52);

  const tex = trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createMoparWindshieldBannerTexture(trackTex: TrackTexFn): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 512);
  ctx.save();
  ctx.translate(64, 256);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 66px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MOPAR', 0, 0);
  ctx.restore();
  const tex = trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-resolution 1024x1024 photo-accurate livery CanvasTextures
 * with realistic automotive panel seams, shut lines, decals, and clearcoat shading.
 */
function createRealisticCarTexture(
  skinId: Exclude<CarSkinId, 'apex_crimson'>,
  variant: 'top' | 'side',
  trackTex: TrackTexFn,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  if (skinId === 'skyline_ff_silver_blue') {
    // -------------------------------------------------------------------------
    // NISSAN SKYLINE R34 GT-R — F&F LIQUID METALLIC SILVER & COBALT BLUE
    // -------------------------------------------------------------------------
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(0.35, '#cfd8e3');
    grad.addColorStop(0.7, '#bcc7d6');
    grad.addColorStop(1, '#9eaab9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle metallic flake sheen gradient across width
    const sheen = ctx.createLinearGradient(0, 0, 1024, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.25, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    sheen.addColorStop(0.75, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 1024, 1024);

    if (variant === 'top') {
      // Exact Photo 4: Twin bold Cobalt Blue racing stripes on FRONT BUMPER & HOOD ONLY
      // (y=0 is front bumper tip, y=425 is windshield base; roof & trunk stay pure metallic silver!)
      ctx.fillStyle = '#0d5ce6';
      ctx.fillRect(344, 0, 124, 412);
      ctx.fillRect(556, 0, 124, 412);
      // Connecting center crossbar accent on lower bumper chin
      ctx.fillRect(344, 0, 336, 52);

      // Subtle bright metallic highlight edges along the blue stripes
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(338, 0, 6, 412);
      ctx.fillRect(680, 0, 6, 412);

      // Crisp dark automotive hood shut-line & fender seam lines
      ctx.strokeStyle = 'rgba(15,23,42,0.42)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(148, 86);
      ctx.lineTo(132, 412);
      ctx.moveTo(876, 86);
      ctx.lineTo(892, 412);
      ctx.moveTo(132, 412);
      ctx.lineTo(892, 412);
      ctx.stroke();

      // Subtle silver/blue sponsor text stack on left front hood corner (like Photo 4!)
      ctx.fillStyle = 'rgba(30,64,175,0.65)';
      ctx.font = 'italic 800 18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ['TOYO TIRES', 'SPARCO', 'HKS', 'NOS', 'GREDDY'].forEach((label, idx) => {
        ctx.fillText(label, 165, 130 + idx * 36);
      });

      // Trunk shut-line
      ctx.strokeStyle = 'rgba(15,23,42,0.38)';
      ctx.lineWidth = 4;
      ctx.strokeRect(182, 790, 660, 210);
    } else {
      // SIDE FLANK (x=0 is REAR bumper, x=1024 is FRONT bumper; y=0 top, y=1024 bottom sill)
      // Iconic F&F Cobalt Blue lower rocker + stepped diagonal racing bars sweeping up rear quarter!
      ctx.fillStyle = '#0d5ce6';
      // Solid lower side-skirt band
      ctx.fillRect(0, 810, 1024, 214);

      // Sweeping diagonal main blue flash along rear quarter & door
      ctx.beginPath();
      ctx.moveTo(0, 410);
      ctx.lineTo(440, 690);
      ctx.lineTo(720, 810);
      ctx.lineTo(0, 810);
      ctx.closePath();
      ctx.fill();

      // Iconic stepped diagonal silver/blue vertical-slant cut bars along skirt & rear fender
      ctx.fillStyle = '#cfd8e3';
      for (let i = 0; i < 14; i++) {
        const bx = 65 + i * 52;
        ctx.beginPath();
        ctx.moveTo(bx, 1024);
        ctx.lineTo(bx + 16, 1024);
        ctx.lineTo(bx - 42, 650 + i * 16);
        ctx.lineTo(bx - 58, 650 + i * 16);
        ctx.closePath();
        ctx.fill();
      }

      // Upper stepped cobalt-blue diagonal racing spikes on rear quarter & door (exact Photo 4 look!)
      ctx.fillStyle = '#0d5ce6';
      for (let i = 0; i < 6; i++) {
        const sx = 80 + i * 74;
        const topY = 390 + i * 54;
        ctx.beginPath();
        ctx.moveTo(sx, topY);
        ctx.lineTo(sx + 42, topY + 26);
        ctx.lineTo(sx + 108, 795);
        ctx.lineTo(sx + 66, 795);
        ctx.closePath();
        ctx.fill();
      }

      // Front C-West bumper diagonal blue corner bars (x=885..1024)
      for (let i = 0; i < 4; i++) {
        const fx = 915 + i * 26;
        ctx.beginPath();
        ctx.moveTo(fx, 1024);
        ctx.lineTo(fx + 14, 1024);
        ctx.lineTo(fx - 26, 770);
        ctx.lineTo(fx - 40, 770);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp "NX" & "K&N" sponsor badges on front bumper side (just like Photo 4!)
      ctx.fillStyle = '#0d5ce6';
      ctx.font = 'italic 900 32px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NX', 935, 682);
      ctx.strokeStyle = '#0d5ce6';
      ctx.lineWidth = 3;
      ctx.strokeRect(904, 654, 62, 36);
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText('K&N', 944, 724);

      // Door shut-lines, beltline crease highlight & flush door handle
      ctx.strokeStyle = 'rgba(15,23,42,0.48)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(375, 290);
      ctx.lineTo(375, 815);
      ctx.moveTo(682, 290);
      ctx.lineTo(682, 815);
      ctx.stroke();

      // Subtle upper fender crease reflection
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(40, 325, 940, 12);

      // Recessed silver door handle
      ctx.fillStyle = '#64748b';
      ctx.fillRect(410, 415, 58, 20);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(414, 419, 50, 11);

      // Tiny amber side repeater on front fender
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(745, 540, 28, 12);
    }
  } else if (skinId === 'muscle_bumblebee_yellow') {
    // -------------------------------------------------------------------------
    // MUSTANG / CAMARO BUMBLEBEE RALLY YELLOW (Exact Photo 2)
    // -------------------------------------------------------------------------
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#fac238');
    grad.addColorStop(0.45, '#f2ad1b');
    grad.addColorStop(1, '#d98f0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    if (variant === 'top') {
      // Exact Photo 2: Twin wide matte-black tapering hood stripes with thin outer pinstripes
      // Starting just behind nose mail-slot (y=92) and ending cleanly at windshield (y=415)!
      ctx.fillStyle = '#181b22';
      // Left wide stripe
      ctx.beginPath();
      ctx.moveTo(318, 96);
      ctx.lineTo(480, 96);
      ctx.lineTo(486, 412);
      ctx.lineTo(272, 412);
      ctx.closePath();
      ctx.fill();
      // Right wide stripe
      ctx.beginPath();
      ctx.moveTo(544, 96);
      ctx.lineTo(706, 96);
      ctx.lineTo(752, 412);
      ctx.lineTo(538, 412);
      ctx.closePath();
      ctx.fill();
      // Crisp thin outer black pinstripes
      ctx.strokeStyle = '#181b22';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(304, 96);
      ctx.lineTo(256, 412);
      ctx.moveTo(720, 96);
      ctx.lineTo(768, 412);
      ctx.stroke();

      // Hood & trunk panel shut lines
      ctx.strokeStyle = 'rgba(20,16,8,0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(150, 88);
      ctx.lineTo(138, 415);
      ctx.moveTo(874, 88);
      ctx.lineTo(886, 415);
      ctx.stroke();
      ctx.strokeRect(190, 800, 644, 195);
    } else {
      // Clean gleaming Rally Yellow flanks with sharp muscular hip crease & matte-black lower rocker
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, 905, 1024, 119);

      // Sharp muscular body-line specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(30, 315, 960, 14);
      ctx.fillStyle = 'rgba(120,65,0,0.18)';
      ctx.fillRect(30, 331, 960, 10);

      // Rear fender gill vents (iconic Camaro/Mustang muscular side detail!)
      ctx.fillStyle = 'rgba(20,16,8,0.48)';
      for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(295 + g * 24, 620);
        ctx.lineTo(308 + g * 24, 620);
        ctx.lineTo(294 + g * 24, 710);
        ctx.lineTo(281 + g * 24, 710);
        ctx.closePath();
        ctx.fill();
      }

      // Door shut-lines & yellow door handle
      ctx.strokeStyle = 'rgba(20,16,8,0.42)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(355, 290);
      ctx.lineTo(355, 895);
      ctx.moveTo(672, 290);
      ctx.lineTo(672, 895);
      ctx.stroke();
      ctx.fillStyle = '#d98f0e';
      ctx.fillRect(395, 420, 62, 20);
      ctx.fillStyle = '#fbc638';
      ctx.fillRect(399, 424, 54, 12);

      // Amber front bumper side marker
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(885, 675, 48, 16);
    }
  } else if (skinId === 'muscle_srt_white_red') {
    // -------------------------------------------------------------------------
    // MUSTANG / CHALLENGER WHITE CARBON RED SRT (Exact Photo 3)
    // -------------------------------------------------------------------------
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.55, '#e9eff6');
    grad.addColorStop(1, '#cfd8e3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    if (variant === 'top') {
      // Exact Photo 3: Continuous wide matte-black center racing band + vivid crimson center stripe!
      ctx.fillStyle = '#11141b';
      ctx.fillRect(318, 0, 388, 1024);
      // Crimson-red center racing stripe
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(482, 0, 60, 1024);
      // Crisp thin outer black pinstripes separated by narrow pearl-white gap
      ctx.fillStyle = '#11141b';
      ctx.fillRect(292, 0, 14, 1024);
      ctx.fillRect(718, 0, 14, 1024);

      // Hood & trunk panel seams
      ctx.strokeStyle = 'rgba(15,23,42,0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(148, 86);
      ctx.lineTo(136, 415);
      ctx.moveTo(876, 86);
      ctx.lineTo(888, 415);
      ctx.stroke();
    } else {
      // Exact Photo 3: Pearl White flanks + matte-black & crimson-red lower SRT rocker stripe!
      ctx.fillStyle = '#11141b';
      ctx.fillRect(0, 815, 1024, 62);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 877, 1024, 14);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(0, 891, 1024, 34);
      ctx.fillStyle = '#0f1218';
      ctx.fillRect(0, 925, 1024, 99);

      // Sharp shoulder highlight
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(25, 310, 974, 12);

      // Crisp door shut-lines & handle
      ctx.strokeStyle = 'rgba(15,23,42,0.38)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(355, 290);
      ctx.lineTo(355, 815);
      ctx.moveTo(672, 290);
      ctx.lineTo(672, 815);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(395, 420, 62, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(399, 424, 54, 12);

      // Red & black "392 HEMI / SRT" front fender badge (exact Photo 3 placement!)
      ctx.fillStyle = '#11141b';
      ctx.fillRect(692, 545, 78, 30);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(696, 549, 70, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('392 SRT', 731, 566);

      // Crimson red front side marker
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(888, 680, 48, 14);
    }
  } else {
    // -------------------------------------------------------------------------
    // MUSTANG / CHALLENGER ACID-LIME TOXIC SRT (Exact Photo 1)
    // -------------------------------------------------------------------------
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#d4ff00');
    grad.addColorStop(0.5, '#bdf200');
    grad.addColorStop(1, '#98cc00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Deterministic sharp-edged camo-splatter polygon drawer (matches Photo 1 torn look!)
    const drawTearPolygon = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      rot: number,
      color: string,
      seed: number,
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.beginPath();
      const pts = 9;
      for (let p = 0; p < pts; p++) {
        const ang = (p / pts) * Math.PI * 2;
        const jitter = 0.52 + (((seed * (p + 3) * 37) % 100) / 100) * 0.85;
        const px = Math.cos(ang) * rx * jitter;
        const py = Math.sin(ang) * ry * jitter;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    if (variant === 'top') {
      // Exact Photo 1: Distressed black + dark-forest-olive camo racing band down center
      ctx.fillStyle = '#204208';
      ctx.fillRect(365, 0, 294, 1024);
      ctx.fillStyle = '#0d1208';
      ctx.fillRect(398, 0, 228, 1024);

      // Jagged acid-lime tear rips cutting lengthwise through the center stripe
      for (let i = 0; i < 34; i++) {
        const y = i * 31;
        const offset = ((i * 67) % 110) - 55;
        drawTearPolygon(512 + offset, y, 42, 22, (i % 5) * 0.22, '#c5ff00', i + 11);
        drawTearPolygon(360 + ((i * 29) % 45), y + 12, 54, 18, 0.12, '#0b1007', i + 41);
        drawTearPolygon(664 - ((i * 31) % 45), y + 6, 54, 18, -0.14, '#214509', i + 73);
      }

      // Dark outer roof side strips (exact Photo 1 roof black/lime twin-stripe look!)
      ctx.fillStyle = '#0d1208';
      ctx.fillRect(140, 440, 160, 340);
      ctx.fillRect(724, 440, 160, 340);

      // Hood & trunk panel seams
      ctx.strokeStyle = 'rgba(10,16,4,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(148, 86);
      ctx.lineTo(136, 415);
      ctx.moveTo(876, 86);
      ctx.lineTo(888, 415);
      ctx.stroke();
    } else {
      // Exact Photo 1: Massive aggressive torn black & dark-olive camo claw-splatter
      // heavy across rear quarter (x=0..460), sweeping forward across door (x=460..780) into wheel arch!
      ctx.fillStyle = '#0c1108';
      ctx.fillRect(0, 885, 1024, 139);

      // Large rear quarter dark camo core
      drawTearPolygon(185, 580, 210, 230, -0.18, '#0b1007', 5);
      drawTearPolygon(245, 650, 195, 185, 0.22, '#244a0b', 9);
      drawTearPolygon(420, 680, 220, 160, -0.25, '#0b1007', 14);
      drawTearPolygon(580, 740, 195, 125, -0.15, '#1e3e08', 21);

      // Sweeping diagonal slash rips shooting forward across the door toward the front wheel
      for (let s = 0; s < 14; s++) {
        const yStart = 290 + s * 42;
        ctx.strokeStyle = s % 3 === 0 ? '#244a0b' : '#0a0f06';
        ctx.lineWidth = 14 + (s % 4) * 6;
        ctx.beginPath();
        ctx.moveTo(120 + (s % 3) * 40, yStart);
        ctx.quadraticCurveTo(380, yStart + 75, 690 + (s % 5) * 42, yStart + 145);
        ctx.stroke();
      }

      // Bright acid-lime inner jagged tear cutouts over the black camo for hyper-authentic Photo 1 texture!
      for (let k = 0; k < 28; k++) {
        const lx = 60 + ((k * 83) % 660);
        const ly = 360 + ((k * 59) % 480);
        drawTearPolygon(lx, ly, 44 + (k % 3) * 18, 18 + (k % 4) * 8, -0.35 + (k % 5) * 0.14, '#c5ff00', k + 91);
      }

      // Front bumper intake claw-tick marks (exact detail on Photo 1 right bumper corner!)
      ctx.strokeStyle = '#0b1007';
      ctx.lineWidth = 6;
      for (let t = 0; t < 4; t++) {
        ctx.beginPath();
        ctx.moveTo(915, 760 + t * 24);
        ctx.lineTo(985, 748 + t * 28);
        ctx.stroke();
      }

      // Door shut-lines & lime door handle
      ctx.strokeStyle = 'rgba(10,16,4,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(355, 290);
      ctx.lineTo(355, 885);
      ctx.moveTo(672, 290);
      ctx.lineTo(672, 885);
      ctx.stroke();

      // Amber front fender marker
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(886, 680, 48, 15);
    }
  }

  const tex = trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

interface WheelAssemblyResult {
  pivot: THREE.Group;
  spinGroup: THREE.Group;
  fiveSpokeGroup: THREE.Group;
  tenSpokeGroup: THREE.Group;
  sidewallLettering: THREE.Mesh;
}

/**
 * Builds a realistic low-profile automotive wheel & non-spinning Brembo brake assembly:
 * - Rounded tire + beveled sidewalls
 * - Optional white sidewall racing tire lettering
 * - Deep-dish chrome outer lip + concave 5-spoke OR 10-spoke Y-split rims
 * - Cross-drilled brake rotor & stationary colored Brembo caliper
 */
function buildRealisticCarWheel(
  sideSign: -1 | 1,
  radius: number,
  width: number,
  mats: {
    tireMat: THREE.Material;
    rimMat: THREE.Material;
    lipMat: THREE.Material;
    rotorMat: THREE.Material;
    caliperMat: THREE.Material;
    letteringMat: THREE.Material;
    darkInnerMat: THREE.Material;
  },
  trackGeo: TrackGeoFn,
): WheelAssemblyResult {
  const pivot = new THREE.Group();

  // Stationary Brembo caliper (stays locked to steering knuckle — never spins with tire!)
  const caliper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.19, 0.12)),
    mats.caliperMat,
  );
  caliper.position.set(sideSign * 0.02, 0.04, -radius * 0.52);
  pivot.add(caliper);

  // Spinning wheel + tire + rotor assembly
  const spinGroup = new THREE.Group();
  pivot.add(spinGroup);

  // Main tire tread cylinder
  const tireCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(radius, radius, width * 0.84, 28)),
    mats.tireMat,
  );
  tireCore.rotation.z = Math.PI / 2;
  tireCore.castShadow = true;
  spinGroup.add(tireCore);

  // Rounded tire shoulder rings on both outer and inner edges for authentic plump rubber profile
  for (const sx of [-width * 0.36, width * 0.36]) {
    const shoulder = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(radius - 0.055, 0.058, 12, 28)),
      mats.tireMat,
    );
    shoulder.rotation.y = Math.PI / 2;
    shoulder.position.x = sx;
    spinGroup.add(shoulder);
  }

  // Optional white racing tire sidewall lettering (outer side face)
  const sidewallLettering = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(radius * 0.96, 28)),
    mats.letteringMat,
  );
  sidewallLettering.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  sidewallLettering.position.x = sideSign * (width * 0.495);
  sidewallLettering.visible = false;
  spinGroup.add(sidewallLettering);

  // Deep-dish inner dark barrel cavity
  const barrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, width * 0.88, 24)),
    mats.darkInnerMat,
  );
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  // Outer polished deep-dish alloy rim lip
  const outerLip = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(radius * 0.72, 0.026, 10, 28)),
    mats.lipMat,
  );
  outerLip.rotation.y = Math.PI / 2;
  outerLip.position.x = sideSign * (width * 0.44);
  spinGroup.add(outerLip);

  // Steel brake disc rotor sitting inside the barrel
  const rotor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.032, 22)),
    mats.rotorMat,
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = sideSign * 0.02;
  spinGroup.add(rotor);

  // Center hub + lug ring
  const hub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 16)),
    mats.rimMat,
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = sideSign * (width * 0.24);
  spinGroup.add(hub);

  // Style A: Deep-Dish Concave 5-Spoke Star (Skyline R34 TE37 / Bumblebee / White SRT)
  const fiveSpokeGroup = new THREE.Group();
  const spoke5Geo = trackGeo(new THREE.BoxGeometry(0.034, radius * 0.70, 0.064));
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.x = ang;
    const sp = new THREE.Mesh(spoke5Geo, mats.rimMat);
    sp.position.set(sideSign * (width * 0.34), radius * 0.35, 0);
    // Concave dish tilt toward hub!
    sp.rotation.z = -sideSign * 0.24;
    holder.add(sp);
    fiveSpokeGroup.add(holder);
  }
  spinGroup.add(fiveSpokeGroup);

  // Style B: 10-Spoke Y-Split Hellcat Alloy (Acid-Lime Toxic SRT!)
  const tenSpokeGroup = new THREE.Group();
  const spoke10Geo = trackGeo(new THREE.BoxGeometry(0.028, radius * 0.71, 0.032));
  for (let i = 0; i < 10; i++) {
    const basePair = Math.floor(i / 2);
    const pairSide = i % 2 === 0 ? -0.14 : 0.14;
    const ang = (basePair / 5) * Math.PI * 2 + pairSide;
    const holder = new THREE.Group();
    holder.rotation.x = ang;
    const sp = new THREE.Mesh(spoke10Geo, mats.rimMat);
    sp.position.set(sideSign * (width * 0.35), radius * 0.35, 0);
    sp.rotation.z = -sideSign * 0.18;
    holder.add(sp);
    tenSpokeGroup.add(holder);
  }
  tenSpokeGroup.visible = false;
  spinGroup.add(tenSpokeGroup);

  return { pivot, spinGroup, fiveSpokeGroup, tenSpokeGroup, sidewallLettering };
}

/**
 * Adds dark recessed wheel-well arch liners + flared fender arch lips around all 4 wheel openings
 * so there are zero hollow daylight gaps behind the tires.
 */
function addWheelArchesAndLiners(
  chassis: THREE.Group,
  wheelCoords: Array<{ x: number; z: number; r: number }>,
  archX: number,
  fenderMat: THREE.Material,
  linerMat: THREE.Material,
  trackGeo: TrackGeoFn,
): void {
  for (const wc of wheelCoords) {
    const sideSign = Math.sign(wc.x);
    // Dark inner wheel-well drum liner
    const liner = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(wc.r + 0.055, wc.r + 0.055, 0.42, 22, 1, false, 0, Math.PI)),
      linerMat,
    );
    liner.rotation.z = Math.PI / 2;
    liner.rotation.x = -Math.PI / 2;
    liner.position.set(wc.x - sideSign * 0.14, wc.r, wc.z);
    chassis.add(liner);

    // Sculpted widebody fender arch flare hugging the top half of the tire
    const flare = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(wc.r + 0.068, 0.042, 10, 24, Math.PI)),
      fenderMat,
    );
    flare.rotation.y = Math.PI / 2;
    flare.position.set(sideSign * archX, wc.r + 0.01, wc.z);
    chassis.add(flare);
  }
}

// ============================================================================
// CAR 1: REALISTIC CLOSED-CABIN NISSAN SKYLINE R34 GT-R (EXACT PHOTO 4)
// ============================================================================
export function buildRealisticSkylineR34(
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn,
  trackTex: TrackTexFn,
): RealisticCarRig {
  const root = new THREE.Group();
  root.name = 'Realistic_Skyline_R34_GTR';
  const chassis = new THREE.Group();
  root.add(chassis);

  const topTex = createRealisticCarTexture('skyline_ff_silver_blue', 'top', trackTex);
  const sideTex = createRealisticCarTexture('skyline_ff_silver_blue', 'side', trackTex);

  const topPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: topTex,
      color: 0xffffff,
      roughness: 0.17,
      metalness: 0.68,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const sidePaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: sideTex,
      color: 0xffffff,
      roughness: 0.17,
      metalness: 0.68,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const silverSolidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.18,
      metalness: 0.7,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const cobaltBlueMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d5ce6,
      roughness: 0.18,
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const whiteWingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      roughness: 0.15,
      metalness: 0.2,
      clearcoat: 1.0,
    }),
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.55, metalness: 0.25 }),
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x141720, roughness: 0.38, metalness: 0.42 }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.12, metalness: 0.96 }),
  );
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.85 }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x333c4a, roughness: 0.22, metalness: 0.88 }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.9, metalness: 0.04 }),
  );
  const goldCaliperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.55 }),
  );
  const letteringMat = trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
  );
  // Tinted coupe glass — clear enough to reveal the iconic cobalt-blue Sparco seats & rollcage inside!
  const cabinGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1526,
      roughness: 0.04,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
    }),
  );
  const clearLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.42,
    }),
  );
  const xenonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xdbeafe,
      emissiveIntensity: 3.0,
      roughness: 0.1,
    }),
  );
  const amberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const tailRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2a4b,
      emissive: 0xe11d48,
      emissiveIntensity: 2.8,
      roughness: 0.12,
    }),
  );
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // 1. SCULPTED LOWER BODY HULL (Exact R34 C-West slammed coupe profile with real wheel-arch cutouts!)
  const wheelFrontZ = 1.34;
  const wheelRearZ = -1.28;
  const wheelR = 0.35;
  const archR = 0.40;

  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.22, 0.20); // Rear bumper bottom
  lowerShape.lineTo(wheelRearZ - archR, 0.16);
  lowerShape.absarc(wheelRearZ, wheelR, archR, Math.PI, 0, true); // Rear wheel cutout
  lowerShape.lineTo(wheelFrontZ - archR, 0.14); // Slammed rocker skirt
  lowerShape.absarc(wheelFrontZ, wheelR, archR, Math.PI, 0, true); // Front wheel cutout
  lowerShape.lineTo(2.34, 0.13); // Protruding C-West front chin lip!
  lowerShape.quadraticCurveTo(2.37, 0.28, 2.30, 0.48); // Aggressive lower front bumper
  lowerShape.lineTo(2.24, 0.69); // Upper nose / headlight brow
  lowerShape.quadraticCurveTo(2.14, 0.77, 1.84, 0.79); // Hood front drop
  lowerShape.lineTo(0.76, 0.85); // Long flat R34 hood rising slightly to cowl
  lowerShape.lineTo(-1.32, 0.88); // Crisp straight JDM beltline across door & quarter
  lowerShape.lineTo(-2.14, 0.86); // Flat R34 trunk deck
  lowerShape.quadraticCurveTo(-2.26, 0.84, -2.26, 0.66); // Vertical R34 rear tail panel
  lowerShape.lineTo(-2.22, 0.20);

  const lowerGeo = createSculptedCarExtrusion(
    lowerShape,
    {
      width: 1.78,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 5,
      zMin: -2.28,
      zMax: 2.38,
      yMin: 0.12,
      yMax: 0.90,
      topTaper: 0.06,
      endTaper: 0.055,
    },
    trackGeo,
  );
  const lowerBody = new THREE.Mesh(lowerGeo, [sidePaintMat, topPaintMat]);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  chassis.add(lowerBody);

  // 2. CLOSED COUPÉ GREENHOUSE / ROOF & TAPERED PILLARS (Authentic notchback R34 silhouette!)
  // Sculpted outer roof & pillar shell
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.58, 0.84); // Rear glass base
  cabinShape.lineTo(0.84, 0.82); // Windshield cowl base
  cabinShape.lineTo(0.28, 1.24); // Raked A-pillar top
  cabinShape.quadraticCurveTo(-0.24, 1.29, -0.78, 1.25); // Sleek slightly arched R34 roofline
  cabinShape.lineTo(-1.58, 0.84); // Notchback rear C-pillar slope

  const roofGeo = createSculptedCarExtrusion(
    cabinShape,
    {
      width: 1.48,
      bevelThickness: 0.09,
      bevelSize: 0.045,
      bevelSegments: 5,
      zMin: -1.62,
      zMax: 0.88,
      yMin: 0.82,
      yMax: 1.30,
      topTaper: 0.19,
      endTaper: 0.04,
    },
    trackGeo,
  );
  // Roof shell sits slightly recessed behind the flush glass windows, leaving silver roof & A/C pillars!
  const roofShell = new THREE.Mesh(roofGeo, [darkTrimMat, silverSolidMat]);
  roofShell.castShadow = true;
  chassis.add(roofShell);

  // Flush Glossy Dark-Tinted Windshield (exact R34 angle)
  const windshield = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.36, 0.72)),
    cabinGlassMat,
  );
  windshield.position.set(0, 1.055, 0.56);
  windshield.rotation.x = -0.94;
  chassis.add(windshield);

  // Twin windshield wipers at cowl base
  for (const wx of [-0.26, 0.24]) {
    const wiper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.015, 0.018)), darkTrimMat);
    wiper.position.set(wx, 0.88, 0.78);
    wiper.rotation.y = 0.12;
    chassis.add(wiper);
  }

  // Flush Glossy Rear Glass (faces rear & upward)
  const rearGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.30, 0.84)),
    cabinGlassMat,
  );
  rearGlass.position.set(0, 1.06, -1.19);
  rearGlass.rotation.set(-1.08, Math.PI, 0);
  chassis.add(rearGlass);

  // Sculpted Side Coupe Glass Windows (centered around Y=0 so tumblehome tilt stays flush!)
  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-1.24, -0.17);
  sideWinShape.lineTo(0.64, -0.18);
  sideWinShape.lineTo(0.24, 0.16);
  sideWinShape.lineTo(-0.74, 0.16);
  sideWinShape.closePath();
  const sideWinGeo = trackGeo(new THREE.ShapeGeometry(sideWinShape));
  for (const side of [-1, 1] as const) {
    const winMesh = new THREE.Mesh(sideWinGeo, cabinGlassMat);
    winMesh.rotation.order = 'ZYX';
    winMesh.rotation.y = -Math.PI / 2;
    winMesh.rotation.z = side * 0.24;
    winMesh.position.set(side * 0.72, 1.05, 0);
    chassis.add(winMesh);

    // Painted silver A-pillar & C-pillar outer frames + black B-pillar
    const aPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.065, 0.72)), silverSolidMat);
    aPillar.position.set(side * 0.72, 1.06, 0.56);
    aPillar.rotation.x = 0.64;
    aPillar.rotation.z = side * 0.16;
    chassis.add(aPillar);

    const bPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.34, 0.075)), darkTrimMat);
    bPillar.position.set(side * 0.73, 1.05, -0.34);
    bPillar.rotation.z = side * 0.2;
    chassis.add(bPillar);

    const cPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.09, 0.88)), silverSolidMat);
    cPillar.position.set(side * 0.72, 1.06, -1.16);
    cPillar.rotation.x = -0.52;
    cPillar.rotation.z = side * 0.16;
    chassis.add(cPillar);

    // Aerodynamic silver side mirrors on angled stalks
    const stalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.035, 0.05)), darkTrimMat);
    stalk.position.set(side * 0.90, 0.89, 0.48);
    chassis.add(stalk);
    const mirrorCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.095, 0.12)), silverSolidMat);
    mirrorCap.position.set(side * 0.98, 0.92, 0.45);
    chassis.add(mirrorCap);

    // Extended lower C-West side skirt lip
    const sideSkirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.09, 1.82)), cobaltBlueMat);
    sideSkirt.position.set(side * 0.96, 0.16, 0.03);
    chassis.add(sideSkirt);
  }

  // Visible Cabin Interior Detail: Twin Cobalt-Blue Sparco Racing Bucket Seats + Silver Roll-Cage X-Bars!
  for (const sx of [-0.34, 0.34]) {
    const seatBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.12)), cobaltBlueMat);
    seatBack.position.set(sx, 0.90, -0.26);
    seatBack.rotation.x = -0.18;
    chassis.add(seatBack);
    const headrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.11)), cobaltBlueMat);
    headrest.position.set(sx, 1.18, -0.32);
    chassis.add(headrest);
  }
  const cageGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8));
  for (const dir of [-1, 1]) {
    const xBar = new THREE.Mesh(cageGeo, chromeMat);
    xBar.position.set(0, 1.00, -0.68);
    xBar.rotation.z = dir * 0.95;
    chassis.add(xBar);
  }

  // 3. FRONT FASCIA — EXACT C-WEST R34 BUMPER, EXPOSED INTERCOOLER & DUAL-PROJECTOR HEADLIGHTS!
  // Upper dark recessed grille slot with subtle GT-R badge
  const upperGrille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.13, 0.10)), darkTrimMat);
  upperGrille.position.set(0, 0.65, 2.24);
  chassis.add(upperGrille);

  const gtrBadgeMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: createBadgeTexture('GT-R', '#0f1218', '#f8fafc', '#e11d48', trackTex),
    }),
  );
  const gtrFrontBadge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.16, 0.06)), gtrBadgeMat);
  gtrFrontBadge.position.set(-0.24, 0.65, 2.295);
  chassis.add(gtrFrontBadge);

  // Recessed lower intercooler cavity + exposed brushed aluminum finned turbo intercooler!
  const icCavity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.28, 0.12)), darkTrimMat);
  icCavity.position.set(0, 0.34, 2.28);
  chassis.add(icCavity);
  const icCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.23, 0.08)), chromeMat);
  icCore.position.set(0, 0.34, 2.31);
  chassis.add(icCore);
  for (let fin = 0; fin < 8; fin++) {
    const finBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.011, 0.095)), darkTrimMat);
    finBar.position.set(0, 0.245 + fin * 0.027, 2.315);
    chassis.add(finBar);
  }

  // Iconic R34 Clear-Lens Dual-Projector Rectangular Headlights + Lower Bumper Ducts/Signals
  for (const side of [-1, 1] as const) {
    const hlHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.15, 0.14)), darkTrimMat);
    hlHousing.position.set(side * 0.64, 0.66, 2.22);
    hlHousing.rotation.y = side * -0.08;
    chassis.add(hlHousing);

    // Twin chrome projector lenses inside each headlight
    for (const pOff of [-0.10, 0.09]) {
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.044, 0.05, 14)), chromeMat);
      bowl.rotation.x = Math.PI / 2;
      bowl.position.set(side * 0.64 + pOff, 0.66, 2.275);
      chassis.add(bowl);

      const bulb = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.036, 12)), xenonMat);
      bulb.position.set(side * 0.64 + pOff, 0.66, 2.305);
      chassis.add(bulb);
    }

    // Outer amber corner signal
    const cornerSig = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.11, 0.06)), amberMat);
    cornerSig.position.set(side * 0.84, 0.66, 2.24);
    chassis.add(cornerSig);

    // Glossy clear glass headlight lens cover
    const lensCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.16, 0.03)), clearLensMat);
    lensCover.position.set(side * 0.64, 0.66, 2.305);
    lensCover.rotation.y = side * -0.08;
    chassis.add(lensCover);

    // Lower bumper side intake duct & clear rectangular blinker
    const sideDuct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.08)), darkTrimMat);
    sideDuct.position.set(side * 0.68, 0.34, 2.30);
    chassis.add(sideDuct);
    const lowTurn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.065, 0.04)), xenonMat);
    lowTurn.position.set(side * 0.68, 0.47, 2.31);
    chassis.add(lowTurn);
  }

  // 4. ICONIC TALL WHITE GT WING WITH COBALT-BLUE ENDPLATES (Exact Photo 4!)
  const wingBladeMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.08, 0.06, 0.36)), whiteWingMat);
  wingBladeMain.position.set(0, 1.38, -2.02);
  wingBladeMain.rotation.x = 0.09;
  wingBladeMain.castShadow = true;
  chassis.add(wingBladeMain);

  const wingFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.035, 0.16)), whiteWingMat);
  wingFlap.position.set(0, 1.43, -2.14);
  wingFlap.rotation.x = 0.22;
  chassis.add(wingFlap);

  for (const sx of [-1.05, 1.05]) {
    const endplate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.28, 0.48)), cobaltBlueMat);
    endplate.position.set(sx, 1.38, -2.04);
    endplate.rotation.z = Math.sign(sx) * -0.08;
    chassis.add(endplate);
  }
  for (const sx of [-0.52, 0.52]) {
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.54, 0.18)), carbonMat);
    strut.position.set(sx, 1.12, -1.96);
    strut.rotation.x = -0.14;
    chassis.add(strut);
  }

  // 5. ICONIC SKYLINE R34 QUAD ROUND RED LED TAILLIGHTS + DIFFUSER + TITANIUM CANNON EXHAUST!
  const rearTailPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.80, 0.24, 0.08)), darkTrimMat);
  rearTailPanel.position.set(0, 0.68, -2.26);
  chassis.add(rearTailPanel);

  for (const tx of [-0.66, -0.42, 0.42, 0.66]) {
    const isOuter = Math.abs(tx) > 0.55;
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(isOuter ? 0.085 : 0.068, 0.022, 10, 20)),
      tailRedMat,
    );
    ring.position.set(tx, 0.68, -2.305);
    chassis.add(ring);
    const innerDot = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(isOuter ? 0.056 : 0.042, 14)),
      tailRedMat,
    );
    innerDot.rotation.y = Math.PI;
    innerDot.position.set(tx, 0.68, -2.302);
    chassis.add(innerDot);
  }

  const gtrRearBadge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.22, 0.08)), gtrBadgeMat);
  gtrRearBadge.rotation.y = Math.PI;
  gtrRearBadge.position.set(0, 0.68, -2.308);
  chassis.add(gtrRearBadge);

  const rearDiffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.18, 0.18)), carbonMat);
  rearDiffuser.position.set(0, 0.24, -2.24);
  chassis.add(rearDiffuser);

  // Angled JDM Titanium Cannon Exhaust + Dynamic Nitro Boost Flame!
  const exhaustPipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.072, 0.082, 0.26, 16)),
    chromeMat,
  );
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.rotation.z = -0.14;
  exhaustPipe.position.set(-0.56, 0.22, -2.32);
  chassis.add(exhaustPipe);

  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.92, 12));
  flameGeo.rotateX(-Math.PI / 2);
  const boostFlame = new THREE.Mesh(flameGeo, flameMat);
  boostFlame.position.set(-0.56, 0.22, -2.82);
  boostFlame.visible = false;
  chassis.add(boostFlame);

  // Underbody floor pan
  const floorPan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.74, 0.08, 4.18)), darkTrimMat);
  floorPan.position.set(0, 0.15, 0.02);
  chassis.add(floorPan);

  // 6. DEEP-DISH GUNMETAL 5-SPOKE TE37 WHEELS + WHEEL ARCH LINERS & GOLD CALIPERS
  const wheelSpec = [
    { x: -0.94, z: wheelFrontZ, r: wheelR, front: true },
    { x: 0.94, z: wheelFrontZ, r: wheelR, front: true },
    { x: -0.95, z: wheelRearZ, r: wheelR, front: false },
    { x: 0.95, z: wheelRearZ, r: wheelR, front: false },
  ];
  addWheelArchesAndLiners(chassis, wheelSpec, 0.98, silverSolidMat, darkTrimMat, trackGeo);

  const wheels: THREE.Object3D[] = [];
  const steerPivots: THREE.Object3D[] = [];
  for (const wc of wheelSpec) {
    const built = buildRealisticCarWheel(
      wc.x < 0 ? -1 : 1,
      wc.r,
      0.29,
      {
        tireMat,
        rimMat,
        lipMat: chromeMat,
        rotorMat,
        caliperMat: goldCaliperMat,
        letteringMat,
        darkInnerMat: darkTrimMat,
      },
      trackGeo,
    );
    built.pivot.position.set(wc.x, wc.r, wc.z);
    root.add(built.pivot);
    wheels.push(built.spinGroup);
    if (wc.front) steerPivots.push(built.pivot);
  }

  // Subtle street cobalt underglow (F&F signature!)
  const glowTex = createRadialGlowTexture('#1462e8', trackTex);
  const groundGlow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.75, 4.95)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.set(0, 0.025, 0.02);
  root.add(groundGlow);

  return {
    root,
    chassis,
    wheels,
    steerPivots,
    boostFlames: [boostFlame],
    groundGlow,
    tailLightMat: tailRedMat,
  };
}

// ============================================================================
// CAR 2: REALISTIC CLOSED-CABIN MUSTANG / MUSCLE GT (3 EXACT PHOTO SKINS!)
//   1. Bumblebee Rally Yellow (Photo 2)
//   2. White Carbon Red SRT (Photo 3)
//   3. Acid-Lime Toxic SRT (Photo 1)
// ============================================================================
export function buildRealisticMustangMuscle(
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn,
  trackTex: TrackTexFn,
): RealisticCarRig {
  const root = new THREE.Group();
  root.name = 'Realistic_Mustang_Muscle_GT';
  const chassis = new THREE.Group();
  root.add(chassis);

  // Pre-build high-res 1024x1024 liveries for all 3 Muscle GT skins
  const textures: Record<MustangSkinId, { top: THREE.CanvasTexture; side: THREE.CanvasTexture; glow: THREE.CanvasTexture }> = {
    muscle_bumblebee_yellow: {
      top: createRealisticCarTexture('muscle_bumblebee_yellow', 'top', trackTex),
      side: createRealisticCarTexture('muscle_bumblebee_yellow', 'side', trackTex),
      glow: createRadialGlowTexture('#f59e0b', trackTex),
    },
    muscle_srt_white_red: {
      top: createRealisticCarTexture('muscle_srt_white_red', 'top', trackTex),
      side: createRealisticCarTexture('muscle_srt_white_red', 'side', trackTex),
      glow: createRadialGlowTexture('#e11d48', trackTex),
    },
    muscle_srt_acid_lime: {
      top: createRealisticCarTexture('muscle_srt_acid_lime', 'top', trackTex),
      side: createRealisticCarTexture('muscle_srt_acid_lime', 'side', trackTex),
      glow: createRadialGlowTexture('#84cc16', trackTex),
    },
  };

  const topPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.muscle_bumblebee_yellow.top,
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const sidePaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.muscle_bumblebee_yellow.side,
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const bodySolidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf3b124,
      roughness: 0.15,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const mirrorPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf3b124,
      roughness: 0.15,
      metalness: 0.32,
      clearcoat: 1.0,
    }),
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.55, metalness: 0.25 }),
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x13161e, roughness: 0.38, metalness: 0.4 }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.12, metalness: 0.96 }),
  );
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.85 }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.2, metalness: 0.9 }),
  );
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.9, metalness: 0.04 }),
  );
  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.26, metalness: 0.48 }),
  );
  const redAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x9f1239,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    }),
  );
  const limoGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x070c14,
      roughness: 0.04,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    }),
  );
  const innerHaloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 3.4,
      roughness: 0.08,
    }),
  );
  const outerHaloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 3.4,
      roughness: 0.08,
    }),
  );
  const fogLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 2.0,
      roughness: 0.1,
    }),
  );
  const tailRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2644,
      emissive: 0xe11d48,
      emissiveIntensity: 2.9,
      roughness: 0.12,
    }),
  );
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const tireLetteringTex = createTireSidewallLetteringTexture(trackTex);
  const letteringMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: tireLetteringTex,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );

  // 1. SCULPTED LOWER MUSCLE COUPE HULL (Long nose, muscular rear haunch kick-up, wheel arch cutouts!)
  const wheelFrontZ = 1.38;
  const wheelRearZ = -1.30;
  const wheelR = 0.36;
  const archR = 0.42;

  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.26, 0.22); // Rear bumper bottom
  lowerShape.lineTo(wheelRearZ - archR, 0.16);
  lowerShape.absarc(wheelRearZ, wheelR, archR, Math.PI, 0, true); // Rear wheel arch
  lowerShape.lineTo(wheelFrontZ - archR, 0.15); // Slammed muscle rocker
  lowerShape.absarc(wheelFrontZ, wheelR, archR, Math.PI, 0, true); // Front wheel arch
  lowerShape.lineTo(2.34, 0.16); // Aggressive front bumper chin
  lowerShape.lineTo(2.36, 0.44); // Lower bumper
  lowerShape.lineTo(2.32, 0.72); // Tall muscular front fascia brow!
  lowerShape.quadraticCurveTo(2.22, 0.82, 1.88, 0.84); // Rounded muscle hood nose
  lowerShape.lineTo(0.72, 0.89); // Long imposing muscle hood
  lowerShape.lineTo(-0.46, 0.89); // Door beltline
  lowerShape.quadraticCurveTo(-0.88, 0.93, -1.26, 0.95); // Iconic rear haunch hip kick-up!
  lowerShape.lineTo(-2.16, 0.92); // Rear decklid
  lowerShape.quadraticCurveTo(-2.30, 0.90, -2.30, 0.68); // Vertical muscle tail
  lowerShape.lineTo(-2.26, 0.22);

  const lowerGeo = createSculptedCarExtrusion(
    lowerShape,
    {
      width: 1.84,
      bevelThickness: 0.085,
      bevelSize: 0.055,
      bevelSegments: 5,
      zMin: -2.32,
      zMax: 2.38,
      yMin: 0.14,
      yMax: 0.96,
      topTaper: 0.07,
      endTaper: 0.065,
      rearHipBulge: 0.055,
    },
    trackGeo,
  );
  const lowerBody = new THREE.Mesh(lowerGeo, [sidePaintMat, topPaintMat]);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  chassis.add(lowerBody);

  // 2. FASTBACK CLOSED-CABIN MUSCLE GREENHOUSE (Sleek raked windshield + sweeping fastback roof!)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.82, 0.90); // Long sweeping fastback C-pillar base
  cabinShape.lineTo(0.80, 0.86); // Windshield base
  cabinShape.lineTo(0.20, 1.29); // Raked A-pillar peak
  cabinShape.quadraticCurveTo(-0.36, 1.33, -0.92, 1.27); // Smooth fastback coupe roofline
  cabinShape.lineTo(-1.82, 0.90);

  const roofGeo = createSculptedCarExtrusion(
    cabinShape,
    {
      width: 1.50,
      bevelThickness: 0.095,
      bevelSize: 0.048,
      bevelSegments: 5,
      zMin: -2.32,
      zMax: 2.38,
      yMin: 0.86,
      yMax: 1.34,
      topTaper: 0.22,
      endTaper: 0.04,
    },
    trackGeo,
  );
  // Roof top uses topPaintMat so continuous White SRT / Acid-Lime stripes flow seamlessly over the roof!
  const roofShell = new THREE.Mesh(roofGeo, [darkTrimMat, topPaintMat]);
  roofShell.castShadow = true;
  chassis.add(roofShell);

  // Glossy Limo-Tinted Windshield
  const windshield = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.38, 0.76)),
    limoGlassMat,
  );
  windshield.position.set(0, 1.095, 0.51);
  windshield.rotation.x = -0.94;
  chassis.add(windshield);

  // Twin windshield wipers
  for (const wx of [-0.26, 0.24]) {
    const wiper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.016, 0.018)), darkTrimMat);
    wiper.position.set(wx, 0.91, 0.75);
    wiper.rotation.y = 0.1;
    chassis.add(wiper);
  }

  // Glossy Fastback Rear Glass (faces rear & upward)
  const rearGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.30, 0.94)),
    limoGlassMat,
  );
  rearGlass.position.set(0, 1.09, -1.36);
  rearGlass.rotation.set(-1.18, Math.PI, 0);
  chassis.add(rearGlass);

  // Side Coupe Windows (centered around Y=0 for flush tumblehome tilt!)
  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-1.28, -0.15);
  sideWinShape.lineTo(0.60, -0.18);
  sideWinShape.lineTo(0.18, 0.16);
  sideWinShape.lineTo(-0.84, 0.15);
  sideWinShape.closePath();
  const sideWinGeo = trackGeo(new THREE.ShapeGeometry(sideWinShape));

  for (const side of [-1, 1] as const) {
    const winMesh = new THREE.Mesh(sideWinGeo, limoGlassMat);
    winMesh.rotation.order = 'ZYX';
    winMesh.rotation.y = -Math.PI / 2;
    winMesh.rotation.z = side * 0.25;
    winMesh.position.set(side * 0.74, 1.09, 0);
    chassis.add(winMesh);

    const aPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.068, 0.76)), bodySolidMat);
    aPillar.position.set(side * 0.73, 1.095, 0.51);
    aPillar.rotation.x = 0.63;
    aPillar.rotation.z = side * 0.18;
    chassis.add(aPillar);

    const bPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.34, 0.07)), darkTrimMat);
    bPillar.position.set(side * 0.74, 1.09, -0.36);
    bPillar.rotation.z = side * 0.22;
    chassis.add(bPillar);

    const cPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.11, 1.04)), bodySolidMat);
    cPillar.position.set(side * 0.73, 1.09, -1.34);
    cPillar.rotation.x = -0.38;
    cPillar.rotation.z = side * 0.18;
    chassis.add(cPillar);

    // Sculpted side mirror
    const stalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.036, 0.055)), darkTrimMat);
    stalk.position.set(side * 0.94, 0.93, 0.44);
    chassis.add(stalk);
    const mirrorCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.095, 0.13)), mirrorPaintMat);
    mirrorCap.position.set(side * 1.03, 0.96, 0.41);
    chassis.add(mirrorCap);
  }

  // 3. SKIN-ADAPTIVE HOOD, ROOF & WINDSHIELD DETAILS
  // 3A. Raised SRT Ram-Air Center Hood Scoop (White Red SRT & Acid-Lime SRT!)
  const srtHoodScoopGroup = new THREE.Group();
  const scoopShape = new THREE.Shape();
  scoopShape.moveTo(0.95, 0.87);
  scoopShape.lineTo(1.74, 0.84);
  scoopShape.lineTo(1.70, 0.95);
  scoopShape.quadraticCurveTo(1.36, 0.97, 0.95, 0.89);
  scoopShape.closePath();
  const scoopGeo = createSculptedCarExtrusion(
    scoopShape,
    {
      width: 0.48,
      bevelThickness: 0.04,
      bevelSize: 0.025,
      bevelSegments: 3,
      zMin: -2.32,
      zMax: 2.38,
      yMin: 0.84,
      yMax: 0.98,
      topTaper: 0.12,
    },
    trackGeo,
  );
  const scoopMesh = new THREE.Mesh(scoopGeo, [bodySolidMat, topPaintMat]);
  srtHoodScoopGroup.add(scoopMesh);
  const scoopMouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.072, 0.07)), darkTrimMat);
  scoopMouth.position.set(0, 0.91, 1.72);
  srtHoodScoopGroup.add(scoopMouth);
  chassis.add(srtHoodScoopGroup);

  // 3B. Twin Black Hood Heat Extractor Vents (Acid-Lime SRT!)
  const acidHoodVents = new THREE.Group();
  for (const vx of [-0.48, 0.48]) {
    const vent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.025, 0.14)), darkTrimMat);
    vent.position.set(vx, 0.885, 1.38);
    vent.rotation.x = 0.05;
    acidHoodVents.add(vent);
  }
  chassis.add(acidHoodVents);

  // 3C. Sleek Front Mail-Slot Hood Vent (Bumblebee Yellow Photo 2!)
  const bumblebeeMailSlot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.042, 0.08)),
    darkTrimMat,
  );
  bumblebeeMailSlot.position.set(0, 0.785, 2.24);
  chassis.add(bumblebeeMailSlot);

  // 3D. Black Glass Sunroof Panel (White Red SRT Photo 3!)
  const whiteSunroof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.86, 0.028, 0.56)),
    limoGlassMat,
  );
  whiteSunroof.position.set(0, 1.335, -0.22);
  chassis.add(whiteSunroof);

  // 3E. Shark-Fin Roof Antenna (Acid-Lime SRT Photo 1!)
  const roofAntenna = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.03, 0.11, 6)), bodySolidMat);
  roofAntenna.position.set(0, 1.34, -0.82);
  roofAntenna.rotation.x = -0.4;
  chassis.add(roofAntenna);

  // 3F. Vertical White "MOPAR" Windshield Pillar Banner (Acid-Lime SRT Photo 1!)
  const moparBannerMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: createMoparWindshieldBannerTexture(trackTex),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const moparBanner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 0.56)), moparBannerMat);
  moparBanner.position.set(-0.56, 1.09, 0.53);
  moparBanner.rotation.x = -0.94;
  moparBanner.rotation.z = 0.08;
  chassis.add(moparBanner);

  // 4. FRONT FASCIA — WIDE RECESSED HONEYCOMB GRILLE, QUAD GLOWING HALOS & CARBON SPLITTER + STRUTS!
  const frontGrille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.23, 0.12)), darkTrimMat);
  frontGrille.position.set(0, 0.62, 2.30);
  chassis.add(frontGrille);

  // Horizontal chrome trim / bowtie accent for Bumblebee Yellow
  const bumblebeeGrilleEmblem = new THREE.Group();
  const bowtie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.068, 0.04)), chromeMat);
  bowtie.position.set(0, 0.62, 2.365);
  bumblebeeGrilleEmblem.add(bowtie);
  const bowtieInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.042, 0.045)), darkTrimMat);
  bowtieInner.position.set(0, 0.62, 2.368);
  bumblebeeGrilleEmblem.add(bowtieInner);
  // Euro front license plate on lower right bumper (just like Photo 2!)
  const plateMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: createBadgeTexture('LU-248508', '#f8fafc', '#111827', '#1e293b', trackTex),
    }),
  );
  const euroPlate = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.38, 0.10)), plateMat);
  euroPlate.position.set(0.56, 0.28, 2.375);
  euroPlate.rotation.y = 0.12;
  bumblebeeGrilleEmblem.add(euroPlate);
  chassis.add(bumblebeeGrilleEmblem);

  // White/Red "SRT" Grille Badge (White SRT & Acid-Lime SRT!)
  const srtGrilleMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: createBadgeTexture('SRT', 'transparent', '#f8fafc', null, trackTex),
      transparent: true,
    }),
  );
  const srtGrilleBadge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.20, 0.085)), srtGrilleMat);
  srtGrilleBadge.position.set(0.30, 0.62, 2.368);
  chassis.add(srtGrilleBadge);

  // QUAD GLOWING CIRCULAR HALO HEADLIGHTS (Inner pair + Outer pair independently colorable!)
  const innerHalos: THREE.Mesh[] = [];
  for (const sx of [-0.52, 0.52]) {
    const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 18)), darkTrimMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(sx, 0.62, 2.345);
    chassis.add(housing);
    const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.074, 0.017, 10, 22)), innerHaloMat);
    halo.position.set(sx, 0.62, 2.372);
    chassis.add(halo);
    innerHalos.push(halo);
  }
  for (const sx of [-0.74, 0.74]) {
    const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 18)), darkTrimMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(sx, 0.62, 2.34);
    chassis.add(housing);
    const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.074, 0.017, 10, 22)), outerHaloMat);
    halo.position.set(sx, 0.62, 2.368);
    chassis.add(halo);
  }

  // Lower front air dam grille + round bumper fog lamps
  const lowerAirDam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.16, 0.10)), darkTrimMat);
  lowerAirDam.position.set(0, 0.30, 2.32);
  chassis.add(lowerAirDam);

  const fogLampsGroup = new THREE.Group();
  for (const sx of [-0.74, 0.74]) {
    const bezel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.06, 16)), darkTrimMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(sx, 0.32, 2.34);
    fogLampsGroup.add(bezel);
    const fog = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.052, 14)), fogLampMat);
    fog.position.set(sx, 0.32, 2.375);
    fogLampsGroup.add(fog);
  }
  chassis.add(fogLampsGroup);

  // Aggressive Wide Matte-Carbon Front Splitter + Twin Chrome Strut Rods (White SRT & Acid-Lime SRT!)
  const srtSplitterGroup = new THREE.Group();
  const splitterPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.042, 0.44)), carbonMat);
  splitterPlate.position.set(0, 0.15, 2.28);
  srtSplitterGroup.add(splitterPlate);

  // Sculpted splitter corner winglets
  for (const sx of [-1.06, 1.06]) {
    const winglet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.10, 0.28)), carbonMat);
    winglet.position.set(sx, 0.19, 2.30);
    srtSplitterGroup.add(winglet);
  }

  // Twin diagonal chrome support strut rods (exact Photos 1 & 3!)
  for (const sx of [-0.42, 0.42]) {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.28, 10)), chromeMat);
    rod.position.set(sx, 0.26, 2.39);
    rod.rotation.x = 0.26;
    rod.rotation.z = Math.sign(sx) * -0.14;
    srtSplitterGroup.add(rod);
  }
  chassis.add(srtSplitterGroup);

  // Crimson-Red Splitter Lip Edge & Red Side-Skirt Blades (White Red SRT Photo 3 ONLY!)
  const whiteSrtRedAero = new THREE.Group();
  const redSplitterEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 0.022, 0.055)), redAccentMat);
  redSplitterEdge.position.set(0, 0.15, 2.50);
  whiteSrtRedAero.add(redSplitterEdge);
  for (const sx of [-1.02, 1.02]) {
    const redSkirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.032, 1.94)), redAccentMat);
    redSkirt.position.set(sx, 0.15, 0.04);
    whiteSrtRedAero.add(redSkirt);
  }
  chassis.add(whiteSrtRedAero);

  // 5. REAR FASCIA — MATTE BLACK SRT SPOILER, DUAL GLOWING RED HALO TAILLIGHTS & DUAL EXHAUSTS!
  const srtRearSpoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.085, 0.24)), carbonMat);
  srtRearSpoiler.position.set(0, 0.97, -2.18);
  srtRearSpoiler.rotation.x = 0.24;
  chassis.add(srtRearSpoiler);

  const rearPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.24, 0.08)), darkTrimMat);
  rearPanel.position.set(0, 0.72, -2.30);
  chassis.add(rearPanel);

  // Iconic Challenger/Mustang wide twin glowing red rectangular LED tail loops
  for (const sx of [-0.54, 0.54]) {
    const outerBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.13, 0.05)), tailRedMat);
    outerBar.position.set(sx, 0.72, -2.345);
    chassis.add(outerBar);
    const innerCut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.06, 0.055)), darkTrimMat);
    innerCut.position.set(sx, 0.72, -2.348);
    chassis.add(innerCut);
  }

  const rearDiffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.74, 0.18, 0.18)), carbonMat);
  rearDiffuser.position.set(0, 0.24, -2.28);
  chassis.add(rearDiffuser);

  const boostFlames: THREE.Mesh[] = [];
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.90, 12));
  flameGeo.rotateX(-Math.PI / 2);
  for (const sx of [-0.52, 0.52]) {
    const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.076, 0.24, 14)), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, 0.24, -2.35);
    chassis.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(sx, 0.24, -2.84);
    flame.visible = false;
    chassis.add(flame);
    boostFlames.push(flame);
  }

  // Underbody floor pan
  const floorPan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.80, 0.08, 4.24)), darkTrimMat);
  floorPan.position.set(0, 0.16, 0.04);
  chassis.add(floorPan);

  // 6. WHEELS (Switchable 5-Spoke Silver / 5-Spoke Black+White Lettering / 10-Spoke Black Hellcat!)
  const wheelSpec = [
    { x: -0.97, z: wheelFrontZ, r: wheelR, front: true },
    { x: 0.97, z: wheelFrontZ, r: wheelR, front: true },
    { x: -0.99, z: wheelRearZ, r: wheelR, front: false },
    { x: 0.99, z: wheelRearZ, r: wheelR, front: false },
  ];
  addWheelArchesAndLiners(chassis, wheelSpec, 1.02, bodySolidMat, darkTrimMat, trackGeo);

  const wheels: THREE.Object3D[] = [];
  const steerPivots: THREE.Object3D[] = [];
  const wheelAssemblies: WheelAssemblyResult[] = [];

  for (const wc of wheelSpec) {
    const built = buildRealisticCarWheel(
      wc.x < 0 ? -1 : 1,
      wc.r,
      0.30,
      {
        tireMat,
        rimMat,
        lipMat,
        rotorMat,
        caliperMat,
        letteringMat,
        darkInnerMat: darkTrimMat,
      },
      trackGeo,
    );
    built.pivot.position.set(wc.x, wc.r, wc.z);
    root.add(built.pivot);
    wheels.push(built.spinGroup);
    if (wc.front) steerPivots.push(built.pivot);
    wheelAssemblies.push(built);
  }

  // Ground underglow puddle
  const groundGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.muscle_bumblebee_yellow.glow,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const groundGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.85, 5.05)), groundGlowMat);
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.set(0, 0.025, 0.04);
  root.add(groundGlow);

  // Skin switcher updating ALL textures, materials, headlights, splitters, mirrors, decals & rim styles!
  const applySkin = (skinId: MustangSkinId) => {
    const spec = CAR_SKINS[skinId];
    const texPack = textures[skinId];

    topPaintMat.map = texPack.top;
    topPaintMat.needsUpdate = true;
    sidePaintMat.map = texPack.side;
    sidePaintMat.needsUpdate = true;

    bodySolidMat.color.set(spec.primaryHex);
    // White SRT uses gloss-black mirrors; Bumblebee & Acid-Lime use body-colored mirrors!
    mirrorPaintMat.color.set(skinId === 'muscle_srt_white_red' ? '#10131a' : spec.primaryHex);

    // Wheel rim color, lip polish, caliper color, spoke style & white tire lettering
    rimMat.color.set(spec.rimHex);
    lipMat.color.set(skinId === 'muscle_bumblebee_yellow' ? '#e2e8f0' : '#262c38');
    caliperMat.color.set(spec.caliperHex);

    const isBumblebee = skinId === 'muscle_bumblebee_yellow';
    const isWhiteSrt = skinId === 'muscle_srt_white_red';
    const isAcidLime = skinId === 'muscle_srt_acid_lime';

    for (const wa of wheelAssemblies) {
      wa.fiveSpokeGroup.visible = !isAcidLime;
      wa.tenSpokeGroup.visible = isAcidLime;
      wa.sidewallLettering.visible = isWhiteSrt;
    }

    // Quad Halo Headlights (White C-halos on Bumblebee; Amber inner + White outer on White SRT; Neon Green quad on Acid-Lime!)
    innerHaloMat.color.set(spec.headlightHex);
    innerHaloMat.emissive.set(spec.headlightHex);
    const outerHex = spec.outerHeadlightHex ?? spec.headlightHex;
    outerHaloMat.color.set(outerHex);
    outerHaloMat.emissive.set(outerHex);
    // On Bumblebee Yellow (Photo 2), only the 2 bold outer white C-halo rings glow brightly
    for (const ih of innerHalos) {
      ih.visible = !isBumblebee;
    }

    // Aero & Badge toggles matching each exact photo!
    srtHoodScoopGroup.visible = !isBumblebee;
    acidHoodVents.visible = isAcidLime;
    bumblebeeMailSlot.visible = isBumblebee;
    bumblebeeGrilleEmblem.visible = isBumblebee;
    srtGrilleBadge.visible = !isBumblebee;
    fogLampsGroup.visible = isBumblebee || isWhiteSrt;
    srtSplitterGroup.visible = spec.hasSplitterStruts;
    whiteSrtRedAero.visible = isWhiteSrt;
    whiteSunroof.visible = isWhiteSrt;
    roofAntenna.visible = isAcidLime;
    moparBanner.visible = isAcidLime;
    srtRearSpoiler.visible = !isBumblebee;

    groundGlowMat.map = texPack.glow;
    groundGlowMat.needsUpdate = true;
  };

  applySkin('muscle_bumblebee_yellow');

  return {
    root,
    chassis,
    wheels,
    steerPivots,
    boostFlames,
    groundGlow,
    tailLightMat: tailRedMat,
    applySkin,
  };
}
