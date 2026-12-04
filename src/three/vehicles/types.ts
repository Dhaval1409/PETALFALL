export type VehicleCategory = 'car' | 'bike';

export type BikeId =
  | 'panigalev4'
  | 'ninjah2r'
  | 'yamahar1m'
  | 'bmwm1000'
  | 'streetfighter'
  | 'cafe900';

export type CarId =
  | 'gtr15'
  | 'apex911'
  | 'diablo10'
  | 'aventador'
  | 'veyra'
  | 'solaris'
  | 'valkyrie'
  | 'koenig'
  | 'pagani'
  | 'f40evo'
  | 'ferrari812'
  | 'audir8'
  | 'astonv12'
  | 'fordgt'
  | 'corvette8'
  | 'viperacr'
  | 'mustang500'
  | 'm4gt'
  | 'taycan'
  | 'gtr35'
  | 'skyline34'
  | 'supra98'
  | 'nsx92'
  | 'rx7fd'
  | 'silvia15'
  | 'evo9'
  | 'dominator'
  | 'jdm180'
  | BikeId;

export type AppMode = 'studio' | 'drive';

export type PaintFinish =
  | 'gloss'
  | 'metallic'
  | 'satin'
  | 'carbon'
  | 'chrome'
  | 'pearlescent';

export type LiveryPattern =
  | 'none'
  | 'center-stripe'
  | 'twin-stripe'
  | 'racing-side'
  | 'two-tone'
  | 'stealth-camo'
  | 'gulf-heritage'
  | 'carbon-hood'
  | 'checkered-flag'
  | 'gt-roundel'
  | 'sunset-fade'
  | 'apex-chevron';

export type WheelFinish = 'gloss-black' | 'satin-bronze' | 'chrome' | 'gunmetal' | 'gold';

export type StudioEnvironment = 'showroom' | 'obsidian' | 'sunset' | 'garage';

export type CameraPreset = '3q-front' | 'side' | 'rear' | 'top' | 'low-front' | 'wheel';

export type DriveCameraMode = 'chase' | 'far-chase' | 'hood' | 'orbit';

export type DriveTimeOfDay = 'day' | 'dusk' | 'night';

export interface DriveTelemetry {
  speedKmh: number;
  gear: string;
  rpmRatio: number; // 0..1
  drifting: boolean;
  lapTimeMs: number;
  bestLapMs: number | null;
  lapCount: number;
  carX: number;
  carZ: number;
  carHeading: number;
}

export interface DriveControlsInput {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
}

export interface CarSkinConfig {
  bodyColor: string;
  finish: PaintFinish;
  livery: LiveryPattern;
  accentColor: string;
  wheelFinish: WheelFinish;
  rimPinStripe: boolean;
  caliperColor: string;
  headlightGlow: string;
  windowTint: number; // 0.15 (light) to 0.92 (limo)
  aeroWing: boolean;
  popupsOpen: boolean; // Used on 180-Spec JDM, NSX Type-R, and FD3S Spirit
  camberAngle: number; // 0 to 8 deg (or showroom lean on bikes)
  steerAngle: number; // -25 to 25 deg
  customSkinDataUrl?: string;
  customSkinName?: string;
  customSkinWidth?: number;
  customSkinHeight?: number;
}

export interface CarMeta {
  id: CarId;
  category: VehicleCategory;
  shortName: string;
  fullName: string;
  drivetrain: string;
  horsepower: string;
  chassisCode: string;
  defaultSkin: CarSkinConfig;
}

export interface ReferenceBuild {
  id: string;
  title: string;
  subtitle: string;
  carId: CarId;
  imageUrl: string;
  skin: CarSkinConfig;
}

export interface SkinSwatch {
  name: string;
  bodyColor: string;
  finish: PaintFinish;
  accentColor: string;
  livery: LiveryPattern;
}
