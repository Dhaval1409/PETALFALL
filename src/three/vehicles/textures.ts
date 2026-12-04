import * as THREE from 'three';
import { LiveryPattern, PaintFinish } from './types';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function adjustColor(hex: string, delta: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r + delta)}, ${clamp(g + delta)}, ${clamp(b + delta)})`;
}

export function createCarbonNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base neutral normal (128, 128, 255)
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const phase = (ix + iy) % 4;
      const isWarp = phase < 2;

      // Simulate 2x2 twill weave slopes in tangent-space normal XY
      const grad = isWarp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);

      if (isWarp) {
        grad.addColorStop(0, 'rgb(96, 128, 248)');
        grad.addColorStop(0.5, 'rgb(128, 128, 255)');
        grad.addColorStop(1, 'rgb(160, 128, 248)');
      } else {
        grad.addColorStop(0, 'rgb(128, 96, 248)');
        grad.addColorStop(0.5, 'rgb(128, 128, 255)');
        grad.addColorStop(1, 'rgb(128, 160, 248)');
      }

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMetallicFlakeRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 180 + Math.floor(Math.random() * 70);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an automotive UV skin map.
 * Body UV convention in carBuilder:
 *   u in [0..1] = lateral across car width (-X left = 0, center = 0.5, +X right = 1)
 *   v in [0..1] = longitudinal along car length (rear = 0, front nose = 1)
 */
export function createBodySkinTexture(
  bodyColor: string,
  finish: PaintFinish,
  livery: LiveryPattern,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 1. Base coat
  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, size, size);

  // 2. Finish micro-texture
  if (finish === 'carbon') {
    const tile = 4;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const ix = (x / tile) | 0;
        const iy = (y / tile) | 0;
        const phase = (ix + iy) % 4;
        ctx.fillStyle =
          phase < 2 ? adjustColor(bodyColor, 7) : adjustColor(bodyColor, -6);
        ctx.fillRect(x, y, tile, tile);
      }
    }
  } else if (finish === 'metallic' || finish === 'pearlescent') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    grad.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // 3. Livery overlays
  if (livery === 'center-stripe') {
    // Bold GT center racing stripe + thin flanking pinstripes
    const cx = size * 0.5;
    const stripeW = size * 0.082;
    ctx.fillStyle = accentColor;
    ctx.fillRect(cx - stripeW / 2, 0, stripeW, size);

    // Subtle pinstripe flanks
    const pinW = size * 0.008;
    const gap = size * 0.014;
    ctx.fillRect(cx - stripeW / 2 - gap - pinW, 0, pinW, size);
    ctx.fillRect(cx + stripeW / 2 + gap, 0, pinW, size);
  } else if (livery === 'twin-stripe') {
    // Chiron-inspired twin aerodynamic stripes diverging subtly toward the nose
    const w = size * 0.062;
    const drawTwin = (sign: number) => {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      const baseOffset = size * 0.072 * sign;
      const noseOffset = size * 0.125 * sign;
      ctx.moveTo(size * 0.5 + baseOffset - w / 2, size);
      ctx.lineTo(size * 0.5 + baseOffset + w / 2, size);
      ctx.lineTo(size * 0.5 + noseOffset + w / 2, 0);
      ctx.lineTo(size * 0.5 + noseOffset - w / 2, 0);
      ctx.closePath();
      ctx.fill();
    };
    drawTwin(-1);
    drawTwin(1);
  } else if (livery === 'racing-side') {
    // Motorsport side accent stripes along lower door flank UV bands + hood chevron
    ctx.fillStyle = accentColor;
    ctx.fillRect(size * 0.16, size * 0.15, size * 0.042, size * 0.72);
    ctx.fillRect(size * 0.798, size * 0.15, size * 0.042, size * 0.72);

    // Diagonal hood aero chevrons
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.08);
    ctx.lineTo(size * 0.63, size * 0.25);
    ctx.lineTo(size * 0.585, size * 0.25);
    ctx.lineTo(size * 0.5, size * 0.14);
    ctx.lineTo(size * 0.415, size * 0.25);
    ctx.lineTo(size * 0.37, size * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (livery === 'two-tone') {
    // Contrasting central canopy/hood split
    ctx.fillStyle = accentColor;
    ctx.fillRect(size * 0.28, 0, size * 0.44, size);

    // Crisp hairline border
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(size * 0.236, 0, size * 0.004, size);
    ctx.fillRect(size * 0.76, 0, size * 0.004, size);
  } else if (livery === 'stealth-camo') {
    // Deterministic geometric splinter camouflage
    const shards: Array<[number, number, number, number, number, number, string]> = [
      [0.05, 0.1, 0.35, 0.02, 0.25, 0.32, adjustColor(bodyColor, 26)],
      [0.62, 0.08, 0.95, 0.18, 0.72, 0.42, adjustColor(bodyColor, -22)],
      [0.2, 0.38, 0.55, 0.28, 0.48, 0.62, adjustColor(bodyColor, 34)],
      [0.7, 0.45, 0.98, 0.65, 0.65, 0.82, adjustColor(bodyColor, 22)],
      [0.02, 0.55, 0.32, 0.7, 0.14, 0.92, adjustColor(bodyColor, -18)],
      [0.36, 0.68, 0.7, 0.84, 0.42, 0.98, adjustColor(bodyColor, 28)],
      // Accent shards
      [0.42, 0.18, 0.52, 0.14, 0.47, 0.30, accentColor],
      [0.14, 0.42, 0.24, 0.38, 0.20, 0.52, accentColor],
      [0.78, 0.56, 0.88, 0.52, 0.84, 0.68, accentColor],
    ];
    for (const [x1, y1, x2, y2, x3, y3, col] of shards) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x1 * size, y1 * size);
      ctx.lineTo(x2 * size, y2 * size);
      ctx.lineTo(x3 * size, y3 * size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (livery === 'gulf-heritage') {
    // Classic wide endurance center band with dark motorsport pinstripe borders + side sill line
    const cx = size * 0.5;
    const bandW = size * 0.145;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - bandW / 2 - size * 0.012, 0, bandW + size * 0.024, size);
    ctx.fillStyle = accentColor;
    ctx.fillRect(cx - bandW / 2, 0, bandW, size);
    // Lower side rocker heritage band
    ctx.fillRect(size * 0.14, size * 0.12, size * 0.026, size * 0.76);
    ctx.fillRect(size * 0.834, size * 0.12, size * 0.026, size * 0.76);
  } else if (livery === 'carbon-hood') {
    // Exposed dark carbon weave hood & roof decklid contrast wrap
    const hoodX = size * 0.345;
    const hoodW = size * 0.31;
    const hoodH = size * 0.56;
    ctx.fillStyle = adjustColor(accentColor, 0);
    ctx.fillRect(hoodX, 0, hoodW, hoodH);
    const tile = 4;
    for (let y = 0; y < hoodH; y += tile) {
      for (let x = hoodX; x < hoodX + hoodW; x += tile) {
        const ix = (x / tile) | 0;
        const iy = (y / tile) | 0;
        const phase = (ix + iy) % 4;
        ctx.fillStyle = phase < 2 ? adjustColor(accentColor, 10) : adjustColor(accentColor, -8);
        ctx.fillRect(x, y, tile, tile);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(hoodX - 2, 0, 2, hoodH);
    ctx.fillRect(hoodX + hoodW, 0, 2, hoodH);
  } else if (livery === 'checkered-flag') {
    // Tapered motorsport checkered racing flank + accent side spear
    ctx.fillStyle = accentColor;
    ctx.fillRect(size * 0.15, size * 0.18, size * 0.032, size * 0.64);
    ctx.fillRect(size * 0.818, size * 0.18, size * 0.032, size * 0.64);
    const cell = 24;
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 3; col++) {
        if ((row + col) % 2 === 0) {
          const yPos = size * 0.52 + row * cell;
          ctx.fillStyle = accentColor;
          ctx.fillRect(size * 0.185 + col * cell, yPos, cell, cell);
          ctx.fillRect(size * 0.815 - (col + 1) * cell, yPos, cell, cell);
        }
      }
    }
  } else if (livery === 'gt-roundel') {
    // Classic motorsport number roundels on hood + both doors with twin side pinstripes
    ctx.fillStyle = accentColor;
    ctx.fillRect(size * 0.165, size * 0.14, size * 0.018, size * 0.72);
    ctx.fillRect(size * 0.817, size * 0.14, size * 0.018, size * 0.72);

    const drawRoundel = (cx: number, cy: number, r: number) => {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = accentColor;
      ctx.stroke();

      ctx.fillStyle = '#111317';
      ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('15', cx, cy + 2);
      ctx.restore();
    };
    drawRoundel(size * 0.5, size * 0.24, 56);
    drawRoundel(size * 0.235, size * 0.50, 44);
    drawRoundel(size * 0.765, size * 0.50, 44);
  } else if (livery === 'sunset-fade') {
    // Smooth longitudinal aero gradient fade from front nose into accent rear
    const grad = ctx.createLinearGradient(0, size * 0.12, 0, size * 0.92);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0)');
    grad.addColorStop(1, accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (livery === 'apex-chevron') {
    // Sharp multi-chevron forward aero arrows across hood, roof & flanks
    ctx.fillStyle = accentColor;
    for (let k = 0; k < 3; k++) {
      const yBase = size * (0.24 + k * 0.22);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, yBase - size * 0.10);
      ctx.lineTo(size * 0.84, yBase + size * 0.08);
      ctx.lineTo(size * 0.79, yBase + size * 0.08);
      ctx.lineTo(size * 0.5, yBase - size * 0.055);
      ctx.lineTo(size * 0.21, yBase + size * 0.08);
      ctx.lineTo(size * 0.16, yBase + size * 0.08);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBrakeRotorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#525864';
  ctx.fillRect(0, 0, size, size);

  // Concentric brushed steel grooves
  for (let r = 80; r < 245; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,18,24,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes in curved slots
  ctx.fillStyle = '#181b20';
  const spokes = 12;
  for (let s = 0; s < spokes; s++) {
    const baseAngle = (s / spokes) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const r = 120 + k * 30;
      const a = baseAngle + k * 0.08;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTurntableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Deep radial metallic slate
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  grad.addColorStop(0, '#1e222a');
  grad.addColorStop(0.75, '#14171d');
  grad.addColorStop(0.95, '#0e1015');
  grad.addColorStop(1, '#090a0d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric machining rings
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let r = 100; r <= 470; r += 45) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer degree ticks (every 5 degrees, major every 30)
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const rOuter = 478;
    const rInner = isMajor ? 454 : 468;
    ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.55)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = isMajor ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();
  }

  // Outer rim ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 486, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createTireTreadNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Neutral tangent-space normal
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, w, h);

  // In LatheGeometry rotated to wheel axis:
  // u (x: 0..w) = tire circumference, v (y: 0..h) = lateral width (sidewall -> tread -> sidewall)
  // Tread band sits around y = 0.28..0.72 * h
  // Circumferential main rain grooves
  for (const gy of [0.38, 0.46, 0.54, 0.62]) {
    const py = gy * h;
    ctx.fillStyle = 'rgb(128, 185, 230)';
    ctx.fillRect(0, py - 3, w, 2);
    ctx.fillStyle = 'rgb(128, 72, 230)';
    ctx.fillRect(0, py + 1, w, 2);
  }

  // Diagonal V-chevron tread sipes repeating around circumference
  const stepX = 16;
  for (let x = -stepX; x < w + stepX; x += stepX) {
    // Upper tread shoulder chevrons
    ctx.strokeStyle = 'rgb(175, 165, 235)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.28);
    ctx.lineTo(x + 9, h * 0.37);
    ctx.stroke();

    ctx.strokeStyle = 'rgb(82, 92, 235)';
    ctx.beginPath();
    ctx.moveTo(x + 2, h * 0.28);
    ctx.lineTo(x + 11, h * 0.37);
    ctx.stroke();

    // Lower tread shoulder chevrons
    ctx.strokeStyle = 'rgb(175, 92, 235)';
    ctx.beginPath();
    ctx.moveTo(x, h * 0.72);
    ctx.lineTo(x + 9, h * 0.63);
    ctx.stroke();

    ctx.strokeStyle = 'rgb(82, 165, 235)';
    ctx.beginPath();
    ctx.moveTo(x + 2, h * 0.72);
    ctx.lineTo(x + 11, h * 0.63);
    ctx.stroke();

    // Sidewall radial ribbing & shoulder blocks
    ctx.strokeStyle = 'rgb(148, 128, 245)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.08);
    ctx.lineTo(x, h * 0.22);
    ctx.moveTo(x, h * 0.78);
    ctx.lineTo(x, h * 0.92);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTireSidewallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical gradient from dark matte sidewall -> slightly lighter vulcanized contact tread
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#101216');
  grad.addColorStop(0.24, '#14161b');
  grad.addColorStop(0.30, '#1b1e24');
  grad.addColorStop(0.50, '#1f2229');
  grad.addColorStop(0.70, '#1b1e24');
  grad.addColorStop(0.76, '#14161b');
  grad.addColorStop(1.0, '#101216');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle sidewall contour rings
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(0, h * 0.14, w, 2);
  ctx.fillRect(0, h * 0.86, w, 2);

  // Fine tread blocks darken in rain channels
  ctx.fillStyle = 'rgba(7, 8, 10, 0.55)';
  for (const gy of [0.38, 0.46, 0.54, 0.62]) {
    ctx.fillRect(0, gy * h - 1.5, w, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAsphaltNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Deterministic pseudo-random crushed stone micro-relief
  let seed = 9137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const nx = Math.round(128 + (rand() - 0.5) * 66);
    const ny = Math.round(128 + (rand() - 0.5) * 66);
    data[idx] = nx;
    data[idx + 1] = ny;
    data[idx + 2] = 240;
    data[idx + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 160);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHoneycombGrillTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07080a';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#1b1f27';
  ctx.lineWidth = 2.2;
  const r = 10;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 10; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates and downloads a crisp 2048x2048 1:1 UV template PNG matching
 * carBuilder / bikeBuilder UV layout so users can paint or prompt custom skins.
 */
export function downloadVehicleUvTemplatePng(isBike: boolean): void {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark neutral base
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, size, size);

  // Subtle 10% measurement grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i++) {
    const p = (i / 10) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const drawZone = (
    u0: number,
    u1: number,
    y0Frac: number,
    y1Frac: number,
    fill: string,
    stroke: string,
    title: string,
    subtitle: string
  ) => {
    const x = u0 * size;
    const y = y0Frac * size;
    const w = (u1 - u0) * size;
    const h = (y1Frac - y0Frac) * size;

    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + w * 0.5, y + h * 0.5 - 20);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(subtitle, x + w * 0.5, y + h * 0.5 + 22);
  };

  if (isBike) {
    drawZone(0.0, 0.15, 0.0, 1.0, 'rgba(30,41,59,0.55)', '#475569', 'LOWER BELLY', 'U: 0.00 - 0.15');
    drawZone(0.85, 1.0, 0.0, 1.0, 'rgba(30,41,59,0.55)', '#475569', 'LOWER BELLY', 'U: 0.85 - 1.00');
    drawZone(0.15, 0.34, 0.16, 0.66, 'rgba(59,130,246,0.22)', '#60a5fa', 'LEFT FAIRING', 'U: 0.15 - 0.34');
    drawZone(0.66, 0.85, 0.16, 0.66, 'rgba(59,130,246,0.22)', '#60a5fa', 'RIGHT FAIRING', 'U: 0.66 - 0.85');
    drawZone(0.34, 0.66, 0.02, 0.28, 'rgba(245,158,11,0.24)', '#f59e0b', 'FRONT NOSE COWL', 'Top = Nose Tip');
    drawZone(0.34, 0.66, 0.28, 0.58, 'rgba(16,185,129,0.24)', '#34d399', 'FUEL TANK TOP', 'Center Spine');
    drawZone(0.34, 0.66, 0.74, 0.98, 'rgba(244,63,94,0.24)', '#fb7185', 'REAR TAIL COWL', 'Bottom = Tail');
  } else {
    drawZone(0.0, 0.13, 0.0, 1.0, 'rgba(30,41,59,0.55)', '#475569', 'LEFT SILL', 'U: 0.00 - 0.13');
    drawZone(0.87, 1.0, 0.0, 1.0, 'rgba(30,41,59,0.55)', '#475569', 'RIGHT SILL', 'U: 0.87 - 1.00');
    drawZone(0.13, 0.34, 0.04, 0.96, 'rgba(59,130,246,0.22)', '#60a5fa', 'LEFT SIDE FLANK', 'Doors / Fenders / C-Pillar');
    drawZone(0.66, 0.87, 0.04, 0.96, 'rgba(59,130,246,0.22)', '#60a5fa', 'RIGHT SIDE FLANK', 'Doors / Fenders / C-Pillar');
    drawZone(0.34, 0.66, 0.0, 0.42, 'rgba(245,158,11,0.24)', '#f59e0b', 'HOOD & FRONT NOSE', 'Top Edge = Front Bumper');
    drawZone(0.34, 0.66, 0.42, 0.76, 'rgba(16,185,129,0.24)', '#34d399', 'ROOF & A-PILLARS', 'Center Spine U = 0.50');
    drawZone(0.34, 0.66, 0.76, 1.0, 'rgba(244,63,94,0.24)', '#fb7185', 'REAR DECK & TAIL', 'Bottom Edge = Rear Bumper');
  }

  // Centerline axis marker (U = 0.5)
  ctx.setLineDash([18, 14]);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top / Bottom orientation banners
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(size * 0.25, 16, size * 0.5, 58);
  ctx.fillRect(size * 0.25, size - 74, size * 0.5, 58);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ FRONT NOSE (V = 1.0) — 2048 × 2048 UV TEMPLATE ▲', size * 0.5, 45);
  ctx.fillText('▼ REAR TAIL (V = 0.0) — R15 STUDIO 1:1 WRAP ▼', size * 0.5, size - 45);

  const link = document.createElement('a');
  link.download = isBike ? 'r15-studio-bike-uv-2048.png' : 'r15-studio-car-uv-2048.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
