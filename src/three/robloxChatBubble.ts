import * as THREE from 'three';

interface ChatBubbleSlot {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  active: boolean;
  age: number;
  maxAge: number;
  currentY: number;
  targetY: number;
  bubbleWorldH: number;
  text: string;
}

const MAX_BUBBLES = 3;
const BUBBLE_DURATION = 7.5;
const BUBBLE_FADE_OUT = 0.85;
const BUBBLE_POP_IN = 0.22;

// Fixed high-DPI canvas dimensions (NEVER mutated after CanvasTexture creation — eliminates WebGL2 cut/ghost glitches!)
const CANVAS_W = 640;
const CANVAS_H = 260;
const PIXELS_PER_WORLD_UNIT = 185;
const SPRITE_WORLD_W = CANVAS_W / PIXELS_PER_WORLD_UNIT;
const SPRITE_WORLD_H = CANVAS_H / PIXELS_PER_WORLD_UNIT;

const PAD_X = 26;
const PAD_Y = 16;
const TAIL_H = 15;
const BOTTOM_MARGIN = 12;
const SIDE_MARGIN = 22;
const TOP_MARGIN = 14;
const MAX_MESSAGE_CHARS = 180;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  maxTextWidth: number,
  maxLines: number,
): string[] {
  const cleaned = rawText.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_CHARS);
  if (!cleaned) return ['...'];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    let word = words[i];
    // Hard-break long tokens without spaces so text never overflows the bubble box
    while (ctx.measureText(word).width > maxTextWidth && word.length > 1) {
      let cut = word.length - 1;
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxTextWidth) {
        cut--;
      }
      if (current) {
        lines.push(current);
        current = '';
        if (lines.length >= maxLines) break;
      }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
      if (lines.length >= maxLines) break;
    }
    if (lines.length >= maxLines) break;

    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxTextWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          current = '';
          break;
        }
      }
      current = word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize gracefully only if text truly exceeds 4 lines
  const consumedLen = lines.join(' ').length;
  if (lines.length === maxLines && consumedLen < cleaned.length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxTextWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }

  return lines.length > 0 ? lines : ['...'];
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderBubbleCanvas(
  slot: ChatBubbleSlot,
  text: string,
  withTail: boolean,
): void {
  const { ctx } = slot;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  const maxBoxW = CANVAS_W - SIDE_MARGIN * 2;
  const maxTextWidth = maxBoxW - PAD_X * 2;

  // Auto-fit font size for long messages so 1..4 full lines always read crisply with zero clipping
  const fontCandidates: Array<{ fontPx: number; lineHeight: number; maxLines: number }> = [
    { fontPx: 28, lineHeight: 36, maxLines: 2 },
    { fontPx: 24, lineHeight: 31, maxLines: 3 },
    { fontPx: 21, lineHeight: 27, maxLines: 4 },
  ];

  const cleaned = text.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_CHARS) || '...';
  let chosenFontPx = 28;
  let chosenLineH = 36;
  let lines: string[] = [cleaned];

  for (let i = 0; i < fontCandidates.length; i++) {
    const c = fontCandidates[i];
    ctx.font = `700 ${c.fontPx}px "Inter", "Segoe UI", system-ui, -apple-system, sans-serif`;
    const wrapped = wrapLines(ctx, cleaned, maxTextWidth, c.maxLines);
    const fitsCompletely =
      wrapped.length < c.maxLines ||
      !wrapped[wrapped.length - 1].endsWith('…') ||
      i === fontCandidates.length - 1;
    chosenFontPx = c.fontPx;
    chosenLineH = c.lineHeight;
    lines = wrapped;
    if (fitsCompletely) break;
  }

  const font = `700 ${chosenFontPx}px "Inter", "Segoe UI", system-ui, -apple-system, sans-serif`;
  ctx.font = font;

  let measuredW = 0;
  for (let i = 0; i < lines.length; i++) {
    const w = ctx.measureText(lines[i]).width;
    if (w > measuredW) measuredW = w;
  }

  const tailSpace = withTail ? TAIL_H : 0;
  const maxBoxH = CANVAS_H - TOP_MARGIN - BOTTOM_MARGIN - tailSpace;
  const boxW = Math.min(maxBoxW, Math.max(104, Math.ceil(measuredW + PAD_X * 2)));
  const boxH = Math.min(maxBoxH, Math.ceil(lines.length * chosenLineH + PAD_Y * 2));

  // Anchor bottom-center on fixed canvas so sprite.center=(0.5,0) sits cleanly above head with zero crop
  const bx = Math.round((CANVAS_W - boxW) * 0.5);
  const by = Math.round(CANVAS_H - BOTTOM_MARGIN - tailSpace - boxH);
  const radius = Math.min(24, boxH * 0.42);

  // Soft drop shadow + crisp white Roblox BubbleChat fill
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#ffffff';
  drawRoundedRectPath(ctx, bx, by, boxW, boxH, radius);
  ctx.fill();

  if (withTail) {
    const cx = CANVAS_W * 0.5;
    const ty = by + boxH - 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, ty);
    ctx.lineTo(cx, ty + TAIL_H);
    ctx.lineTo(cx + 12, ty);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Clean subtle border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 2.4;
  drawRoundedRectPath(ctx, bx, by, boxW, boxH, radius);
  ctx.stroke();

  if (withTail) {
    const cx = CANVAS_W * 0.5;
    const ty = by + boxH - 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 10.5, ty - 2);
    ctx.lineTo(cx, ty + TAIL_H - 1.5);
    ctx.lineTo(cx + 10.5, ty - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp charcoal text centered inside the bubble
  ctx.font = font;
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textBlockH = lines.length * chosenLineH;
  const startY = by + (boxH - textBlockH) * 0.5 + chosenLineH * 0.5;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], CANVAS_W * 0.5, startY + i * chosenLineH, boxW - PAD_X * 1.4);
  }
  ctx.restore();

  slot.bubbleWorldH = (boxH + tailSpace + 8) / PIXELS_PER_WORLD_UNIT;
  slot.texture.needsUpdate = true;
}

/**
 * Roblox-style overhead 3D BubbleChat stack that floats above a character's head.
 * Uses fixed 640x260 CanvasTextures (zero WebGL texture-resize ghosting) with auto-fit
 * multi-line wrapping up to 4 lines / 180 chars and up to 3 stacked bubbles.
 */
export class RobloxChatBubbleStack {
  public readonly group: THREE.Group;
  private readonly slots: ChatBubbleSlot[] = [];
  private readonly activeOrder: ChatBubbleSlot[] = [];
  private disposed = false;

  constructor(private readonly baseHeight = 2.45) {
    this.group = new THREE.Group();
    this.group.name = 'RobloxChatBubbleStack';
    this.group.position.set(0, baseHeight, 0);

    for (let i = 0; i < MAX_BUBBLES; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;
      const ctx = canvas.getContext('2d')!;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.generateMipmaps = false;

      const material = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        opacity: 0,
      });

      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 25 + i;
      sprite.center.set(0.5, 0);
      sprite.scale.set(SPRITE_WORLD_W, SPRITE_WORLD_H, 1);
      this.group.add(sprite);

      this.slots.push({
        sprite,
        material,
        texture,
        canvas,
        ctx,
        active: false,
        age: 0,
        maxAge: BUBBLE_DURATION,
        currentY: 0,
        targetY: 0,
        bubbleWorldH: 0.44,
        text: '',
      });
    }
  }

  public pushMessage(rawText: string): void {
    if (this.disposed) return;
    const text = rawText.replace(/\s+/g, ' ').trim();
    if (!text) return;

    if (this.activeOrder.length > 0) {
      const prevNewest = this.activeOrder[0];
      renderBubbleCanvas(prevNewest, prevNewest.text, false);
    }

    let slot = this.slots.find((s) => !s.active);
    if (!slot) {
      slot = this.activeOrder.pop()!;
    }

    slot.active = true;
    slot.age = 0;
    slot.maxAge = BUBBLE_DURATION;
    slot.text = text;
    slot.currentY = -0.12;
    slot.targetY = 0;
    renderBubbleCanvas(slot, text, true);

    slot.sprite.visible = true;
    slot.sprite.position.set(0, slot.currentY, 0);
    slot.sprite.scale.set(SPRITE_WORLD_W * 0.45, SPRITE_WORLD_H * 0.45, 1);
    slot.material.opacity = 0;

    this.activeOrder.unshift(slot);
    this.recomputeStackTargets();
  }

  private recomputeStackTargets(): void {
    let cursorY = 0;
    for (let i = 0; i < this.activeOrder.length; i++) {
      const s = this.activeOrder[i];
      s.targetY = cursorY;
      cursorY += s.bubbleWorldH + 0.08;
    }
  }

  public update(dt: number, heightOffset = 0): void {
    if (this.disposed) return;
    this.group.position.y = this.baseHeight + heightOffset;
    if (this.activeOrder.length === 0) return;

    const clampedDt = Math.min(Math.max(dt, 0.001), 0.1);
    const yLerp = 1 - Math.exp(-14 * clampedDt);
    let removedAny = false;

    for (let i = this.activeOrder.length - 1; i >= 0; i--) {
      const s = this.activeOrder[i];
      s.age += clampedDt;

      if (s.age >= s.maxAge) {
        s.active = false;
        s.sprite.visible = false;
        s.material.opacity = 0;
        this.activeOrder.splice(i, 1);
        removedAny = true;
        continue;
      }

      s.currentY += (s.targetY - s.currentY) * yLerp;
      s.sprite.position.y = s.currentY;

      let popScale = 1;
      if (s.age < BUBBLE_POP_IN) {
        const t = s.age / BUBBLE_POP_IN;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const p = t - 1;
        popScale = Math.max(0.35, 1 + c3 * p * p * p + c1 * p * p);
      }

      const ageRankScale = i === 0 ? 1 : i === 1 ? 0.94 : 0.88;
      const finalScale = popScale * ageRankScale;
      s.sprite.scale.set(SPRITE_WORLD_W * finalScale, SPRITE_WORLD_H * finalScale, 1);

      const fadeIn = Math.min(1, s.age / 0.12);
      const remaining = s.maxAge - s.age;
      const fadeOut = remaining < BUBBLE_FADE_OUT ? Math.max(0, remaining / BUBBLE_FADE_OUT) : 1;
      const rankAlpha = i === 0 ? 0.98 : i === 1 ? 0.88 : 0.75;
      s.material.opacity = fadeIn * fadeOut * rankAlpha;
    }

    if (removedAny) {
      if (this.activeOrder.length > 0) {
        renderBubbleCanvas(this.activeOrder[0], this.activeOrder[0].text, true);
      }
      this.recomputeStackTargets();
    }
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public hasActiveBubbles(): boolean {
    return this.activeOrder.length > 0;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].texture.dispose();
      this.slots[i].material.dispose();
    }
    this.activeOrder.length = 0;
    this.slots.length = 0;
  }
}
