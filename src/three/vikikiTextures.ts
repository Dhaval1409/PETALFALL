import * as THREE from 'three';

/**
 * Vikiki Coastal City — 64-Texture PBR Registry & Procedural Canvas Fallback Generator.
 *
 * Every key in `VIKIKI_TEXTURE_MANIFEST` has:
 * 1. An immediate procedural HTML5 Canvas texture (zero 404s, crisp SRGBColorSpace + anisotropy).
 * 2. A plug-and-play custom URL override in `VIKIKI_CUSTOM_URLS` (paste Cloudinary / CDN URLs
 *    for any generated texture and it automatically swaps onto the 3D meshes at runtime!).
 */

export interface VikikiTextureSpec {
  id: string;
  category:
    | 'Sky & Atmosphere'
    | 'Terrain & Water'
    | 'Roads & Markings'
    | 'Coastal Houses & Villas'
    | 'Roofs & Retaining Walls'
    | 'Shops, Cafes & Signage'
    | 'Railway, Train & Bridge'
    | 'Island, Shrine & Lighthouse'
    | 'Foliage & Beach Props'
    | 'Vehicles & Street Furniture';
  resolution: string;
  seamless: boolean;
  prompt: string;
}

/**
 * Optional custom URL overrides (e.g. Cloudinary URLs after generating your custom textures).
 * Leave empty string / undefined to use the built-in high-resolution procedural textures.
 */
export const VIKIKI_CUSTOM_URLS: Partial<Record<string, string>> = {};

export const VIKIKI_TEXTURE_MANIFEST: VikikiTextureSpec[] = [
  // 1. Sky & Atmosphere (4)
  {
    id: 'vikiki_sky_day_pano',
    category: 'Sky & Atmosphere',
    resolution: '4096x2048',
    seamless: true,
    prompt:
      '360-degree equirectangular anime sky panorama over Japanese Pacific coast, vivid cerulean summer blue sky, towering sunlit white cumulus clouds along horizon, Makoto Shinkai atmosphere, clean horizon line, no foreground buildings, ultra crisp 8k',
  },
  {
    id: 'vikiki_sky_sunset_pano',
    category: 'Sky & Atmosphere',
    resolution: '4096x2048',
    seamless: true,
    prompt:
      '360-degree equirectangular anime golden hour sunset sky over Shonan Enoshima coast, glowing warm amber gold horizon fading into soft peach rose and twilight blue zenith, delicate backlit clouds, Makoto Shinkai cinema grade',
  },
  {
    id: 'vikiki_sky_night_pano',
    category: 'Sky & Atmosphere',
    resolution: '4096x2048',
    seamless: true,
    prompt:
      '360-degree equirectangular coastal night sky over Japanese seaside town, deep indigo velvet sky, crisp Milky Way starfield, subtle crescent moon glow over ocean horizon, tranquil anime night aesthetic',
  },
  {
    id: 'vikiki_cloud_puff_alpha',
    category: 'Sky & Atmosphere',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Isolated painterly anime summer cumulus cloud puff on pure transparent background, warm sunlit cream-white top highlights and soft sky-blue underside shading, Makoto Shinkai sky painting style',
  },

  // 2. Terrain & Water (8)
  {
    id: 'vikiki_ocean_albedo',
    category: 'Terrain & Water',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless top-down stylized realistic Pacific coastal ocean surface texture, rich turquoise-cobalt water gradient with subtle sunlit ripples and sparkling wavelets, game PBR albedo map',
  },
  {
    id: 'vikiki_ocean_normal',
    category: 'Terrain & Water',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless tangent-space blue-purple normal map of gentle rolling coastal sea waves and fine wind-blown water ripples, crisp high-frequency ocean wave micro-detail',
  },
  {
    id: 'vikiki_beach_sand',
    category: 'Terrain & Water',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless top-down Japanese coastal golden-ivory beach sand texture, fine sunlit grains, subtle wind-blown ripples, occasional tiny shell specks, bright summer daylight PBR albedo',
  },
  {
    id: 'vikiki_wet_sand_foam',
    category: 'Terrain & Water',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless shoreline wet sand and delicate white seafoam surf lace edge texture, glistening wet coastal beach transition, crisp anime coastal realism',
  },
  {
    id: 'vikiki_hillside_grass',
    category: 'Terrain & Water',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless top-down lush Japanese summer hillside meadow grass texture, vibrant sunlit emerald and olive blades with tiny clover leaves, anime environmental PBR albedo',
  },
  {
    id: 'vikiki_coastal_cliff_rock',
    category: 'Terrain & Water',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless coastal volcanic sedimentary cliff rock face texture like Enoshima Japan, weathered dark grey-brown strata with sea-salt mineral streaks and clinging moss crevices, PBR albedo',
  },
  {
    id: 'vikiki_tidepool_rock',
    category: 'Terrain & Water',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless wet shoreline basalt coastal boulders with barnacles, dark green sea algae tint, and damp reflective stone grain, Japanese rocky beach cove texture',
  },
  {
    id: 'vikiki_temple_gravel',
    category: 'Terrain & Water',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless raked Japanese shrine pale grey granite gravel path texture with subtle pebble grain and soft sunlight shadows, clean PBR albedo',
  },

  // 3. Roads & Markings (7)
  {
    id: 'vikiki_asphalt_clean',
    category: 'Roads & Markings',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless sunlit Japanese coastal asphalt street surface texture, fine weathered blue-grey tarmac aggregate, subtle sun-bleached wear tracks, realistic anime town road PBR albedo',
  },
  {
    id: 'vikiki_road_slope_joko',
    category: 'Roads & Markings',
    resolution: '2048x2048',
    seamless: false,
    prompt:
      'Top-down Japanese coastal hillside road decal texture on weathered asphalt featuring crisp white painted kanji 徐行 (slow down), white diamond crosswalk warning symbol, and double edge lines, Kamakura street style',
  },
  {
    id: 'vikiki_road_coastal_lane',
    category: 'Roads & Markings',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless top-down two-lane Japanese coastal highway Route 134 asphalt texture, crisp orange-yellow center line, white shoulder lines, subtle weathered tire paths',
  },
  {
    id: 'vikiki_crosswalk_zebra',
    category: 'Roads & Markings',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Top-down Japanese pedestrian zebra crosswalk painted white stripes on coastal grey asphalt with stop line bar, slight sun-faded wear, crisp PBR texture',
  },
  {
    id: 'vikiki_sidewalk_paver',
    category: 'Roads & Markings',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless Japanese seaside concrete sidewalk tile slabs with subtle expansion joints, faint salt-air weathering, and yellow tactile paving strip along edge',
  },
  {
    id: 'vikiki_boardwalk_wood',
    category: 'Roads & Markings',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless sun-bleached cedar seaside boardwalk wooden planks texture, warm weathered honey-grey timber grain with brass nail heads and narrow gaps, coastal pier PBR albedo',
  },
  {
    id: 'vikiki_stone_stairs',
    category: 'Roads & Markings',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless Japanese hillside shrine carved grey granite stone steps texture with weathered edges, subtle green moss in joints, and warm summer sunlight',
  },

  // 4. Coastal Houses & Villas (10)
  {
    id: 'vikiki_house_traditional_wood',
    category: 'Coastal Houses & Villas',
    resolution: '2048x2048',
    seamless: false,
    prompt:
      'Front architectural elevation texture of traditional Japanese Kamakura wooden coastal house, warm cedar plank siding, sliding shoji/glass windows, small wooden balcony, clean anime architectural detail',
  },
  {
    id: 'vikiki_house_stucco_cream',
    category: 'Coastal Houses & Villas',
    resolution: '2048x2048',
    seamless: false,
    prompt:
      'Front architectural elevation texture of modern Japanese seaside cream-white stucco residence, recessed dark-framed windows, air conditioner outdoor unit, crisp summer light shading',
  },
  {
    id: 'vikiki_villa_sky_blue',
    category: 'Coastal Houses & Villas',
    resolution: '2048x2048',
    seamless: false,
    prompt:
      'Front elevation texture of charming sky-blue clapboard Japanese coastal beach house villa with crisp white window trim, square cottage windows, and white porch columns like Shonan Kamakura',
  },
  {
    id: 'vikiki_villa_coastal_white',
    category: 'Coastal Houses & Villas',
    resolution: '2048x2048',
    seamless: false,
    prompt:
      'Front elevation texture of sunlit white Mediterranean-Japanese coastal villa overlooking Enoshima, clean plaster walls, stone-clad accent pillar, turquoise awning detail, crisp modern windows',
  },
  {
    id: 'vikiki_house_sage_clapboard',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless pale coastal sage-mint horizontal wooden clapboard siding texture with subtle painted grain and crisp horizontal shadow grooves',
  },
  {
    id: 'vikiki_house_cedar_siding',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless weathered dark Japanese yakisugi and warm brown vertical cedar wood siding boards for traditional seaside cottages',
  },
  {
    id: 'vikiki_house_plaster_warm',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless warm beige-ivory Japanese exterior sand-stucco plaster wall texture with fine mineral grit and subtle coastal weathering',
  },
  {
    id: 'vikiki_window_day_glass',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Japanese residential aluminum-frame sliding glass window atlas showing subtle sunlit sky reflection, lace curtains inside, and wooden mullions',
  },
  {
    id: 'vikiki_window_night_warm',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Warm glowing evening Japanese home window texture atlas with cozy golden-amber interior light behind shoji screens and curtains for night mode emissive map',
  },
  {
    id: 'vikiki_garage_shutter',
    category: 'Coastal Houses & Villas',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Japanese coastal hillside house corrugated metal garage roller shutter framed by weathered sandstone block gate wall and small address plaque',
  },

  // 5. Roofs & Retaining Walls (7)
  {
    id: 'vikiki_roof_kawara_blue',
    category: 'Roofs & Retaining Walls',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless glossy deep navy-cobalt glazed Japanese kawara ceramic roof tiles texture with sunlit specular highlights along curved ridges, Kamakura seaside home style',
  },
  {
    id: 'vikiki_roof_kawara_slate',
    category: 'Roofs & Retaining Walls',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless traditional charcoal-silver smoked ibushi Japanese kawara ceramic roof tiles texture with clean overlapping wave ridges and subtle weathering',
  },
  {
    id: 'vikiki_roof_teal_shingle',
    category: 'Roofs & Retaining Walls',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless vivid ocean-teal / viridian glazed coastal roof tiles texture matching Enoshima beachside houses, clean overlapping rows catching golden sunlight',
  },
  {
    id: 'vikiki_roof_terracotta',
    category: 'Roofs & Retaining Walls',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless sun-warmed muted coral-terracotta Japanese coastal roof tile texture with gentle weathered patina',
  },
  {
    id: 'vikiki_retaining_concrete',
    category: 'Roofs & Retaining Walls',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless sloped Japanese hillside poured concrete retaining wall texture with formwork tie-rod holes, subtle rainwater streaks, and tiny moss seams at base',
  },
  {
    id: 'vikiki_stone_block_wall',
    category: 'Roofs & Retaining Walls',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless hand-laid Japanese Oya volcanic sandstone garden gate wall blocks, warm buff-grey porous stone texture with clean mortar joints',
  },
  {
    id: 'vikiki_seawall_tetrapod',
    category: 'Roofs & Retaining Walls',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless weathered marine concrete seawall texture with salt-spray mineral crust, tide-line darkening at bottom, and rough coastal aggregate',
  },

  // 6. Shops, Cafes & Signage (8)
  {
    id: 'vikiki_shop_ocean_cafe',
    category: 'Shops, Cafes & Signage',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of cozy Japanese seaside coffee cafe storefront, striped blue-and-white canvas awning, wooden deck window counter, chalkboard coffee menu, warm interior glow',
  },
  {
    id: 'vikiki_shop_shonan_ramen',
    category: 'Shops, Cafes & Signage',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of authentic Japanese coastal ramen shop with indigo fabric noren curtains, warm cedar lattice sliding door, glowing paper lanterns, wooden menu boards',
  },
  {
    id: 'vikiki_shop_surf_rental',
    category: 'Shops, Cafes & Signage',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of breezy Shonan coastal surf & bicycle rental shack, turquoise painted timber planks, surfboard rack display, retro coastal decals, sunlit beach vibe',
  },
  {
    id: 'vikiki_shop_matcha_bakery',
    category: 'Shops, Cafes & Signage',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of Japanese matcha ice cream & taiyaki coastal sweets shop, cream plaster facade, sage green noren banner, display window with coastal treats',
  },
  {
    id: 'vikiki_shop_fish_market',
    category: 'Shops, Cafes & Signage',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of Japanese harbor fresh seafood market stall, blue corrugated canopy, wooden crates, bold brush-calligraphy banners, sunlit coastal marina atmosphere',
  },
  {
    id: 'vikiki_vending_machine',
    category: 'Shops, Cafes & Signage',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Front panel texture of iconic Japanese blue-and-white coastal drink vending machine filled with illuminated rows of Ramune soda, iced green tea, canned coffee, and coin slot',
  },
  {
    id: 'vikiki_road_signs_atlas',
    category: 'Shops, Cafes & Signage',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Clean 2x2 texture atlas of authentic Japanese coastal traffic signs: blue pedestrian crossing sign, red-white no-entry circle, yellow railway crossing warning sign, and coastal town map board',
  },
  {
    id: 'vikiki_station_signboard',
    category: 'Shops, Cafes & Signage',
    resolution: '1024x512',
    seamless: false,
    prompt:
      'Japanese vintage coastal railway station nameplate sign in deep forest green and cream white typography reading VIKIKI SEASIDE STATION with katakana/kanji subtitle',
  },

  // 7. Railway, Train & Bridge (6)
  {
    id: 'vikiki_enoden_side',
    category: 'Railway, Train & Bridge',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Side elevation texture of classic Enoden vintage Japanese coastal tram car, iconic deep forest green lower body, warm cream upper half, brass window frames, clear passenger windows, crisp retro enamel paint',
  },
  {
    id: 'vikiki_enoden_front',
    category: 'Railway, Train & Bridge',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Front face texture of classic Enoden green-and-cream coastal train cab, dual panoramic windshield windows, central round chrome headlight, destination rollsign reading VIKIKI BAY',
  },
  {
    id: 'vikiki_rail_ballast',
    category: 'Railway, Train & Bridge',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless top-down Japanese narrow-gauge coastal railway crushed grey gravel ballast with weathered wooden sleepers and steel rail tracks',
  },
  {
    id: 'vikiki_crossing_stripe',
    category: 'Railway, Train & Bridge',
    resolution: '512x512',
    seamless: true,
    prompt:
      'Seamless diagonal vivid yellow and matte black hazard stripe pattern for Japanese railway crossing boom barrier arms',
  },
  {
    id: 'vikiki_bridge_concrete',
    category: 'Railway, Train & Bridge',
    resolution: '2048x2048',
    seamless: true,
    prompt:
      'Seamless bright sunlit coastal causeway bridge architectural white-grey concrete parapet and deck texture with clean expansion lines',
  },
  {
    id: 'vikiki_platform_tile',
    category: 'Railway, Train & Bridge',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless open-air Japanese seaside train station platform pavement with crisp yellow tactile safety dots along platform edge',
  },

  // 8. Island, Shrine & Lighthouse (6)
  {
    id: 'vikiki_seacandle_glass',
    category: 'Island, Shrine & Lighthouse',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless architectural steel diagrid lattice and reflective sky-blue curtain glass facade for Enoshima Sea Candle coastal observation lighthouse tower',
  },
  {
    id: 'vikiki_lighthouse_paint',
    category: 'Island, Shrine & Lighthouse',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless bright white marine painted concrete harbor lighthouse tower surface with subtle red beacon band and faint sea-breeze patina',
  },
  {
    id: 'vikiki_torii_vermilion',
    category: 'Island, Shrine & Lighthouse',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless rich vermilion-red lacquered Japanese shrine torii gate wood texture with subtle wood grain and sunlit lacquer sheen',
  },
  {
    id: 'vikiki_shrine_facade',
    category: 'Island, Shrine & Lighthouse',
    resolution: '2048x1024',
    seamless: false,
    prompt:
      'Front elevation of traditional Japanese coastal Benten island shrine hall, carved dark cypress beams, vermilion columns, braided straw shimenawa rope, brass bell, and white paper shide',
  },
  {
    id: 'vikiki_omikuji_wall',
    category: 'Island, Shrine & Lighthouse',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Japanese shrine wooden rack covered in hundreds of tied white paper omikuji fortune strips fluttering in sea breeze',
  },
  {
    id: 'vikiki_shrine_lantern_stone',
    category: 'Island, Shrine & Lighthouse',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless weathered mossy Japanese carved granite stone lantern texture for coastal shrine paths',
  },

  // 9. Foliage & Beach Props (5)
  {
    id: 'vikiki_hydrangea_blooms',
    category: 'Foliage & Beach Props',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless lush Kamakura coastal hydrangea bush foliage texture bursting with sky-blue, periwinkle, lavender, and soft pink flower clusters among deep green leaves, anime daylight clarity',
  },
  {
    id: 'vikiki_palm_frond_alpha',
    category: 'Foliage & Beach Props',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Crisp tropical Japanese coastal Washingtonia palm and sago cycad frond silhouette leaf on transparent background, sunlit vibrant summer green',
  },
  {
    id: 'vikiki_pine_foliage',
    category: 'Foliage & Beach Props',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless rich Japanese coastal black pine and hillside forest canopy foliage texture, layered sunlit emerald and deep cedar green needles',
  },
  {
    id: 'vikiki_tree_bark',
    category: 'Foliage & Beach Props',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless warm grey-brown coastal Japanese pine and palm trunk bark texture with rugged sunlit ridges',
  },
  {
    id: 'vikiki_umbrella_stripe',
    category: 'Foliage & Beach Props',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless cheerful summer beach umbrella canvas fabric texture with crisp ocean-blue and sunlit white coastal stripes, woven cloth micro-detail',
  },

  // 10. Vehicles & Street Furniture (3)
  {
    id: 'vikiki_kei_van_paint',
    category: 'Vehicles & Street Furniture',
    resolution: '1024x1024',
    seamless: false,
    prompt:
      'Clean UV wrap for compact white Japanese coastal Kei minivan with tinted windows, small yellow kei license plate, and silver trim',
  },
  {
    id: 'vikiki_boat_hull_wood',
    category: 'Vehicles & Street Furniture',
    resolution: '1024x1024',
    seamless: true,
    prompt:
      'Seamless marine white fiberglass and navy-blue waterline stripe texture for Japanese coastal harbor fishing boats and sailboats',
  },
  {
    id: 'vikiki_utility_pole_concrete',
    category: 'Vehicles & Street Furniture',
    resolution: '512x1024',
    seamless: true,
    prompt:
      'Seamless weathered grey spun-concrete Japanese street utility pole texture with small yellow/black reflective safety wrap band and metal climbing bolts',
  },
];

// ============================================================================
// HIGH-CRAFT PROCEDURAL CANVAS TEXTURE GENERATOR (Instant 0-404 PBR Library)
// ============================================================================

const textureCache = new Map<string, THREE.Texture>();
const sharedLoader = new THREE.TextureLoader();
sharedLoader.setCrossOrigin('anonymous');

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawProceduralTexture(id: string): HTMLCanvasElement {
  // Roads & Markings
  if (id === 'vikiki_asphalt_clean' || id === 'vikiki_road_coastal_lane') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#4f5866';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const x = (i * 73) % 512;
      const y = (i * 197 + Math.floor(i / 7) * 19) % 512;
      const v = 68 + ((i * 29) % 34);
      ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
      ctx.fillRect(x, y, 2, 2);
    }
    if (id === 'vikiki_road_coastal_lane') {
      // Crisp Route 134 shoulder lines & amber center line
      ctx.fillStyle = 'rgba(248,250,252,0.88)';
      ctx.fillRect(22, 0, 12, 512);
      ctx.fillRect(478, 0, 12, 512);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(250, 0, 12, 512);
    }
    return c;
  }

  if (id === 'vikiki_road_slope_joko') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#535c6b';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3200; i++) {
      const x = (i * 89) % 512;
      const y = (i * 151) % 512;
      const v = 74 + ((i * 17) % 28);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 11})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Side edge lines
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(28, 0, 14, 512);
    ctx.fillRect(470, 0, 14, 512);
    // Dashed center line
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(251, y, 10, 48);
    }
    // Iconic Japanese white painted crosswalk warning diamond (Image 2!)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(145, 290);
    ctx.lineTo(188, 375);
    ctx.lineTo(145, 460);
    ctx.lineTo(102, 375);
    ctx.closePath();
    ctx.stroke();
    // "徐行" slow road lettering
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('徐', 145, 130);
    ctx.fillText('行', 145, 225);
    return c;
  }

  if (id === 'vikiki_crosswalk_zebra') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#4c5563';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#f8fafc';
    for (let x = 28; x < 484; x += 68) {
      ctx.fillRect(x, 70, 38, 372);
    }
    return c;
  }

  if (id === 'vikiki_beach_sand') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#e7d5b2';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255,248,230,0.22)' : 'rgba(186,158,118,0.16)';
      ctx.fillRect(0, y, 512, 3);
    }
    for (let i = 0; i < 3600; i++) {
      const x = (i * 61) % 512;
      const y = (i * 139) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,252,240,0.4)' : 'rgba(165,138,100,0.32)';
      ctx.fillRect(x, y, 2, 2);
    }
    return c;
  }

  if (id === 'vikiki_hillside_grass') {
    const [c, ctx] = makeCanvas(512, 512);
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#4f8f46');
    g.addColorStop(0.5, '#5fa34e');
    g.addColorStop(1, '#46823e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      const x = (i * 47) % 512;
      const y = (i * 173) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130,196,92,0.35)' : 'rgba(42,88,38,0.3)';
      ctx.fillRect(x, y, 2, 5);
    }
    return c;
  }

  if (id === 'vikiki_boardwalk_wood') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#c5a47e';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      const shade = 175 + ((y * 13) % 30);
      ctx.fillStyle = `rgb(${shade + 18},${shade - 6},${shade - 36})`;
      ctx.fillRect(0, y + 2, 512, 28);
      ctx.fillStyle = 'rgba(72,50,32,0.55)';
      ctx.fillRect(0, y, 512, 2);
    }
    return c;
  }

  if (id === 'vikiki_roof_kawara_blue' || id === 'vikiki_roof_kawara_slate' || id === 'vikiki_roof_teal_shingle' || id === 'vikiki_roof_terracotta') {
    const [c, ctx] = makeCanvas(512, 512);
    const palette: Record<string, [string, string, string]> = {
      vikiki_roof_kawara_blue: ['#1b4478', '#2a5f9e', '#112c52'],
      vikiki_roof_kawara_slate: ['#3b4454', '#566275', '#252c38'],
      vikiki_roof_teal_shingle: ['#0e6b74', '#1a929e', '#08484f'],
      vikiki_roof_terracotta: ['#a8523d', '#c76c52', '#7a3727'],
    };
    const [mid, hi, lo] = palette[id];
    ctx.fillStyle = mid;
    ctx.fillRect(0, 0, 512, 512);
    const rowH = 32;
    const colW = 32;
    for (let y = 0; y < 512; y += rowH) {
      for (let x = 0; x < 512; x += colW) {
        const gr = ctx.createLinearGradient(x, y, x + colW, y);
        gr.addColorStop(0, lo);
        gr.addColorStop(0.45, hi);
        gr.addColorStop(1, lo);
        ctx.fillStyle = gr;
        ctx.fillRect(x, y + 3, colW - 1, rowH - 4);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(0, y, 512, 3);
    }
    return c;
  }

  if (id === 'vikiki_retaining_concrete' || id === 'vikiki_bridge_concrete' || id === 'vikiki_seawall_tetrapod') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = id === 'vikiki_bridge_concrete' ? '#dce3ea' : '#aeb7c2';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      const x = (i * 83) % 512;
      const y = (i * 193) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(65,75,88,0.14)';
      ctx.fillRect(x, y, 3, 3);
    }
    ctx.strokeStyle = 'rgba(72,80,92,0.28)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // Formwork tie holes
    ctx.fillStyle = 'rgba(55,62,72,0.45)';
    for (let y = 64; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return c;
  }

  if (
    id === 'vikiki_house_traditional_wood' ||
    id === 'vikiki_house_stucco_cream' ||
    id === 'vikiki_villa_sky_blue' ||
    id === 'vikiki_villa_coastal_white'
  ) {
    const [c, ctx] = makeCanvas(512, 512);
    const bgMap: Record<string, string> = {
      vikiki_house_traditional_wood: '#d8ccb8',
      vikiki_house_stucco_cream: '#efe9dc',
      vikiki_villa_sky_blue: '#6ba8d6',
      vikiki_villa_coastal_white: '#f4f6f8',
    };
    ctx.fillStyle = bgMap[id];
    ctx.fillRect(0, 0, 512, 512);

    // Clapboard or cedar lower wainscot
    if (id === 'vikiki_house_traditional_wood') {
      ctx.fillStyle = '#73533a';
      ctx.fillRect(0, 290, 512, 222);
      ctx.fillStyle = 'rgba(40,24,12,0.35)';
      for (let x = 0; x < 512; x += 18) ctx.fillRect(x, 290, 2, 222);
    } else if (id === 'vikiki_villa_sky_blue') {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 0; y < 512; y += 22) ctx.fillRect(0, y, 512, 2);
    }

    // Crisp multi-pane sunlit coastal windows
    const drawWin = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = id === 'vikiki_villa_sky_blue' ? '#ffffff' : '#3a4654';
      ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
      const wg = ctx.createLinearGradient(x, y, x, y + h);
      wg.addColorStop(0, '#78b7e6');
      wg.addColorStop(0.55, '#3b6d96');
      wg.addColorStop(1, '#223e57');
      ctx.fillStyle = wg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.65, y);
      ctx.lineTo(x, y + h * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = id === 'vikiki_villa_sky_blue' ? '#ffffff' : '#2d3748';
      ctx.fillRect(x + w / 2 - 2, y, 4, h);
      ctx.fillRect(x, y + h / 2 - 2, w, 4);
    };

    drawWin(64, 72, 128, 124);
    drawWin(320, 72, 128, 124);
    drawWin(64, 310, 140, 130);

    // Traditional sliding front door on right
    ctx.fillStyle = id === 'vikiki_house_traditional_wood' ? '#5c3c24' : '#334155';
    ctx.fillRect(306, 300, 136, 212);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(322, 318, 104, 102);
    return c;
  }

  if (id === 'vikiki_enoden_side') {
    const [c, ctx] = makeCanvas(1024, 512);
    // Iconic Enoden cream upper & deep forest green lower livery!
    ctx.fillStyle = '#f3eed8';
    ctx.fillRect(0, 0, 1024, 248);
    ctx.fillStyle = '#1f5e3b';
    ctx.fillRect(0, 248, 1024, 264);
    // Classic golden-yellow trim belt stripe
    ctx.fillStyle = '#e5b83b';
    ctx.fillRect(0, 236, 1024, 18);
    ctx.fillRect(0, 468, 1024, 14);
    // Passenger windows & sliding doors
    for (let i = 0; i < 6; i++) {
      const wx = 44 + i * 160;
      const isDoor = i === 1 || i === 4;
      if (isDoor) {
        ctx.fillStyle = '#194d30';
        ctx.fillRect(wx - 6, 48, 118, 412);
        ctx.fillStyle = '#9ecae8';
        ctx.fillRect(wx + 8, 68, 90, 152);
      } else {
        ctx.fillStyle = '#2d3748';
        ctx.fillRect(wx - 4, 62, 118, 158);
        const wg = ctx.createLinearGradient(wx, 66, wx, 216);
        wg.addColorStop(0, '#b5dcf5');
        wg.addColorStop(1, '#3b6d8f');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, 66, 110, 150);
      }
    }
    ctx.fillStyle = '#f3eed8';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VIKIKI COASTAL LINE · 305', 512, 372);
    return c;
  }

  if (id === 'vikiki_enoden_front') {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#f3eed8';
    ctx.fillRect(0, 0, 512, 245);
    ctx.fillStyle = '#1f5e3b';
    ctx.fillRect(0, 245, 512, 267);
    ctx.fillStyle = '#e5b83b';
    ctx.fillRect(0, 232, 512, 20);
    // Twin curved cab windshields
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(58, 72, 178, 134);
    ctx.fillRect(276, 72, 178, 134);
    ctx.fillStyle = '#9fd3f5';
    ctx.fillRect(66, 80, 162, 118);
    ctx.fillRect(284, 80, 162, 118);
    // Destination rollsign
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(156, 22, 200, 36);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VIKIKI BAY', 256, 47);
    // Central round headlight
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(256, 336, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.stroke();
    return c;
  }

  if (id === 'vikiki_crossing_stripe') {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#111827';
    for (let i = -256; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i + 288, 256);
      ctx.lineTo(i + 256, 256);
      ctx.closePath();
      ctx.fill();
    }
    return c;
  }

  if (id === 'vikiki_vending_machine') {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COLD DRINKS', 128, 36);
    // Illuminated drink rows
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(18, 72, 220, 210);
    const colors = ['#38bdf8', '#22c55e', '#f97316', '#ef4444', '#eab308', '#a855f7'];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 6; col++) {
        ctx.fillStyle = colors[(r * 2 + col) % colors.length];
        ctx.fillRect(28 + col * 34, 86 + r * 66, 22, 46);
      }
    }
    // Pickup slot
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, 364, 200, 96);
    return c;
  }

  if (
    id === 'vikiki_shop_ocean_cafe' ||
    id === 'vikiki_shop_shonan_ramen' ||
    id === 'vikiki_shop_surf_rental' ||
    id === 'vikiki_shop_matcha_bakery' ||
    id === 'vikiki_shop_fish_market'
  ) {
    const [c, ctx] = makeCanvas(512, 256);
    const cfg: Record<string, { wall: string; awning: string; title: string; accent: string }> = {
      vikiki_shop_ocean_cafe: {
        wall: '#f8fafc',
        awning: '#0284c7',
        title: 'OCEAN BREEZE CAFE',
        accent: '#fef3c7',
      },
      vikiki_shop_shonan_ramen: {
        wall: '#7c4d2f',
        awning: '#1e3a8a',
        title: 'SHONAN RAMEN ラーメン',
        accent: '#fde68a',
      },
      vikiki_shop_surf_rental: {
        wall: '#0d9488',
        awning: '#f97316',
        title: 'VIKIKI SURF & BIKES',
        accent: '#fff7ed',
      },
      vikiki_shop_matcha_bakery: {
        wall: '#f5f0e1',
        awning: '#15803d',
        title: 'MATCHA & TAIYAKI',
        accent: '#dcfce7',
      },
      vikiki_shop_fish_market: {
        wall: '#e2e8f0',
        awning: '#1d4ed8',
        title: 'HARBOR SEAFOOD MARKET',
        accent: '#fef08a',
      },
    };
    const s = cfg[id];
    ctx.fillStyle = s.wall;
    ctx.fillRect(0, 0, 512, 256);
    // Striped coastal awning
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? s.awning : '#ffffff';
      ctx.fillRect(x, 0, 32, 66);
    }
    // Signboard banner
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(42, 74, 428, 44);
    ctx.fillStyle = s.accent;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.title, 256, 105);
    // Warm shop interior display windows
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(36, 132, 210, 108);
    ctx.fillStyle = '#334155';
    ctx.fillRect(278, 132, 198, 124);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(294, 144, 166, 84);
    return c;
  }

  if (id === 'vikiki_hydrangea_blooms') {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#2d6a3e';
    ctx.fillRect(0, 0, 256, 256);
    const bloomColors = ['#60a5fa', '#818cf8', '#a78bfa', '#f472b6', '#93c5fd'];
    for (let i = 0; i < 65; i++) {
      const cx = (i * 59) % 256;
      const cy = (i * 97) % 256;
      ctx.fillStyle = bloomColors[i % bloomColors.length];
      ctx.beginPath();
      ctx.arc(cx, cy, 12 + (i % 8), 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  if (id === 'vikiki_seacandle_glass') {
    const [c, ctx] = makeCanvas(256, 256);
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#93c5fd');
    g.addColorStop(0.5, '#3b82f6');
    g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(241,245,249,0.75)';
    ctx.lineWidth = 4;
    for (let i = -256; i < 512; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
    return c;
  }

  if (id === 'vikiki_umbrella_stripe') {
    const [c, ctx] = makeCanvas(256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#0284c7' : '#ffffff';
      ctx.fillRect(x, 0, 32, 256);
    }
    return c;
  }

  // Fallback stone/neutral procedural surface
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect((i * 37) % 256, (i * 83) % 256, 3, 3);
  }
  return c;
}

export function getVikikiTexture(
  id: string,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  const cacheKey = `${id}:${repeatX}:${repeatY}`;
  const existing = textureCache.get(cacheKey);
  if (existing) return existing;

  const customUrl = VIKIKI_CUSTOM_URLS[id];
  let tex: THREE.Texture;
  if (customUrl) {
    tex = sharedLoader.load(customUrl);
  } else {
    const canvas = drawProceduralTexture(id);
    tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
  }

  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  textureCache.set(cacheKey, tex);
  return tex;
}

export function disposeVikikiTextureCache(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
