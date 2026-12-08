export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type FpsLimit = 30 | 60 | 90 | 120 | 240;
export type ShadowQuality = 'off' | 'fast' | 'soft';
export type WorldAnimationLevel = 'minimal' | 'normal' | 'full';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  fpsLimit: FpsLimit;
  resolutionScale: number;
  shadows: ShadowQuality;
  drawDistance: number;
  worldAnimations: WorldAnimationLevel;
  pvpBoost: boolean;
  smoothCamera: boolean;
  /** Camera look sensitivity from 0% to 100% (default 50%) */
  cameraSensitivity: number;
  /** Background music volume from 0% to 100% (default 35% medium-soft) */
  musicVolume: number;
}

export const DEFAULT_CAMERA_SENSITIVITY = 50;
export const DEFAULT_MUSIC_VOLUME = 35;

export const CAMERA_SENSITIVITY_PRESETS = [
  { label: 'Low', value: 25 },
  { label: 'Medium', value: 50 },
  { label: 'High', value: 80 },
] as const;

export const GRAPHICS_STORAGE_KEY = 'r15-studio-graphics-v1';

export const GRAPHICS_PRESET_CONFIGS: Record<
  GraphicsPreset,
  {
    label: string;
    subtitle: string;
    resolutionScale: number;
    shadows: ShadowQuality;
    drawDistance: number;
    worldAnimations: WorldAnimationLevel;
  }
> = {
  low: {
    label: 'Smooth',
    subtitle: 'Long Battery · Max FPS',
    resolutionScale: 0.68,
    shadows: 'off',
    drawDistance: 260,
    worldAnimations: 'minimal',
  },
  medium: {
    label: 'Balanced',
    subtitle: 'Mobile Pro · Cool & Smooth',
    resolutionScale: 0.85,
    shadows: 'off',
    drawDistance: 460,
    worldAnimations: 'normal',
  },
  high: {
    label: 'HD',
    subtitle: 'Flagship phones & Laptops',
    resolutionScale: 1.35,
    shadows: 'fast',
    drawDistance: 1050,
    worldAnimations: 'full',
  },
  ultra: {
    label: 'Ultra',
    subtitle: 'Heavy phones & Gaming PC',
    resolutionScale: 2.0,
    shadows: 'soft',
    drawDistance: 2200,
    worldAnimations: 'full',
  },
};

export function detectRecommendedGraphics(): GraphicsSettings {
  if (typeof window === 'undefined') {
    const cfg = GRAPHICS_PRESET_CONFIGS.medium;
    return {
      preset: 'medium',
      fpsLimit: 240,
      resolutionScale: cfg.resolutionScale,
      shadows: cfg.shadows,
      drawDistance: cfg.drawDistance,
      worldAnimations: cfg.worldAnimations,
      pvpBoost: true,
      smoothCamera: true,
      cameraSensitivity: DEFAULT_CAMERA_SENSITIVITY,
      musicVolume: DEFAULT_MUSIC_VOLUME,
    };
  }

  const isMobile =
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 900);
  const cores = navigator.hardwareConcurrency || 4;
  const deviceMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;

  let preset: GraphicsPreset = 'high';
  if (isMobile) {
    if (cores <= 4 || (typeof deviceMemory === 'number' && deviceMemory <= 4)) {
      preset = 'low';
    } else {
      preset = 'medium';
    }
  } else if (cores <= 4) {
    preset = 'medium';
  }

  const cfg = GRAPHICS_PRESET_CONFIGS[preset];
  return {
    preset,
    fpsLimit: 240,
    resolutionScale: cfg.resolutionScale,
    shadows: cfg.shadows,
    drawDistance: cfg.drawDistance,
    worldAnimations: cfg.worldAnimations,
    pvpBoost: true,
    smoothCamera: true,
    cameraSensitivity: DEFAULT_CAMERA_SENSITIVITY,
    musicVolume: DEFAULT_MUSIC_VOLUME,
  };
}

export function loadSavedGraphicsSettings(): GraphicsSettings {
  const fallback = detectRecommendedGraphics();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const preset: GraphicsPreset =
      parsed.preset === 'low' ||
      parsed.preset === 'medium' ||
      parsed.preset === 'high' ||
      parsed.preset === 'ultra'
        ? parsed.preset
        : fallback.preset;
    const fpsLimit: FpsLimit =
      parsed.fpsLimit === 30 ||
      parsed.fpsLimit === 60 ||
      parsed.fpsLimit === 90 ||
      parsed.fpsLimit === 120 ||
      parsed.fpsLimit === 240
        ? parsed.fpsLimit
        : 240;
    const shadows: ShadowQuality =
      parsed.shadows === 'off' || parsed.shadows === 'fast' || parsed.shadows === 'soft'
        ? parsed.shadows
        : GRAPHICS_PRESET_CONFIGS[preset].shadows;
    const worldAnimations: WorldAnimationLevel =
      parsed.worldAnimations === 'minimal' ||
      parsed.worldAnimations === 'normal' ||
      parsed.worldAnimations === 'full'
        ? parsed.worldAnimations
        : GRAPHICS_PRESET_CONFIGS[preset].worldAnimations;
    const resolutionScale =
      typeof parsed.resolutionScale === 'number' && Number.isFinite(parsed.resolutionScale)
        ? Math.min(2, Math.max(0.6, parsed.resolutionScale))
        : GRAPHICS_PRESET_CONFIGS[preset].resolutionScale;
    const drawDistance =
      typeof parsed.drawDistance === 'number' && Number.isFinite(parsed.drawDistance)
        ? Math.min(2200, Math.max(220, parsed.drawDistance))
        : GRAPHICS_PRESET_CONFIGS[preset].drawDistance;
    const cameraSensitivity =
      typeof parsed.cameraSensitivity === 'number' && Number.isFinite(parsed.cameraSensitivity)
        ? Math.round(Math.min(100, Math.max(0, parsed.cameraSensitivity)))
        : DEFAULT_CAMERA_SENSITIVITY;
    const musicVolume =
      typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
        ? Math.round(Math.min(100, Math.max(0, parsed.musicVolume)))
        : DEFAULT_MUSIC_VOLUME;

    return {
      preset,
      fpsLimit,
      resolutionScale,
      shadows,
      drawDistance,
      worldAnimations,
      pvpBoost: typeof parsed.pvpBoost === 'boolean' ? parsed.pvpBoost : true,
      smoothCamera: typeof parsed.smoothCamera === 'boolean' ? parsed.smoothCamera : true,
      cameraSensitivity,
      musicVolume,
    };
  } catch {
    return fallback;
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function computeEffectivePixelRatio(
  resolutionScale: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const isMobileTouch =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 900));

  // Native Max / Ultra: render at full crisp native screen pixel density (up to 3.0 DPR on phones)
  if (resolutionScale >= 1.9) {
    return Math.max(1, Math.min(nativeDpr, isMobileTouch ? 3.0 : 2.5));
  }

  // HD preset (~1.35): crisp high-DPI scaling without blurring phone textures
  if (resolutionScale >= 1.25) {
    const hdTarget = isMobileTouch
      ? Math.max(2.0, nativeDpr * 0.78)
      : Math.max(resolutionScale, nativeDpr * 0.85);
    return Math.max(1, Math.min(nativeDpr, Math.min(hdTarget, isMobileTouch ? 2.4 : 2.0)));
  }

  // Standard / Battery-Saver scales (65% – 100%) relative to a crisp base DPR
  const refDpr = Math.min(nativeDpr, isMobileTouch ? 2.0 : 1.75);
  return Math.max(0.65, Math.min(nativeDpr, Math.round(refDpr * resolutionScale * 100) / 100));
}

/**
 * Only apply dynamic resolution scaling on Smooth/Balanced presets.
 * Whenever the user selects HD, Ultra, or Max resolution (>= 1.25), lock their
 * chosen resolution strictly at 100% so textures never turn blurry.
 */
export function shouldEnableDynamicResolution(
  gfx: GraphicsSettings,
  isMobileTouch: boolean,
  inPvpZone = false,
): boolean {
  if (gfx.resolutionScale >= 1.25 || gfx.preset === 'high' || gfx.preset === 'ultra') {
    return false;
  }
  return isMobileTouch || (gfx.pvpBoost && inPvpZone);
}
