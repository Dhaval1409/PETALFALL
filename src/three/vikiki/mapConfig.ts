export const MAP_SIZE = 2000; // 2km x 2km playable arena (-1000m to +1000m)
export const MAP_HALF = MAP_SIZE / 2;
export const WATER_LEVEL = 0;

export type TimeOfDay = 'noon' | 'morning' | 'sunset' | 'night';
export type ControlMode = 'parkour' | 'drive' | 'fly';
export type ShaderStyle = 'realistic' | 'aesthetic' | 'original';

export interface ShaderPresetConfig {
  id: ShaderStyle;
  label: string;
  description: string;
}

export const SHADER_PRESETS: Record<ShaderStyle, ShaderPresetConfig> = {
  realistic: {
    id: 'realistic',
    label: 'Natural',
    description:
      'Photorealistic coastal film grading, subtle sun scatter, wet-sand & glass Fresnel reflections.',
  },
  aesthetic: {
    id: 'aesthetic',
    label: 'Aesthetic',
    description:
      'Dreamy golden halation, luminous cyan-teal sky lift, radiant sun corona & backlit foliage glow.',
  },
  original: {
    id: 'original',
    label: 'Classic',
    description: 'Clean ungraded PBR rendering without post-processing.',
  },
};

export interface AtmosphereConfig {
  id: TimeOfDay;
  label: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  waterShallow: number;
  waterDeep: number;
  windowEmissive: number;
  lampEmissive: number;
  exposure: number;
}

export const ATMOSPHERE_PRESETS: Record<TimeOfDay, AtmosphereConfig> = {
  noon: {
    id: 'noon',
    label: 'Summer Day',
    skyTop: '#1d6fd4',
    skyMid: '#5ab0f4',
    skyHorizon: '#d6f0ff',
    fogColor: 0xcbe8fb,
    fogDensity: 0.00052,
    sunColor: 0xfff8e7,
    sunIntensity: 2.35,
    sunPosition: [260, 410, 320],
    hemiSky: 0x9ed8ff,
    hemiGround: 0x627358,
    hemiIntensity: 0.92,
    waterShallow: 0x24b4c6,
    waterDeep: 0x0e4f86,
    windowEmissive: 0.06,
    lampEmissive: 0.08,
    exposure: 1.06,
  },
  morning: {
    id: 'morning',
    label: 'Coastal Morning',
    skyTop: '#2a68b8',
    skyMid: '#7cb8e8',
    skyHorizon: '#f8e6d0',
    fogColor: 0xe3e8ee,
    fogDensity: 0.00062,
    sunColor: 0xffe9c2,
    sunIntensity: 1.95,
    sunPosition: [390, 210, 180],
    hemiSky: 0xbadcff,
    hemiGround: 0x6e6c5c,
    hemiIntensity: 0.84,
    waterShallow: 0x2aa8ba,
    waterDeep: 0x164a78,
    windowEmissive: 0.14,
    lampEmissive: 0.18,
    exposure: 1.04,
  },
  sunset: {
    id: 'sunset',
    label: 'Golden Sunset',
    skyTop: '#2b2d5c',
    skyMid: '#be5c68',
    skyHorizon: '#ffbb76',
    fogColor: 0xe8a57a,
    fogDensity: 0.00072,
    sunColor: 0xffa458,
    sunIntensity: 2.05,
    sunPosition: [-360, 125, 290],
    hemiSky: 0xffc098,
    hemiGround: 0x4b3b49,
    hemiIntensity: 0.72,
    waterShallow: 0x3b8e9a,
    waterDeep: 0x1e385c,
    windowEmissive: 0.95,
    lampEmissive: 1.15,
    exposure: 1.02,
  },
  night: {
    id: 'night',
    label: 'Coastal Night',
    skyTop: '#040814',
    skyMid: '#0b1830',
    skyHorizon: '#162845',
    fogColor: 0x0c172b,
    fogDensity: 0.00095,
    sunColor: 0x7ea6e0,
    sunIntensity: 0.42,
    sunPosition: [-210, 260, 220],
    hemiSky: 0x203558,
    hemiGround: 0x0d121d,
    hemiIntensity: 0.28,
    waterShallow: 0x0b2a3e,
    waterDeep: 0x051120,
    windowEmissive: 1.45,
    lampEmissive: 1.9,
    exposure: 0.88,
  },
};

export interface VistaPreset {
  id: string;
  name: string;
  district: string;
  description: string;
  position: [number, number, number];
  yaw: number;
  pitch: number;
  mode?: ControlMode;
  preserveY?: boolean;
}

export interface DropZoneMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  players: number;
  tier: 'Hot Drop' | 'Coastal' | 'High Ground' | 'Mid-Ring';
}

export const VISTA_PRESETS: VistaPreset[] = [
  {
    id: 'anime-bay-overlook',
    name: 'Anime Bay Overlook',
    district: 'Shiozaki Slope',
    description:
      'Exact coastal hill street overlooking the crescent turquoise bay, kei van, terraced town, and mountain horizon.',
    position: [0.3, 27.0, 68.0],
    yaw: 3.13,
    pitch: -0.105,
    mode: 'parkour',
  },
  {
    id: 'ajisai-tram-crossing',
    name: 'Ajisai Tram Crossing',
    district: 'Ajisai Crossing Slope',
    description:
      'Steep stone-walled hill street with blue hydrangeas, fumikiri railway gates, passing green tram, and sparkling ocean.',
    position: [250.2, 26.8, 152.0],
    yaw: 3.135,
    pitch: -0.145,
    mode: 'parkour',
  },
  {
    id: 'yuyake-hilltop-steps',
    name: 'Yūyake Hilltop Steps',
    district: 'Yūyake Hilltop Steps',
    description:
      'Steep concrete hilltop staircase with yellow bollard, rusty handrails, manhole landing, and narrow alley plunging into the valley.',
    position: [-175.0, 45.1, -150.5],
    yaw: 2.91,
    pitch: -0.22,
    mode: 'parkour',
  },
  {
    id: 'miharashi-sea-stairs',
    name: 'Miharashi Sea Stairs',
    district: 'Miharashi Cliff Cove',
    description:
      'Mossy cliffside stone stairs with yellow tactile tiles, bronze railings, lantern post, and Miharashi-tei seaside teahouse overlooking the ocean.',
    position: [-314.8, 24.4, 371.5],
    yaw: 3.05,
    pitch: -0.28,
    mode: 'parkour',
  },
  {
    id: 'ramen-corner',
    name: 'Shiozaki Ramen Corner',
    district: 'East Harbor Ramen Shop',
    description:
      'Cozy two-story seaside ramen shop with glowing red lantern, ramen noren curtain, blue Mt. Fuji vending machine, pink flowers, and ocean rail view.',
    position: [537.0, 5.4, 314.0],
    yaw: -2.84,
    pitch: 0.04,
    mode: 'parkour',
  },
  {
    id: 'kamakura-bend',
    name: 'Kamakura Sea Bend',
    district: 'Kamakura Slope',
    description:
      'Steep coastal street framed by tall retaining walls, power lines, green tram, and island bay.',
    position: [-88, 17.5, 162],
    yaw: -2.92,
    pitch: -0.07,
    mode: 'parkour',
  },
  {
    id: 'rooftop-parkour',
    name: 'Terrace Rooftops',
    district: 'Terrace Gables',
    description:
      'Interconnected hillside houses with plank bridges, awnings, and AC ledges built for roof-to-roof jumps.',
    position: [78, 25.0, 104],
    yaw: -2.25,
    pitch: -0.08,
    mode: 'parkour',
  },
  {
    id: 'gali-alley',
    name: 'Old Town Gali',
    district: 'Shiozaki Old Town',
    description:
      'Narrow stone-paved pedestrian lane between terraced townhouses, stairways, and overhead wires.',
    position: [-194, 21.0, 145],
    yaw: 2.96,
    pitch: -0.03,
    mode: 'parkour',
  },
  {
    id: 'tram-crossing',
    name: 'Harbor Tramway',
    district: 'Harbor Promenade',
    description:
      'Waterfront boulevard crossing with the green coastal train gliding along the sparkling bay.',
    position: [12, 4.8, 238],
    yaw: -2.85,
    pitch: -0.02,
    mode: 'drive',
  },
  {
    id: 'switchback-curves',
    name: 'Great Wall Bends',
    district: 'West Switchbacks',
    description:
      'Sweeping S-curve mountain roads carved through 9-meter concrete retaining walls and coastal pines.',
    position: [-325, 34.0, -55],
    yaw: 2.38,
    pitch: -0.1,
    mode: 'drive',
  },
  {
    id: 'shrine-overlook',
    name: 'Suga Shrine Steps',
    district: 'Suga Highland Sanctuary',
    description:
      'Iconic steep shrine staircase with red railings, carved granite pillars, and panoramic valley view.',
    position: [-95, 57.5, -525],
    yaw: 0.0,
    pitch: 0.08,
    mode: 'parkour',
  },
  {
    id: 'konbini-corner',
    name: '7-Eleven Konbini Corner',
    district: 'Higashiyama Intersection',
    description:
      'Classic Japanese hillside corner convenience store with glowing signage, crosswalks, and utility poles.',
    position: [232, 30.2, -196],
    yaw: 0.45,
    pitch: 0.0,
    mode: 'parkour',
  },
  {
    id: 'higashiyama-slope',
    name: 'Higashiyama Ceramic Slope',
    district: 'Higashiyama Terraces',
    description:
      'Uphill machiya pottery alley with charred cedar facades, lattice screens, and terraced hillside homes.',
    position: [314, 34.8, -264],
    yaw: -0.55,
    pitch: -0.05,
    mode: 'parkour',
  },
  {
    id: 'chuo-downtown',
    name: 'Shiozaki Chūō Downtown',
    district: 'Chūō City Center',
    description:
      'Vibrant 4-lane downtown boulevard flanked by glass office towers, shopping square, neon signs, and pedestrian skywalk.',
    position: [460, 11.2, 185],
    yaw: 0.0,
    pitch: 0.04,
    mode: 'drive',
  },
  {
    id: 'grand-central',
    name: 'Shiozaki Grand Central',
    district: 'Central Rail Terminal',
    description:
      '4-track elevated Shinkansen & coastal rail terminal with LED departure boards and dual-track monorail hub.',
    position: [460, 16.5, 16],
    yaw: 0.0,
    pitch: 0.05,
    mode: 'parkour',
  },
  {
    id: 'university-gate',
    name: 'Coastal University Gate',
    district: 'Shiozaki Coastal University',
    description:
      '3-story enterable university campus with grand gate, running track, classrooms, offices, assembly hall, and ocean-view rooftop.',
    position: [670, 13.5, 314],
    yaw: 0.0,
    pitch: 0.02,
    mode: 'parkour',
  },
  {
    id: 'university-rooftop',
    name: 'University Okujō Rooftop',
    district: 'Shiozaki Coastal University',
    description:
      'Sea-green waterproof university rooftop terrace enclosed by chain-link fence with sweeping bay vistas.',
    position: [670, 25.0, 252],
    yaw: 3.14,
    pitch: -0.08,
    mode: 'parkour',
    preserveY: true,
  },
  {
    id: 'harbor-marina',
    name: 'Harbor Marina Pier',
    district: 'Shiozaki Harbor',
    description:
      'Wooden seaside pier with moored fishing boats, sailboats, wave-floating yachts, and circling seagulls.',
    position: [26, 4.0, 266],
    yaw: 3.14,
    pitch: -0.04,
    mode: 'parkour',
  },
  {
    id: 'white-cliff-arches',
    name: 'White Cliff Sea Arches',
    district: 'Southwest Limestone Cove',
    description:
      'Stratified white-ochre limestone sea arches rising out of a shallow crystal-turquoise reef cove.',
    position: [-508, 22.0, 342],
    yaw: 2.55,
    pitch: -0.18,
    mode: 'parkour',
  },
  {
    id: 'enomura-island',
    name: 'Enomura Lighthouse Island',
    district: 'Enomura Island',
    description:
      'Scenic coastal island linked by causeway bridge, ringed by palm road, cape trail, and white hilltop lighthouse.',
    position: [458, 12.5, 595],
    yaw: 3.14,
    pitch: -0.05,
    mode: 'drive',
  },
];

export const DROP_ZONES: DropZoneMarker[] = [
  { id: 'dz-chuo', name: 'Chūō Downtown', x: 460, z: 145, players: 24, tier: 'Hot Drop' },
  { id: 'dz-uni', name: 'Coastal University', x: 670, z: 245, players: 18, tier: 'Hot Drop' },
  { id: 'dz-slope', name: 'Shiozaki Slope', x: 0, z: 95, players: 14, tier: 'Mid-Ring' },
  { id: 'dz-harbor', name: 'Harbor Pier', x: 26, z: 260, players: 12, tier: 'Coastal' },
  { id: 'dz-island', name: 'Enomura Island', x: 460, z: 685, players: 10, tier: 'Coastal' },
  { id: 'dz-shrine', name: 'Suga Shrine', x: -95, z: -535, players: 9, tier: 'High Ground' },
];

export function getDistrictName(x: number, z: number): string {
  if (Math.hypot(x - 460, z - 685) < 195) return 'Enomura Lighthouse Island';
  if (x > 584 && x < 760 && z > 125 && z < 330) return 'Shiozaki Coastal University';
  if (x > 376 && x < 544 && z > -70 && z < 24) return 'Shiozaki Grand Central Station';
  if (x > 342 && x < 582 && z > 24 && z < 292) return 'Shiozaki Chūō Downtown';
  if (x > 522 && x < 572 && z > 304 && z < 354) return 'Shiozaki Ramen Corner';
  if (x > -136 && x < -54 && z > -615 && z < -510) return 'Suga Highland Shrine';
  if (x > 208 && x < 268 && z > -245 && z < -185) return 'Konbini Corner Plaza';
  if (x > 286 && x < 350 && z > -304 && z < -244) return 'Higashiyama Ceramic Slope';
  if (x > -206 && x < -150 && z > -176 && z < -90) return 'Yūyake Hilltop Steps';
  if (x > -346 && x < -284 && z > 336 && z < 448) return 'Miharashi Sea Stairs & Teahouse';
  if (x > -710 && x < -445 && z > 320 && z < 520) return 'White Cliff Sea-Arch Cove';
  if (x > 220 && x < 282 && z > 124 && z < 266) return 'Ajisai Tram Crossing';
  if (Math.abs(x) < 46 && z > 35 && z < 165) return 'Shiozaki Anime Bay Slope';
  if (x > -240 && x < -140 && z > -30 && z < 245) return 'Shiozaki Old Town Gali';
  if (x > -130 && x < -30 && z > -180 && z < 235) return 'Kamakura Sea Bend';
  if (x > 40 && x < 210 && z > -150 && z < 220) return 'Terrace Gables Parkour';
  if (x < -275 && z > -465 && z < 290) return 'West Switchback Highway';
  if (z > 280) return 'Shiozaki Crescent Bay';
  if (z > 215) return 'Harbor Boulevard & Tramway';
  if (z < -420) return 'Pine Ridge Highlands';
  return 'Shiozaki Coastal Town';
}

export function getSectorLabel(x: number, z: number): string {
  const col = Math.max(0, Math.min(7, Math.floor(((x + MAP_HALF) / MAP_SIZE) * 8)));
  const row = Math.max(1, Math.min(8, Math.floor(((z + MAP_HALF) / MAP_SIZE) * 8) + 1));
  return `${String.fromCharCode(65 + col)}${row}`;
}
