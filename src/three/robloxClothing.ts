import * as THREE from 'three';
import type { FaceExpression, OutfitRecord } from '../types/rig';
import { TEMPLATE_H, TEMPLATE_W } from './robloxUVs';

export const USER_SHIRT_TEMPLATE_URL = '/assets/aistudio/Template-Shirts-R15_c87e4dfb.png';
export const USER_PANTS_TEMPLATE_URL = '/assets/aistudio/Template-Pants-R15_c57244d5.png';

export const DEFAULT_OUTFITS: OutfitRecord[] = [
  {
    id: 'lipstick-kiss-suit',
    name: 'Lipstick Kiss White Shirt',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:lipstick-kiss-shirt',
    pantsSrc: 'builtin:lipstick-kiss-pants',
    swatchPrimary: '#f8fafc',
    swatchSecondary: '#dc2626',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'messyAnime',
      hairColor: '#1b1615',
      faceExpression: 'smirk',
      headphones: false,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'christmas-santa-knit',
    name: 'Cozy Santa Knit',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:christmas-santa-shirt',
    pantsSrc: 'builtin:christmas-santa-pants',
    swatchPrimary: '#b91c1c',
    swatchSecondary: '#f8fafc',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'messyAnime',
      hairColor: '#151316',
      faceExpression: 'cool',
      headphones: false,
      accessories: {
        headpieceStyle: 'santaHat',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'crimson-arcane-overlord',
    name: 'Crimson Arcane Overlord',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:crimson-arcane-shirt',
    pantsSrc: 'builtin:crimson-arcane-pants',
    swatchPrimary: '#0c0a0d',
    swatchSecondary: '#ef4444',
    presetLook: {
      skinColor: '#09090d',
      hairStyle: 'messyAnime',
      hairColor: '#1a0a0d',
      faceExpression: 'crimsonArcane',
      headphones: false,
      accessories: {
        headpieceStyle: 'crimsonArcaneCrown',
        wingStyle: 'crimsonArcaneSword',
        shoulderStyle: 'crimsonArcanePauldrons',
        auraStyle: 'crimsonSoulWisps',
        capeStyle: 'shadow',
        capeColor: '#140608',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'money-heist-robber',
    name: 'Money Heist Robber',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:money-heist-shirt',
    pantsSrc: 'builtin:money-heist-pants',
    swatchPrimary: '#dc2626',
    swatchSecondary: '#18181b',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'none',
      hairColor: '#18181b',
      faceExpression: 'cool',
      headphones: false,
      accessories: {
        headpieceStyle: 'daliMaskHood',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'akatsuki-rogue',
    name: 'Akatsuki Rogue Cloak',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:akatsuki-shirt',
    pantsSrc: 'builtin:akatsuki-pants',
    swatchPrimary: '#0d0d12',
    swatchSecondary: '#dc2626',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'spiky',
      hairColor: '#111218',
      faceExpression: 'crimsonFierce',
      headphones: false,
      accessories: {
        headpieceStyle: 'akatsukiStrawHat',
        wingStyle: 'none',
        shoulderStyle: 'akatsukiCollar',
        auraStyle: 'none',
        capeStyle: 'shadow',
        capeColor: '#0e0e13',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'hogwarts-wizard',
    name: 'Hogwarts Gryffindor',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:hogwarts-shirt',
    pantsSrc: 'builtin:hogwarts-pants',
    swatchPrimary: '#14151a',
    swatchSecondary: '#991b1b',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'messyAnime',
      hairColor: '#1c1512',
      faceExpression: 'determined',
      headphones: false,
      accessories: {
        headpieceStyle: 'wizardGlasses',
        wingStyle: 'none',
        shoulderStyle: 'gryffindorScarf',
        auraStyle: 'none',
        capeStyle: 'shadow',
        capeColor: '#121318',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'squid-game-pink-guard',
    name: 'Squid Game Pink Guard',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:squid-pink-guard-shirt',
    pantsSrc: 'builtin:squid-pink-guard-pants',
    swatchPrimary: '#e11d74',
    swatchSecondary: '#111216',
    presetLook: {
      skinColor: '#111216',
      hairStyle: 'none',
      hairColor: '#111216',
      faceExpression: 'cool',
      headphones: false,
      accessories: {
        headpieceStyle: 'squidGuardSquare',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'squid-game-green',
    name: 'Player 456 Tracksuit',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:squid-game-shirt',
    pantsSrc: 'builtin:squid-game-pants',
    swatchPrimary: '#0e6b5b',
    swatchSecondary: '#f8fafc',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'messyAnime',
      hairColor: '#1b1615',
      faceExpression: 'cool',
      headphones: false,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'psycho-doctor',
    name: 'Psycho Doctor (Admin)',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:psycho-doctor-shirt',
    pantsSrc: 'builtin:psycho-doctor-pants',
    swatchPrimary: '#f8fafc',
    swatchSecondary: '#0ea5e9',
    presetLook: {
      skinColor: '#f5decb',
      hairStyle: 'messyAnime',
      hairColor: '#d1d5db',
      faceExpression: 'crimsonFierce',
      headphones: false,
      accessories: {
        headpieceStyle: 'doctorAngerVein',
        wingStyle: 'giantSyringe',
        shoulderStyle: 'doctorStethoscope',
        auraStyle: 'none',
        capeStyle: 'hero',
        capeColor: '#f8fafc',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'pink-gingham-ribbon',
    name: 'Pink Gingham Ribbon',
    category: 'Built-in',
    gender: 'girl',
    shirtSrc: 'builtin:girl-pink-gingham-shirt',
    pantsSrc: 'builtin:girl-pink-gingham-pants',
    swatchPrimary: '#fbcfe8',
    swatchSecondary: '#18181b',
    presetLook: {
      bodyType: 'girl',
      skinColor: '#f5decb',
      hairStyle: 'longWavy',
      hairColor: '#2e1e19',
      faceExpression: 'girlSweet',
      headphones: false,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'snowy-bow-street',
    name: 'Snowy Bow Street',
    category: 'Built-in',
    gender: 'girl',
    shirtSrc: 'builtin:girl-snowy-bow-shirt',
    pantsSrc: 'builtin:girl-snowy-bow-pants',
    swatchPrimary: '#18181f',
    swatchSecondary: '#f8fafc',
    presetLook: {
      bodyType: 'girl',
      skinColor: '#f5decb',
      hairStyle: 'longWavy',
      hairColor: '#f1f4f8',
      faceExpression: 'girlDoll',
      headphones: false,
      accessories: {
        headpieceStyle: 'backwardsCap',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'kitty-bow-y2k',
    name: 'Kitty Bow Y2K',
    category: 'Built-in',
    gender: 'girl',
    shirtSrc: 'builtin:girl-kitty-y2k-shirt',
    pantsSrc: 'builtin:girl-kitty-y2k-pants',
    swatchPrimary: '#16171d',
    swatchSecondary: '#e2e8f0',
    presetLook: {
      bodyType: 'girl',
      skinColor: '#f4d0b6',
      hairStyle: 'longWavy',
      hairColor: '#2e1e19',
      faceExpression: 'girlWink',
      headphones: false,
      accessories: {
        headpieceStyle: 'catBowHeadphones',
        wingStyle: 'none',
        shoulderStyle: 'kittyPurse',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'sky-star-aesthetic',
    name: 'Sky Star Aesthetic',
    category: 'Built-in',
    gender: 'girl',
    shirtSrc: 'builtin:girl-sky-star-shirt',
    pantsSrc: 'builtin:girl-sky-star-pants',
    swatchPrimary: '#93c5fd',
    swatchSecondary: '#ffffff',
    presetLook: {
      bodyType: 'girl',
      skinColor: '#e8b896',
      hairStyle: 'longWavy',
      hairColor: '#3d241b',
      faceExpression: 'girlHappyLaugh',
      headphones: false,
      accessories: {
        headpieceStyle: 'skyStarHeadphones',
        wingStyle: 'none',
        shoulderStyle: 'skyStarPurse',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'obsidian-wolf-slayer',
    name: 'Obsidian Wolf Slayer',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:wolf-slayer-shirt',
    pantsSrc: 'builtin:wolf-slayer-pants',
    swatchPrimary: '#16181e',
    swatchSecondary: '#60a5fa',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#f5e8de',
      hairStyle: 'messyAnime',
      hairColor: '#f1f3f6',
      faceExpression: 'crimsonDrowsy',
      headphones: false,
      accessories: {
        headpieceStyle: 'wolfEars',
        wingStyle: 'obsidianGreatsword',
        wingScale: 1.06,
        shoulderStyle: 'wolfMantle',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'phantom-wraith-striker',
    name: 'Phantom Wraith Striker',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:phantom-striker-shirt',
    pantsSrc: 'builtin:phantom-striker-pants',
    swatchPrimary: '#f8fafc',
    swatchSecondary: '#18181b',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#f6dcc8',
      hairStyle: 'messyAnime',
      hairColor: '#f8fafc',
      faceExpression: 'crimsonFierce',
      headphones: false,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'phantomSpirit',
        wingScale: 1.08,
        shoulderStyle: 'none',
        auraStyle: 'phantomMist',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'cobalt-crystal-reaper',
    name: 'Cobalt Crystal Reaper',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:cobalt-reaper-shirt',
    pantsSrc: 'builtin:cobalt-reaper-pants',
    swatchPrimary: '#0c101b',
    swatchSecondary: '#1d4ed8',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#f3e5d8',
      hairStyle: 'messyAnime',
      hairColor: '#eef2f7',
      faceExpression: 'cobaltReaper',
      headphones: false,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'cobaltQuad',
        wingScale: 1.12,
        shoulderStyle: 'cobaltReaper',
        auraStyle: 'cobaltCrystal',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'dark-blue-flame',
    name: 'DARK Blue Flame',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:darkflame-shirt',
    pantsSrc: 'builtin:darkflame-pants',
    swatchPrimary: '#0a0d16',
    swatchSecondary: '#2563eb',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#f4eee8',
      hairStyle: 'messyAnime',
      hairColor: '#0e1320',
      faceExpression: 'cool',
      headphones: false,
      accessories: {
        headpieceStyle: 'blueFlameHorns',
        wingStyle: 'twinKatanas',
        wingScale: 1.05,
        shoulderStyle: 'blueFlame',
        auraStyle: 'blueFlameAura',
        capeStyle: 'none',
        headphoneStyle: 'none',
      },
    },
  },
  {
    id: 'ce914c-crimson',
    name: 'CE914C Crimson',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:ce914c-shirt',
    pantsSrc: 'builtin:ce914c-pants',
    swatchPrimary: '#6b0f18',
    swatchSecondary: '#181a1f',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#ece9e6',
      hairStyle: 'messyAnime',
      hairColor: '#a8a4a2',
      faceExpression: 'aesthetic',
      headphones: true,
      accessories: {
        headpieceStyle: 'none',
        wingStyle: 'none',
        shoulderStyle: 'none',
        auraStyle: 'none',
        capeStyle: 'none',
        headphoneStyle: 'studio',
      },
    },
  },
  {
    id: 'r15-reference-template',
    name: 'R15 Reference Template',
    category: 'Template',
    gender: 'unisex',
    shirtSrc: USER_SHIRT_TEMPLATE_URL,
    pantsSrc: USER_PANTS_TEMPLATE_URL,
    swatchPrimary: '#df2323',
    swatchSecondary: '#0074bd',
  },
  {
    id: 'urban-streetwear',
    name: 'Varsity Streetwear',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:streetwear-shirt',
    pantsSrc: 'builtin:streetwear-pants',
    swatchPrimary: '#1e293b',
    swatchSecondary: '#f59e0b',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#f2c9a0',
      hairStyle: 'spiky',
      hairColor: '#1e293b',
      faceExpression: 'cool',
      headphones: false,
    },
  },
  {
    id: 'cyber-tactical',
    name: 'Tactical Recon',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:tactical-shirt',
    pantsSrc: 'builtin:tactical-pants',
    swatchPrimary: '#27272a',
    swatchSecondary: '#38bdf8',
    presetLook: {
      bodyType: 'boy',
      skinColor: '#e8be9e',
      hairStyle: 'fade',
      hairColor: '#18181b',
      faceExpression: 'determined',
      headphones: false,
    },
  },
  {
    id: 'classic-studio',
    name: 'Denim Classic',
    category: 'Built-in',
    gender: 'unisex',
    shirtSrc: 'builtin:denim-shirt',
    pantsSrc: 'builtin:denim-pants',
    swatchPrimary: '#2563eb',
    swatchSecondary: '#e2e8f0',
  },
  {
    id: 'sport-striker',
    name: 'Striker #10 Kit',
    category: 'Built-in',
    gender: 'boy',
    shirtSrc: 'builtin:sport-shirt',
    pantsSrc: 'builtin:sport-pants',
    swatchPrimary: '#dc2626',
    swatchSecondary: '#0f172a',
  },
];

// Cache for loaded / generated 585x559 HTMLCanvasElement sources
const templateSourceCache = new Map<string, HTMLCanvasElement>();

function makeBlankCanvas(w = TEMPLATE_W, h = TEMPLATE_H): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawNoiseOverlay(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 0.045) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let py = y; py < y + h; py += 2) {
    for (let px = x; px < x + w; px += 2) {
      const v = ((px * 13 + py * 29) ^ (px * 7)) & 255;
      ctx.fillStyle = v > 128 ? '#ffffff' : '#000000';
      ctx.fillRect(px, py, 2, 2);
    }
  }
  ctx.restore();
}

/** Paints all 6 Torso template boxes with a helper callback */
function fillTorsoBoxes(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(231, 8, 128, 64); // UP
  ctx.fillRect(231, 74, 128, 128); // FRONT
  ctx.fillRect(231, 204, 128, 64); // DOWN
  ctx.fillRect(165, 74, 64, 128); // R
  ctx.fillRect(361, 74, 64, 128); // L
  ctx.fillRect(427, 74, 128, 128); // BACK
}

/** Paints both Right & Left Limb template regions (arms on Shirt, legs on Pants) */
function fillLimbBoxes(ctx: CanvasRenderingContext2D, color: string, height = 128, includeCaps = true) {
  ctx.fillStyle = color;
  // Right limb sides
  ctx.fillRect(19, 355, 64, height);
  ctx.fillRect(85, 355, 64, height);
  ctx.fillRect(151, 355, 64, height);
  ctx.fillRect(217, 355, 64, height);
  // Left limb sides
  ctx.fillRect(308, 355, 64, height);
  ctx.fillRect(374, 355, 64, height);
  ctx.fillRect(440, 355, 64, height);
  ctx.fillRect(506, 355, 64, height);

  if (includeCaps) {
    ctx.fillRect(217, 289, 64, 64); // R U
    ctx.fillRect(308, 289, 64, 64); // L U
    if (height >= 128) {
      ctx.fillRect(217, 485, 64, 64); // R D
      ctx.fillRect(308, 485, 64, 64); // L D
    }
  }
}

/** Helper to draw a horizontal band across all 8 limb side panels */
function drawLimbBand(ctx: CanvasRenderingContext2D, yStart: number, bandH: number, color: string) {
  ctx.fillStyle = color;
  for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
    ctx.fillRect(x, 355 + yStart, 64, bandH);
  }
}

function generateBuiltInTemplate(key: string): HTMLCanvasElement {
  const [canvas, ctx] = makeBlankCanvas();

  if (key === 'builtin:streetwear-shirt') {
    // Charcoal hoodie torso + cream sleeves + amber stripes + gold chest emblem + open cuffs showing hands
    fillTorsoBoxes(ctx, '#1e2430');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.04);

    // Hoodie neck opening (transparent so skin/neck shows)
    ctx.clearRect(272, 74, 46, 16);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(272, 74, 46, 17);

    // Drawstrings
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(284, 90, 4, 32);
    ctx.fillRect(302, 90, 4, 32);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(283, 120, 6, 5);
    ctx.fillRect(301, 120, 6, 5);

    // Varsity chest stripe & graphic badge on FRONT
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(231, 134, 128, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(231, 146, 128, 4);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('R15', 295, 122);

    // Kangaroo pocket & ribbed hem on FRONT & BACK
    ctx.fillStyle = '#141923';
    ctx.fillRect(253, 158, 84, 32);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(253, 158, 84, 32);
    // Ribbed waist hem across all 4 torso sides
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#0f131b';
      ctx.fillRect(rx, 189, rw, 13);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(rx, 187, rw, 3);
    }

    // Hood drape on BACK
    ctx.fillStyle = '#293244';
    ctx.fillRect(450, 76, 82, 42);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(466, 134, 50, 8);

    // Long sleeves down to wrist (height 94px, leaving hand skin transparent!)
    fillLimbBoxes(ctx, '#e2e8f0', 94, true);
    drawLimbBand(ctx, 0, 26, '#1e2430'); // Raglan shoulder cap
    drawLimbBand(ctx, 26, 6, '#f59e0b');
    drawLimbBand(ctx, 80, 14, '#1e2430'); // Ribbed wrist cuff
    drawLimbBand(ctx, 77, 3, '#f59e0b');
  } else if (key === 'builtin:streetwear-pants') {
    // Cargo joggers + belt + laced sneakers with crisp white soles
    fillTorsoBoxes(ctx, '#262b36');
    // Waistband & amber belt buckle on lower torso
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#11151d';
      ctx.fillRect(rx, 170, rw, 10);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(284, 171, 22, 8);

    // Cargo legs down to ankles (height 96px)
    fillLimbBoxes(ctx, '#2b3240', 96, true);
    drawNoiseOverlay(ctx, 19, 355, 550, 96, 0.04);
    // Side cargo pockets on outer leg panels (R on right leg x=151, L on left leg x=374)
    for (const px of [151, 374]) {
      ctx.fillStyle = '#1e2430';
      ctx.fillRect(px + 10, 385, 44, 34);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(px + 10, 385, 44, 5);
    }
    // Jogger ankle cuffs
    drawLimbBand(ctx, 84, 12, '#141821');
    // Sneakers on foot section (y=96..128)
    drawLimbBand(ctx, 96, 22, '#f8fafc');
    drawLimbBand(ctx, 96, 10, '#1e2430');
    drawLimbBand(ctx, 118, 10, '#f59e0b'); // Outsole accent
    // Shoe laces on front foot faces (Right F=217, Left F=308)
    for (const fx of [217, 308]) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(fx + 18, 452, 28, 22);
      ctx.fillStyle = '#f8fafc';
      for (let ly = 456; ly <= 468; ly += 5) {
        ctx.fillRect(fx + 20, ly, 24, 2);
      }
    }
    // Shoe soles on D faces
    ctx.fillStyle = '#1e2430';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(225, 493, 48, 48);
    ctx.fillRect(316, 493, 48, 48);
  } else if (key === 'builtin:tactical-shirt') {
    fillTorsoBoxes(ctx, '#23272e');
    // Chest armor plates & cyan tech trim
    ctx.fillStyle = '#313742';
    ctx.fillRect(243, 86, 104, 48);
    ctx.fillRect(248, 140, 94, 36);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(243, 86, 104, 48);
    // Back reactor vent detail
    ctx.fillStyle = '#181c22';
    ctx.fillRect(455, 92, 72, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(475, 104, 32, 6);
    ctx.fillRect(475, 118, 32, 6);
    ctx.fillRect(475, 132, 32, 6);

    // Tactical sleeves + fingerless gloves
    fillLimbBoxes(ctx, '#282d36', 112, true);
    drawLimbBand(ctx, 0, 24, '#363d49'); // Shoulder pad
    drawLimbBand(ctx, 22, 3, '#38bdf8');
    drawLimbBand(ctx, 50, 14, '#1b1f26'); // Elbow guard
    drawLimbBand(ctx, 90, 22, '#14171c'); // Tactical glove
    drawLimbBand(ctx, 90, 3, '#38bdf8');
  } else if (key === 'builtin:tactical-pants') {
    fillTorsoBoxes(ctx, '#1c2026');
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#363d49';
      ctx.fillRect(rx, 170, rw, 14);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(280, 173, 30, 8);

    fillLimbBoxes(ctx, '#22262e', 128, true);
    drawLimbBand(ctx, 42, 20, '#363d49'); // Knee armor pads
    drawLimbBand(ctx, 42, 3, '#38bdf8');
    drawLimbBand(ctx, 88, 40, '#14171d'); // Combat boots
    drawLimbBand(ctx, 118, 10, '#334155');
  } else if (key === 'builtin:denim-shirt') {
    // Classic blue denim jacket open over crisp white tee
    fillTorsoBoxes(ctx, '#2563eb');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.06);
    // White inner tee on center of FRONT
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(268, 74, 54, 128);
    // Collar cutout
    ctx.clearRect(278, 74, 34, 14);
    // Denim jacket lapel stitching & brass buttons
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(236, 78, 28, 120);
    ctx.strokeRect(326, 78, 28, 120);
    ctx.fillStyle = '#fbbf24';
    for (let by = 92; by <= 178; by += 24) {
      ctx.fillRect(260, by, 4, 4);
      ctx.fillRect(326, by, 4, 4);
    }
    // Sleeves rolled slightly above wrist
    fillLimbBoxes(ctx, '#2563eb', 88, true);
    drawLimbBand(ctx, 76, 12, '#60a5fa'); // Rolled denim cuff
  } else if (key === 'builtin:denim-pants') {
    fillTorsoBoxes(ctx, '#1e3a8a');
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#78350f'; // Leather belt
      ctx.fillRect(rx, 170, rw, 10);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(286, 171, 18, 8);

    fillLimbBoxes(ctx, '#1d4ed8', 102, true);
    drawNoiseOverlay(ctx, 19, 355, 550, 102, 0.06);
    drawLimbBand(ctx, 94, 8, '#93c5fd'); // Rolled jeans hem
    drawLimbBand(ctx, 102, 26, '#f8fafc'); // White canvas sneakers
    drawLimbBand(ctx, 120, 8, '#cbd5e1');
    ctx.fillStyle = '#334155';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:sport-shirt') {
    // Crimson & Navy athletic jersey with short sleeves (exposing lower arms!)
    fillTorsoBoxes(ctx, '#dc2626');
    // Navy side stripes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(165, 74, 64, 128);
    ctx.fillRect(361, 74, 64, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(193, 74, 8, 128);
    ctx.fillRect(389, 74, 8, 128);

    // Collar
    ctx.clearRect(274, 74, 42, 16);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(274, 74, 42, 17);

    // Front crest & Back number 10
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('10', 295, 148);
    ctx.font = 'bold 54px Outfit, sans-serif';
    ctx.fillText('10', 491, 154);

    // Short sleeves only (height 46px — rest of arm stays transparent to show skin!)
    fillLimbBoxes(ctx, '#dc2626', 46, true);
    drawLimbBand(ctx, 38, 8, '#0f172a');
    drawLimbBand(ctx, 35, 3, '#f8fafc');
  } else if (key === 'builtin:sport-pants') {
    // Athletic shorts (upper thigh only -> transparent calf revealing skin -> high socks + cleats!)
    fillTorsoBoxes(ctx, '#0f172a');
    fillLimbBoxes(ctx, '#0f172a', 46, true);
    drawLimbBand(ctx, 40, 6, '#dc2626');
    // High athletic socks starting at y=74
    drawLimbBand(ctx, 74, 28, '#f8fafc');
    drawLimbBand(ctx, 78, 5, '#dc2626');
    drawLimbBand(ctx, 86, 5, '#dc2626');
    // Cleats
    drawLimbBand(ctx, 102, 26, '#0f172a');
    drawLimbBand(ctx, 118, 10, '#dc2626');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:ce914c-shirt') {
    // Deep wine-crimson velvet/leather tailored jacket + rose-pink double contrast stitching
    // + white collared shirt + crimson satin tie + silver chain necklace with pendant
    fillTorsoBoxes(ctx, '#4f080e');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.055);

    // Rich dark shaded fabric depth & bevel edge vignette across torso panels
    const shadePanel = (x: number, y: number, w: number, h: number) => {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, 'rgba(130, 16, 26, 0.42)');
      grad.addColorStop(0.5, 'rgba(65, 5, 11, 0.12)');
      grad.addColorStop(1, 'rgba(18, 2, 4, 0.56)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle diagonal fabric fold highlights
      ctx.strokeStyle = 'rgba(170, 32, 44, 0.16)';
      ctx.lineWidth = 4;
      for (let fy = y + 18; fy < y + h; fy += 24) {
        ctx.beginPath();
        ctx.moveTo(x + 4, fy);
        ctx.quadraticCurveTo(x + w * 0.5, fy + 8, x + w - 4, fy - 4);
        ctx.stroke();
      }
      // Dark seam border
      ctx.strokeStyle = 'rgba(16, 2, 4, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    };

    shadePanel(231, 74, 128, 128); // FRONT
    shadePanel(427, 74, 128, 128); // BACK
    shadePanel(165, 74, 64, 128); // R
    shadePanel(361, 74, 64, 128); // L
    shadePanel(231, 8, 128, 64); // UP

    // Crisp white dress shirt deep V-opening on FRONT (x=231..359, center=295)
    ctx.fillStyle = '#eceef2';
    ctx.beginPath();
    ctx.moveTo(260, 74);
    ctx.lineTo(330, 74);
    ctx.lineTo(295, 194);
    ctx.closePath();
    ctx.fill();

    // Subtle soft shirt shadow creases near collar & jacket edges
    const shirtShade = ctx.createLinearGradient(260, 74, 330, 74);
    shirtShade.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
    shirtShade.addColorStop(0.3, 'rgba(15, 23, 42, 0)');
    shirtShade.addColorStop(0.7, 'rgba(15, 23, 42, 0)');
    shirtShade.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
    ctx.fillStyle = shirtShade;
    ctx.beginPath();
    ctx.moveTo(260, 74);
    ctx.lineTo(330, 74);
    ctx.lineTo(295, 194);
    ctx.closePath();
    ctx.fill();

    // White folded shirt collar flaps
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(266, 74);
    ctx.lineTo(290, 96);
    ctx.lineTo(278, 108);
    ctx.lineTo(260, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(324, 74);
    ctx.lineTo(300, 96);
    ctx.lineTo(312, 108);
    ctx.lineTo(330, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck skin scoop at top center of FRONT (transparent alpha)
    ctx.clearRect(276, 74, 38, 10);

    // Crimson satin necktie (knot + tapered blade)
    const tieGrad = ctx.createLinearGradient(286, 94, 304, 186);
    tieGrad.addColorStop(0, '#b52335');
    tieGrad.addColorStop(0.55, '#8c1422');
    tieGrad.addColorStop(1, '#5c0913');
    ctx.fillStyle = tieGrad;
    // Tie blade
    ctx.beginPath();
    ctx.moveTo(290, 104);
    ctx.lineTo(300, 104);
    ctx.lineTo(305, 178);
    ctx.lineTo(295, 192);
    ctx.lineTo(285, 178);
    ctx.closePath();
    ctx.fill();
    // Tie knot
    ctx.fillStyle = '#a61e2e';
    ctx.beginPath();
    ctx.moveTo(287, 94);
    ctx.lineTo(303, 94);
    ctx.lineTo(300, 106);
    ctx.lineTo(290, 106);
    ctx.closePath();
    ctx.fill();

    // Silver beaded chain necklace & mini cross pendant draped across collar
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([2, 1.5]);
    ctx.beginPath();
    ctx.moveTo(260, 76);
    ctx.quadraticCurveTo(295, 104, 330, 76);
    ctx.stroke();
    ctx.setLineDash([]);
    // Pendant
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(293.5, 92, 3, 11);
    ctx.fillRect(290.5, 95, 9, 2.5);

    // Rose-pink contrast double stitching on jacket lapels, princess seams & hem
    ctx.strokeStyle = '#d88b94';
    ctx.lineWidth = 2;
    // Left & right jacket lapel outline
    ctx.beginPath();
    ctx.moveTo(234, 78);
    ctx.lineTo(256, 78);
    ctx.lineTo(270, 114);
    ctx.lineTo(252, 116);
    ctx.lineTo(234, 104);
    ctx.moveTo(356, 78);
    ctx.lineTo(334, 78);
    ctx.lineTo(320, 114);
    ctx.lineTo(338, 116);
    ctx.lineTo(356, 104);
    ctx.stroke();

    // Horizontal chest seam + vertical twin panel stripes on FRONT
    ctx.beginPath();
    ctx.moveTo(232, 134);
    ctx.lineTo(276, 134);
    ctx.moveTo(314, 134);
    ctx.lineTo(358, 134);
    // Double vertical tailored lines
    ctx.moveTo(252, 134);
    ctx.lineTo(252, 198);
    ctx.moveTo(257, 134);
    ctx.lineTo(257, 198);
    ctx.moveTo(333, 134);
    ctx.lineTo(333, 198);
    ctx.moveTo(338, 134);
    ctx.lineTo(338, 198);
    ctx.stroke();

    // Matching contrast stitching wrapping sides & back
    for (const [rx, rw] of [[165, 64], [361, 64], [427, 128]]) {
      ctx.strokeStyle = '#d88b94';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, 134);
      ctx.lineTo(rx + rw, 134);
      ctx.moveTo(rx, 195);
      ctx.lineTo(rx + rw, 195);
      ctx.stroke();
    }
    // Back vertical tailoring lines
    ctx.beginPath();
    ctx.moveTo(462, 78);
    ctx.lineTo(462, 196);
    ctx.moveTo(520, 78);
    ctx.lineTo(520, 196);
    ctx.stroke();

    // Long deep crimson velvet sleeves down to wrist (height 118px, leaving bottom palm skin clean)
    fillLimbBoxes(ctx, '#4d080e', 118, true);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      shadePanel(x, 355, 64, 118);
    }
    shadePanel(217, 289, 64, 64);
    shadePanel(308, 289, 64, 64);

    // Iconic rose-pink horizontal double-stitch band across upper-mid sleeves
    drawLimbBand(ctx, 44, 2, '#d88b94');
    drawLimbBand(ctx, 49, 2, '#b96772');
    // Subtle dark cuff border at wrist
    drawLimbBand(ctx, 112, 6, '#260306');
  } else if (key === 'builtin:ce914c-pants') {
    // Charcoal-black baggy streetwear jeans + metallic silver waist/belt trim + smoke-gray cyber-sigil print + brown shoes
    fillTorsoBoxes(ctx, '#14161a');
    fillLimbBoxes(ctx, '#14161a', 112, true);
    drawNoiseOverlay(ctx, 19, 355, 550, 112, 0.045);

    // Subtle dark denim shading folds on all 8 leg faces
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      const lg = ctx.createLinearGradient(x, 355, x + 64, 467);
      lg.addColorStop(0, 'rgba(55, 62, 74, 0.28)');
      lg.addColorStop(0.5, 'rgba(10, 12, 16, 0.1)');
      lg.addColorStop(1, 'rgba(5, 6, 8, 0.52)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 355, 64, 112);

      // Distressed silver-metallic studded trim band near upper pocket/hip
      const metalGrad = ctx.createLinearGradient(x, 358, x + 64, 366);
      metalGrad.addColorStop(0, '#64748b');
      metalGrad.addColorStop(0.35, '#e2e8f0');
      metalGrad.addColorStop(0.65, '#475569');
      metalGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = metalGrad;
      ctx.fillRect(x + 2, 359, 60, 6);
    }

    // Metallic belt & buckle along lower torso waistband
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#1f242d';
      ctx.fillRect(rx, 170, rw, 12);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(rx, 174, rw, 4);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(281, 170, 28, 12);
    ctx.fillStyle = '#14161a';
    ctx.fillRect(286, 173, 18, 6);

    // Wispy smoke-gray cyber-sigil graphic brushed across front & outer legs
    ctx.strokeStyle = 'rgba(186, 194, 206, 0.34)';
    ctx.lineCap = 'round';
    for (const fx of [217, 308, 151, 374]) {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(fx + 10, 392);
      ctx.bezierCurveTo(fx + 28, 384, fx + 36, 428, fx + 54, 412);
      ctx.moveTo(fx + 16, 426);
      ctx.bezierCurveTo(fx + 32, 404, fx + 44, 444, fx + 52, 434);
      ctx.moveTo(fx + 22, 378);
      ctx.quadraticCurveTo(fx + 44, 398, fx + 18, 438);
      ctx.stroke();
    }

    // Dark espresso-brown dress shoes / platform boots at foot bottom (y=112..128)
    drawLimbBand(ctx, 112, 16, '#4a2c1d');
    drawLimbBand(ctx, 122, 6, '#2e1a10');
    ctx.fillStyle = '#2e1a10';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:darkflame-shirt') {
    // DARK Blue Flame — Heavy Jet-Black Streetwear Hoodie with glowing electric-blue
    // lightning "DARK" chest typography, white hood drawstrings, kangaroo pocket, and
    // blazing blue flame & lightning sleeves/cuffs.
    fillTorsoBoxes(ctx, '#0b0e16');
    drawNoiseOverlay(ctx, 165, 74, 392, 128, 0.032);
    fillLimbBoxes(ctx, '#0b0e16', 102, true);
    drawNoiseOverlay(ctx, 19, 355, 484, 102, 0.032);

    // Sculpted hoodie collar fold & upper chest shading (Front Torso: 231, 74, 128, 128)
    const hoodGrad = ctx.createLinearGradient(231, 74, 231, 104);
    hoodGrad.addColorStop(0, '#181e2c');
    hoodGrad.addColorStop(0.55, '#090c14');
    hoodGrad.addColorStop(1, 'rgba(9,12,20,0)');
    ctx.fillStyle = hoodGrad;
    ctx.fillRect(231, 74, 128, 30);

    // Subtle hood seam fold curve under neck
    ctx.strokeStyle = '#242c3f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(246, 76);
    ctx.quadraticCurveTo(295, 96, 344, 76);
    ctx.stroke();

    // Front Kangaroo Hoodie Pocket (lower chest y = 160..198)
    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.moveTo(256, 162);
    ctx.lineTo(334, 162);
    ctx.lineTo(348, 196);
    ctx.lineTo(242, 196);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1f293d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Pocket top hem reflection + bottom ribbed hoodie band
    ctx.fillStyle = '#070a10';
    ctx.fillRect(231, 194, 128, 8);
    ctx.fillStyle = '#1a2336';
    ctx.fillRect(231, 194, 128, 1.5);

    // Twin Crisp White Hoodie Drawstrings hanging from neckline with silver aglets
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(283, 84);
    ctx.quadraticCurveTo(282, 106, 283, 128);
    ctx.moveTo(307, 84);
    ctx.quadraticCurveTo(308, 108, 306, 124);
    ctx.stroke();
    // Silver drawstring metal aglet tips
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(281.5, 126, 3, 5);
    ctx.fillRect(304.5, 122, 3, 5);
    ctx.restore();

    // Glowing Jagged Electric-Blue Lightning "DARK" Chest Typography (Front center x=295, y=132)
    ctx.save();
    // Outer cobalt firelight halo behind logo
    const logoGlow = ctx.createRadialGradient(295, 132, 6, 295, 132, 56);
    logoGlow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    logoGlow.addColorStop(0.55, 'rgba(37, 99, 235, 0.24)');
    logoGlow.addColorStop(1, 'rgba(29, 78, 216, 0)');
    ctx.fillStyle = logoGlow;
    ctx.fillRect(235, 96, 120, 72);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 32px Impact, "Arial Black", sans-serif';
    // Layer 1: Wide outer electric-blue bloom
    ctx.shadowColor = '#2563eb';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 6.5;
    ctx.strokeText('DARK', 295, 132);
    // Layer 2: Bright cyan electric outline
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.strokeText('DARK', 295, 132);
    // Layer 3: Dark obsidian interior with incandescent cyan-white lightning edge
    ctx.fillStyle = '#071026';
    ctx.fillText('DARK', 295, 132);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.05;
    ctx.strokeText('DARK', 295, 132);

    // Jagged crackling lightning veins slicing across the "DARK" chest letters
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 5;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(246, 144);
    ctx.lineTo(260, 126);
    ctx.lineTo(271, 136);
    ctx.lineTo(286, 118);
    ctx.lineTo(298, 135);
    ctx.lineTo(314, 120);
    ctx.lineTo(327, 136);
    ctx.lineTo(344, 119);
    ctx.stroke();
    ctx.restore();

    // Back Torso hood drape + glowing blue sigil stripe (Back Torso: 427, 74, 128, 128)
    ctx.fillStyle = '#141925';
    ctx.beginPath();
    ctx.moveTo(450, 74);
    ctx.quadraticCurveTo(491, 112, 532, 74);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(476, 118);
    ctx.lineTo(491, 152);
    ctx.lineTo(506, 118);
    ctx.stroke();

    // Blazing Electric-Blue Flame & Lightning Sleeves climbing from wrists up both arms!
    const armCols = [19, 85, 151, 217, 308, 374, 440, 506];
    for (let i = 0; i < armCols.length; i++) {
      const ax = armCols[i];
      // Lower sleeve luminous blue flame gradient glow
      const cuffGlow = ctx.createLinearGradient(ax, 405, ax, 458);
      cuffGlow.addColorStop(0, 'rgba(29, 78, 216, 0)');
      cuffGlow.addColorStop(0.5, 'rgba(37, 99, 235, 0.55)');
      cuffGlow.addColorStop(0.84, 'rgba(14, 165, 233, 0.92)');
      cuffGlow.addColorStop(1, 'rgba(224, 242, 254, 0.98)');
      ctx.fillStyle = cuffGlow;
      ctx.fillRect(ax, 405, 64, 52);

      // Flickering jagged lightning/flame bolts climbing the sleeve
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 7;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ax + 12, 455);
      ctx.lineTo(ax + 24, 434);
      ctx.lineTo(ax + 16, 422);
      ctx.lineTo(ax + 34, 398);
      ctx.moveTo(ax + 48, 455);
      ctx.lineTo(ax + 38, 430);
      ctx.lineTo(ax + 50, 414);
      ctx.lineTo(ax + 36, 388);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
  } else if (key === 'builtin:darkflame-pants') {
    // DARK Blue Flame — Jet-Black Streetwear Pants with studded belt, draped metallic
    // silver hip chains on both front thighs, glowing blue flame streaks, and crisp white-sole sneakers.
    fillTorsoBoxes(ctx, '#090b11');
    fillLimbBoxes(ctx, '#090b11', 128, true);
    drawNoiseOverlay(ctx, 19, 355, 484, 112, 0.03);

    // Metallic studded waistband across torso lower strip (y=170..186)
    ctx.fillStyle = '#121622';
    ctx.fillRect(165, 170, 392, 14);
    for (let sx = 172; sx < 550; sx += 12) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx, 174, 4, 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx + 1, 175, 2, 2);
    }

    // Crisp Hanging Silver Metallic Pocket Chains draped across front & outer thighs (Right=217, Left=308)
    const drawSilverChain = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
      // Soft dark drop shadow beneath chain
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + 2);
      ctx.quadraticCurveTo(cx, cy + 3, x1, y1 + 2);
      ctx.stroke();

      // Individual metallic silver oval links along the quadratic drape
      const links = 14;
      for (let k = 0; k <= links; k++) {
        const u = k / links;
        const inv = 1 - u;
        const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
        const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
        ctx.fillStyle = k % 2 === 0 ? '#e2e8f0' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090b11';
        ctx.beginPath();
        ctx.arc(px, py, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Upper pocket loop studs + draped hip chains on both front legs
    for (const fx of [217, 308]) {
      // Belt loops & pocket seam lines
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(fx + 5, 358, 54, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(fx + 10, 360, 5, 5);
      ctx.fillRect(fx + 49, 360, 5, 5);

      // Draped dual silver chains matching the reference image!
      drawSilverChain(fx + 10, 364, fx + 34, 398, fx + 58, 372);
      drawSilverChain(fx + 14, 366, fx + 32, 386, fx + 52, 366);
    }

    // Glowing Electric-Blue Flame & Lightning Streaks climbing the legs
    const legCols = [19, 85, 151, 217, 308, 374, 440, 506];
    for (const lx of legCols) {
      const legFire = ctx.createLinearGradient(lx, 418, lx, 468);
      legFire.addColorStop(0, 'rgba(29, 78, 216, 0)');
      legFire.addColorStop(0.65, 'rgba(37, 99, 235, 0.42)');
      legFire.addColorStop(1, 'rgba(56, 189, 248, 0.72)');
      ctx.fillStyle = legFire;
      ctx.fillRect(lx, 418, 64, 50);

      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 6;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(lx + 18, 466);
      ctx.lineTo(lx + 30, 442);
      ctx.lineTo(lx + 22, 428);
      ctx.lineTo(lx + 42, 404);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }

    // Sleek Black Streetwear Sneakers with Crisp White Sole Trim (y=110..128)
    drawLimbBand(ctx, 110, 10, '#111520');
    drawLimbBand(ctx, 120, 5, '#f1f5f9');
    drawLimbBand(ctx, 125, 3, '#1e293b');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:cobalt-reaper-shirt') {
    // Cobalt Crystal Reaper — Jet-black high-neck streetwear tee with white inner hem,
    // cobalt-blue graffiti crowned X-face emblem, glowing blue crystal right arm,
    // and half-sleeve black left arm with crisp white crown patch + bare lower forearm!
    fillTorsoBoxes(ctx, '#0d0f16');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.032);

    // Crisp white inner undershirt hem peeking out at the bottom of all 4 torso faces
    for (const [rx, rw] of [
      [165, 64],
      [231, 128],
      [361, 64],
      [427, 128],
    ]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rx, 193, rw, 9);
      ctx.fillStyle = '#080a0f';
      ctx.fillRect(rx, 189, rw, 4);
    }

    // Center Front Torso: Iconic Neon Cobalt-Blue Graffiti Crowned X-Face Emblem (231..359, 74..202)
    ctx.save();
    ctx.translate(295, 146);

    // Distressed cobalt paint splatters around emblem
    ctx.fillStyle = 'rgba(29, 78, 216, 0.55)';
    const splatters: Array<[number, number, number]> = [
      [-34, -22, 4.5],
      [36, -18, 3.8],
      [-28, 26, 5.2],
      [32, 24, 4.0],
      [4, -44, 3.5],
      [-40, 4, 3.0],
      [42, 6, 3.4],
      [-18, -36, 2.8],
      [20, 34, 3.2],
    ];
    for (const [sx, sy, sr] of splatters) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Neon cobalt-blue glowing graffiti brushwork
    ctx.shadowColor = '#2563eb';
    ctx.shadowBlur = 9;
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6.5;

    // Jagged 4-point graffiti crown tilted slightly above the face
    ctx.beginPath();
    ctx.moveTo(-26, -10);
    ctx.lineTo(-32, -34);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-4, -42);
    ctx.lineTo(10, -24);
    ctx.lineTo(26, -38);
    ctx.lineTo(24, -12);
    ctx.stroke();

    // Slightly tilted sketchy circle head outline
    ctx.beginPath();
    ctx.ellipse(0, 6, 28, 23, -0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Inner cyan-blue electric highlight pass
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Graffiti "o" left eye + "X" right eye inside circle
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(-11, 8, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(16, 10);
    ctx.moveTo(16, -2);
    ctx.lineTo(4, 10);
    ctx.stroke();

    // Crisp bright cyan inner highlight on eyes
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Diagonal paint drip strokes below emblem
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-20, 26);
    ctx.lineTo(-32, 42);
    ctx.moveTo(18, 26);
    ctx.lineTo(28, 44);
    ctx.stroke();
    ctx.restore();

    // Subtle dark ribbed turtleneck collar at top of Front & Back Torso
    ctx.fillStyle = '#090b12';
    ctx.fillRect(264, 74, 62, 18);
    ctx.fillRect(460, 74, 62, 18);

    // RIGHT ARM (Canvas x = 19, 85, 151, 217 + caps 217,289 / 217,485):
    // Jet-black sleeve upper -> vibrant glowing electric-blue faceted crystal crust climbing from wrist!
    const rightArmCols = [19, 85, 151, 217];
    ctx.fillStyle = '#0c0e15';
    ctx.fillRect(217, 289, 64, 64); // Right shoulder cap
    for (const ax of rightArmCols) {
      ctx.fillRect(ax, 355, 64, 128);
      // Deep sapphire -> electric cyan crystal luminance gradient
      const crysGrad = ctx.createLinearGradient(ax, 385, ax, 483);
      crysGrad.addColorStop(0, 'rgba(29, 78, 216, 0)');
      crysGrad.addColorStop(0.35, 'rgba(29, 78, 216, 0.72)');
      crysGrad.addColorStop(0.72, 'rgba(14, 165, 233, 0.95)');
      crysGrad.addColorStop(1, 'rgba(186, 230, 253, 1)');
      ctx.fillStyle = crysGrad;
      ctx.fillRect(ax, 385, 64, 98);

      // Sharp polygonal crystal facet shards across the lower arm & fist
      const facets: Array<[number, number, number, number, string]> = [
        [8, 412, 18, 26, '#1d4ed8'],
        [28, 398, 20, 32, '#2563eb'],
        [44, 416, 16, 24, '#0284c7'],
        [4, 440, 22, 30, '#38bdf8'],
        [24, 434, 24, 34, '#0ea5e9'],
        [46, 444, 16, 28, '#2563eb'],
        [12, 460, 22, 22, '#bae6fd'],
        [34, 458, 22, 24, '#7dd3fc'],
      ];
      for (const [fx, fy, fw, fh, col] of facets) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(ax + fx + fw * 0.5, fy);
        ctx.lineTo(ax + fx + fw, fy + fh * 0.45);
        ctx.lineTo(ax + fx + fw * 0.65, fy + fh);
        ctx.lineTo(ax + fx, fy + fh * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // Glowing blue crystal fist underside cap
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(217, 485, 64, 64);

    // LEFT ARM (Canvas x = 308, 374, 440, 506 + upper cap 308,289):
    // Black half-sleeve (height 72px, leaving bare skin lower forearm & hand transparent!)
    // + Crisp White 3-Point Crown Emblem Patch on sleeve!
    const leftArmCols = [308, 374, 440, 506];
    ctx.fillStyle = '#0d0f16';
    ctx.fillRect(308, 289, 64, 64); // Left shoulder cap
    for (const lx of leftArmCols) {
      ctx.fillRect(lx, 355, 64, 72);
      ctx.fillStyle = '#181c28';
      ctx.fillRect(lx, 422, 64, 5);
      ctx.fillStyle = '#0d0f16';
    }
    // Crisp White 3-Point Crown Logo Patch on Left Arm Front (308) and Outer Side (374)
    const drawWhiteCrownPatch = (cx: number, cy: number, scale = 1.0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.lineTo(-12, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, -9);
      ctx.lineTo(4, 0);
      ctx.lineTo(12, -7);
      ctx.lineTo(10, 5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-11, 9);
      ctx.lineTo(11, 9);
      ctx.stroke();
      ctx.restore();
    };
    drawWhiteCrownPatch(340, 402, 0.92);
    drawWhiteCrownPatch(406, 402, 0.95);
  } else if (key === 'builtin:cobalt-reaper-pants') {
    // Cobalt Crystal Reaper — Baggy Black Cargo Streetwear Pants covered in dripping white skulls,
    // hanging royal-blue straps with silver D-rings, silver skull waist chain, white crown cargo pocket,
    // and chunky black/white/royal-blue sneakers!
    fillTorsoBoxes(ctx, '#0b0d14');
    fillLimbBoxes(ctx, '#0b0d14', 128, true);
    drawNoiseOverlay(ctx, 19, 355, 550, 108, 0.035);

    // Helper: hand-drawn dripping white skull motif matching the cargo pants print!
    const drawDrippingSkull = (cx: number, cy: number, scale = 1.0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#d1d5db';
      // Cranium
      ctx.beginPath();
      ctx.arc(0, -3, 11, 0, Math.PI * 2);
      ctx.fill();
      // Jaw + paint drips hanging beneath teeth
      ctx.fillRect(-7, 4, 14, 8);
      ctx.fillRect(-6, 12, 2.5, 6);
      ctx.fillRect(-1, 12, 2.2, 8);
      ctx.fillRect(4, 12, 2.4, 5);
      // Hollow black eyes + inverted triangle nose
      ctx.fillStyle = '#090b11';
      ctx.beginPath();
      ctx.ellipse(-4.5, -2.5, 3.0, 3.6, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5, -2.5, 3.0, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 1.5);
      ctx.lineTo(-2.2, 5.2);
      ctx.lineTo(2.2, 5.2);
      ctx.closePath();
      ctx.fill();
      // Teeth dividers
      ctx.fillRect(-3.5, 8.5, 1.4, 4);
      ctx.fillRect(0, 8.5, 1.4, 4);
      ctx.fillRect(3.2, 8.5, 1.4, 4);
      ctx.restore();
    };

    // Dripping white skulls printed across both front & outer baggy cargo legs!
    // Right Front (217), Right Outer (151), Left Front (308), Left Outer (374), Back legs (85, 440)
    drawDrippingSkull(244, 392, 1.15);
    drawDrippingSkull(236, 434, 0.98);
    drawDrippingSkull(182, 396, 1.0);
    drawDrippingSkull(188, 436, 0.85);

    drawDrippingSkull(338, 392, 1.12);
    drawDrippingSkull(344, 432, 0.96);
    drawDrippingSkull(402, 386, 0.92);
    drawDrippingSkull(116, 404, 0.95);
    drawDrippingSkull(470, 404, 0.95);

    // Bright Royal-Blue Hanging Cargo Webbing Straps + Silver Metallic D-Rings!
    const drawBlueStrap = (sx: number, sy: number, sh: number) => {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(sx, sy, 6, sh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx + 1, sy, 1.5, sh);
      // Silver D-ring loop at bottom of strap
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(sx + 3, sy + sh + 4, 4.2, 0, Math.PI);
      ctx.lineTo(sx - 1.2, sy + sh + 1);
      ctx.lineTo(sx + 7.2, sy + sh + 1);
      ctx.closePath();
      ctx.stroke();
    };
    // Front hanging straps on both thighs
    drawBlueStrap(262, 355, 36);
    drawBlueStrap(226, 360, 26);
    drawBlueStrap(318, 355, 48);
    drawBlueStrap(356, 362, 32);
    // Side cargo pocket straps
    drawBlueStrap(166, 384, 38);
    drawBlueStrap(414, 392, 42);

    // Center-front hanging silver waist chain + mini skull charm (on Left Front upper corner 308)
    for (let k = 0; k < 6; k++) {
      ctx.strokeStyle = k % 2 === 0 ? '#e2e8f0' : '#94a3b8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(315, 360 + k * 4.2, 2.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawDrippingSkull(315, 390, 0.58);

    // Side cargo pocket flaps + crisp white crown patch on left outer thigh (374)
    for (const px of [151, 374]) {
      ctx.fillStyle = '#141824';
      ctx.fillRect(px + 8, 394, 48, 34);
      ctx.strokeStyle = '#272f42';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 8, 394, 48, 34);
    }
    // White crown decal on left outer cargo pocket
    ctx.save();
    ctx.translate(406, 412);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7, 4);
    ctx.lineTo(-9, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(3, 0);
    ctx.lineTo(9, -5);
    ctx.lineTo(7, 4);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Chunky Black / White / Royal-Blue Streetwear Sneakers (y = 104..128)
    drawLimbBand(ctx, 104, 12, '#0f1320'); // Dark upper collar
    drawLimbBand(ctx, 114, 6, '#f8fafc'); // Crisp chunky white midsole
    drawLimbBand(ctx, 120, 8, '#1d4ed8'); // Bold electric-blue chunky tread sole!
    // Blue accent toe-cap & white laces on front shoe faces (Right F=217, Left F=308)
    for (const fx of [217, 308]) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(fx + 10, 460, 44, 6);
      ctx.fillStyle = '#f8fafc';
      for (let ly = 461; ly <= 467; ly += 3) {
        ctx.fillRect(fx + 20, ly, 24, 1.8);
      }
      // Segmented chunky blue/white sole blocks
      ctx.fillStyle = '#0b0e17';
      ctx.fillRect(fx + 16, 474, 8, 9);
      ctx.fillRect(fx + 40, 474, 8, 9);
    }
    // Royal-blue sneaker bottoms
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:wolf-slayer-shirt') {
    // Obsidian Wolf Slayer: Shaggy dark charcoal fur-trimmed hunter coat, chest collar buckle, belted tunic, banded sleeves & dark fingerless gloves
    fillTorsoBoxes(ctx, '#1b1d23');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.045);

    // Layered dark fur shawl texture sweeping over upper torso (front, sides & back)
    const drawFurMantleRegion = (rx: number, ry: number, rw: number, maxDrop: number) => {
      const grad = ctx.createLinearGradient(rx, ry, rx, ry + maxDrop);
      grad.addColorStop(0, '#2c3038');
      grad.addColorStop(0.65, '#191b20');
      grad.addColorStop(1, '#101216');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rw, ry);
      ctx.lineTo(rx + rw, ry + maxDrop * 0.72);
      const teeth = Math.max(6, Math.floor(rw / 8));
      for (let i = teeth; i >= 0; i--) {
        const px = rx + (i / teeth) * rw;
        const jag = i % 2 === 0 ? maxDrop : maxDrop * 0.68;
        ctx.lineTo(px, ry + jag);
      }
      ctx.closePath();
      ctx.fill();

      // Fine brushed fur highlight strokes
      ctx.strokeStyle = 'rgba(130, 138, 154, 0.24)';
      ctx.lineWidth = 1.5;
      for (let x = rx + 3; x < rx + rw - 3; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, ry + 4);
        ctx.lineTo(x + (x % 2 === 0 ? 2 : -2), ry + maxDrop * 0.76);
        ctx.stroke();
      }
    };

    // Front V-draped shaggy fur shoulder mantle leaving center chest strap clear
    drawFurMantleRegion(231, 74, 46, 62);
    drawFurMantleRegion(313, 74, 46, 62);
    drawFurMantleRegion(165, 74, 64, 52); // Right side
    drawFurMantleRegion(361, 74, 64, 52); // Left side
    drawFurMantleRegion(427, 74, 128, 56); // Back mantle

    // Center collar leather buckle strap on FRONT
    ctx.fillStyle = '#111216';
    ctx.fillRect(272, 86, 46, 16);
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 2;
    ctx.strokeRect(272, 86, 46, 16);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(284, 85, 16, 18);

    // Center coat button-placket seam & subtle diamond pin on FRONT
    ctx.strokeStyle = '#0d0f13';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(295, 104);
    ctx.lineTo(295, 202);
    ctx.stroke();
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(278, 122);
    ctx.lineTo(283, 128);
    ctx.lineTo(278, 134);
    ctx.lineTo(273, 128);
    ctx.closePath();
    ctx.stroke();

    // Twin side buckle straps on lower left of front tunic
    for (const sy of [146, 160]) {
      ctx.fillStyle = '#101216';
      ctx.fillRect(326, sy, 28, 6);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(334, sy - 1, 8, 8);
    }

    // Heavy hunter waist leather belt + silver buckle + diagonal strap tail across all 4 torso sides
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#14161b';
      ctx.fillRect(rx, 174, rw, 16);
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rx, 174, rw, 16);
      // Belt rivets
      ctx.fillStyle = '#6b7280';
      for (let gx = rx + 10; gx < rx + rw - 8; gx += 16) {
        ctx.beginPath();
        ctx.arc(gx, 182, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Front belt buckle & angled tail
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(284, 173, 18, 18);
    ctx.fillStyle = '#111318';
    ctx.beginPath();
    ctx.moveTo(302, 178);
    ctx.lineTo(324, 198);
    ctx.lineTo(314, 202);
    ctx.lineTo(298, 186);
    ctx.closePath();
    ctx.fill();

    // Sleeves: shaggy dark fur upper arm + banded dark leather forearm wraps + dark fingerless gloves
    fillLimbBoxes(ctx, '#1b1d23', 128, true);
    drawNoiseOverlay(ctx, 19, 355, 262, 128, 0.045);
    drawNoiseOverlay(ctx, 308, 355, 262, 128, 0.045);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      drawFurMantleRegion(x, 355, 64, 54);
      // Horizontal dark leather forearm wraps
      ctx.strokeStyle = '#0c0d11';
      ctx.lineWidth = 2.2;
      for (const wy of [414, 428, 442, 456]) {
        ctx.beginPath();
        ctx.moveTo(x, wy);
        ctx.lineTo(x + 64, wy);
        ctx.stroke();
      }
      // Dark fingerless tactical gloves on lower wrists/hands
      ctx.fillStyle = '#121318';
      ctx.fillRect(x, 458, 64, 25);
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 1, 458, 62, 24);
    }
  } else if (key === 'builtin:wolf-slayer-pants') {
    // Obsidian Wolf Slayer Pants: Studded silver goth waist belt & chains, matte obsidian hunter pants, diagonal zip pockets, knee straps & dark boots
    fillTorsoBoxes(ctx, '#111217');
    fillLimbBoxes(ctx, '#111217', 128, true);
    drawNoiseOverlay(ctx, 19, 355, 262, 128, 0.035);
    drawNoiseOverlay(ctx, 308, 355, 262, 128, 0.035);

    // Metallic studded silver goth waist belt & hanging waist chain across upper leg panels
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = '#090a0e';
      ctx.fillRect(x, 355, 64, 12);
      // Twin rows of gleaming silver pyramid studs
      ctx.fillStyle = '#d1d5db';
      for (let sx = x + 4; sx < x + 60; sx += 7) {
        ctx.fillRect(sx, 357, 3.5, 3.5);
        ctx.fillRect(sx + 2, 362, 3, 3);
      }

      // Matte obsidian diagonal pocket seams + silver zipper pulls on front panels
      if (x === 217 || x === 308) {
        ctx.strokeStyle = '#272a33';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (x === 217) {
          ctx.moveTo(x + 10, 384);
          ctx.lineTo(x + 36, 372);
        } else {
          ctx.moveTo(x + 54, 384);
          ctx.lineTo(x + 28, 372);
        }
        ctx.stroke();

        // Gleaming silver waist chain links draping near center buckle
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        if (x === 217) {
          ctx.moveTo(x + 42, 362);
          ctx.quadraticCurveTo(x + 56, 372, x + 64, 368);
        } else {
          ctx.moveTo(x, 368);
          ctx.quadraticCurveTo(x + 18, 376, x + 36, 386);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Horizontal thigh & shin tactical harness bands
      ctx.fillStyle = '#181a20';
      ctx.fillRect(x, 424, 64, 8);
      ctx.fillRect(x, 438, 64, 8);
      ctx.strokeStyle = '#262932';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, 424, 64, 8);
      ctx.strokeRect(x, 438, 64, 8);

      // Matte black laced combat boots
      ctx.fillStyle = '#090a0d';
      ctx.fillRect(x, 456, 64, 27);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(x, 475, 64, 8);
    }
    // Boot soles
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:phantom-striker-shirt') {
    // Phantom Wraith Striker: Crisp All-White Open-Zip Techwear Hoodie over White Tee + Bold Black Shoulder Stripes, Black Zipper Trim & Black Cuffs
    fillTorsoBoxes(ctx, '#f1f5f9');
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.02);

    // Subtle geometric light-silver fabric fold paneling across torso
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(rx, 118);
      ctx.lineTo(rx + rw * 0.55, 136);
      ctx.lineTo(rx + rw, 112);
      ctx.lineTo(rx + rw, 152);
      ctx.lineTo(rx + rw * 0.42, 164);
      ctx.lineTo(rx, 146);
      ctx.closePath();
      ctx.fill();
    }

    // Open-front white inner crew-neck tee on FRONT (center band)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(271, 74, 48, 124);
    // Subtle V-fold shading on white tee
    ctx.strokeStyle = '#dbe3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(275, 126);
    ctx.lineTo(295, 142);
    ctx.lineTo(315, 124);
    ctx.stroke();

    // Small skin neck opening at top center of tee
    ctx.clearRect(280, 74, 30, 13);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(295, 78, 15, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Crisp jet-black open zipper edges framing both sides of the white inner tee
    ctx.fillStyle = '#111318';
    ctx.fillRect(267, 74, 6, 128);
    ctx.fillRect(317, 74, 6, 128);
    // Silver zipper teeth highlights
    ctx.fillStyle = '#94a3b8';
    for (let zy = 78; zy < 198; zy += 6) {
      ctx.fillRect(271, zy, 2, 3);
      ctx.fillRect(317, zy, 2, 3);
    }

    // White hoodie collar fold + dangling white drawstrings on left & right chest
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(256, 84, 6, 40);
    ctx.fillRect(328, 84, 6, 40);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(256, 84, 6, 40);
    ctx.strokeRect(328, 84, 6, 40);

    // Subtle white slash pockets on lower front jacket sides
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(238, 162);
    ctx.lineTo(260, 178);
    ctx.moveTo(352, 162);
    ctx.lineTo(330, 178);
    ctx.stroke();

    // Bold jet-black ribbed bottom jacket hem on left/right/back (leaving inner white tee visible in center front!)
    ctx.fillStyle = '#111318';
    ctx.fillRect(165, 188, 64, 14);
    ctx.fillRect(231, 188, 42, 14);
    ctx.fillRect(317, 188, 42, 14);
    ctx.fillRect(361, 188, 64, 14);
    ctx.fillRect(427, 188, 128, 14);

    // Back hoodie collar fold graphic
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(452, 74, 78, 34);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(452, 74, 78, 34);

    // Sleeves: crisp white techwear sleeves with bold black shoulder armor stripes, black cuffs & bare hands!
    fillLimbBoxes(ctx, '#f1f5f9', 102, true);
    drawNoiseOverlay(ctx, 19, 355, 262, 102, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 102, 0.02);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Subtle cool-silver geometric fold shading on white sleeves
      ctx.fillStyle = '#dfe6f0';
      ctx.fillRect(x + 8, 386, 48, 22);
      ctx.fillStyle = '#e8eef5';
      ctx.fillRect(x, 416, 64, 18);

      // Bold jet-black tactical shoulder armor stripe patch on upper sleeves
      ctx.fillStyle = '#111318';
      ctx.fillRect(x, 355, 64, 10);
      if (x === 151 || x === 217 || x === 308 || x === 374) {
        ctx.fillRect(x + 14, 365, 36, 26);
      }

      // Crisp jet-black ribbed sleeve cuffs before bare fair skin hands
      ctx.fillStyle = '#111318';
      ctx.fillRect(x, 443, 64, 14);
    }
    // Black shoulder-cap accents on arm tops
    ctx.fillStyle = '#111318';
    ctx.fillRect(217, 303, 64, 24);
    ctx.fillRect(308, 303, 64, 24);
  } else if (key === 'builtin:phantom-striker-pants') {
    // Phantom Wraith Striker Pants: Baggy All-White Streetwear Cargo Trousers + Silver Geometric Folds + Chunky White Sneakers
    fillTorsoBoxes(ctx, '#f1f5f9');
    fillLimbBoxes(ctx, '#f1f5f9', 128, true);
    drawNoiseOverlay(ctx, 19, 355, 262, 128, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 128, 0.02);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Crisp silver-grey baggy cargo fold polygons
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(x, 372);
      ctx.lineTo(x + 64, 386);
      ctx.lineTo(x + 64, 412);
      ctx.lineTo(x, 398);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dbe4ef';
      ctx.beginPath();
      ctx.moveTo(x, 422);
      ctx.lineTo(x + 64, 416);
      ctx.lineTo(x + 64, 442);
      ctx.lineTo(x, 450);
      ctx.closePath();
      ctx.fill();

      // Cargo pocket seams
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 10, 396, 44, 30);
      ctx.beginPath();
      ctx.moveTo(x + 10, 405);
      ctx.lineTo(x + 54, 405);
      ctx.stroke();

      // Chunky crisp all-white streetwear sneakers with subtle silver-grey midsole detail
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, 458, 64, 25);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 1, 458, 62, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 474, 64, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 10, 477, 16, 3);
      ctx.fillRect(x + 38, 477, 16, 3);
    }
    // Crisp white sneaker soles
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:girl-snowy-bow-shirt') {
    // Snowy Bow Street: Black-and-white horizontal striped short-sleeve tee + Black Suspender Overalls with Silver Buckles
    const drawStripedRegion = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#18181f';
      for (let sy = ry; sy < ry + rh; sy += 16) {
        ctx.fillRect(rx, sy, rw, 8);
      }
    };

    // Striped base across all torso faces
    drawStripedRegion(231, 8, 128, 64); // UP
    drawStripedRegion(231, 74, 128, 128); // FRONT
    drawStripedRegion(231, 204, 128, 64); // DOWN
    drawStripedRegion(165, 74, 64, 128); // R
    drawStripedRegion(361, 74, 64, 128); // L
    drawStripedRegion(427, 74, 128, 128); // BACK

    // Rounded scoop neck opening showing collarbone skin
    ctx.clearRect(274, 74, 42, 14);
    ctx.strokeStyle = '#18181f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(295, 76, 21, 0.1, Math.PI - 0.1);
    ctx.stroke();

    // Black overalls bib + twin shoulder straps + tiny silver overall clasps on FRONT
    ctx.fillStyle = '#14151b';
    ctx.fillRect(256, 114, 78, 88); // Main front bib & waist
    ctx.fillRect(231, 162, 128, 40); // Wrap-around waist band
    ctx.fillRect(165, 162, 64, 40); // Right hip
    ctx.fillRect(361, 162, 64, 40); // Left hip
    ctx.fillRect(427, 134, 128, 68); // Back overalls panel

    // Overalls shoulder straps on FRONT & BACK
    ctx.fillRect(256, 74, 13, 44);
    ctx.fillRect(321, 74, 13, 44);
    ctx.fillRect(452, 74, 13, 64);
    ctx.fillRect(517, 74, 13, 64);
    // Silver metal overall clasp buckles
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(258, 110, 9, 9);
    ctx.strokeRect(323, 110, 9, 9);

    // Subtle overall pocket stitch on front bib
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(273, 126, 44, 28);

    // Short striped sleeves (only upper 46px of limbs so lower arms & hands stay bare fair skin!)
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      drawStripedRegion(x, 355, 64, 46);
      ctx.fillStyle = '#18181f';
      ctx.fillRect(x, 397, 64, 5);
    }
    drawStripedRegion(217, 289, 64, 64);
    drawStripedRegion(308, 289, 64, 64);
  } else if (key === 'builtin:girl-snowy-bow-pants') {
    // Snowy Bow Street Pants: Black Overall Shorts + Bare Upper Thigh Strip + Tall Ivory Socks with Cute Black Satin Bows + Black Strap Shoes
    fillTorsoBoxes(ctx, '#14151b');

    const drawMiniBlackBow = (cx: number, cy: number) => {
      ctx.save();
      ctx.fillStyle = '#14151b';
      ctx.strokeStyle = '#14151b';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      // Left & right ribbon loops
      ctx.beginPath();
      ctx.ellipse(cx - 8, cy - 2, 7, 4, -0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 8, cy - 2, 7, 4, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // Center knot & trailing ribbon tails
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy + 1);
      ctx.lineTo(cx - 8, cy + 14);
      ctx.moveTo(cx + 2, cy + 1);
      ctx.lineTo(cx + 8, cy + 14);
      ctx.stroke();
      ctx.restore();
    };

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Short black overalls hem at very top of thigh (leaving y=375..394 transparent for cute bare skin peek!)
      ctx.fillStyle = '#14151b';
      ctx.fillRect(x, 355, 64, 20);

      // Tall ivory-white leg warmers / knee-high socks from upper thigh down to shoes
      ctx.fillStyle = '#f5f2ed';
      ctx.fillRect(x, 392, 64, 70);
      // Soft top folded sock cuff line
      ctx.fillStyle = '#e7e2da';
      ctx.fillRect(x, 392, 64, 6);
      ctx.strokeStyle = '#d6cfc5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 405);
      ctx.lineTo(x + 64, 405);
      ctx.stroke();

      // Cute black satin bow centered on the front of both legs!
      if (x === 217 || x === 308) {
        drawMiniBlackBow(x + 32, 404);
      }

      // Black-and-white platform Mary Jane strap shoes
      ctx.fillStyle = '#14151b';
      ctx.fillRect(x, 462, 64, 21);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 10, 464, 44, 9);
      ctx.strokeStyle = '#14151b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(x + 32, 471, 20, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#14151b';
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:girl-kitty-y2k-shirt') {
    // Kitty Bow Y2K: Cropped Open Black Zip Hoodie + White Star Crop Tank + Bare Midriff Strip + Cuffed Black Sleeves
    const drawFiveStar = (cx: number, cy: number, outerR: number, innerR: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    // Cropped matte-black zip hoodie torso (bottom 18px left transparent for cute Y2K cropped midriff!)
    ctx.fillStyle = '#18181f';
    ctx.fillRect(231, 8, 128, 64); // UP
    ctx.fillRect(231, 74, 128, 110); // FRONT cropped
    ctx.fillRect(165, 74, 64, 110); // R cropped
    ctx.fillRect(361, 74, 64, 110); // L cropped
    ctx.fillRect(427, 74, 128, 110); // BACK cropped
    drawNoiseOverlay(ctx, 165, 74, 390, 110, 0.03);

    // Open white crop tank top in center FRONT
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(263, 88, 64, 94);
    // Open collarbone scoop above tank top (transparent so skin & 3D silver heart necklace shine!)
    ctx.clearRect(265, 74, 60, 16);
    // Ribbed white hem on crop top
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(263, 174, 64, 8);

    // Bold black 5-point star centered on the white crop top!
    drawFiveStar(295, 130, 19, 8, '#14151b');

    // Open black hoodie lapels + fine silver zipper tracks framing the crop top
    ctx.fillStyle = '#111217';
    ctx.fillRect(255, 74, 10, 110);
    ctx.fillRect(325, 74, 10, 110);
    ctx.fillStyle = '#94a3b8';
    for (let zy = 80; zy < 180; zy += 5) {
      ctx.fillRect(263, zy, 2, 2.5);
      ctx.fillRect(325, zy, 2, 2.5);
    }

    // Long cozy matte-black sleeves with wide cuffs leaving bare hands at bottom!
    fillLimbBoxes(ctx, '#18181f', 104, true);
    drawNoiseOverlay(ctx, 19, 355, 262, 104, 0.03);
    drawNoiseOverlay(ctx, 308, 355, 262, 104, 0.03);
    drawLimbBand(ctx, 88, 16, '#111217');
    drawLimbBand(ctx, 87, 2, '#2d303a');
  } else if (key === 'builtin:girl-kitty-y2k-pants') {
    // Kitty Bow Y2K Pants: Baggy Acid-Wash Charcoal Wide-Leg Jeans + White Waist Drawstring Bow + White/Black Platform Sneakers
    fillTorsoBoxes(ctx, '#23262e');
    fillLimbBoxes(ctx, '#242730', 128, true);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Acid-wash denim vertical fades & thigh highlights
      const wash = ctx.createLinearGradient(x, 355, x + 64, 460);
      wash.addColorStop(0, '#1c1f26');
      wash.addColorStop(0.45, '#3b404c');
      wash.addColorStop(0.65, '#2b2f39');
      wash.addColorStop(1, '#1a1d24');
      ctx.fillStyle = wash;
      ctx.fillRect(x, 355, 64, 106);

      // Authentic denim center vertical seam & horizontal baggy knee seam
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 32, 355);
      ctx.lineTo(x + 32, 460);
      ctx.moveTo(x, 418);
      ctx.lineTo(x + 64, 418);
      ctx.stroke();

      // Waistband & belt loops
      ctx.fillStyle = '#181a20';
      ctx.fillRect(x, 355, 64, 10);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, 355, 64, 10);

      // Front pocket curves & crisp white drawstring bow at top inner corners
      if (x === 217 || x === 308) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (x === 217) {
          ctx.arc(x + 6, 366, 16, 0, Math.PI * 0.52);
        } else {
          ctx.arc(x + 58, 366, 16, Math.PI * 0.48, Math.PI);
        }
        ctx.stroke();

        // White shoelace drawstring tie hanging from waist center
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (x === 217) {
          ctx.moveTo(x + 62, 360);
          ctx.lineTo(x + 52, 372);
          ctx.moveTo(x + 62, 360);
          ctx.lineTo(x + 56, 386);
        } else {
          ctx.moveTo(x + 2, 360);
          ctx.lineTo(x + 12, 372);
          ctx.moveTo(x + 2, 360);
          ctx.lineTo(x + 8, 386);
        }
        ctx.stroke();
      }

      // Chunky crisp white sneakers with black platform sole trim
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 460, 64, 23);
      ctx.fillStyle = '#14151b';
      ctx.fillRect(x, 474, 64, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 479, 64, 4);
    }
    drawNoiseOverlay(ctx, 19, 355, 262, 105, 0.05);
    drawNoiseOverlay(ctx, 308, 355, 262, 105, 0.05);
    ctx.fillStyle = '#14151b';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:girl-sky-star-shirt') {
    // Sky Star Aesthetic: White Off-Shoulder Cropped Hoodie over Pastel Baby-Blue Star Crop Top + Bare Shoulders & Midriff
    const drawFiveStar = (cx: number, cy: number, outerR: number, innerR: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    // Crisp white cropped off-shoulder cardigan jacket sides & back (leaving upper collarbone & bottom midriff bare!)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(231, 96, 128, 86); // FRONT cropped & off-shoulder
    ctx.fillRect(165, 96, 64, 86); // R
    ctx.fillRect(361, 96, 64, 86); // L
    ctx.fillRect(427, 94, 128, 88); // BACK

    // Pastel baby-blue tube crop top in center FRONT with white top & bottom trim
    const blueGrad = ctx.createLinearGradient(261, 98, 261, 180);
    blueGrad.addColorStop(0, '#93c5fd');
    blueGrad.addColorStop(1, '#7db2f7');
    ctx.fillStyle = blueGrad;
    ctx.fillRect(261, 100, 68, 78);
    // Crisp white trim top & bottom of baby-blue crop top
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(261, 98, 68, 6);
    ctx.fillRect(261, 174, 68, 6);
    // White 5-point star centered on chest!
    drawFiveStar(295, 138, 17, 7.2, '#ffffff');

    // Subtle white cardigan fold borders along left/right of blue crop top
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(231, 96, 30, 86);
    ctx.strokeRect(329, 96, 30, 86);

    // Off-shoulder puffy white sleeves (top 22px transparent for bare shoulders, bottom 24px transparent for bare hands!)
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 376, 64, 82);
      // Soft folded collar trim at top of off-shoulder sleeve
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 376, 64, 8);
      // Puffy ribbed white sleeve cuff at wrist
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 446, 64, 12);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 1, 446, 62, 12);
    }
  } else if (key === 'builtin:girl-sky-star-pants') {
    // Sky Star Aesthetic Pants: Baggy Light-Wash Sky-Blue Cargo Jeans + White/Blue Star Patches + Pastel Ribbon Bow + Baby-Blue/White Sneakers
    const drawStarOutline = (cx: number, cy: number, outerR: number, innerR: number, fill: string, stroke?: string) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    };

    fillTorsoBoxes(ctx, '#93b7dc');
    fillLimbBoxes(ctx, '#93b7dc', 128, true);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Soft light-wash sky-blue denim fade
      const denimGrad = ctx.createLinearGradient(x, 355, x + 64, 458);
      denimGrad.addColorStop(0, '#82a7cf');
      denimGrad.addColorStop(0.45, '#b6d2ee');
      denimGrad.addColorStop(0.8, '#8cb1d8');
      denimGrad.addColorStop(1, '#799ec7');
      ctx.fillStyle = denimGrad;
      ctx.fillRect(x, 355, 64, 105);

      // Denim waistband + white button stitch
      ctx.fillStyle = '#7ca2cb';
      ctx.fillRect(x, 355, 64, 11);
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, 355, 64, 11);

      // Cargo pockets on outer sides
      ctx.strokeStyle = '#6c92bc';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 8, 392, 48, 30);
      ctx.beginPath();
      ctx.moveTo(x + 8, 401);
      ctx.lineTo(x + 56, 401);
      ctx.stroke();

      // Cute White & Baby-Blue Star Patches + Pastel Ribbon Bow on the front jeans!
      if (x === 217) {
        // Large double-layered white/blue star patch on right knee
        drawStarOutline(x + 22, 428, 13, 5.8, '#93c5fd', '#ffffff');
        drawStarOutline(x + 48, 404, 6.5, 2.8, '#ffffff');
        // Pastel baby-blue satin ribbon bow on right hip cargo pocket
        ctx.fillStyle = '#bfdbfe';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x + 14, 388, 6, 3.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(x + 26, 388, 6, 3.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#dbeafe';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 18, 391);
        ctx.lineTo(x + 12, 408);
        ctx.moveTo(x + 22, 391);
        ctx.lineTo(x + 26, 408);
        ctx.stroke();
      } else if (x === 308) {
        drawStarOutline(x + 42, 398, 7.5, 3.2, '#ffffff');
        drawStarOutline(x + 22, 424, 5.5, 2.4, '#e0f2fe');
      }

      // Chunky Baby-Blue & White Streetwear Sneakers
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(x, 458, 64, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 12, 460, 40, 12); // White sneaker toe/tongue
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, 473, 64, 10); // Chunky white sole
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, 473, 64, 10);
    }
    drawNoiseOverlay(ctx, 19, 355, 262, 103, 0.035);
    drawNoiseOverlay(ctx, 308, 355, 262, 103, 0.035);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:girl-pink-gingham-shirt') {
    // Pastel Pink Gingham Short-Sleeve Blouse with Red Front Ribbon Ties, Bunny Patch & Soft Collar
    const drawPinkGingham = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = '#fde2ee';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = 'rgba(244, 162, 200, 0.34)';
      for (let gx = rx; gx < rx + rw; gx += 6) {
        ctx.fillRect(gx, ry, 3, rh);
      }
      for (let gy = ry; gy < ry + rh; gy += 6) {
        ctx.fillRect(rx, gy, rw, 3);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let gx = rx + 3; gx < rx + rw; gx += 6) {
        for (let gy = ry + 3; gy < ry + rh; gy += 6) {
          ctx.fillRect(gx, gy, 3, 3);
        }
      }
    };

    // Upper torso blouse panels (stops just above hips at y = 178 so high-waisted shorts sit cleanly!)
    drawPinkGingham(231, 8, 128, 64);   // UP
    drawPinkGingham(231, 74, 128, 102); // FRONT
    drawPinkGingham(165, 74, 64, 102);  // R
    drawPinkGingham(361, 74, 64, 102);  // L
    drawPinkGingham(427, 74, 128, 102); // BACK

    // Soft blouse shading & subtle hem stitch line
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      const sh = ctx.createLinearGradient(rx, 74, rx, 176);
      sh.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
      sh.addColorStop(0.65, 'rgba(219, 112, 165, 0.08)');
      sh.addColorStop(1, 'rgba(180, 90, 130, 0.22)');
      ctx.fillStyle = sh;
      ctx.fillRect(rx, 74, rw, 102);

      ctx.strokeStyle = '#e592b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx, 174);
      ctx.lineTo(rx + rw, 174);
      ctx.stroke();
    }

    // Sweet pastel Peter-Pan collar + center front placket seam (FRONT center x = 295)
    ctx.strokeStyle = '#e895bc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(295, 74);
    ctx.lineTo(295, 175);
    ctx.stroke();

    ctx.fillStyle = '#fce7f3';
    ctx.strokeStyle = '#e58bb6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(260, 74);
    ctx.quadraticCurveTo(275, 92, 294, 83);
    ctx.lineTo(294, 74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(330, 74);
    ctx.quadraticCurveTo(315, 92, 296, 83);
    ctx.lineTo(296, 74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3 Crimson-Red Ribbon Closures + Long Trailing Bow Ties at Collar (matching reference!)
    ctx.strokeStyle = '#b91c1c';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;
    // Long flowing top crimson bow ribbons
    ctx.beginPath();
    ctx.moveTo(295, 86);
    ctx.quadraticCurveTo(284, 108, 274, 128);
    ctx.moveTo(295, 86);
    ctx.quadraticCurveTo(306, 108, 304, 136);
    ctx.stroke();

    // Three horizontal crimson tie knots down center front
    for (const by of [86, 114, 146]) {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(286, by - 1.8, 18, 3.6);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(295, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Adorable White Bunny Head + Mini Cloud Embroidery Patch on viewer's right chest (x=322, y=126)
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e5a3c2';
    ctx.lineWidth = 1;
    // Bunny ears
    ctx.beginPath();
    ctx.ellipse(319, 116, 2.4, 6.2, -0.1, 0, Math.PI * 2);
    ctx.ellipse(325, 116, 2.4, 6.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bunny face
    ctx.beginPath();
    ctx.ellipse(322, 127, 7.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny cute eyes & blush
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(319, 125.5, 1.8, 2.2);
    ctx.fillRect(323.5, 125.5, 1.8, 2.2);
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(317, 128, 2, 1.5);
    ctx.fillRect(325, 128, 2, 1.5);
    // Tiny white cloud beside bunny
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(338, 104, 4.5, 0, Math.PI * 2);
    ctx.arc(343, 104, 5.2, 0, Math.PI * 2);
    ctx.arc(348, 105, 4.0, 0, Math.PI * 2);
    ctx.fill();

    // Short Pastel Pink Gingham Sleeves (height = 40px, leaving slim arms & C-hands bare!)
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      drawPinkGingham(x, 355, 64, 40);
      ctx.fillStyle = '#f4a2c8';
      ctx.fillRect(x, 392, 64, 3);
    }
    drawPinkGingham(217, 289, 64, 64);
    drawPinkGingham(308, 289, 64, 64);
  } else if (key === 'builtin:girl-pink-gingham-pants') {
    // High-Waisted Jet-Black Denim Shorts + Bare Legs + Chunky Black/White Skate Sneakers
    // LowerTorso hip area (y = 165..268) in rich charcoal-black denim
    ctx.fillStyle = '#14151a';
    ctx.fillRect(165, 166, 64, 36);
    ctx.fillRect(231, 166, 128, 36);
    ctx.fillRect(361, 166, 64, 36);
    ctx.fillRect(427, 166, 128, 36);
    ctx.fillRect(231, 204, 128, 64);
    drawNoiseOverlay(ctx, 165, 166, 390, 38, 0.045);

    // Subtle denim waistband seam, fly & top button
    ctx.strokeStyle = '#333642';
    ctx.lineWidth = 1.6;
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.beginPath();
      ctx.moveTo(rx, 176);
      ctx.lineTo(rx + rw, 176);
      ctx.stroke();
    }
    ctx.fillStyle = '#52525b';
    ctx.beginPath();
    ctx.arc(295, 172, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(295, 176);
    ctx.lineTo(295, 200);
    ctx.stroke();

    // Black denim shorts legs (height = 46px on thigh, leaving knees & calves bare skin!)
    const legCols = [19, 85, 151, 217, 308, 374, 440, 506];
    for (const x of legCols) {
      ctx.fillStyle = '#14151a';
      ctx.fillRect(x, 355, 64, 46);
      // Soft dark denim fold shading
      const lg = ctx.createLinearGradient(x, 355, x + 64, 401);
      lg.addColorStop(0, 'rgba(63, 63, 70, 0.25)');
      lg.addColorStop(0.5, 'rgba(15, 15, 20, 0.05)');
      lg.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 355, 64, 46);
      // Bottom shorts hem stitch
      ctx.strokeStyle = '#2e313d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 398);
      ctx.lineTo(x + 64, 398);
      ctx.stroke();

      // Chunky Black-and-White Skate Sneakers at bottom of legs (y = 442..483)
      // Curved black sneaker collar/tongue silhouette matching reference!
      ctx.fillStyle = '#111217';
      ctx.fillRect(x, 456, 64, 27);
      // Curved black tongue arch on front faces (Right F = 217, Left F = 308)
      if (x === 217 || x === 308) {
        ctx.fillStyle = '#111217';
        ctx.beginPath();
        ctx.arc(x + 32, 460, 22, Math.PI, 0);
        ctx.fill();

        // Crisp white DC-style tongue emblem
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x + 27, 443, 10, 9);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 31, 443, 2, 9);

        // Crisscross white shoelaces on black sneaker front
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2;
        for (const ly of [458, 464, 470]) {
          ctx.beginPath();
          ctx.moveTo(x + 18, ly);
          ctx.lineTo(x + 46, ly + 4);
          ctx.moveTo(x + 46, ly);
          ctx.lineTo(x + 18, ly + 4);
          ctx.stroke();
        }
      } else {
        // Side skate shoe wave detail
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 4, 468);
        ctx.quadraticCurveTo(x + 32, 458, x + 60, 468);
        ctx.stroke();
      }

      // Crisp white sneaker rubber midsole + black sole edge
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 475, 64, 6);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, 481, 64, 2);
    }

    drawNoiseOverlay(ctx, 19, 355, 262, 46, 0.04);
    drawNoiseOverlay(ctx, 308, 355, 262, 46, 0.04);

    // Top hip caps & black sneaker soles
    ctx.fillStyle = '#14151a';
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:squid-game-shirt') {
    // Iconic Squid Game Green Zip Tracksuit Jacket (#0e6b5b) with crisp white stripes, collar trim & 456 patch
    const tealBase = '#0e6b5b';
    const tealDark = '#084b40';
    const tealLight = '#168572';
    const crispWhite = '#f4f7f6';

    // Torso faces: Front(231,74,128,128), Back(427,74,128,128), RightSide(165,74,64,128), LeftSide(361,74,64,128), Top(231,8,128,64), Bottom(231,204,128,64)
    const torsoFaces: Array<[number, number, number, number]> = [
      [165, 74, 64, 128],
      [231, 74, 128, 128],
      [361, 74, 64, 128],
      [427, 74, 128, 128],
      [231, 8, 128, 64],
      [231, 204, 128, 64],
    ];
    for (const [rx, ry, rw, rh] of torsoFaces) {
      const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
      grad.addColorStop(0, tealLight);
      grad.addColorStop(0.5, tealBase);
      grad.addColorStop(1, tealDark);
      ctx.fillStyle = grad;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Crisp white ribbed collar band around top of torso
    ctx.fillStyle = crispWhite;
    ctx.fillRect(165, 74, 64, 9);
    ctx.fillRect(231, 74, 128, 10);
    ctx.fillRect(361, 74, 64, 9);
    ctx.fillRect(427, 74, 128, 9);
    // White collar inner V-tuck on front + subtle white tee peeking at neck
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(278, 74);
    ctx.lineTo(312, 74);
    ctx.lineTo(295, 96);
    ctx.closePath();
    ctx.fill();

    // Center white/silver track jacket zipper line + pull tab on front torso (x=295)
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(293, 84, 4, 118);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(294, 84, 2, 118);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(292, 92, 6, 8);

    // Side seam shading & subtle ribbed bottom waist hem (white + dark teal stripe)
    for (const [rx, rw] of [[165, 64], [231, 128], [361, 64], [427, 128]]) {
      ctx.fillStyle = crispWhite;
      ctx.fillRect(rx, 194, rw, 4);
      ctx.fillStyle = tealDark;
      ctx.fillRect(rx, 198, rw, 4);
    }

    // Diagonal front welt pockets on jacket
    ctx.strokeStyle = tealDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(246, 166);
    ctx.lineTo(268, 186);
    ctx.moveTo(344, 166);
    ctx.lineTo(322, 186);
    ctx.stroke();

    // Iconic Front Left-Chest White Player Number Patch ("456")
    ctx.fillStyle = crispWhite;
    ctx.fillRect(310, 106, 36, 18);
    ctx.strokeStyle = tealDark;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(310, 106, 36, 18);
    ctx.fillStyle = '#073b32';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('456', 328, 116);

    // Iconic Back Large White Player Number Patch ("456")
    ctx.fillStyle = crispWhite;
    ctx.fillRect(455, 102, 72, 34);
    ctx.strokeStyle = tealDark;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(455, 102, 72, 34);
    ctx.fillStyle = '#073b32';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('456', 491, 120);

    // White double racing stripes on shoulder top cap
    ctx.fillStyle = crispWhite;
    ctx.fillRect(231, 24, 128, 6);
    ctx.fillRect(231, 34, 128, 6);

    // Long Tracksuit Sleeves (Right Arm cols: 19,85,151,217; Left Arm cols: 308,374,440,506; y=355..463)
    const armCols = [19, 85, 151, 217, 308, 374, 440, 506];
    for (const x of armCols) {
      const ag = ctx.createLinearGradient(x, 355, x, 464);
      ag.addColorStop(0, tealLight);
      ag.addColorStop(0.55, tealBase);
      ag.addColorStop(1, tealDark);
      ctx.fillStyle = ag;
      ctx.fillRect(x, 355, 64, 108);

      // Crisp white double racing stripe down the outer arm faces (Right Outer=151, Left Outer=374)
      if (x === 151 || x === 374) {
        ctx.fillStyle = crispWhite;
        ctx.fillRect(x + 22, 355, 7, 102);
        ctx.fillRect(x + 35, 355, 7, 102);
      }

      // White + teal ribbed wrist cuff leaving hands bare skin below y=463
      ctx.fillStyle = crispWhite;
      ctx.fillRect(x, 454, 64, 5);
      ctx.fillStyle = tealDark;
      ctx.fillRect(x, 459, 64, 5);
    }

    // Arm top caps (y=289..353) with continuing white double stripe
    for (const x of [217, 308]) {
      ctx.fillStyle = tealLight;
      ctx.fillRect(x, 289, 64, 64);
      ctx.fillStyle = crispWhite;
      ctx.fillRect(x + 22, 289, 7, 64);
      ctx.fillRect(x + 35, 289, 7, 64);
    }

    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.03);
    drawNoiseOverlay(ctx, 19, 355, 262, 108, 0.03);
    drawNoiseOverlay(ctx, 308, 355, 262, 108, 0.03);
  } else if (key === 'builtin:squid-game-pants') {
    // Matching Squid Game Green Track Pants (#0e6b5b) + White Side Stripes + White Slip-On Sneakers
    const tealBase = '#0e6b5b';
    const tealDark = '#084b40';
    const tealLight = '#147b69';
    const crispWhite = '#f4f7f6';

    // Hip / LowerTorso band (y=166..268)
    ctx.fillStyle = tealBase;
    ctx.fillRect(165, 166, 64, 36);
    ctx.fillRect(231, 166, 128, 36);
    ctx.fillRect(361, 166, 64, 36);
    ctx.fillRect(427, 166, 128, 36);
    ctx.fillRect(231, 204, 128, 64);

    // Elastic waistband + white drawstring on front center
    ctx.fillStyle = tealDark;
    ctx.fillRect(165, 166, 390, 8);
    ctx.strokeStyle = crispWhite;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(291, 172);
    ctx.lineTo(286, 188);
    ctx.moveTo(299, 172);
    ctx.lineTo(304, 188);
    ctx.stroke();

    // Full-length emerald-teal track pants legs (y=355..460) + white slip-on sneakers (y=460..483)
    const legCols = [19, 85, 151, 217, 308, 374, 440, 506];
    for (const x of legCols) {
      const lg = ctx.createLinearGradient(x, 355, x, 460);
      lg.addColorStop(0, tealLight);
      lg.addColorStop(0.6, tealBase);
      lg.addColorStop(1, tealDark);
      ctx.fillStyle = lg;
      ctx.fillRect(x, 355, 64, 105);

      // Iconic crisp white double side stripes on outer leg faces (Right Outer=151, Left Outer=374)
      if (x === 151 || x === 374) {
        ctx.fillStyle = crispWhite;
        ctx.fillRect(x + 22, 355, 7, 102);
        ctx.fillRect(x + 35, 355, 7, 102);
      }

      // Subtle knee crease shading
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + 6, 408, 52, 4);

      // Ribbed ankle cuff
      ctx.fillStyle = tealDark;
      ctx.fillRect(x, 454, 64, 6);

      // Iconic Squid Game White Slip-On Canvas Sneakers (y=460..483)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 460, 64, 18);
      // Subtle sneaker collar trim & elastic gore on front faces
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      if (x === 217 || x === 308) {
        ctx.beginPath();
        ctx.arc(x + 32, 462, 16, 0, Math.PI);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x + 4, 470);
        ctx.lineTo(x + 60, 470);
        ctx.stroke();
      }
      // Clean rubber foxing stripe & gum/grey sole bottom
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 476, 64, 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, 481, 64, 2);
    }

    drawNoiseOverlay(ctx, 165, 166, 390, 36, 0.03);
    drawNoiseOverlay(ctx, 19, 355, 262, 104, 0.03);
    drawNoiseOverlay(ctx, 308, 355, 262, 104, 0.03);

    // Top hip caps & white sneaker soles
    ctx.fillStyle = tealBase;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:psycho-doctor-shirt') {
    // Crisp White Doctor's Lab Coat over Dark Burgundy-Charcoal Dress Shirt + Black Necktie (exact artwork match!)
    const coatWhite = '#f8fafc';
    const coatShade = '#e2e8f0';
    const coatBorder = '#cbd5e1';
    const innerShirt = '#271722';
    const tieBlack = '#0f1117';

    // Fill torso base with white lab coat
    ctx.fillStyle = coatWhite;
    ctx.fillRect(165, 74, 390, 128);
    ctx.fillRect(231, 8, 128, 64);
    ctx.fillRect(231, 204, 128, 64);

    // Front Torso (x=231..359, y=74..202): Open white lab coat lapels showing dark shirt & black tie
    ctx.fillStyle = innerShirt;
    ctx.fillRect(267, 74, 56, 128);

    // Subtle shirt button placket & pinstripe sheen
    ctx.fillStyle = '#3b2131';
    ctx.fillRect(291, 74, 8, 128);

    // Sleek black tie knot + blade down center chest
    ctx.fillStyle = tieBlack;
    ctx.beginPath();
    ctx.moveTo(286, 74);
    ctx.lineTo(304, 74);
    ctx.lineTo(300, 88);
    ctx.lineTo(290, 88);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(290, 88);
    ctx.lineTo(300, 88);
    ctx.lineTo(304, 174);
    ctx.lineTo(295, 190);
    ctx.lineTo(286, 174);
    ctx.closePath();
    ctx.fill();

    // Left & Right White Lab Coat Lapels with subtle folded shadow
    ctx.fillStyle = coatShade;
    ctx.beginPath();
    ctx.moveTo(255, 74);
    ctx.lineTo(271, 74);
    ctx.lineTo(271, 202);
    ctx.lineTo(251, 202);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(319, 74);
    ctx.lineTo(335, 74);
    ctx.lineTo(339, 202);
    ctx.lineTo(319, 202);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = coatBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(231, 74, 38, 128);
    ctx.strokeRect(321, 74, 38, 128);

    // Left chest pocket with glowing cyan hospital pen + medical cross badge
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(327, 108, 24, 24);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(327, 108, 24, 24);
    // Clipped blue syringe-pen
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(333, 98, 4, 14);
    // Tiny red medical cross on pocket
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(338, 114, 4, 12);
    ctx.fillRect(334, 118, 12, 4);

    // Lower lab coat pockets & silver buttons
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(236, 162, 26, 28);
    ctx.fillRect(328, 162, 26, 28);
    ctx.strokeStyle = coatBorder;
    ctx.strokeRect(236, 162, 26, 28);
    ctx.strokeRect(328, 162, 26, 28);
    ctx.fillStyle = '#94a3b8';
    for (const by of [126, 152, 178]) {
      ctx.beginPath();
      ctx.arc(262, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back Torso (x=427..555, y=74..202): Clean white lab coat back seam + waist half-belt
    ctx.strokeStyle = coatBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(491, 74);
    ctx.lineTo(491, 202);
    ctx.stroke();
    ctx.fillStyle = coatShade;
    ctx.fillRect(452, 156, 78, 14);
    ctx.strokeRect(452, 156, 78, 14);

    // White Lab Coat Sleeves (Right arm x=19..281, Left arm x=308..570, y=355..483)
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = coatWhite;
      ctx.fillRect(x, 355, 64, 96);
      // Folded sleeve cuff shadow
      ctx.fillStyle = coatShade;
      ctx.fillRect(x, 444, 64, 10);
      // Black wristband / dark inner glove trim at wrist edge (matching artwork!)
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, 454, 64, 10);
    }
    // Top shoulder caps
    ctx.fillStyle = coatWhite;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.02);
  } else if (key === 'builtin:psycho-doctor-pants') {
    // Dark Charcoal Tailored Trousers + Silver Belt + Clean White Hospital Sneakers
    const pantsDark = '#181920';
    const pantsMid = '#22242e';

    // Waistband & belt across torso bottom
    ctx.fillStyle = pantsDark;
    ctx.fillRect(165, 166, 390, 36);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(165, 166, 390, 12);
    // Silver belt buckle on front
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(286, 167, 18, 10);
    ctx.fillStyle = '#181920';
    ctx.fillRect(290, 169, 10, 6);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = pantsDark;
      ctx.fillRect(x, 355, 64, 105);
      // Subtle trouser crease highlight
      ctx.fillStyle = pantsMid;
      ctx.fillRect(x + 26, 358, 12, 96);
      // Clean white/grey sneakers at bottom (y=460..483)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 460, 64, 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, 460, 64, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, 476, 64, 7);
    }

    ctx.fillStyle = pantsDark;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 104, 0.025);
    drawNoiseOverlay(ctx, 308, 355, 262, 104, 0.025);
  } else if (key === 'builtin:crimson-arcane-shirt') {
    // Crimson Arcane Overlord: Pitch-Black Tattered Hooded Trench Coat + Glowing Molten Crimson Cracks + Iron Chains + Cracked Wrist Cuffs
    const coatBlack = '#0c0b10';
    const coatChar = '#16141d';
    const drawMoltenVein = (pts: Array<[number, number]>, width = 2.6) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      ctx.lineWidth = width * 2.4;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = width * 0.4;
      ctx.stroke();
      ctx.restore();
    };

    fillTorsoBoxes(ctx, coatBlack);
    // Textured coat panels front & back
    ctx.fillStyle = coatChar;
    ctx.fillRect(237, 78, 48, 120);
    ctx.fillRect(305, 78, 48, 120);
    ctx.fillRect(435, 78, 112, 120);

    // Center dark open coat trench & inner crimson-veined tunic
    ctx.fillStyle = '#070609';
    ctx.fillRect(284, 74, 22, 128);
    // Glowing molten magma veins across chest & lapels
    drawMoltenVein([[244, 92], [262, 114], [252, 146], [274, 178]], 2.2);
    drawMoltenVein([[344, 88], [326, 118], [336, 150], [316, 182]], 2.2);
    drawMoltenVein([[286, 102], [298, 128], [288, 162], [302, 192]], 2.4);
    // Back molten arcane fissure sigil
    drawMoltenVein([[491, 84], [476, 112], [504, 138], [482, 168], [496, 192]], 2.6);
    drawMoltenVein([[454, 102], [476, 112], [526, 100]], 1.8);
    drawMoltenVein([[452, 164], [482, 168], [532, 158]], 1.8);

    // Diagonal tactical leather strap + dark metallic chest chains
    ctx.strokeStyle = '#1f1c24';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(234, 84);
    ctx.lineTo(356, 188);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    for (let cx = 256; cx <= 332; cx += 9) {
      const sag = Math.sin(((cx - 256) / 76) * Math.PI) * 18;
      ctx.strokeRect(cx - 3, 96 + sag, 6, 4);
      ctx.strokeRect(cx - 3, 114 + sag * 1.15, 6, 4);
    }

    // Sleeves with fiery molten crimson cracks + obsidian cracked iron wrist cuffs!
    fillLimbBoxes(ctx, coatBlack, 128);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Glowing molten cracks along sleeves
      drawMoltenVein([[x + 14, 366], [x + 34, 392], [x + 22, 418], [x + 48, 438]], 1.9);
      drawMoltenVein([[x + 48, 372], [x + 34, 392], [x + 52, 410]], 1.4);
      // Heavy cracked obsidian wrist cuffs (y=446..468)
      ctx.fillStyle = '#09090d';
      ctx.fillRect(x, 446, 64, 24);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, 447, 62, 22);
      drawMoltenVein([[x + 6, 456], [x + 24, 452], [x + 40, 464], [x + 58, 455]], 1.6);
      // Black gloved hands (y=470..483)
      ctx.fillStyle = '#07070a';
      ctx.fillRect(x, 470, 64, 14);
    }
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.03);
  } else if (key === 'builtin:crimson-arcane-pants') {
    // Crimson Arcane Overlord: Utility Belt + Silver Hip Chains + Tattered Molten-Veined Coat Tails + Heavy Laced Combat Boots
    const darkPant = '#0b0a0f';
    ctx.fillStyle = darkPant;
    ctx.fillRect(165, 166, 390, 36);
    // Heavy black tactical belt with metallic silver buckle
    ctx.fillStyle = '#18181f';
    ctx.fillRect(165, 166, 390, 14);
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(284, 167, 22, 12);
    // Silver hanging hip chain links across waistband
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let cx = 236; cx <= 354; cx += 9) {
      const sag = Math.sin(((cx - 236) / 118) * Math.PI) * 12;
      ctx.strokeRect(cx - 3, 180 + sag, 6, 4);
    }

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = darkPant;
      ctx.fillRect(x, 355, 64, 128);
      // Tattered crimson-lit coat tail edges & thigh straps
      ctx.fillStyle = '#1a151c';
      ctx.fillRect(x + 4, 356, 56, 44);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 4, 398);
      ctx.lineTo(x + 18, 412);
      ctx.lineTo(x + 32, 394);
      ctx.lineTo(x + 48, 414);
      ctx.lineTo(x + 60, 396);
      ctx.stroke();

      // Tactical leg strap with silver buckle
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, 418, 64, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 26, 419, 12, 7);

      // Heavy black laced combat boots with crimson molten sole cracks (y=444..483)
      ctx.fillStyle = '#09090d';
      ctx.fillRect(x, 444, 64, 39);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 2;
      for (let ly = 450; ly <= 468; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(x + 20, ly);
        ctx.lineTo(x + 44, ly);
        ctx.stroke();
      }
      // Molten crimson boot trim & glowing sole fissure
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, 476, 64, 3);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, 479, 64, 4);
    }
    ctx.fillStyle = darkPant;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:money-heist-shirt') {
    // Money Heist — Full-body Bright Crimson-Red Zip-Up Jumpsuit + Silver Front Zipper + Black Shoulder Straps + Black Tactical Gloves
    const heistRed = '#dc2626';
    const heistShade = '#b91c1c';
    const heistStitch = '#991b1b';

    fillTorsoBoxes(ctx, heistRed);
    // Subtle front/back panel shading & stitching
    ctx.strokeStyle = heistStitch;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(236, 78, 56, 120);
    ctx.strokeRect(298, 78, 56, 120);
    ctx.strokeRect(434, 78, 114, 120);

    // Metallic silver full-length zipper down front center
    ctx.fillStyle = '#18181b';
    ctx.fillRect(292, 74, 6, 128);
    ctx.fillStyle = '#e2e8f0';
    for (let zy = 76; zy < 200; zy += 5) {
      ctx.fillRect(293, zy, 4, 2.6);
    }
    // Silver zipper pull-tab near collar
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(291, 86, 8, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(293, 89, 4, 6);

    // Dual chest zippered utility pockets
    for (const px of [244, 310]) {
      ctx.fillStyle = heistShade;
      ctx.fillRect(px, 108, 36, 30);
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, 108, 36, 30);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px + 2, 112, 32, 3);
    }

    // Black tactical shoulder straps over front & back shoulders
    ctx.fillStyle = '#141418';
    ctx.fillRect(250, 74, 12, 128);
    ctx.fillRect(328, 74, 12, 128);
    ctx.fillRect(448, 74, 12, 128);
    ctx.fillRect(522, 74, 12, 128);
    // Matte silver harness clips on shoulder straps
    ctx.fillStyle = '#64748b';
    ctx.fillRect(249, 132, 14, 8);
    ctx.fillRect(327, 132, 14, 8);

    // Consistent crimson-red long sleeves + matte black tactical gloves (y=454..483)
    fillLimbBoxes(ctx, heistRed, 128);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Sleeve seam stitch
      ctx.strokeStyle = heistStitch;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 32, 355);
      ctx.lineTo(x + 32, 452);
      ctx.stroke();
      // Cuffed elastic wrist seam
      ctx.fillStyle = heistShade;
      ctx.fillRect(x, 446, 64, 8);
      // Black tactical gloves covering hands
      ctx.fillStyle = '#111116';
      ctx.fillRect(x, 454, 64, 30);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(x + 12, 462, 40, 8); // knuckle reinforcement guard
    }
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.025);
    drawNoiseOverlay(ctx, 19, 355, 262, 98, 0.022);
    drawNoiseOverlay(ctx, 308, 355, 262, 98, 0.022);
  } else if (key === 'builtin:money-heist-pants') {
    // Money Heist — Matching Bright Crimson-Red Jumpsuit Legs + Black Utility Belt w/ Small Radio + Black Combat Boots
    const heistRed = '#dc2626';
    const heistShade = '#b91c1c';

    ctx.fillStyle = heistRed;
    ctx.fillRect(165, 166, 390, 36);
    // Heavy black utility belt + silver buckle + small black walkie-talkie radio on hip
    ctx.fillStyle = '#111116';
    ctx.fillRect(165, 166, 390, 15);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(285, 167, 20, 13);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(289, 170, 12, 7);
    // Small black radio box + antenna clipped to right hip belt
    ctx.fillStyle = '#18181f';
    ctx.fillRect(342, 166, 16, 26);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(345, 172, 10, 8);
    ctx.fillStyle = '#111116';
    ctx.fillRect(354, 152, 3, 18); // radio antenna
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(346, 169, 3, 2); // tiny LED

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = heistRed;
      ctx.fillRect(x, 355, 64, 95);
      // Stitched cargo pocket on outer thighs
      ctx.fillStyle = heistShade;
      ctx.fillRect(x + 12, 384, 40, 28);
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, 384, 40, 28);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x + 12, 384, 40, 6);
      // Black laced combat boots (y=448..483)
      ctx.fillStyle = '#111116';
      ctx.fillRect(x, 448, 64, 36);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 2;
      for (let ly = 454; ly <= 470; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(x + 18, ly);
        ctx.lineTo(x + 46, ly);
        ctx.stroke();
      }
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x, 476, 64, 8);
    }
    ctx.fillStyle = heistRed;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#111116';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 92, 0.022);
    drawNoiseOverlay(ctx, 308, 355, 262, 92, 0.022);
  } else if (key === 'builtin:akatsuki-shirt') {
    // Akatsuki — Long Pitch-Black Cloak + Vivid Red Clouds Outlined in White + Dark Red Inner Lining + Wide Sleeves + Akatsuki Ring
    const cloakBlack = '#0e0e14';
    const drawAkatsukiCloud = (cx: number, cy: number, sc: number, flip = 1) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc * flip, sc);
      ctx.beginPath();
      ctx.moveTo(-22, 10);
      ctx.bezierCurveTo(-32, 10, -34, -6, -20, -8);
      ctx.bezierCurveTo(-22, -22, -2, -26, 6, -14);
      ctx.bezierCurveTo(18, -22, 34, -10, 26, 4);
      ctx.bezierCurveTo(32, 14, 18, 18, 8, 12);
      ctx.bezierCurveTo(0, 18, -12, 16, -22, 10);
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Inner Akatsuki cloud curl
      ctx.beginPath();
      ctx.arc(-8, -2, 5, 0.3, Math.PI * 1.45);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };

    fillTorsoBoxes(ctx, cloakBlack);
    // Dark crimson inner collar V-lining & subtle center placket
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(278, 74);
    ctx.lineTo(312, 74);
    ctx.lineTo(295, 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#181820';
    ctx.fillRect(292, 92, 6, 110);

    // Iconic red clouds on chest & large emblem cloud on back
    drawAkatsukiCloud(260, 126, 0.72, 1);
    drawAkatsukiCloud(330, 164, 0.68, -1);
    drawAkatsukiCloud(490, 128, 1.15, 1);
    drawAkatsukiCloud(456, 178, 0.58, -1);

    // Wide black sleeves with crimson inner cuffs & red clouds + signature Akatsuki ring on right hand!
    fillLimbBoxes(ctx, cloakBlack, 104);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      if (x === 217 || x === 308 || x === 85 || x === 440) {
        drawAkatsukiCloud(x + 32, 398, 0.52, x < 300 ? 1 : -1);
      }
      // Dark red inner lining peek at sleeve cuff edge
      ctx.fillStyle = '#88131d';
      ctx.fillRect(x, 452, 64, 7);
    }
    // Signature crimson Akatsuki ring band on right-hand fingers (x=217..281, y=468..476)
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(236, 469, 10, 6);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(236, 469, 10, 6);
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.02);
  } else if (key === 'builtin:akatsuki-pants') {
    // Akatsuki — Lower Long Black Cloak Skirt w/ Red Clouds & Crimson Lining + Black Ninja Pants + Traditional Ninja Sandals
    const cloakBlack = '#0e0e14';
    const drawMiniCloud = (cx: number, cy: number, sc: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(-20, 9);
      ctx.bezierCurveTo(-30, 9, -30, -6, -18, -8);
      ctx.bezierCurveTo(-18, -20, -2, -22, 6, -12);
      ctx.bezierCurveTo(18, -18, 30, -8, 24, 4);
      ctx.bezierCurveTo(28, 12, 16, 16, 6, 11);
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    };

    ctx.fillStyle = cloakBlack;
    ctx.fillRect(165, 166, 390, 36);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      // Flowing cloak skirt reaching past knees (y=355..432)
      ctx.fillStyle = cloakBlack;
      ctx.fillRect(x, 355, 64, 76);
      // Dark red inner lining visible along hem
      ctx.fillStyle = '#88131d';
      ctx.fillRect(x, 427, 64, 5);
      // Vivid red clouds on lower cloak skirt
      if (x === 217 || x === 308 || x === 85 || x === 440) {
        drawMiniCloud(x + 32, 394, 0.56);
      }
      // Black shinobi trousers + white bandage ankle wrap (y=432..460)
      ctx.fillStyle = '#14161e';
      ctx.fillRect(x, 432, 64, 18);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, 448, 64, 12);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 452);
      ctx.lineTo(x + 64, 456);
      ctx.moveTo(x, 457);
      ctx.lineTo(x + 64, 453);
      ctx.stroke();
      // Traditional dark navy-black open-toe ninja sandals (y=460..483)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, 460, 64, 18);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, 476, 64, 8);
    }
    ctx.fillStyle = cloakBlack;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:hogwarts-shirt') {
    // Harry Potter Hogwarts Gryffindor Uniform: Long Black Wizard Robe + White Collared Shirt + Grey V-Neck Sweater + Burgundy/Gold Striped Tie + Gryffindor Emblem
    const robeBlack = '#121318';
    const sweaterGrey = '#4b5563';
    const burgundy = '#881337';
    const houseGold = '#eab308';

    fillTorsoBoxes(ctx, robeBlack);
    // Grey V-neck sweater visible in open robe center (front x=264..326)
    ctx.fillStyle = sweaterGrey;
    ctx.fillRect(264, 96, 62, 106);
    // Burgundy & gold Gryffindor hem stripes along sweater waist
    ctx.fillStyle = burgundy;
    ctx.fillRect(264, 186, 62, 7);
    ctx.fillStyle = houseGold;
    ctx.fillRect(264, 193, 62, 3);

    // Crisp white collared formal shirt inside V-neck
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(270, 74);
    ctx.lineTo(320, 74);
    ctx.lineTo(295, 118);
    ctx.closePath();
    ctx.fill();
    // Shirt collar lapels
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(274, 74);
    ctx.lineTo(286, 94);
    ctx.lineTo(295, 86);
    ctx.lineTo(304, 94);
    ctx.lineTo(316, 74);
    ctx.stroke();

    // Burgundy & Gold V-neck border trim
    ctx.strokeStyle = burgundy;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(268, 76);
    ctx.lineTo(295, 122);
    ctx.lineTo(322, 76);
    ctx.stroke();
    ctx.strokeStyle = houseGold;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(271, 76);
    ctx.lineTo(295, 117);
    ctx.lineTo(319, 76);
    ctx.stroke();

    // Burgundy & Gold diagonally striped Gryffindor Tie!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(289, 84);
    ctx.lineTo(301, 84);
    ctx.lineTo(303, 174);
    ctx.lineTo(295, 184);
    ctx.lineTo(287, 174);
    ctx.closePath();
    ctx.fillStyle = burgundy;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = houseGold;
    ctx.lineWidth = 3.2;
    for (let ty = 80; ty < 190; ty += 12) {
      ctx.beginPath();
      ctx.moveTo(282, ty);
      ctx.lineTo(308, ty + 10);
      ctx.stroke();
    }
    ctx.restore();

    // Long black wizard robe lapels flanking both sides of chest
    ctx.fillStyle = robeBlack;
    ctx.fillRect(231, 74, 36, 128);
    ctx.fillRect(323, 74, 36, 128);
    // Subtle burgundy robe inner facing trim
    ctx.fillStyle = '#6b0f26';
    ctx.fillRect(265, 74, 4, 128);
    ctx.fillRect(321, 74, 4, 128);

    // Embroidered Red & Gold Gryffindor House Shield Crest on left chest!
    ctx.fillStyle = burgundy;
    ctx.beginPath();
    ctx.moveTo(331, 108);
    ctx.lineTo(349, 108);
    ctx.lineTo(349, 124);
    ctx.lineTo(340, 132);
    ctx.lineTo(331, 124);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = houseGold;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Stylized golden lion silhouette inside crest
    ctx.fillStyle = houseGold;
    ctx.fillRect(337, 113, 6, 10);
    ctx.fillRect(335, 115, 10, 4);

    // Wide black wizard robe sleeves with burgundy inner cuff edge
    fillLimbBoxes(ctx, robeBlack, 104);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = '#6b0f26';
      ctx.fillRect(x, 452, 64, 6);
    }
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.02);
  } else if (key === 'builtin:hogwarts-pants') {
    // Harry Potter Hogwarts Uniform: Tailored Black Trousers + Flowing Wizard Robe Sides + Brown Leather Wand Holster + Polished Black School Shoes
    const trouserDark = '#181a22';
    const robeBlack = '#101116';

    ctx.fillStyle = trouserDark;
    ctx.fillRect(165, 166, 390, 36);
    // Classic black leather school belt with brass buckle
    ctx.fillStyle = '#09090b';
    ctx.fillRect(165, 166, 390, 12);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(286, 167, 18, 10);
    ctx.fillStyle = '#181a22';
    ctx.fillRect(290, 169, 10, 6);
    // Brown leather wand holster / pouch strap at right hip
    ctx.fillStyle = '#78350f';
    ctx.fillRect(340, 168, 16, 24);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(343, 172, 10, 12);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = trouserDark;
      ctx.fillRect(x, 355, 64, 106);
      // Flowing black wizard robe outer panels descending past knees
      if (x === 85 || x === 151 || x === 440 || x === 506) {
        ctx.fillStyle = robeBlack;
        ctx.fillRect(x, 355, 64, 86);
        ctx.fillStyle = '#6b0f26';
        ctx.fillRect(x, 437, 64, 4);
      } else {
        // Subtle trouser ironed crease on front legs
        ctx.fillStyle = '#252834';
        ctx.fillRect(x + 28, 358, 8, 96);
      }
      // Polished black leather Hogwarts school shoes (y=460..483)
      ctx.fillStyle = '#09090d';
      ctx.fillRect(x, 460, 64, 24);
      ctx.fillStyle = '#27272f';
      ctx.fillRect(x + 12, 464, 40, 6); // leather shine highlight
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(x, 478, 64, 6); // leather sole
    }
    ctx.fillStyle = trouserDark;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#09090d';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
  } else if (key === 'builtin:squid-pink-guard-shirt') {
    // Squid Game — Full-Body Vibrant Hot-Pink/Magenta Hooded Jumpsuit + Matte Black Zipper + Black Shoulder Straps + Black Tactical Gloves
    const guardPink = '#e11d74';
    const guardShade = '#be185d';
    const guardStitch = '#9d174d';

    fillTorsoBoxes(ctx, guardPink);
    // Clean symmetrical jumpsuit fabric stitching panels
    ctx.strokeStyle = guardStitch;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(236, 78, 56, 120);
    ctx.strokeRect(298, 78, 56, 120);
    ctx.strokeRect(434, 78, 114, 120);

    // Matte-black center zipper running top to bottom
    ctx.fillStyle = '#111216';
    ctx.fillRect(292, 74, 6, 128);
    ctx.fillStyle = '#3f3f46';
    for (let zy = 76; zy < 200; zy += 5) {
      ctx.fillRect(293, zy, 4, 2.5);
    }
    ctx.fillStyle = '#18181b';
    ctx.fillRect(290, 86, 10, 12);

    // Dual hot-pink flap chest pockets with matte-black zip trim
    for (const px of [244, 310]) {
      ctx.fillStyle = guardShade;
      ctx.fillRect(px, 108, 36, 30);
      ctx.strokeStyle = guardStitch;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, 108, 36, 30);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(px + 2, 112, 32, 3);
    }

    // Black tactical shoulder straps over front & back
    ctx.fillStyle = '#111216';
    ctx.fillRect(250, 74, 12, 128);
    ctx.fillRect(328, 74, 12, 128);
    ctx.fillRect(448, 74, 12, 128);
    ctx.fillRect(522, 74, 12, 128);
    // Matte-black shoulder buckle rings
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(249, 130, 14, 7);
    ctx.fillRect(327, 130, 14, 7);

    // Consistent hot-pink long sleeves + black tactical gloves covering hands (y=454..483)
    fillLimbBoxes(ctx, guardPink, 128);
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.strokeStyle = guardStitch;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 32, 355);
      ctx.lineTo(x + 32, 450);
      ctx.stroke();
      ctx.fillStyle = guardShade;
      ctx.fillRect(x, 446, 64, 8);
      // Matte black tactical gloves
      ctx.fillStyle = '#111216';
      ctx.fillRect(x, 454, 64, 30);
      ctx.fillStyle = '#27272f';
      ctx.fillRect(x + 12, 462, 40, 7);
    }
    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.022);
    drawNoiseOverlay(ctx, 19, 355, 262, 98, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 98, 0.02);
  } else if (key === 'builtin:squid-pink-guard-pants') {
    // Squid Game — Matching Hot-Pink/Magenta Jumpsuit Legs + Black Waist Belt + Utility Pouches + Black Combat Boots
    const guardPink = '#e11d74';
    const guardShade = '#be185d';

    ctx.fillStyle = guardPink;
    ctx.fillRect(165, 166, 390, 36);
    // Heavy black waist belt + central quick-release buckle + twin utility pouches + optional radio
    ctx.fillStyle = '#111216';
    ctx.fillRect(165, 166, 390, 15);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(284, 167, 22, 13);
    ctx.fillStyle = '#111216';
    ctx.fillRect(288, 170, 14, 7);
    // Utility pouches on waist belt
    ctx.fillStyle = '#18181f';
    ctx.fillRect(242, 167, 22, 22);
    ctx.fillRect(326, 167, 22, 22);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(242, 167, 22, 22);
    ctx.strokeRect(326, 167, 22, 22);

    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = guardPink;
      ctx.fillRect(x, 355, 64, 95);
      // Stitched knee pad & cargo pocket panels
      ctx.fillStyle = guardShade;
      ctx.fillRect(x + 12, 386, 40, 26);
      ctx.strokeStyle = '#9d174d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, 386, 40, 26);
      // Matte black combat boots (y=448..483)
      ctx.fillStyle = '#111216';
      ctx.fillRect(x, 448, 64, 36);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 2;
      for (let ly = 454; ly <= 470; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(x + 18, ly);
        ctx.lineTo(x + 46, ly);
        ctx.stroke();
      }
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x, 476, 64, 8);
    }
    ctx.fillStyle = guardPink;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#111216';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 92, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 92, 0.02);
  } else if (key === 'builtin:tokyo-police-shirt') {
    // Japanese Metropolitan Police (警視庁 POLICE) Navy Uniform + White Collar & Tie + Tactical Vest + Gold Chrysanthemum Sleeve Crest + White Cuffs
    const navyBase = '#131d38';
    const navyShade = '#0d1428';
    const vestBlack = '#141720';
    const vestTrim = '#252b3b';

    // Base deep navy uniform torso
    ctx.fillStyle = navyBase;
    ctx.fillRect(165, 74, 390, 128);
    ctx.fillRect(231, 8, 128, 64);

    // Crisp white dress shirt collar V-neck + dark navy silk tie (Front chest center x=295)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(271, 74);
    ctx.lineTo(319, 74);
    ctx.lineTo(295, 114);
    ctx.closePath();
    ctx.fill();

    // Collar lapels
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(271, 74);
    ctx.lineTo(286, 98);
    ctx.lineTo(295, 86);
    ctx.lineTo(304, 98);
    ctx.lineTo(319, 74);
    ctx.stroke();

    // Black/dark-navy tie knot & blade
    ctx.fillStyle = '#111827';
    ctx.fillRect(291, 82, 8, 9);
    ctx.beginPath();
    ctx.moveTo(292, 91);
    ctx.lineTo(298, 91);
    ctx.lineTo(301, 116);
    ctx.lineTo(289, 116);
    ctx.closePath();
    ctx.fill();

    // Matte black tactical Kevlar vest base on front & back
    ctx.fillStyle = vestBlack;
    ctx.fillRect(243, 102, 104, 96);
    ctx.fillRect(439, 90, 104, 108);
    // Shoulder straps
    ctx.fillRect(251, 74, 18, 34);
    ctx.fillRect(321, 74, 18, 34);
    ctx.fillRect(447, 74, 18, 24);
    ctx.fillRect(517, 74, 18, 24);

    // Vest MOLLE webbing & stitched pouches
    ctx.strokeStyle = vestTrim;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(245, 104, 100, 92);
    for (const px of [249, 281, 313]) {
      ctx.fillStyle = '#1b202c';
      ctx.fillRect(px, 152, 28, 36);
      ctx.strokeRect(px, 152, 28, 36);
      ctx.fillStyle = '#0f1219';
      ctx.fillRect(px + 2, 161, 24, 3);
    }

    // Front chest "警視庁 / POLICE" insignia patch
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(296, 116, 44, 24);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(296, 116, 44, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('警視庁', 318, 127);
    ctx.font = 'bold 7.5px sans-serif';
    ctx.fillText('POLICE', 318, 137);

    // Back "警視庁 / POLICE" bold patch
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('警視庁', 491, 132);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('POLICE', 491, 152);

    // Navy long sleeves with crisp white cuff band (leaving y=448..483 open for skin hands!)
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = navyBase;
      ctx.fillRect(x, 355, 64, 86);
      // Sleeve seam shading
      ctx.fillStyle = navyShade;
      ctx.fillRect(x, 430, 64, 8);
      // Crisp white under-shirt cuff band right above wrist
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, 438, 64, 8);
    }
    // Shoulder tops
    ctx.fillStyle = navyBase;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);

    // Gold Japanese Metropolitan Police Chrysanthemum Sleeve Patch (旭日章) on outer upper arms
    for (const sx of [151, 374]) {
      const cx = sx + 32;
      const cy = 386;
      // Dark shield backing with gold trim
      ctx.fillStyle = '#0b1020';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 16);
      ctx.lineTo(cx + 14, cy - 16);
      ctx.lineTo(cx + 14, cy + 4);
      ctx.lineTo(cx, cy + 18);
      ctx.lineTo(cx - 14, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Gold 12-petal starburst emblem
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - 0.14) * 9, cy + Math.sin(a - 0.14) * 9);
        ctx.lineTo(cx + Math.cos(a) * 11.5, cy + Math.sin(a) * 11.5);
        ctx.lineTo(cx + Math.cos(a + 0.14) * 9, cy + Math.sin(a + 0.14) * 9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Black tactical watch band on left wrist (y=446..455)
    for (const wx of [308, 374, 440, 506]) {
      ctx.fillStyle = '#111318';
      ctx.fillRect(wx, 446, 64, 7);
    }
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(396, 444, 20, 12);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(396, 444, 20, 12);

    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.018);
    drawNoiseOverlay(ctx, 19, 355, 262, 85, 0.016);
    drawNoiseOverlay(ctx, 308, 355, 262, 85, 0.016);
  } else if (key === 'builtin:tokyo-police-pants') {
    // Japanese Metropolitan Police Navy Uniform Trousers + Tactical Duty Belt + Silver Reflective Ankle Stripes + Black Patrol Boots
    const navyTrousers = '#101930';
    const navyCrease = '#0b1224';

    // Pelvis / hip area + heavy black duty belt
    ctx.fillStyle = navyTrousers;
    ctx.fillRect(165, 166, 390, 36);
    ctx.fillStyle = '#11131a';
    ctx.fillRect(165, 166, 390, 16);
    // Steel belt buckle
    ctx.fillStyle = '#475569';
    ctx.fillRect(284, 167, 22, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(288, 170, 14, 8);

    // Legs
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = navyTrousers;
      ctx.fillRect(x, 355, 64, 96);
      // Pressed trouser center crease
      ctx.fillStyle = navyCrease;
      ctx.fillRect(x + 30, 355, 4, 88);
      // Crisp silver reflective patrol stripe above boot cuff (like reference image!)
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, 439, 64, 5);
      // Polished black patrol boots
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(x, 448, 64, 36);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 12, 454, 40, 5);
      ctx.fillStyle = '#050608';
      ctx.fillRect(x, 476, 64, 8);
    }
    ctx.fillStyle = navyTrousers;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 86, 0.016);
    drawNoiseOverlay(ctx, 308, 355, 262, 86, 0.016);
  } else if (key === 'builtin:lipstick-kiss-shirt') {
    // Realistic Lipstick White Shirt — Crisp Satin Open-Collar Button-Down with Scattered Crimson Lipstick Kiss Prints across Collar, Chest, Shoulders & Upper Back
    const satinWhite = '#f5f6f9';
    const satinShade = '#dfe3ec';
    const satinDeep = '#c5ccd9';

    fillTorsoBoxes(ctx, satinWhite);
    fillLimbBoxes(ctx, satinWhite, 106);

    // Realistic silk-satin drape folds on torso front (231..359) & back (427..555)
    const drawSatinFolds = (x0: number, w: number) => {
      const grad = ctx.createLinearGradient(x0, 74, x0 + w, 202);
      grad.addColorStop(0, 'rgba(180,188,205,0.24)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.18)');
      grad.addColorStop(0.55, 'rgba(185,193,210,0.2)');
      grad.addColorStop(0.8, 'rgba(255,255,255,0.15)');
      grad.addColorStop(1, 'rgba(170,178,195,0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, 74, w, 128);

      // Soft angled satin crease strokes near waist & underarms
      ctx.strokeStyle = 'rgba(165,175,194,0.34)';
      ctx.lineWidth = 2.2;
      for (const [ax, ay, bx, by] of [
        [x0 + 8, 134, x0 + 34, 152],
        [x0 + w - 8, 136, x0 + w - 34, 154],
        [x0 + 18, 178, x0 + 48, 194],
        [x0 + w - 18, 180, x0 + w - 48, 195],
      ]) {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + bx) * 0.5, (ay + by) * 0.5 + 4, bx, by);
        ctx.stroke();
      }
    };
    drawSatinFolds(231, 128);
    drawSatinFolds(427, 128);

    // Soft satin sleeve gathers near elbows and cuffs
    for (const sx of [19, 85, 151, 217, 308, 374, 440, 506]) {
      const sg = ctx.createLinearGradient(sx, 355, sx + 64, 460);
      sg.addColorStop(0, 'rgba(182,190,206,0.22)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      sg.addColorStop(1, 'rgba(176,184,200,0.26)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 355, 64, 106);
      // Tailored shirt cuff seam at bottom of sleeve
      ctx.fillStyle = satinShade;
      ctx.fillRect(sx, 449, 64, 2);
    }

    // Unbuttoned V-neck cutout showing natural chest skin (transparent cutout so player skin tone shows cleanly!)
    ctx.clearRect(278, 74, 34, 16);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(271, 74);
    ctx.lineTo(319, 74);
    ctx.lineTo(295, 114);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Open folded shirt collar lapels + collar shadow
    ctx.fillStyle = satinDeep;
    ctx.beginPath();
    ctx.moveTo(266, 74);
    ctx.lineTo(276, 98);
    ctx.lineTo(295, 115);
    ctx.lineTo(286, 86);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(324, 74);
    ctx.lineTo(314, 98);
    ctx.lineTo(295, 115);
    ctx.lineTo(304, 86);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    // Left lapel
    ctx.beginPath();
    ctx.moveTo(269, 74);
    ctx.lineTo(255, 90);
    ctx.lineTo(279, 96);
    ctx.lineTo(289, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right lapel
    ctx.beginPath();
    ctx.moveTo(321, 74);
    ctx.lineTo(335, 90);
    ctx.lineTo(311, 96);
    ctx.lineTo(301, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical center button placket + subtle pearl buttons
    ctx.fillStyle = '#edf0f5';
    ctx.fillRect(291, 112, 8, 90);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(291, 112, 8, 90);
    for (const by of [124, 146, 168, 190]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(295, by, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(294.2, by - 0.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Helper: realistic textured crimson/ruby lipstick kiss stamp (Cupid's bow upper lip + fuller lower lip + smudge highlights)
    const drawLipstickKiss = (
      cx: number,
      cy: number,
      scale: number,
      angle: number,
      alpha = 0.92,
      shade = '#b91c1c',
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      // Soft outer lipstick blush smudge
      ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper lip with Cupid's bow dip
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(-10.5, -0.5);
      ctx.bezierCurveTo(-7.5, -6.5, -2.5, -6.0, 0, -2.6);
      ctx.bezierCurveTo(2.5, -6.0, 7.5, -6.5, 10.5, -0.5);
      ctx.bezierCurveTo(5.5, -1.2, 2.5, -0.4, 0, -0.9);
      ctx.bezierCurveTo(-2.5, -0.4, -5.5, -1.2, -10.5, -0.5);
      ctx.closePath();
      ctx.fill();

      // Fuller curved lower lip with tiny center gap
      ctx.beginPath();
      ctx.moveTo(-9.5, 1.2);
      ctx.bezierCurveTo(-5.5, 7.8, 5.5, 7.8, 9.5, 1.2);
      ctx.bezierCurveTo(5.2, 2.2, -5.2, 2.2, -9.5, 1.2);
      ctx.closePath();
      ctx.fill();

      // Subtle glossy darker crimson inner lip texture creases
      ctx.strokeStyle = 'rgba(127, 29, 29, 0.55)';
      ctx.lineWidth = 0.9;
      for (const lx of [-5.5, -2.5, 1.5, 4.8]) {
        ctx.beginPath();
        ctx.moveTo(lx, 2.2);
        ctx.lineTo(lx + 0.5, 5.1);
        ctx.stroke();
      }
      // Subtle satin specular flecks so kisses look stamped on fabric
      ctx.fillStyle = 'rgba(255, 240, 242, 0.35)';
      ctx.fillRect(-3.5, -3.2, 2.2, 1.0);
      ctx.fillRect(2.0, 3.0, 2.6, 1.1);
      ctx.restore();
    };

    // Clustered crimson lipstick kisses across Front Collar, Shoulders & Upper Chest (matching reference image!)
    const frontKisses: Array<[number, number, number, number, number, string]> = [
      [246, 82, 0.88, -0.35, 0.94, '#b91c1c'],
      [261, 86, 0.78, 0.28, 0.88, '#dc2626'],
      [243, 98, 0.82, 0.18, 0.9, '#991b1b'],
      [256, 105, 0.94, -0.22, 0.95, '#b91c1c'],
      [273, 103, 0.72, 0.42, 0.84, '#dc2626'],
      [245, 118, 0.85, -0.45, 0.92, '#b91c1c'],
      [266, 119, 0.92, 0.14, 0.96, '#991b1b'],
      [281, 125, 0.76, -0.28, 0.86, '#dc2626'],
      [253, 134, 0.8, 0.36, 0.9, '#b91c1c'],
      [268, 138, 0.72, -0.18, 0.82, '#dc2626'],
      [246, 148, 0.75, 0.25, 0.88, '#991b1b'],
      // Right chest & collar cluster
      [340, 82, 0.86, 0.32, 0.94, '#b91c1c'],
      [325, 88, 0.76, -0.26, 0.88, '#dc2626'],
      [346, 98, 0.84, -0.18, 0.92, '#991b1b'],
      [331, 104, 0.92, 0.24, 0.95, '#b91c1c'],
      [314, 108, 0.74, -0.36, 0.84, '#dc2626'],
      [342, 118, 0.88, 0.34, 0.94, '#b91c1c'],
      [324, 121, 0.82, -0.16, 0.9, '#991b1b'],
      [308, 127, 0.75, 0.28, 0.86, '#dc2626'],
      [333, 136, 0.78, -0.24, 0.88, '#b91c1c'],
      [315, 141, 0.7, 0.22, 0.8, '#dc2626'],
    ];
    for (const [kx, ky, ks, ka, kal, kc] of frontKisses) {
      drawLipstickKiss(kx, ky, ks, ka, kal, kc);
    }

    // Scattered lipstick kisses across Top Shoulder Caps (231..359, y=8..72) & Upper Back (427..555, y=76..146)
    const backAndShoulderKisses: Array<[number, number, number, number, number, string]> = [
      // Top shoulder surface
      [248, 34, 0.84, 0.24, 0.9, '#b91c1c'],
      [266, 52, 0.76, -0.32, 0.86, '#dc2626'],
      [324, 46, 0.82, 0.28, 0.9, '#b91c1c'],
      [342, 28, 0.78, -0.22, 0.88, '#991b1b'],
      // Upper back cluster (matching back preview!)
      [442, 86, 0.86, -0.25, 0.94, '#b91c1c'],
      [464, 83, 0.78, 0.32, 0.88, '#dc2626'],
      [488, 86, 0.82, -0.18, 0.9, '#991b1b'],
      [512, 84, 0.84, 0.26, 0.92, '#b91c1c'],
      [536, 88, 0.88, -0.34, 0.94, '#b91c1c'],
      [452, 102, 0.9, 0.2, 0.95, '#991b1b'],
      [476, 100, 0.8, -0.28, 0.88, '#dc2626'],
      [502, 104, 0.86, 0.16, 0.92, '#b91c1c'],
      [528, 106, 0.78, -0.22, 0.88, '#dc2626'],
      [462, 120, 0.82, -0.3, 0.9, '#b91c1c'],
      [488, 118, 0.74, 0.36, 0.84, '#dc2626'],
      [516, 122, 0.8, -0.14, 0.88, '#991b1b'],
      [474, 136, 0.72, 0.24, 0.82, '#dc2626'],
      [506, 138, 0.76, -0.28, 0.85, '#b91c1c'],
      // Subtle kisses right near top of sleeves (shoulder caps)
      [238, 366, 0.78, -0.22, 0.9, '#b91c1c'],
      [256, 376, 0.7, 0.3, 0.84, '#dc2626'],
      [330, 366, 0.78, 0.24, 0.9, '#b91c1c'],
      [352, 375, 0.7, -0.28, 0.84, '#dc2626'],
      [44, 366, 0.76, 0.18, 0.86, '#b91c1c'],
      [528, 366, 0.76, -0.2, 0.86, '#b91c1c'],
    ];
    for (const [kx, ky, ks, ka, kal, kc] of backAndShoulderKisses) {
      drawLipstickKiss(kx, ky, ks, ka, kal, kc);
    }

    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.012);
  } else if (key === 'builtin:lipstick-kiss-pants') {
    // Classic Black Pleated Formal Dress Pants + Sleek Polished Black Leather Dress Shoes
    const jetBlack = '#0e0f13';
    const pleatDark = '#050608';
    const pleatHighlight = '#1d2029';

    // Tailored high-waisted formal waistband + fly + belt loops
    ctx.fillStyle = jetBlack;
    ctx.fillRect(165, 166, 390, 36);
    ctx.fillStyle = '#181a22';
    ctx.fillRect(165, 166, 390, 10);
    ctx.strokeStyle = '#07080b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(165, 176);
    ctx.lineTo(555, 176);
    ctx.stroke();
    // Tailored front fly stitch & subtle belt loops
    ctx.strokeStyle = '#252834';
    ctx.beginPath();
    ctx.moveTo(295, 176);
    ctx.lineTo(295, 198);
    ctx.stroke();
    for (const lx of [246, 276, 314, 344, 456, 526]) {
      ctx.fillStyle = '#15171e';
      ctx.fillRect(lx, 166, 5, 11);
    }
    // Back tailored welt pockets (back x=427..555)
    ctx.fillStyle = '#06070a';
    ctx.fillRect(444, 184, 34, 4);
    ctx.fillRect(504, 184, 34, 4);
    ctx.fillStyle = '#252834';
    ctx.fillRect(444, 183, 34, 1);
    ctx.fillRect(504, 183, 34, 1);

    // Legs with classic vertical formal pleats + polished black dress shoes
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = jetBlack;
      ctx.fillRect(x, 355, 64, 108);
      // Crisp tailored front/back formal trouser pleats
      ctx.fillStyle = pleatDark;
      ctx.fillRect(x + 18, 355, 4, 102);
      ctx.fillRect(x + 40, 355, 4, 102);
      ctx.fillStyle = pleatHighlight;
      ctx.fillRect(x + 22, 356, 3, 98);
      ctx.fillRect(x + 44, 356, 2, 98);

      // Polished black formal dress shoes (y=462..484)
      ctx.fillStyle = '#07080b';
      ctx.fillRect(x, 462, 64, 22);
      // Sleek glossy leather toe-cap reflection
      ctx.fillStyle = '#272a36';
      ctx.beginPath();
      ctx.ellipse(x + 32, 468, 22, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 20, 466, 18, 2);
      // Thin dress-shoe sole
      ctx.fillStyle = '#14151a';
      ctx.fillRect(x, 479, 64, 5);
    }
    ctx.fillStyle = jetBlack;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#07080b';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 106, 0.012);
    drawNoiseOverlay(ctx, 308, 355, 262, 106, 0.012);
  } else if (key === 'builtin:christmas-santa-shirt') {
    // Cozy Santa Knit — Deep Crimson Fair-Isle Nordic Christmas Sweater + White Collared Undershirt + Draped Silver Cross Chain Necklace!
    const knitRed = '#a91620';
    const knitDark = '#7c0f17';
    const knitCream = '#f1f5f9';

    fillTorsoBoxes(ctx, knitRed);
    fillLimbBoxes(ctx, knitRed, 108);

    // Subtle knitted wool rib horizontal/vertical texture across sweater
    ctx.fillStyle = 'rgba(60, 5, 10, 0.16)';
    for (let y = 74; y < 202; y += 4) {
      ctx.fillRect(165, y, 390, 1);
    }
    for (const sx of [19, 85, 151, 217, 308, 374, 440, 506]) {
      for (let y = 355; y < 463; y += 4) {
        ctx.fillRect(sx, y, 64, 1);
      }
      // Chunky ribbed knit sleeve cuffs (y=449..463)
      ctx.fillStyle = knitDark;
      ctx.fillRect(sx, 449, 64, 14);
      ctx.fillStyle = knitRed;
      for (let rx = sx + 2; rx < sx + 62; rx += 5) {
        ctx.fillRect(rx, 450, 2, 12);
      }
    }

    // Helper: draw Nordic Fair-Isle band (dotted borders + zig-zag chevrons + knitted white pine trees & snowflakes!)
    const drawNordicPatternBand = (x0: number, y0: number, w: number, scale = 1) => {
      const hStep = Math.max(8, Math.round(12 * scale));
      // Top & bottom dotted stitch rows
      ctx.fillStyle = knitCream;
      for (let x = x0 + 2; x < x0 + w - 2; x += 5) {
        ctx.fillRect(x, y0, 2.5, 2.5);
        ctx.fillRect(x, y0 + Math.round(52 * scale), 2.5, 2.5);
      }
      // Upper zig-zag chevron row
      ctx.strokeStyle = knitCream;
      ctx.lineWidth = Math.max(1.8, 2.4 * scale);
      ctx.beginPath();
      const zy = y0 + Math.round(14 * scale);
      const zAmp = Math.round(6 * scale);
      let up = true;
      ctx.moveTo(x0, zy);
      for (let x = x0 + hStep * 0.5; x <= x0 + w + hStep; x += hStep * 0.5) {
        ctx.lineTo(Math.min(x0 + w, x), zy + (up ? -zAmp : zAmp));
        up = !up;
      }
      ctx.stroke();

      // Middle repeating white knitted pine trees & mini snowflakes
      const treeBaseY = y0 + Math.round(44 * scale);
      const treeH = Math.round(18 * scale);
      const treeSpacing = Math.round(18 * scale);
      for (let tx = x0 + Math.round(9 * scale); tx < x0 + w - 4; tx += treeSpacing) {
        // Pine tree silhouette (3 stacked triangles + trunk)
        ctx.fillStyle = knitCream;
        ctx.beginPath();
        ctx.moveTo(tx, treeBaseY - treeH);
        ctx.lineTo(tx - 4.5 * scale, treeBaseY - treeH * 0.52);
        ctx.lineTo(tx + 4.5 * scale, treeBaseY - treeH * 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(tx, treeBaseY - treeH * 0.72);
        ctx.lineTo(tx - 6 * scale, treeBaseY - treeH * 0.2);
        ctx.lineTo(tx + 6 * scale, treeBaseY - treeH * 0.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillRect(tx - 1.4 * scale, treeBaseY - treeH * 0.2, 2.8 * scale, 4 * scale);

        // Mini snowflake dot between trees
        const sx = tx + treeSpacing * 0.5;
        if (sx < x0 + w - 4) {
          const sy = treeBaseY - treeH * 0.55;
          ctx.fillRect(sx - 1.2, sy - 3.5, 2.4, 7);
          ctx.fillRect(sx - 3.5, sy - 1.2, 7, 2.4);
        }
      }
    };

    // Draw Fair-Isle Nordic Christmas knit bands across Torso Front, Sides & Back
    drawNordicPatternBand(165, 114, 390, 1.0);
    // Ribbed red sweater bottom waist hem
    ctx.fillStyle = knitDark;
    ctx.fillRect(165, 186, 390, 16);
    ctx.fillStyle = knitRed;
    for (let rx = 167; rx < 553; rx += 5) {
      ctx.fillRect(rx, 187, 2.5, 14);
    }

    // Matching Nordic Fair-Isle wrap-around bands on both sleeves!
    for (const sx of [19, 85, 151, 217, 308, 374, 440, 506]) {
      drawNordicPatternBand(sx, 376, 64, 0.85);
    }

    // Crisp White Collared Undershirt peeking cleanly at the front V-neckline!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(268, 74);
    ctx.lineTo(322, 74);
    ctx.lineTo(295, 108);
    ctx.closePath();
    ctx.fill();
    // Folded white shirt collar points + subtle shadow
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(271, 74);
    ctx.lineTo(283, 96);
    ctx.lineTo(295, 86);
    ctx.lineTo(307, 96);
    ctx.lineTo(319, 74);
    ctx.stroke();
    // Sweater ribbed red V-neck edge hugging the white collar
    ctx.strokeStyle = knitDark;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(265, 74);
    ctx.lineTo(295, 111);
    ctx.lineTo(325, 74);
    ctx.stroke();

    // Draped Metallic Silver Chain Necklace + Small Cross Pendant resting over collar & upper chest!
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([3.5, 2]);
    ctx.beginPath();
    ctx.moveTo(264, 75);
    ctx.quadraticCurveTo(295, 128, 326, 75);
    ctx.stroke();
    // Bright specular highlight along chain links
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([2, 3.5]);
    ctx.beginPath();
    ctx.moveTo(265, 74);
    ctx.quadraticCurveTo(295, 126, 325, 74);
    ctx.stroke();
    ctx.setLineDash([]);
    // Delicate silver cross pendant hanging at center bottom of chain
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(293.4, 104, 3.2, 16);
    ctx.fillRect(289.2, 108.2, 11.6, 3.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(294.3, 105, 1.2, 14);
    ctx.restore();

    drawNoiseOverlay(ctx, 165, 74, 390, 128, 0.022);
    drawNoiseOverlay(ctx, 19, 355, 262, 106, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 106, 0.02);
  } else if (key === 'builtin:christmas-santa-pants') {
    // Cozy Santa Knit — Baggy Charcoal-Black Cargo/Denim Pants + Classic Black-and-White Sneakers
    const denimCharcoal = '#14151a';
    const denimHighlight = '#242731';
    const denimSeam = '#0a0b0e';

    // Pelvis / waist area with stitched denim pockets
    ctx.fillStyle = denimCharcoal;
    ctx.fillRect(165, 166, 390, 36);
    ctx.fillStyle = '#0d0e12';
    ctx.fillRect(165, 166, 390, 9);
    // Front curved pocket stitch lines
    ctx.strokeStyle = '#2d313d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(234, 178);
    ctx.quadraticCurveTo(252, 192, 264, 176);
    ctx.moveTo(356, 178);
    ctx.quadraticCurveTo(338, 192, 326, 176);
    ctx.stroke();

    // Baggy cargo legs + black sneakers with crisp white soles
    for (const x of [19, 85, 151, 217, 308, 374, 440, 506]) {
      ctx.fillStyle = denimCharcoal;
      ctx.fillRect(x, 355, 64, 104);
      // Soft baggy denim vertical highlight & fold shading
      const lg = ctx.createLinearGradient(x, 355, x + 64, 458);
      lg.addColorStop(0, 'rgba(0,0,0,0.22)');
      lg.addColorStop(0.45, 'rgba(255,255,255,0.06)');
      lg.addColorStop(1, 'rgba(0,0,0,0.26)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 355, 64, 104);

      // Side cargo pocket detail on outer leg panels
      if (x === 85 || x === 506 || x === 217 || x === 308) {
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(x + 12, 396, 40, 26);
        ctx.strokeStyle = denimSeam;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + 12, 396, 40, 26);
        // Pocket flap seam
        ctx.fillStyle = denimHighlight;
        ctx.fillRect(x + 12, 396, 40, 6);
      }

      // Baggy stacked hem right above sneakers
      ctx.fillStyle = denimSeam;
      ctx.fillRect(x, 454, 64, 5);

      // Classic black canvas/leather sneakers with crisp white foxing sole & white laces
      ctx.fillStyle = '#111216';
      ctx.fillRect(x, 459, 64, 16);
      // Crisp white shoe midsole & toe edge (matching reference!)
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x, 474, 64, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, 480, 64, 3);
      // White sneaker lace dashes on front panels
      if (x === 217 || x === 308) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x + 22, 463, 20, 2.5);
        ctx.fillRect(x + 24, 468, 16, 2.5);
      }
    }
    ctx.fillStyle = denimCharcoal;
    ctx.fillRect(217, 289, 64, 64);
    ctx.fillRect(308, 289, 64, 64);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(217, 485, 64, 64);
    ctx.fillRect(308, 485, 64, 64);
    drawNoiseOverlay(ctx, 19, 355, 262, 102, 0.02);
    drawNoiseOverlay(ctx, 308, 355, 262, 102, 0.02);
  }

  return canvas;
}

export async function loadTemplateSource(src: string | null): Promise<HTMLCanvasElement | null> {
  if (!src) return null;
  if (templateSourceCache.has(src)) {
    return templateSourceCache.get(src)!;
  }

  if (src.startsWith('builtin:')) {
    const generated = generateBuiltInTemplate(src);
    templateSourceCache.set(src, generated);
    return generated;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const [canvas, ctx] = makeBlankCanvas(TEMPLATE_W, TEMPLATE_H);
      ctx.drawImage(img, 0, 0, TEMPLATE_W, TEMPLATE_H);
      templateSourceCache.set(src, canvas);
      resolve(canvas);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface CompositedClothingTextures {
  torsoTexture: THREE.CanvasTexture;
  armsTexture: THREE.CanvasTexture;
  legsTexture: THREE.CanvasTexture;
  shirtPreviewUrl: string;
  pantsPreviewUrl: string;
}

function finalizeTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Composites Skin -> Pants (with 8-bit alpha) -> Shirt (with 8-bit alpha)
 * into three crisp 585x559 Roblox R15 CanvasTextures (Torso, Arms, Legs).
 */
export async function compositeRobloxClothing(
  skinColor: string,
  shirtSrc: string | null,
  pantsSrc: string | null,
  maxAnisotropy = 4,
): Promise<CompositedClothingTextures> {
  const [shirtCanvas, pantsCanvas] = await Promise.all([
    loadTemplateSource(shirtSrc),
    loadTemplateSource(pantsSrc),
  ]);

  // 1. Torso = Skin -> Pants torso -> Shirt torso (so shirt overlays waistband naturally,
  //    or if shirt is transparent/missing, pants torso shows through!)
  const [torsoC, torsoCtx] = makeBlankCanvas();
  torsoCtx.fillStyle = skinColor;
  torsoCtx.fillRect(0, 0, TEMPLATE_W, TEMPLATE_H);
  if (pantsCanvas) torsoCtx.drawImage(pantsCanvas, 0, 0);
  if (shirtCanvas) torsoCtx.drawImage(shirtCanvas, 0, 0);

  // 2. Arms = Skin -> Shirt arm regions
  const [armsC, armsCtx] = makeBlankCanvas();
  armsCtx.fillStyle = skinColor;
  armsCtx.fillRect(0, 0, TEMPLATE_W, TEMPLATE_H);
  if (shirtCanvas) armsCtx.drawImage(shirtCanvas, 0, 0);

  // 3. Legs = Skin -> Pants leg regions
  const [legsC, legsCtx] = makeBlankCanvas();
  legsCtx.fillStyle = skinColor;
  legsCtx.fillRect(0, 0, TEMPLATE_W, TEMPLATE_H);
  if (pantsCanvas) legsCtx.drawImage(pantsCanvas, 0, 0);

  return {
    torsoTexture: finalizeTexture(torsoC, maxAnisotropy),
    armsTexture: finalizeTexture(armsC, maxAnisotropy),
    legsTexture: finalizeTexture(legsC, maxAnisotropy),
    shirtPreviewUrl: shirtCanvas ? shirtCanvas.toDataURL('image/png') : '',
    pantsPreviewUrl: pantsCanvas ? pantsCanvas.toDataURL('image/png') : '',
  };
}

/**
 * Generates a crisp 512x512 Roblox R15 face texture composited over the selected skin tone,
 * with distinct masculine styling for Boy faces and feminine features (winged lashes,
 * layered glossy irises, arched brows, rosy blush, glossy lips) for Girl faces.
 */
export function createRobloxFaceTexture(
  skinColor: string,
  expression: FaceExpression,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeBlankCanvas(size, size);

  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, size, size);

  const isGirlFace = expression.startsWith('girl');

  // Distinct skin/cheek shading: Girl faces get luminous rosy blush + soft nose bridge glow;
  // Boy faces stay clean with ultra-subtle natural tone.
  if (isGirlFace) {
    const drawBlush = (cx: number, cy: number, r: number, alpha: number) => {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, `rgba(244, 114, 146, ${alpha})`);
      g.addColorStop(0.55, `rgba(244, 132, 152, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(244, 114, 146, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const blushStrength = expression === 'girlSparkle' ? 0.34 : expression === 'girlBaddie' ? 0.24 : 0.29;
    drawBlush(156, 282, 48, blushStrength);
    drawBlush(356, 282, 48, blushStrength);
    // Soft nose-bridge warmth + tiny glossy highlight dot
    drawBlush(256, 270, 22, blushStrength * 0.45);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(256, 267, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Clean, ultra-subtle natural shading for Boy faces (no makeup blush)
    const subtleShadow = ctx.createRadialGradient(256, 276, 18, 256, 276, 150);
    subtleShadow.addColorStop(0, 'rgba(120, 82, 60, 0.04)');
    subtleShadow.addColorStop(1, 'rgba(120, 82, 60, 0)');
    ctx.fillStyle = subtleShadow;
    ctx.fillRect(96, 160, 320, 220);
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Helper: layered feminine Roblox eye with sclera, gradient iris, winged eyeliner & curled lashes
  const drawGirlEye = (
    cx: number,
    cy: number,
    side: -1 | 1, // -1 = left eye on canvas, +1 = right eye on canvas
    irisTop: string,
    irisBottom: string,
    style: 'sweet' | 'sparkle' | 'baddie',
  ) => {
    const rx = style === 'baddie' ? 35 : style === 'sparkle' ? 32 : 31;
    const ry = style === 'baddie' ? 21 : style === 'sparkle' ? 29 : 25;

    // Soft rose-taupe eyeshadow glow above upper lid
    const lidGlow = ctx.createRadialGradient(cx, cy - ry * 0.45, 4, cx, cy - ry * 0.45, rx * 1.15);
    lidGlow.addColorStop(0, style === 'baddie' ? 'rgba(120, 62, 78, 0.28)' : 'rgba(218, 128, 148, 0.22)');
    lidGlow.addColorStop(1, 'rgba(218, 128, 148, 0)');
    ctx.fillStyle = lidGlow;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.35, rx * 1.18, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft eyelid crease line
    ctx.strokeStyle = 'rgba(110, 68, 76, 0.34)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - side * (rx * 0.65), cy - ry * 1.05);
    ctx.quadraticCurveTo(cx, cy - ry * 1.38, cx + side * (rx * 0.78), cy - ry * 0.96);
    ctx.stroke();

    // Almond / rounded sclera
    ctx.save();
    ctx.beginPath();
    if (style === 'baddie') {
      ctx.moveTo(cx - side * rx, cy + 4);
      ctx.quadraticCurveTo(cx, cy - ry * 1.25, cx + side * (rx + 3), cy - 3);
      ctx.quadraticCurveTo(cx + side * 4, cy + ry * 1.15, cx - side * rx, cy + 4);
    } else {
      ctx.ellipse(cx, cy, rx, ry, side * -0.04, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = '#fbfafc';
    ctx.fill();
    ctx.clip();

    // Gradient iris inside eye opening
    const irisR = style === 'baddie' ? 19 : style === 'sparkle' ? 23 : 21;
    const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
    irisGrad.addColorStop(0, irisTop);
    irisGrad.addColorStop(0.65, irisBottom);
    irisGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + (style === 'baddie' ? -1 : 1), irisR, 0, Math.PI * 2);
    ctx.fill();

    // Dark limbal ring around iris
    ctx.strokeStyle = '#121017';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Pupil
    ctx.fillStyle = '#0e0c14';
    ctx.beginPath();
    ctx.arc(cx, cy + 1, irisR * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Upper iris shadow under eyelid for glossy realism
    ctx.fillStyle = 'rgba(12, 10, 20, 0.34)';
    ctx.fillRect(cx - rx - 6, cy - ry - 6, rx * 2 + 12, ry * 0.72);

    // Glossy white primary & secondary eye catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - 7, cy - 6, 6.2, 5.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 7, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'sparkle') {
      // Cute 4-point star sparkle glint inside lower iris
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      const sx = cx + 6;
      const sy = cy - 9;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx + 1.6, sy - 1.6);
      ctx.lineTo(sx + 5, sy);
      ctx.lineTo(sx + 1.6, sy + 1.6);
      ctx.lineTo(sx, sy + 5);
      ctx.lineTo(sx - 1.6, sy + 1.6);
      ctx.lineTo(sx - 5, sy);
      ctx.lineTo(sx - 1.6, sy - 1.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Crisp dark winged upper eyeliner
    ctx.strokeStyle = '#121118';
    ctx.lineWidth = style === 'baddie' ? 7.5 : 6.2;
    ctx.beginPath();
    ctx.moveTo(cx - side * (rx - 2), cy + 2);
    ctx.quadraticCurveTo(cx, cy - ry * 1.18, cx + side * (rx + 2), cy - 2);
    // Tapered cat-eye wing flick upward on outer corner
    ctx.quadraticCurveTo(
      cx + side * (rx + 9),
      cy - (style === 'baddie' ? 8 : 5),
      cx + side * (rx + (style === 'baddie' ? 17 : 12)),
      cy - (style === 'baddie' ? 14 : 9),
    );
    ctx.stroke();

    // Individual delicate curled upper outer eyelashes
    ctx.lineWidth = style === 'baddie' ? 3.4 : 2.8;
    const lashBaseX = cx + side * (rx * 0.55);
    const lashBaseY = cy - ry * 0.72;
    ctx.beginPath();
    ctx.moveTo(lashBaseX, lashBaseY);
    ctx.quadraticCurveTo(
      lashBaseX + side * 8,
      lashBaseY - 7,
      lashBaseX + side * (style === 'baddie' ? 14 : 10),
      lashBaseY - (style === 'baddie' ? 13 : 10),
    );
    ctx.moveTo(cx + side * (rx * 0.85), cy - ry * 0.35);
    ctx.quadraticCurveTo(
      cx + side * (rx + 7),
      cy - ry * 0.6,
      cx + side * (rx + (style === 'baddie' ? 15 : 11)),
      cy - ry * 0.85,
    );
    ctx.stroke();

    // Subtle delicate lower lash line
    ctx.strokeStyle = 'rgba(28, 22, 30, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - side * (rx * 0.48), cy + ry * 0.88);
    ctx.quadraticCurveTo(cx + side * 4, cy + ry * 1.04, cx + side * (rx * 0.72), cy + ry * 0.65);
    ctx.stroke();
  };

  // Helper: slender sculpted feminine arched eyebrows
  const drawGirlBrows = (yBase: number, archHeight: number, color = '#2c2224') => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5.4;
    for (const side of [-1, 1] as const) {
      const innerX = 256 + side * 34;
      const peakX = 256 + side * 78;
      const tailX = 256 + side * 108;
      ctx.beginPath();
      ctx.moveTo(innerX, yBase + 4);
      ctx.quadraticCurveTo(peakX, yBase - archHeight, tailX, yBase + 6);
      ctx.stroke();
    }
  };

  // Helper: soft glossy feminine lips with Cupid's bow & subtle specular gloss
  const drawGirlLips = (
    cy: number,
    width: number,
    fillHex: string,
    outlineHex: string,
    smileCurve: number,
  ) => {
    ctx.save();
    // Upper lip with Cupid's bow
    ctx.fillStyle = fillHex;
    ctx.beginPath();
    ctx.moveTo(256 - width, cy);
    ctx.quadraticCurveTo(256 - width * 0.45, cy - 11, 256, cy - 5);
    ctx.quadraticCurveTo(256 + width * 0.45, cy - 11, 256 + width, cy);
    // Lower fuller lip
    ctx.quadraticCurveTo(256, cy + 16 + smileCurve, 256 - width, cy);
    ctx.closePath();
    ctx.fill();

    // Soft lip center smile crease
    ctx.strokeStyle = outlineHex;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(256 - width * 0.86, cy);
    ctx.quadraticCurveTo(256, cy + 4 + smileCurve * 0.45, 256 + width * 0.86, cy);
    ctx.stroke();

    // Glossy specular shine dot on lower lip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(256 - width * 0.16, cy + 6.5 + smileCurve * 0.2, width * 0.24, 2.8, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // =========================================================================
  // BOY FACES (Clean masculine brows, bold eyes, confident expressions)
  // =========================================================================
  if (expression === 'classic') {
    // Classic friendly Boy Roblox face: crisp eyes + clean masculine brows + bright grin
    for (const ex of [200, 312]) {
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.ellipse(ex, 228, 17, 23, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 5, 219, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Straight clean boy brows
    ctx.strokeStyle = '#1c1d22';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(172, 194);
    ctx.lineTo(224, 192);
    ctx.moveTo(340, 194);
    ctx.lineTo(288, 192);
    ctx.stroke();

    // Classic confident smile
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.arc(256, 268, 54, 0.19 * Math.PI, 0.81 * Math.PI);
    ctx.stroke();
  } else if (expression === 'determined') {
    // Bold angled masculine brows & intense confident smirk
    for (const ex of [198, 314]) {
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.ellipse(ex, 232, 19, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 5, 225, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#14151a';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(164, 186);
    ctx.lineTo(228, 203);
    ctx.moveTo(348, 186);
    ctx.lineTo(284, 203);
    ctx.stroke();

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(214, 312);
    ctx.quadraticCurveTo(264, 328, 308, 294);
    ctx.stroke();
  } else if (expression === 'smirk') {
    // Cool Roblox Boy half-lidded eyes + raised asymmetric brow + confident side smirk
    for (const ex of [196, 316]) {
      ctx.fillStyle = '#fbfbfc';
      ctx.beginPath();
      ctx.roundRect(ex - 25, 222, 50, 22, 9);
      ctx.fill();

      ctx.fillStyle = '#151821';
      ctx.beginPath();
      ctx.arc(ex + 2, 234, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 3, 230, 4, 0, Math.PI * 2);
      ctx.fill();

      // Heavy straight top masculine eyelid
      ctx.strokeStyle = '#111318';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(ex - 27, 221);
      ctx.lineTo(ex + 27, 221);
      ctx.stroke();
    }

    // Thick masculine asymmetric brows (one slightly cocked)
    ctx.strokeStyle = '#181920';
    ctx.lineWidth = 11.5;
    ctx.beginPath();
    ctx.moveTo(164, 198);
    ctx.lineTo(226, 200);
    ctx.moveTo(286, 199);
    ctx.quadraticCurveTo(318, 184, 348, 194);
    ctx.stroke();

    // Confident side smirk
    ctx.strokeStyle = '#14151a';
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(222, 308);
    ctx.quadraticCurveTo(272, 314, 308, 286);
    ctx.stroke();
  } else if (expression === 'cool') {
    // Bold Boy studio shades + strong brows + smirk
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    const drawLens = (x: number) => {
      ctx.beginPath();
      ctx.roundRect(x, 196, 94, 54, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(x + 14, 202);
      ctx.lineTo(x + 36, 202);
      ctx.lineTo(x + 18, 244);
      ctx.lineTo(x + 6, 244);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
    };
    drawLens(144);
    drawLens(274);
    ctx.fillRect(236, 210, 40, 12);
    ctx.fillRect(108, 210, 38, 10);
    ctx.fillRect(366, 210, 38, 10);

    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(212, 308);
    ctx.quadraticCurveTo(260, 326, 304, 296);
    ctx.stroke();
  } else if (expression === 'wink') {
    // Classic playful Boy wink
    ctx.fillStyle = '#111318';
    ctx.beginPath();
    ctx.ellipse(200, 226, 17, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(195, 217, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(312, 234, 20, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 270, 52, 0.14 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  } else if (expression === 'aesthetic') {
    // Boy CE914C heavy-lidded dark almond anime eyes + strong straight brows + minimalist expression
    ctx.fillStyle = '#0d0e12';
    ctx.beginPath();
    ctx.moveTo(152, 232);
    ctx.quadraticCurveTo(192, 206, 230, 236);
    ctx.quadraticCurveTo(194, 266, 152, 232);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(360, 232);
    ctx.quadraticCurveTo(320, 206, 282, 236);
    ctx.quadraticCurveTo(318, 266, 360, 232);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(178, 230, 8, 4, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(306, 230, 8, 4, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1f2026';
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(154, 198);
    ctx.quadraticCurveTo(194, 192, 230, 202);
    ctx.moveTo(358, 198);
    ctx.quadraticCurveTo(318, 192, 282, 202);
    ctx.stroke();

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(249, 294, 3.2, 0, Math.PI * 2);
    ctx.arc(263, 294, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'cobaltReaper') {
    // Cobalt Crystal Reaper Face:
    //  - Diagonal jet-black eyepatch across right eye (viewer's left)
    //  - Piercing glowing electric cobalt-blue anime eye on left eye (viewer's right)
    //  - Sharp dark angled brow + tiny black stitched X-scar mark on cheek!

    // 1. Diagonal eyepatch strap & sculpted black cloth eyepatch over viewer's left eye (x=140..236)
    ctx.save();
    ctx.strokeStyle = '#0a0b10';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(96, 175);
    ctx.lineTo(276, 122);
    ctx.moveTo(96, 298);
    ctx.lineTo(192, 250);
    ctx.stroke();

    ctx.fillStyle = '#090a0f';
    ctx.beginPath();
    ctx.moveTo(132, 204);
    ctx.quadraticCurveTo(188, 190, 236, 214);
    ctx.quadraticCurveTo(232, 272, 182, 278);
    ctx.quadraticCurveTo(132, 272, 132, 204);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#262936';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();

    // 2. Piercing Glowing Cobalt-Blue Anime Eye on viewer's right (cx = 324, cy = 232)
    ctx.save();
    // Soft electric-blue glow halo around eye
    const eyeGlow = ctx.createRadialGradient(324, 232, 8, 324, 232, 54);
    eyeGlow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    eyeGlow.addColorStop(0.6, 'rgba(37, 99, 235, 0.22)');
    eyeGlow.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(324, 232, 54, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white anime sclera
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(276, 236);
    ctx.quadraticCurveTo(324, 202, 372, 224);
    ctx.quadraticCurveTo(358, 266, 318, 264);
    ctx.quadraticCurveTo(286, 262, 276, 236);
    ctx.closePath();
    ctx.fill();

    // Clip glowing layered iris inside sclera
    ctx.save();
    ctx.clip();
    const irisGrad = ctx.createLinearGradient(324, 206, 324, 262);
    irisGrad.addColorStop(0, '#0f172a');
    irisGrad.addColorStop(0.32, '#1d4ed8');
    irisGrad.addColorStop(0.72, '#0ea5e9');
    irisGrad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(324, 234, 24, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sharp dark pupil + luminous electric-cyan inner ring
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(324, 236, 14, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.ellipse(324, 234, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime catchlight sparkles
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(313, 224, 6.5, 4.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(336, 246, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Thick sharp dark upper anime lash & lower accent line
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(274, 236);
    ctx.quadraticCurveTo(324, 198, 376, 222);
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(290, 261);
    ctx.quadraticCurveTo(324, 266, 356, 256);
    ctx.stroke();

    // Fierce angled dark brow above glowing eye
    ctx.strokeStyle = '#181a24';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(276, 200);
    ctx.quadraticCurveTo(322, 186, 372, 192);
    ctx.stroke();

    // Signature tiny black stitched X-scar mark on cheek below the eye!
    ctx.strokeStyle = '#11131a';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(352, 278);
    ctx.lineTo(372, 298);
    ctx.moveTo(372, 278);
    ctx.lineTo(352, 298);
    ctx.stroke();

    // Cool minimalist flat/slight-smirk anime mouth
    ctx.strokeStyle = '#1f2330';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(234, 306);
    ctx.quadraticCurveTo(256, 310, 276, 302);
    ctx.stroke();
    ctx.restore();
  }
  // =========================================================================
  // GIRL FACES (Winged lashes, layered glossy irises, arched brows, blush, glossy lips)
  // =========================================================================
  else if (expression === 'girlSweet') {
    drawGirlBrows(190, 12, '#3a2724');
    drawGirlEye(192, 234, -1, '#3b2016', '#9a623c', 'sweet');
    drawGirlEye(320, 234, 1, '#3b2016', '#9a623c', 'sweet');
    drawGirlLips(306, 36, '#e2748b', '#a8445c', 6);
  } else if (expression === 'girlSparkle') {
    drawGirlBrows(188, 10, '#362632');
    drawGirlEye(192, 234, -1, '#2d2858', '#7d78c8', 'sparkle');
    drawGirlEye(320, 234, 1, '#2d2858', '#7d78c8', 'sparkle');
    // Cute soft glossy peach-pink kawaii smile
    drawGirlLips(308, 30, '#ee8aa0', '#b8546d', 8);
    // Tiny kawaii cheek highlight sparkles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (const cx of [146, 366]) {
      ctx.beginPath();
      ctx.arc(cx, 280, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 10, 286, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === 'girlWink') {
    drawGirlBrows(190, 12, '#3a2724');
    // Left eye open with winged lashes & warm hazel-brown glossy iris
    drawGirlEye(192, 234, -1, '#42231a', '#b0724c', 'sweet');

    // Right eye playful curled-lash feminine wink
    ctx.strokeStyle = '#121118';
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(288, 240);
    ctx.quadraticCurveTo(320, 212, 352, 238);
    ctx.stroke();
    // Cute upward lash flicks on winking outer corner
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(344, 232);
    ctx.quadraticCurveTo(356, 224, 364, 218);
    ctx.moveTo(350, 238);
    ctx.quadraticCurveTo(362, 234, 368, 230);
    ctx.stroke();

    drawGirlLips(306, 35, '#e86f8c', '#ac405a', 9);
  } else if (expression === 'girlBaddie') {
    // High-arch sculpted glam brows + sharp cat-eye smoky eyes + full glossy mauve-rose pout
    drawGirlBrows(188, 17, '#22181c');
    drawGirlEye(190, 236, -1, '#221c28', '#7d7388', 'baddie');
    drawGirlEye(322, 236, 1, '#221c28', '#7d7388', 'baddie');
    drawGirlLips(306, 40, '#c85a74', '#863046', 2);
  } else if (expression === 'girlShades') {
    // Sculpted arched brows peeking above chic cat-eye rose-tinted designer shades + glossy berry smile
    drawGirlBrows(182, 13, '#2b2024');

    const drawCatEyeLens = (side: -1 | 1) => {
      const cx = 256 + side * 66;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - side * 46, 206);
      ctx.quadraticCurveTo(cx + side * 4, 198, cx + side * 56, 188);
      ctx.quadraticCurveTo(cx + side * 54, 244, cx + side * 14, 250);
      ctx.quadraticCurveTo(cx - side * 40, 252, cx - side * 46, 206);
      ctx.closePath();

      const lensGrad = ctx.createLinearGradient(cx, 190, cx, 252);
      lensGrad.addColorStop(0, '#1e1628');
      lensGrad.addColorStop(0.65, '#462640');
      lensGrad.addColorStop(1, '#7c3f5e');
      ctx.fillStyle = lensGrad;
      ctx.fill();

      ctx.strokeStyle = '#e2b8c6';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Glossy diagonal glass sheen
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 230, 242, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx - 24, 186);
      ctx.lineTo(cx - 4, 186);
      ctx.lineTo(cx - 26, 254);
      ctx.lineTo(cx - 42, 254);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCatEyeLens(-1);
    drawCatEyeLens(1);

    // Sleek gold-rose nose bridge
    ctx.strokeStyle = '#e2b8c6';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(234, 212);
    ctx.quadraticCurveTo(256, 204, 278, 212);
    ctx.stroke();

    drawGirlLips(306, 37, '#d85c7e', '#94324e', 7);
  } else if (expression === 'crimsonDrowsy') {
    // Obsidian Wolf Slayer: Calm Half-Lidded Anime Eyes with Glowing Rose-Crimson Irises & Soft Dark Lashes
    const drawDrowsyCrimsonEye = (cx: number, cy: number, side: -1 | 1) => {
      // Soft crisp sclera
      ctx.fillStyle = '#fbfdff';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, 36, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing rose-crimson / magenta anime iris clipped softly beneath the heavy calm upper lid
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, 34, 19, 0, 0, Math.PI * 2);
      ctx.clip();

      const irisGrad = ctx.createRadialGradient(cx, cy + 14, 3, cx, cy + 6, 24);
      irisGrad.addColorStop(0, '#fda4af');
      irisGrad.addColorStop(0.42, '#f43f5e');
      irisGrad.addColorStop(0.78, '#be123c');
      irisGrad.addColorStop(1, '#4c0519');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 21, 0, Math.PI * 2);
      ctx.fill();

      // Deep dark vertical anime pupil
      ctx.fillStyle = '#1f0710';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp anime catchlight sparkles
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - side * 8, cy + 2, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 228, 235, 0.85)';
      ctx.beginPath();
      ctx.arc(cx + side * 7, cy + 14, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Calm half-lidded upper lid shadow
      ctx.fillStyle = 'rgba(15, 16, 24, 0.34)';
      ctx.fillRect(cx - 40, cy - 18, 80, 17);
      ctx.restore();

      // Heavy sleek dark upper lash bar giving the signature drowsy/aloof gaze
      ctx.strokeStyle = '#111218';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 3);
      ctx.quadraticCurveTo(cx, cy - 9, cx + 38, cy - 2);
      ctx.stroke();

      // Delicate lower lash rim
      ctx.strokeStyle = 'rgba(30, 32, 44, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + 23);
      ctx.quadraticCurveTo(cx, cy + 26, cx + 24, cy + 23);
      ctx.stroke();

      // Relaxed straight thin brow
      ctx.strokeStyle = '#333642';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy - 24);
      ctx.quadraticCurveTo(cx, cy - 28, cx + 30, cy - 23);
      ctx.stroke();
    };

    drawDrowsyCrimsonEye(184, 232, -1);
    drawDrowsyCrimsonEye(328, 232, 1);

    // Subtle calm neutral mouth (sits cleanly behind the plaid scarf, looks sleek without scarf too)
    ctx.strokeStyle = '#6b4c46';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(240, 316);
    ctx.quadraticCurveTo(256, 319, 272, 316);
    ctx.stroke();
  } else if (expression === 'crimsonFierce') {
    // Phantom Wraith Striker: Intense Furrowed Dark Brows + Sharp Glowing Crimson-Red Anime Eyes + Determined Small Mouth
    const drawFierceCrimsonEye = (cx: number, cy: number, side: -1 | 1) => {
      // Crisp bright white sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - side * 40, cy - 16);
      ctx.quadraticCurveTo(cx, cy - 26, cx + side * 40, cy - 12);
      ctx.quadraticCurveTo(cx + side * 40, cy + 26, cx, cy + 28);
      ctx.quadraticCurveTo(cx - side * 38, cy + 24, cx - side * 40, cy - 16);
      ctx.closePath();
      ctx.fill();

      // Vivid glowing ruby-crimson anime iris
      ctx.save();
      ctx.clip();

      const irisGrad = ctx.createRadialGradient(cx, cy + 12, 4, cx, cy + 2, 27);
      irisGrad.addColorStop(0, '#fca5a5');
      irisGrad.addColorStop(0.32, '#ef4444');
      irisGrad.addColorStop(0.72, '#b91c1c');
      irisGrad.addColorStop(1, '#450a0a');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(cx - side * 4, cy + 4, 24, 0, Math.PI * 2);
      ctx.fill();

      // Sharp dark pupil core
      ctx.fillStyle = '#180406';
      ctx.beginPath();
      ctx.ellipse(cx - side * 4, cy + 4, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bold glowing anime catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - side * 14, cy - 5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + side * 6, cy + 14, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bold sharp black upper & outer eyeliner
      ctx.strokeStyle = '#0f1016';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - side * 40, cy - 14);
      ctx.quadraticCurveTo(cx, cy - 25, cx + side * 40, cy - 10);
      ctx.stroke();

      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - side * 30, cy + 26);
      ctx.quadraticCurveTo(cx, cy + 29, cx + side * 30, cy + 24);
      ctx.stroke();

      // Intense V-angled furrowed brow
      ctx.strokeStyle = '#18181f';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(cx - side * 40, cy - 20);
      ctx.lineTo(cx + side * 36, cy - 38);
      ctx.stroke();
    };

    drawFierceCrimsonEye(184, 232, -1);
    drawFierceCrimsonEye(328, 232, 1);

    // Small focused determined mouth
    ctx.strokeStyle = '#4a2f2a';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(244, 314);
    ctx.quadraticCurveTo(256, 309, 268, 314);
    ctx.stroke();
  } else if (expression === 'girlDoll') {
    // Snowy Bow Street: Huge Glossy Ink-Grey Anime Doll Eyes, Soft Rosy Blush & Tiny Cute ":3" Doll Mouth
    // Soft rosy cheek blush
    for (const bx of [144, 368]) {
      const blush = ctx.createRadialGradient(bx, 286, 4, bx, 286, 44);
      blush.addColorStop(0, 'rgba(244, 114, 146, 0.38)');
      blush.addColorStop(1, 'rgba(244, 114, 146, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 286, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawDollEye = (cx: number, cy: number, side: -1 | 1) => {
      // Soft rounded sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big glossy obsidian-to-silver-slate doll iris
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 40, 32, 0, 0, Math.PI * 2);
      ctx.clip();

      const irisGrad = ctx.createLinearGradient(cx, cy - 28, cx, cy + 32);
      irisGrad.addColorStop(0, '#090a10');
      irisGrad.addColorStop(0.55, '#1e2436');
      irisGrad.addColorStop(0.85, '#64748b');
      irisGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx + side * 2, cy + 3, 30, 29, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright starlight anime eye catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 10, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 12, cy + 12, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Thick velvety curled doll upper lashes
      ctx.strokeStyle = '#111218';
      ctx.lineWidth = 9.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - side * 44, cy - 4);
      ctx.quadraticCurveTo(cx, cy - 38, cx + side * 42, cy - 8);
      ctx.stroke();

      // Delicate winged outer lash flicks
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx + side * 38, cy - 12);
      ctx.lineTo(cx + side * 52, cy - 22);
      ctx.moveTo(cx + side * 40, cy - 2);
      ctx.lineTo(cx + side * 50, cy - 6);
      ctx.stroke();

      // Delicate thin doll brows
      ctx.strokeStyle = '#4b4648';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 44);
      ctx.quadraticCurveTo(cx, cy - 50, cx + 26, cy - 43);
      ctx.stroke();
    };

    drawDollEye(184, 238, -1);
    drawDollEye(328, 238, 1);

    // Cute subtle doll mouth
    ctx.strokeStyle = '#8b5a55';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(240, 310);
    ctx.quadraticCurveTo(248, 316, 256, 309);
    ctx.quadraticCurveTo(264, 316, 272, 310);
    ctx.stroke();
  } else if (expression === 'girlHappyLaugh') {
    // Sky Star Aesthetic: Joyful Happy Squinted "^ ^" Anime Eyes with Fluffy Lashes + Warm Blush + Open Happy Smile!
    for (const bx of [146, 366]) {
      const blush = ctx.createRadialGradient(bx, 278, 4, bx, 278, 42);
      blush.addColorStop(0, 'rgba(244, 114, 146, 0.36)');
      blush.addColorStop(1, 'rgba(244, 114, 146, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 278, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick happy curved closed laughing eyes
    for (const side of [-1, 1]) {
      const cx = side === -1 ? 186 : 326;
      const cy = 236;
      ctx.strokeStyle = '#121016';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy + 12);
      ctx.quadraticCurveTo(cx, cy - 28, cx + 38, cy + 12);
      ctx.stroke();

      // Cute fluffy outer lash flicks
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(cx + side * 34, cy + 6);
      ctx.lineTo(cx + side * 48, cy - 4);
      ctx.moveTo(cx + side * 30, cy - 4);
      ctx.lineTo(cx + side * 44, cy - 16);
      ctx.stroke();

      // Happy lifted brows
      ctx.strokeStyle = '#3b2416';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 32);
      ctx.quadraticCurveTo(cx, cy - 42, cx + 26, cy - 32);
      ctx.stroke();
    }

    // Open joyful anime laughing mouth with cute pink tongue
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(222, 286);
    ctx.quadraticCurveTo(256, 280, 290, 286);
    ctx.quadraticCurveTo(286, 340, 256, 342);
    ctx.quadraticCurveTo(226, 340, 222, 286);
    ctx.closePath();
    ctx.fillStyle = '#3d1520';
    ctx.fill();
    ctx.clip();

    // Soft pink tongue inside open smile
    ctx.fillStyle = '#f47292';
    ctx.beginPath();
    ctx.ellipse(256, 336, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (expression === 'crimsonArcane') {
    // Crimson Arcane Overlord: Pitch-Black Shadowed Face + Piercing Glowing Molten-Crimson Slanted Eyes!
    ctx.fillStyle = '#07060a';
    ctx.fillRect(0, 0, 512, 512);

    const drawArcaneEye = (cx: number, cy: number, side: -1 | 1) => {
      // Intense crimson bloom halo radiating into shadow
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 74);
      halo.addColorStop(0, 'rgba(255, 36, 56, 0.95)');
      halo.addColorStop(0.35, 'rgba(220, 38, 38, 0.55)');
      halo.addColorStop(0.7, 'rgba(153, 27, 27, 0.18)');
      halo.addColorStop(1, 'rgba(153, 27, 27, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.fill();

      // Razor-sharp menacing glowing eye slit
      ctx.save();
      ctx.shadowColor = '#ff1e38';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#ff2a3c';
      ctx.beginPath();
      ctx.moveTo(cx - side * 52, cy - 18);
      ctx.quadraticCurveTo(cx + side * 6, cy - 10, cx + side * 44, cy + 12);
      ctx.quadraticCurveTo(cx - side * 4, cy + 20, cx - side * 52, cy - 18);
      ctx.closePath();
      ctx.fill();

      // Blazing white-hot crimson core streak
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      ctx.moveTo(cx - side * 34, cy - 10);
      ctx.quadraticCurveTo(cx + side * 4, cy - 4, cx + side * 28, cy + 7);
      ctx.quadraticCurveTo(cx - side * 2, cy + 10, cx - side * 34, cy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawArcaneEye(180, 240, -1);
    drawArcaneEye(332, 240, 1);
  }

  return finalizeTexture(canvas, maxAnisotropy);
}

/**
 * Generates a downloadable 585x559 PNG data URL for any active template (built-in or uploaded).
 */
export async function getTemplateDownloadUrl(src: string | null): Promise<string | null> {
  const canvas = await loadTemplateSource(src);
  if (!canvas) return null;
  return canvas.toDataURL('image/png');
}
