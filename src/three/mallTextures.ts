import * as THREE from 'three';

/**
 * Sakura Grand Mall — 36-Texture PBR Registry & Procedural Canvas Fallback Generator.
 *
 * Every texture ID in `MALL_TEXTURE_MANIFEST` has:
 * 1. Immediate crisp procedural Canvas PBR rendering (zero 404s, SRGBColorSpace + anisotropy).
 * 2. Plug-and-play custom URL override in `MALL_CUSTOM_URLS` (paste Cloudinary / CDN URLs
 *    for any generated image and it automatically swaps onto the 3D mall meshes!).
 */

export interface MallTextureSpec {
  id: string;
  category:
    | 'Architecture & Flooring'
    | 'Atrium, Lifts & Escalators'
    | 'Department Signboards (Hindi + EN)'
    | 'Shelves, Price Tags & Checkout'
    | 'Stylized Practice Money (₹)'
    | 'Entrance Plaza & Exterior';
  resolution: string;
  seamless: boolean;
  prompt: string;
}

export const MALL_CUSTOM_URLS: Partial<Record<string, string>> = {};

export const MALL_TEXTURE_MANIFEST: MallTextureSpec[] = [
  // 1. Architecture & Flooring (7)
  {
    id: 'mall_marble_floor_ground',
    category: 'Architecture & Flooring',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless polished ivory-cream Italian luxury shopping mall marble floor tiles with subtle gold-pink veins and faint geometric brass inlay borders, bright warm interior PBR albedo',
  },
  {
    id: 'mall_marble_floor_upper',
    category: 'Architecture & Flooring',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless bright pearl-white terrazzo and travertine modern Indian-Japanese grand shopping mall floor tiles with delicate rose-gold flecks, high-end architectural PBR albedo',
  },
  {
    id: 'mall_foodcourt_tile',
    category: 'Architecture & Flooring',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless warm honey-oak wood plank and cream ceramic checkerboard mall food court floor texture, cozy bright sunlit dining plaza PBR albedo',
  },
  {
    id: 'mall_wall_panel_cream',
    category: 'Architecture & Flooring',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless luxury shopping mall interior cream architectural wall panels with brushed champagne-gold vertical trim strips and subtle plaster texture',
  },
  {
    id: 'mall_pillar_marble',
    category: 'Architecture & Flooring',
    resolution: '1024x2048',
    seamless: true,
    prompt:
      'Seamless fluted champagne-gold and white marble shopping mall structural column texture with subtle indirect LED cove highlight',
  },
  {
    id: 'mall_ceiling_acoustic',
    category: 'Architecture & Flooring',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless modern luxury shopping mall recessed ceiling panels with warm linear LED light coves and clean white architectural slats',
  },
  {
    id: 'mall_shop_glass_front',
    category: 'Architecture & Flooring',
    resolution: '2048x1024',
    seamless: true,
    prompt:
      'Modern upscale mall boutique tempered glass storefront facade with thin brushed aluminum mullions and soft sunlit interior reflection',
  },

  // 2. Atrium, Lifts & Escalators (5)
  {
    id: 'mall_skylight_glass',
    category: 'Atrium, Lifts & Escalators',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless grand shopping mall arched skylight glass roof grid with clean white steel truss framing and bright cerulean daytime sky streaming through',
  },
  {
    id: 'mall_escalator_steps',
    category: 'Atrium, Lifts & Escalators',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless metallic silver ribbed escalator step treads with vivid safety yellow edge demarcation lines on left and right sides, crisp industrial PBR albedo',
  },
  {
    id: 'mall_lift_gold_doors',
    category: 'Atrium, Lifts & Escalators',
    resolution: '1024x2048',
    seamless: false,
    prompt:
      'Front elevation of luxury panoramic shopping mall glass-and-brushed-gold double elevator doors with illuminated digital floor indicator display reading G 1 2',
  },
  {
    id: 'mall_directory_board',
    category: 'Atrium, Lifts & Escalators',
    resolution: '1024x2048',
    seamless: false,
    prompt:
      'High-resolution illuminated Sakura Grand Mall interactive floor directory kiosk screen showing Ground Floor Grocery Pharmacy Stationery, Floor 1 Clothing Toys Electronics, Floor 2 Food Court in clean English and Hindi typography',
  },
  {
    id: 'mall_fountain_mosaic',
    category: 'Atrium, Lifts & Escalators',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless sparkling turquoise-blue and sakura-pink glass mosaic tiles for an indoor shopping mall atrium water fountain basin',
  },

  // 3. Department Signboards (Hindi + EN) (7)
  {
    id: 'mall_sign_grocery',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Illuminated modern Indian-Japanese mall department fascia signboard in lush emerald green and white reading FRESH GROCERY · किराना with minimalist fruit and basket icon',
  },
  {
    id: 'mall_sign_pharmacy',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Clean glowing cyan-blue and white mall pharmacy fascia signboard reading SAKURA PHARMACY · मेडिकल स्टोर with crisp medical cross emblem',
  },
  {
    id: 'mall_sign_stationery',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Warm amber-gold and navy mall stationery store fascia signboard reading STUDY & STATIONERY · स्टेशनरी with notebook and pen icon',
  },
  {
    id: 'mall_sign_clothing',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Stylish sakura-pink and white fashion boutique fascia signboard reading SAKURA FASHION · कपड़े व फ़ैशन with minimalist hanger emblem',
  },
  {
    id: 'mall_sign_toys',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Playful vibrant tangerine-orange and sunny yellow mall toy store fascia signboard reading TOY PLANET · खिलौनों की दुनिया with cute star and block icons',
  },
  {
    id: 'mall_sign_electronics',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Sleek deep indigo and neon-cyan mall electronics superstore fascia signboard reading ELECTRO HUB · इलेक्ट्रॉनिक्स with headphones and circuit emblem',
  },
  {
    id: 'mall_sign_foodcourt',
    category: 'Department Signboards (Hindi + EN)',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Vibrant crimson-rose and warm gold mall dining plaza fascia signboard reading SKY FOOD COURT · फ़ूड कोर्ट with steaming bowl and chai cup icons',
  },

  // 4. Shelves, Price Tags & Checkout (7)
  {
    id: 'mall_shelf_grocery_atlas',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of neatly stocked Indian supermarket grocery gondola shelves filled with colorful biscuit packets, milk cartons, basmati rice bags, apples, and crisp yellow ₹ price tag strips',
  },
  {
    id: 'mall_shelf_fashion_atlas',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of modern mall clothing rack wall displaying neatly folded colorful cotton T-shirts, festive kurtas, denim jackets, sneakers, and boutique ₹ price plaques',
  },
  {
    id: 'mall_shelf_electronics_atlas',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of illuminated mall electronics display showcase featuring studio headphones, smart watches, power banks, wireless mice on glowing white acrylic pedestals with ₹ spec cards',
  },
  {
    id: 'mall_shelf_toys_atlas',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of colorful mall toy store shelves stocked with Rubik puzzle cubes, cute plush teddy bears, magnetic chess sets, and RC sports cars with cheerful ₹ price tags',
  },
  {
    id: 'mall_price_tag_strip',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '1024x256',
    seamless: true,
    prompt:
      'Seamless bright retail supermarket shelf edge price rail in vivid yellow and red featuring bold crisp whole-rupee tags ₹10 ₹45 ₹125 ₹499',
  },
  {
    id: 'mall_checkout_conveyor',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless dark matte textured rubber supermarket checkout counter conveyor belt with subtle directional chevron grip ribs and brushed steel side rails',
  },
  {
    id: 'mall_pos_counter_front',
    category: 'Shelves, Price Tags & Checkout',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front view of sleek Sakura Grand Mall cashier checkout counter in white lacquer and sakura-pink accent trim with glowing UPI QR stand, barcode scanner, and CASHIER JOB · कैशियर काउंटर badge',
  },

  // 5. Stylized Practice Money (₹) (6)
  {
    id: 'mall_note_500_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x512',
    seamless: false,
    prompt:
      'Original stylized game-art educational practice banknote in stone-sage green and cream featuring a Sakura Grand Mall Archway illustration, bold ₹500 numeral, and clear banner reading PRACTICE MONEY · SAKURA MALL (not a copy of real currency)',
  },
  {
    id: 'mall_note_200_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x512',
    seamless: false,
    prompt:
      'Original stylized game-art educational practice banknote in bright marigold amber-orange featuring a Golden Lantern Dome motif, bold ₹200 numeral, and clear banner reading PRACTICE MONEY · SAKURA MALL (not a copy of real currency)',
  },
  {
    id: 'mall_note_100_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x512',
    seamless: false,
    prompt:
      'Original stylized game-art educational practice banknote in royal lavender-violet featuring a Blossom Atrium illustration, bold ₹100 numeral, and clear banner reading PRACTICE MONEY · SAKURA MALL (not a copy of real currency)',
  },
  {
    id: 'mall_note_50_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x512',
    seamless: false,
    prompt:
      'Original stylized game-art educational practice banknote in vivid fluorescent sky-teal featuring a Mall Fountain illustration, bold ₹50 numeral, and clear banner reading PRACTICE MONEY · SAKURA MALL (not a copy of real currency)',
  },
  {
    id: 'mall_note_20_10_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Two stacked original stylized game-art educational practice banknotes: top lime-olive ₹20 note with Garden Pavilion motif, bottom warm chocolate-amber ₹10 note with Sakura Leaf emblem, both clearly labeled PRACTICE MONEY · SAKURA MALL',
  },
  {
    id: 'mall_coins_atlas_practice',
    category: 'Stylized Practice Money (₹)',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Clean 2x2 game-art sprite atlas of four stylized educational practice Indian rupee coins on neutral background: bi-metallic gold-silver ₹10 coin, brass-gold ₹5 coin, brushed silver ₹2 coin, and steel ₹1 coin stamped SAKURA MALL PRACTICE',
  },

  // 6. Entrance Plaza & Exterior (4)
  {
    id: 'mall_exterior_facade',
    category: 'Entrance Plaza & Exterior',
    resolution: '2048x1024',
    seamless: true,
    prompt:
      'Grand architectural facade of Sakura Grand Mall blending sunlit white curved concrete, panoramic curtain glass, warm LED sakura-pink ribbon lighting, and modern Indian-Japanese plaza elegance',
  },
  {
    id: 'mall_entrance_arch_sign',
    category: 'Entrance Plaza & Exterior',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Luxury illuminated golden and sakura-pink shopping mall entrance marquee sign reading SAKURA GRAND MALL · सकुरा ग्रैंड मॉल with delicate cherry blossom petal crest',
  },
  {
    id: 'mall_plaza_paving',
    category: 'Entrance Plaza & Exterior',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless sunlit granite outdoor entrance plaza paving stones in warm rose-grey and cream concentric fan pattern, clean modern urban mall forecourt PBR albedo',
  },
  {
    id: 'mall_money_academy_banner',
    category: 'Entrance Plaza & Exterior',
    resolution: '2048x512',
    seamless: false,
    prompt:
      'Bright friendly educational lounge banner in emerald and gold reading MONEY ACADEMY · पैसे सीखो केंद्र (₹) with stylized coin stack and calculator star icons',
  },
];

// ============================================================================
// PROCEDURAL CANVAS PBR GENERATOR (Instant zero-404 crisp visuals)
// ============================================================================

const mallTexCache = new Map<string, THREE.Texture>();
const mallLoader = new THREE.TextureLoader();
mallLoader.setCrossOrigin('anonymous');

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawMallProceduralCanvas(id: string): HTMLCanvasElement {
  if (id === 'mall_marble_floor_ground' || id === 'mall_marble_floor_upper') {
    const [c, ctx] = makeCanvas(512, 512);
    const isUpper = id === 'mall_marble_floor_upper';
    // Rich warm champagne / travertine marble (NOT blinding white!)
    ctx.fillStyle = isUpper ? '#d8cfc4' : '#cfc2b2';
    ctx.fillRect(0, 0, 512, 512);

    const tile = 128;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const alt = ((x + y) / tile) % 2 === 0;
        ctx.fillStyle = isUpper
          ? alt
            ? '#e3dbd0'
            : '#d1c6b8'
          : alt
            ? '#dccfbf'
            : '#c6b6a2';
        ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);

        // Inner decorative diamond brass medallion every other tile
        if (alt) {
          ctx.strokeStyle = 'rgba(180, 134, 52, 0.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 12, y + 12, tile - 24, tile - 24);
        }
      }
    }

    // Subtle organic marble veins
    ctx.strokeStyle = isUpper ? 'rgba(138, 108, 92, 0.22)' : 'rgba(122, 92, 68, 0.25)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      const sx = (i * 97) % 512;
      const sy = (i * 61) % 512;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + 60, sy + 24, sx + 105, sy - 32, sx + 175, sy + 38);
      ctx.stroke();
    }

    // Crisp brass inlay grid seams
    ctx.strokeStyle = 'rgba(161, 118, 42, 0.55)';
    ctx.lineWidth = 3;
    for (let k = 0; k <= 512; k += tile) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(512, k);
      ctx.stroke();
    }
    return c;
  }

  if (id === 'mall_foodcourt_tile') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#9a6d43';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      const tone = (y / 32) % 2 === 0 ? '#a87a4e' : '#8e623a';
      ctx.fillStyle = tone;
      ctx.fillRect(0, y, 512, 29);
      ctx.fillStyle = 'rgba(54, 30, 14, 0.35)';
      ctx.fillRect(0, y + 29, 512, 3);
      for (let x = ((y / 32) % 2) * 128; x < 512; x += 256) {
        ctx.fillRect(x, y, 2, 32);
      }
    }
    return c;
  }

  if (id === 'mall_escalator_steps') {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(18, y + 3, 220, 22);
      ctx.fillStyle = '#0f172a';
      for (let x = 24; x < 232; x += 12) {
        ctx.fillRect(x, y + 3, 4, 22);
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, y + 2, 12, 26);
      ctx.fillRect(238, y + 2, 12, 26);
    }
    return c;
  }

  if (id === 'mall_plaza_paving') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#8d8177';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const alt = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = alt ? '#b9aea2' : '#a4978b';
        ctx.fillRect(x + 3, y + 3, 58, 58);
      }
    }
    return c;
  }

  if (id === 'mall_wall_panel_cream') {
    const [c, ctx] = makeCanvas(512, 512);
    // Warm luxury architectural stone + walnut wood wainscoting + gold strips
    ctx.fillStyle = '#d9cfc3';
    ctx.fillRect(0, 0, 512, 512);
    // Lower warm walnut acoustic wood dado rail
    ctx.fillStyle = '#5c3d28';
    ctx.fillRect(0, 350, 512, 162);
    ctx.fillStyle = '#3f2819';
    for (let x = 0; x < 512; x += 24) {
      ctx.fillRect(x, 350, 4, 162);
    }
    // Brushed gold horizontal molding & vertical pilasters
    ctx.fillStyle = '#c89b3c';
    ctx.fillRect(0, 342, 512, 10);
    ctx.fillRect(0, 36, 512, 8);
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 8, 512);
    }
    // Subtle sakura-rose cove glow band near top
    ctx.fillStyle = 'rgba(219, 39, 119, 0.25)';
    ctx.fillRect(0, 14, 512, 16);
    return c;
  }

  if (id === 'mall_skylight_glass') {
    const [c, ctx] = makeCanvas(512, 512);
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#38bdf8');
    g.addColorStop(0.5, '#7dd3fc');
    g.addColorStop(1, '#bae6fd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    for (let k = 0; k <= 512; k += 128) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(512, k);
      ctx.stroke();
    }
    return c;
  }

  // Fallback architectural banner
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#f472b6';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAKURA GRAND MALL ₹', 256, 136);
  return c;
}

export function getMallTexture(
  id: string,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  const cacheKey = `${id}__${repeatX}x${repeatY}`;
  const existing = mallTexCache.get(cacheKey);
  if (existing) return existing;

  const customUrl = MALL_CUSTOM_URLS[id];
  let tex: THREE.Texture;
  if (customUrl && customUrl.trim().length > 0) {
    tex = mallLoader.load(customUrl);
  } else {
    tex = new THREE.CanvasTexture(drawMallProceduralCanvas(id));
  }

  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  mallTexCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates crisp bilingual (English + Hindi) 3D department signboard or price-tag CanvasTexture.
 */
export function createMallSignTexture(
  titleEn: string,
  titleHi: string,
  bgHex: string,
  accentHex = '#ffffff',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle top glossy band
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, 0, 1024, 96);

  // Outer gold border
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.fillText(titleEn.toUpperCase(), 512, 122);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(titleHi, 512, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates crisp readable 3D shelf price tag plaque (`₹10` .. `₹5,000`) for every shelf!
 */
export function createShelfPriceTagTexture(
  emoji: string,
  nameEn: string,
  price: number,
  accentHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 74);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  const shortName = nameEn.length > 20 ? `${nameEn.slice(0, 19)}…` : nameEn;
  ctx.fillText(`${emoji} ${shortName}`, 256, 48);

  ctx.fillStyle = '#111827';
  ctx.font = '900 96px system-ui, -apple-system, sans-serif';
  ctx.fillText(`₹${Math.round(price).toLocaleString('en-IN')}`, 256, 186);

  ctx.fillStyle = '#b45309';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('PRESS [E] TO PICK · उठाएं', 256, 234);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function disposeMallTextureCache(): void {
  for (const tex of mallTexCache.values()) {
    tex.dispose();
  }
  mallTexCache.clear();
}
