import * as THREE from 'three';
import { buildBikeModel } from './bikeBuilder';
import { BikeId, CarId, CarSkinConfig, WheelFinish } from './types';

export interface BuiltCarHandle {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  isBike?: boolean;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshPhysicalMaterial;
  carbonTrimMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  wheelRimMaterial: THREE.MeshStandardMaterial;
  rimLipMaterial: THREE.MeshStandardMaterial;
  caliperMaterial: THREE.MeshStandardMaterial;
  headlightGlowMaterial: THREE.MeshStandardMaterial;
  taillightGlowMaterial: THREE.MeshStandardMaterial;
  reverseLightMaterial?: THREE.MeshStandardMaterial;
  wheelRadius: number;
  frontWheels: THREE.Group[];
  wheelMeshes: THREE.Group[];
  wheelSpinGroups: THREE.Group[];
  wingGroup: THREE.Group;
  popupLeftPivot?: THREE.Group;
  popupRightPivot?: THREE.Group;
  dispose: () => void;
}

interface CarSpec {
  length: number;
  width: number;
  wheelbase: number;
  frontZ: number;
  rearZ: number;
  wheelRadius: number;
  wheelWidth: number;
  trackFront: number;
  trackRear: number;
  tRearDeck: number;
  tWindowRear: number;
  tRoofRear: number;
  tRoofFront: number;
  tCowl: number;
  groundClearance: number;
  frontCurvature: number;
  rearCurvature: number;
  scallopDepth: number;
  spokeStyle: 'y-split' | 'turbine' | 'concave-5' | 'deep-dish-5';
  profile: (t: number) => {
    halfW: number;
    bottomY: number;
    beltY: number;
    roofY: number;
    cabinW: number;
    hoodCrown: number;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function bell(x: number, center: number, width: number): number {
  const d = (x - center) / width;
  return Math.exp(-d * d);
}

const BIKE_IDS = new Set<string>([
  'panigalev4',
  'ninjah2r',
  'yamahar1m',
  'bmwm1000',
  'streetfighter',
  'cafe900',
]);

export function isBikeId(id: CarId): id is BikeId {
  return BIKE_IDS.has(id);
}

const CAR_SPECS: Record<Exclude<CarId, BikeId>, CarSpec> = {
  gtr15: {
    length: 4.55,
    width: 1.98,
    wheelbase: 2.68,
    frontZ: 1.37,
    rearZ: -1.31,
    wheelRadius: 0.34,
    wheelWidth: 0.295,
    trackFront: 0.825,
    trackRear: 0.855,
    tRearDeck: 0.035,
    tWindowRear: 0.175,
    tRoofRear: 0.225,
    tRoofFront: 0.365,
    tCowl: 0.49,
    groundClearance: 0.102,
    frontCurvature: 0.20,
    rearCurvature: 0.17,
    scallopDepth: 0.048,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.15 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.14 * Math.pow(1 - smoothstep(0.0, 0.16, t), 1.45);
      const haunchRear = 0.105 * bell(t, 0.21, 0.13);
      const haunchFront = 0.075 * bell(t, 0.80, 0.12);
      const halfW = (0.915 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.102 +
        0.072 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.042 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.835;
      if (t > 0.49) {
        const hoodT = (t - 0.49) / 0.51;
        const gentleHoodDrop = 0.038 * smoothstep(0.0, 0.65, hoodT);
        const noseDrop = 0.242 * Math.pow(smoothstep(0.62, 1.0, hoodT), 1.45);
        beltY = 0.828 - gentleHoodDrop - noseDrop;
      } else if (t < 0.17) {
        beltY = 0.845 + 0.035 * smoothstep(0.0, 0.17, t);
      } else {
        beltY = 0.825 + 0.055 * bell(t, 0.21, 0.14);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.035 && t <= 0.49) {
        const cT = (t - 0.035) / (0.49 - 0.035);
        const arch = Math.sin(Math.pow(cT, 0.82) * Math.PI);
        roofY = beltY + 0.43 * Math.pow(arch, 0.52);
      }

      const hoodCrown =
        t > 0.49 ? 0.055 * Math.sin(smoothstep(0.49, 0.985, t) * Math.PI) : 0.025;
      const cabinW = halfW * 0.72;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  veyra: {
    length: 4.56,
    width: 2.06,
    wheelbase: 2.71,
    frontZ: 1.36,
    rearZ: -1.35,
    wheelRadius: 0.35,
    wheelWidth: 0.31,
    trackFront: 0.85,
    trackRear: 0.885,
    tRearDeck: 0.14,
    tWindowRear: 0.265,
    tRoofRear: 0.33,
    tRoofFront: 0.55,
    tCowl: 0.70,
    groundClearance: 0.10,
    frontCurvature: 0.21,
    rearCurvature: 0.16,
    scallopDepth: 0.052,
    spokeStyle: 'turbine',
    profile: (t: number) => {
      const noseTaper = 1 - 0.19 * Math.pow(smoothstep(0.83, 1.0, t), 1.45);
      const tailTaper = 1 - 0.11 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.095 * bell(t, 0.24, 0.14);
      const haunchFront = 0.068 * bell(t, 0.80, 0.12);
      const halfW = (0.935 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.10 +
        0.075 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.042 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.80;
      if (t > 0.65) {
        const hoodT = (t - 0.65) / 0.35;
        const gentleDrop = 0.035 * smoothstep(0.0, 0.55, hoodT);
        const noseDrop = 0.22 * Math.pow(smoothstep(0.52, 1.0, hoodT), 1.4);
        beltY = 0.80 - gentleDrop - noseDrop;
      } else {
        beltY = 0.80 + 0.05 * bell(t, 0.24, 0.2);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.14 && t <= 0.70) {
        const cT = (t - 0.14) / (0.70 - 0.14);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.41 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.66 ? 0.048 * Math.sin(((t - 0.66) / 0.34) * Math.PI) : 0.025;
      const cabinW = halfW * 0.73;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  dominator: {
    length: 4.74,
    width: 2.06,
    wheelbase: 2.82,
    frontZ: 1.42,
    rearZ: -1.40,
    wheelRadius: 0.355,
    wheelWidth: 0.305,
    trackFront: 0.875,
    trackRear: 0.885,
    tRearDeck: 0.16,
    tWindowRear: 0.235,
    tRoofRear: 0.29,
    tRoofFront: 0.50,
    tCowl: 0.63,
    groundClearance: 0.11,
    frontCurvature: 0.13,
    rearCurvature: 0.11,
    scallopDepth: 0.036,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.10 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.07 * Math.pow(1 - smoothstep(0.0, 0.12, t), 1.4);
      const wideFlare =
        0.095 * bell(t, 0.21, 0.11) + 0.095 * bell(t, 0.80, 0.11);
      const halfW = (0.93 + wideFlare) * noseTaper * tailTaper;

      const bottomY =
        0.11 +
        0.055 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.03 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.855;
      if (t > 0.63) {
        const hoodT = (t - 0.63) / 0.37;
        const gentleDrop = 0.04 * smoothstep(0.0, 0.6, hoodT);
        const noseDrop = 0.115 * Math.pow(smoothstep(0.58, 1.0, hoodT), 1.35);
        beltY = 0.86 - gentleDrop - noseDrop;
      } else if (t < 0.16) {
        beltY = 0.855 + 0.025 * (1 - t / 0.16);
      } else {
        beltY = 0.855 + 0.025 * bell(t, 0.22, 0.12);
      }

      let roofY = beltY + 0.03;
      if (t >= 0.16 && t <= 0.63) {
        const cT = (t - 0.16) / (0.63 - 0.16);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.43 * Math.pow(arch, 0.44);
      }

      const hoodCrown = t > 0.64 ? 0.062 * bell(t, 0.80, 0.14) : 0.025;
      const cabinW = halfW * 0.76;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  jdm180: {
    length: 4.48,
    width: 1.94,
    wheelbase: 2.58,
    frontZ: 1.32,
    rearZ: -1.26,
    wheelRadius: 0.325,
    wheelWidth: 0.27,
    trackFront: 0.825,
    trackRear: 0.835,
    tRearDeck: 0.07,
    tWindowRear: 0.17,
    tRoofRear: 0.24,
    tRoofFront: 0.44,
    tCowl: 0.59,
    groundClearance: 0.09,
    frontCurvature: 0.16,
    rearCurvature: 0.12,
    scallopDepth: 0.032,
    spokeStyle: 'deep-dish-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.13 * Math.pow(smoothstep(0.84, 1.0, t), 1.4);
      const tailTaper = 1 - 0.09 * Math.pow(1 - smoothstep(0.0, 0.14, t), 1.4);
      const overfender =
        0.07 * bell(t, 0.22, 0.12) + 0.06 * bell(t, 0.79, 0.11);
      const halfW = (0.885 + overfender) * noseTaper * tailTaper;

      const bottomY =
        0.09 +
        0.04 * Math.pow(1 - smoothstep(0.0, 0.10, t), 1.8) +
        0.032 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.78;
      if (t > 0.59) {
        const hoodT = (t - 0.59) / 0.41;
        const gentleDrop = 0.035 * smoothstep(0.0, 0.58, hoodT);
        const noseDrop = 0.21 * Math.pow(smoothstep(0.56, 1.0, hoodT), 1.35);
        beltY = 0.785 - gentleDrop - noseDrop;
      } else if (t < 0.14) {
        beltY = 0.78 + 0.025 * (1 - t / 0.14);
      }

      let roofY = beltY + 0.03;
      if (t >= 0.07 && t <= 0.59) {
        const cT = (t - 0.07) / (0.59 - 0.07);
        const arch = Math.sin(Math.pow(cT, 0.9) * Math.PI);
        roofY = beltY + 0.425 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.60 ? 0.035 * Math.sin(((t - 0.60) / 0.40) * Math.PI) : 0.024;
      const cabinW = halfW * 0.75;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  apex911: {
    length: 4.54,
    width: 1.96,
    wheelbase: 2.46,
    frontZ: 1.26,
    rearZ: -1.20,
    wheelRadius: 0.34,
    wheelWidth: 0.295,
    trackFront: 0.815,
    trackRear: 0.855,
    tRearDeck: 0.04,
    tWindowRear: 0.21,
    tRoofRear: 0.28,
    tRoofFront: 0.48,
    tCowl: 0.63,
    groundClearance: 0.098,
    frontCurvature: 0.22,
    rearCurvature: 0.19,
    scallopDepth: 0.042,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.16 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.13 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.115 * bell(t, 0.24, 0.14);
      const haunchFront = 0.068 * bell(t, 0.78, 0.12);
      const halfW = (0.90 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.098 +
        0.075 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.045 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.835;
      if (t > 0.63) {
        const hoodT = (t - 0.63) / 0.37;
        const gentleDrop = 0.045 * smoothstep(0.0, 0.55, hoodT);
        const noseDrop = 0.235 * Math.pow(smoothstep(0.54, 1.0, hoodT), 1.35);
        beltY = 0.835 - gentleDrop - noseDrop;
      } else if (t < 0.18) {
        beltY = 0.845 + 0.035 * smoothstep(0.0, 0.18, t);
      } else {
        beltY = 0.835 + 0.045 * bell(t, 0.24, 0.14);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.04 && t <= 0.63) {
        const cT = (t - 0.04) / (0.63 - 0.04);
        const arch = Math.sin(Math.pow(cT, 0.86) * Math.PI);
        roofY = beltY + 0.44 * Math.pow(arch, 0.54);
      }

      // Iconic frog-eye 911 valley between raised headlight fender crowns
      const hoodCrown =
        t > 0.64 ? -0.018 * Math.sin(smoothstep(0.64, 0.98, t) * Math.PI) : 0.028;
      const cabinW = halfW * 0.71;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  diablo10: {
    length: 4.58,
    width: 2.04,
    wheelbase: 2.66,
    frontZ: 1.31,
    rearZ: -1.35,
    wheelRadius: 0.345,
    wheelWidth: 0.31,
    trackFront: 0.845,
    trackRear: 0.885,
    tRearDeck: 0.11,
    tWindowRear: 0.29,
    tRoofRear: 0.36,
    tRoofFront: 0.56,
    tCowl: 0.73,
    groundClearance: 0.095,
    frontCurvature: 0.23,
    rearCurvature: 0.14,
    scallopDepth: 0.062,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.20 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.10 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.095 * bell(t, 0.21, 0.13);
      const haunchFront = 0.065 * bell(t, 0.79, 0.12);
      const halfW = (0.935 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.075 * Math.pow(1 - smoothstep(0.0, 0.10, t), 1.8) +
        0.042 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.818;
      if (t > 0.73) {
        const hoodT = (t - 0.73) / 0.27;
        const gentleDrop = 0.025 * smoothstep(0.0, 0.45, hoodT);
        const noseDrop = 0.295 * Math.pow(smoothstep(0.42, 1.0, hoodT), 1.35);
        beltY = 0.818 - gentleDrop - noseDrop;
      } else {
        beltY = 0.818 + 0.045 * bell(t, 0.22, 0.16);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.11 && t <= 0.73) {
        const cT = (t - 0.11) / (0.73 - 0.11);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.375 * Math.pow(arch, 0.48);
      }

      const hoodCrown = t > 0.74 ? 0.032 * Math.sin(((t - 0.74) / 0.26) * Math.PI) : 0.02;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  solaris: {
    length: 4.56,
    width: 2.02,
    wheelbase: 2.67,
    frontZ: 1.33,
    rearZ: -1.34,
    wheelRadius: 0.34,
    wheelWidth: 0.305,
    trackFront: 0.84,
    trackRear: 0.875,
    tRearDeck: 0.08,
    tWindowRear: 0.27,
    tRoofRear: 0.36,
    tRoofFront: 0.56,
    tCowl: 0.71,
    groundClearance: 0.095,
    frontCurvature: 0.25,
    rearCurvature: 0.21,
    scallopDepth: 0.078,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.20 * Math.pow(smoothstep(0.83, 1.0, t), 1.45);
      const tailTaper = 1 - 0.16 * Math.pow(1 - smoothstep(0.0, 0.16, t), 1.45);
      const haunchRear = 0.10 * bell(t, 0.22, 0.13);
      const haunchFront = 0.07 * bell(t, 0.80, 0.12);
      const halfW = (0.92 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.08 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.045 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.805;
      if (t > 0.71) {
        const hoodT = (t - 0.71) / 0.29;
        const gentleDrop = 0.022 * smoothstep(0.0, 0.50, hoodT);
        const noseDrop = 0.265 * Math.pow(smoothstep(0.48, 1.0, hoodT), 1.4);
        beltY = 0.805 - gentleDrop - noseDrop;
      } else {
        beltY = 0.805 + 0.048 * bell(t, 0.22, 0.16);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.08 && t <= 0.71) {
        const cT = (t - 0.08) / (0.71 - 0.08);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.395 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.72 ? 0.038 * Math.sin(((t - 0.72) / 0.28) * Math.PI) : 0.024;
      const cabinW = halfW * 0.69;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  skyline34: {
    length: 4.60,
    width: 1.92,
    wheelbase: 2.66,
    frontZ: 1.34,
    rearZ: -1.32,
    wheelRadius: 0.335,
    wheelWidth: 0.28,
    trackFront: 0.82,
    trackRear: 0.835,
    tRearDeck: 0.17,
    tWindowRear: 0.265,
    tRoofRear: 0.34,
    tRoofFront: 0.51,
    tCowl: 0.64,
    groundClearance: 0.105,
    frontCurvature: 0.13,
    rearCurvature: 0.10,
    scallopDepth: 0.032,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.11 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.08 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.068 * bell(t, 0.22, 0.12);
      const haunchFront = 0.058 * bell(t, 0.79, 0.11);
      const halfW = (0.89 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.105 +
        0.045 * Math.pow(1 - smoothstep(0.0, 0.10, t), 1.8) +
        0.03 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.825;
      if (t > 0.64) {
        const hoodT = (t - 0.64) / 0.36;
        const gentleDrop = 0.035 * smoothstep(0.0, 0.60, hoodT);
        const noseDrop = 0.195 * Math.pow(smoothstep(0.58, 1.0, hoodT), 1.35);
        beltY = 0.825 - gentleDrop - noseDrop;
      } else if (t < 0.17) {
        beltY = 0.835 + 0.015 * (1 - t / 0.17);
      }

      let roofY = beltY + 0.03;
      if (t >= 0.17 && t <= 0.64) {
        const cT = (t - 0.17) / (0.64 - 0.17);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.43 * Math.pow(arch, 0.45);
      }

      const hoodCrown = t > 0.65 ? 0.044 * Math.sin(((t - 0.65) / 0.35) * Math.PI) : 0.024;
      const cabinW = halfW * 0.76;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  valkyrie: {
    length: 4.58,
    width: 2.04,
    wheelbase: 2.74,
    frontZ: 1.38,
    rearZ: -1.36,
    wheelRadius: 0.345,
    wheelWidth: 0.31,
    trackFront: 0.85,
    trackRear: 0.88,
    tRearDeck: 0.09,
    tWindowRear: 0.28,
    tRoofRear: 0.37,
    tRoofFront: 0.59,
    tCowl: 0.74,
    groundClearance: 0.09,
    frontCurvature: 0.26,
    rearCurvature: 0.22,
    scallopDepth: 0.088,
    spokeStyle: 'turbine',
    profile: (t: number) => {
      const noseTaper = 1 - 0.22 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.17 * Math.pow(1 - smoothstep(0.0, 0.16, t), 1.45);
      const haunchRear = 0.115 * bell(t, 0.20, 0.12);
      const haunchFront = 0.085 * bell(t, 0.80, 0.11);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.09 +
        0.09 * Math.pow(1 - smoothstep(0.0, 0.12, t), 1.8) +
        0.05 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.825;
      if (t > 0.74) {
        const hoodT = (t - 0.74) / 0.26;
        const gentleDrop = 0.015 * smoothstep(0.0, 0.45, hoodT);
        const noseDrop = 0.28 * Math.pow(smoothstep(0.45, 1.0, hoodT), 1.45);
        beltY = 0.825 + 0.025 * bell(t, 0.80, 0.08) - gentleDrop - noseDrop;
      } else {
        beltY = 0.825 + 0.05 * bell(t, 0.21, 0.14);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.09 && t <= 0.74) {
        const cT = (t - 0.09) / (0.74 - 0.09);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.36 * Math.pow(arch, 0.56);
      }

      const hoodCrown = t > 0.75 ? -0.02 * Math.sin(((t - 0.75) / 0.25) * Math.PI) : 0.025;
      const cabinW = halfW * 0.62;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  f40evo: {
    length: 4.44,
    width: 2.02,
    wheelbase: 2.45,
    frontZ: 1.25,
    rearZ: -1.20,
    wheelRadius: 0.335,
    wheelWidth: 0.30,
    trackFront: 0.84,
    trackRear: 0.87,
    tRearDeck: 0.11,
    tWindowRear: 0.28,
    tRoofRear: 0.36,
    tRoofFront: 0.56,
    tCowl: 0.71,
    groundClearance: 0.098,
    frontCurvature: 0.18,
    rearCurvature: 0.11,
    scallopDepth: 0.056,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.15 * Math.pow(smoothstep(0.85, 1.0, t), 1.4);
      const tailTaper = 1 - 0.07 * Math.pow(1 - smoothstep(0.0, 0.12, t), 1.4);
      const haunchRear = 0.085 * bell(t, 0.22, 0.13);
      const haunchFront = 0.06 * bell(t, 0.78, 0.12);
      const halfW = (0.92 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.098 +
        0.065 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.038 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.815;
      if (t > 0.71) {
        const hoodT = (t - 0.71) / 0.29;
        const gentleDrop = 0.028 * smoothstep(0.0, 0.50, hoodT);
        const noseDrop = 0.26 * Math.pow(smoothstep(0.46, 1.0, hoodT), 1.35);
        beltY = 0.815 - gentleDrop - noseDrop;
      } else {
        beltY = 0.815 + 0.03 * bell(t, 0.22, 0.16);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.11 && t <= 0.71) {
        const cT = (t - 0.11) / (0.71 - 0.11);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.375 * Math.pow(arch, 0.48);
      }

      const hoodCrown = t > 0.72 ? 0.025 * Math.sin(((t - 0.72) / 0.28) * Math.PI) : 0.02;
      const cabinW = halfW * 0.73;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  corvette8: {
    length: 4.64,
    width: 2.00,
    wheelbase: 2.72,
    frontZ: 1.37,
    rearZ: -1.35,
    wheelRadius: 0.34,
    wheelWidth: 0.305,
    trackFront: 0.835,
    trackRear: 0.87,
    tRearDeck: 0.12,
    tWindowRear: 0.29,
    tRoofRear: 0.36,
    tRoofFront: 0.56,
    tCowl: 0.70,
    groundClearance: 0.10,
    frontCurvature: 0.23,
    rearCurvature: 0.14,
    scallopDepth: 0.064,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.20 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.10 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.092 * bell(t, 0.21, 0.13);
      const haunchFront = 0.068 * bell(t, 0.79, 0.12);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.10 +
        0.072 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.04 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.825;
      if (t > 0.70) {
        const hoodT = (t - 0.70) / 0.30;
        const gentleDrop = 0.03 * smoothstep(0.0, 0.50, hoodT);
        const noseDrop = 0.26 * Math.pow(smoothstep(0.48, 1.0, hoodT), 1.35);
        beltY = 0.825 - gentleDrop - noseDrop;
      } else {
        beltY = 0.825 + 0.042 * bell(t, 0.21, 0.15);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.12 && t <= 0.70) {
        const cT = (t - 0.12) / (0.70 - 0.12);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.395 * Math.pow(arch, 0.50);
      }

      const hoodCrown = t > 0.71 ? 0.036 * Math.sin(((t - 0.71) / 0.29) * Math.PI) : 0.022;
      const cabinW = halfW * 0.73;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  viperacr: {
    length: 4.56,
    width: 2.00,
    wheelbase: 2.51,
    frontZ: 1.32,
    rearZ: -1.19,
    wheelRadius: 0.34,
    wheelWidth: 0.31,
    trackFront: 0.835,
    trackRear: 0.865,
    tRearDeck: 0.04,
    tWindowRear: 0.16,
    tRoofRear: 0.22,
    tRoofFront: 0.35,
    tCowl: 0.45,
    groundClearance: 0.098,
    frontCurvature: 0.21,
    rearCurvature: 0.16,
    scallopDepth: 0.052,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.16 * Math.pow(smoothstep(0.85, 1.0, t), 1.45);
      const tailTaper = 1 - 0.13 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.11 * bell(t, 0.23, 0.13);
      const haunchFront = 0.075 * bell(t, 0.79, 0.12);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.098 +
        0.07 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.04 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.83;
      if (t > 0.45) {
        const hoodT = (t - 0.45) / 0.55;
        const gentleDrop = 0.032 * smoothstep(0.0, 0.68, hoodT);
        const noseDrop = 0.24 * Math.pow(smoothstep(0.68, 1.0, hoodT), 1.42);
        beltY = 0.83 - gentleDrop - noseDrop;
      } else {
        beltY = 0.83 + 0.045 * bell(t, 0.23, 0.14);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.04 && t <= 0.45) {
        const cT = (t - 0.04) / (0.45 - 0.04);
        const arch = Math.sin(Math.pow(cT, 0.84) * Math.PI);
        roofY = beltY + 0.40 * Math.pow(arch, 0.52);
      }

      const hoodCrown =
        t > 0.46 ? 0.062 * Math.sin(smoothstep(0.46, 0.98, t) * Math.PI) : 0.024;
      const cabinW = halfW * 0.72;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  m4gt: {
    length: 4.74,
    width: 1.96,
    wheelbase: 2.84,
    frontZ: 1.43,
    rearZ: -1.41,
    wheelRadius: 0.345,
    wheelWidth: 0.29,
    trackFront: 0.83,
    trackRear: 0.85,
    tRearDeck: 0.15,
    tWindowRear: 0.24,
    tRoofRear: 0.31,
    tRoofFront: 0.50,
    tCowl: 0.62,
    groundClearance: 0.108,
    frontCurvature: 0.16,
    rearCurvature: 0.13,
    scallopDepth: 0.038,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.13 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.10 * Math.pow(1 - smoothstep(0.0, 0.14, t), 1.4);
      const haunchRear = 0.08 * bell(t, 0.21, 0.12);
      const haunchFront = 0.065 * bell(t, 0.80, 0.11);
      const halfW = (0.90 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.108 +
        0.05 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.035 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.875;
      if (t > 0.62) {
        const hoodT = (t - 0.62) / 0.38;
        const gentleDrop = 0.042 * smoothstep(0.0, 0.62, hoodT);
        const noseDrop = 0.195 * Math.pow(smoothstep(0.60, 1.0, hoodT), 1.38);
        beltY = 0.875 - gentleDrop - noseDrop;
      } else {
        beltY = 0.875 + 0.025 * bell(t, 0.22, 0.14);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.15 && t <= 0.62) {
        const cT = (t - 0.15) / (0.62 - 0.15);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.43 * Math.pow(arch, 0.46);
      }

      const hoodCrown = t > 0.63 ? 0.05 * Math.sin(((t - 0.63) / 0.37) * Math.PI) : 0.026;
      const cabinW = halfW * 0.76;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  supra98: {
    length: 4.52,
    width: 1.94,
    wheelbase: 2.55,
    frontZ: 1.32,
    rearZ: -1.23,
    wheelRadius: 0.335,
    wheelWidth: 0.285,
    trackFront: 0.825,
    trackRear: 0.845,
    tRearDeck: 0.08,
    tWindowRear: 0.19,
    tRoofRear: 0.26,
    tRoofFront: 0.45,
    tCowl: 0.60,
    groundClearance: 0.095,
    frontCurvature: 0.19,
    rearCurvature: 0.16,
    scallopDepth: 0.042,
    spokeStyle: 'deep-dish-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.15 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.12 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.45);
      const haunchRear = 0.09 * bell(t, 0.22, 0.13);
      const haunchFront = 0.065 * bell(t, 0.79, 0.12);
      const halfW = (0.89 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.055 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.036 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.825;
      if (t > 0.60) {
        const hoodT = (t - 0.60) / 0.40;
        const gentleDrop = 0.038 * smoothstep(0.0, 0.60, hoodT);
        const noseDrop = 0.22 * Math.pow(smoothstep(0.58, 1.0, hoodT), 1.4);
        beltY = 0.825 - gentleDrop - noseDrop;
      } else {
        beltY = 0.825 + 0.035 * bell(t, 0.22, 0.15);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.08 && t <= 0.60) {
        const cT = (t - 0.08) / (0.60 - 0.08);
        const arch = Math.sin(Math.pow(cT, 0.88) * Math.PI);
        roofY = beltY + 0.42 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.61 ? 0.044 * Math.sin(((t - 0.61) / 0.39) * Math.PI) : 0.024;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  nsx92: {
    length: 4.44,
    width: 1.88,
    wheelbase: 2.53,
    frontZ: 1.28,
    rearZ: -1.25,
    wheelRadius: 0.32,
    wheelWidth: 0.275,
    trackFront: 0.805,
    trackRear: 0.825,
    tRearDeck: 0.14,
    tWindowRear: 0.29,
    tRoofRear: 0.36,
    tRoofFront: 0.55,
    tCowl: 0.70,
    groundClearance: 0.095,
    frontCurvature: 0.17,
    rearCurvature: 0.11,
    scallopDepth: 0.055,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.15 * Math.pow(smoothstep(0.84, 1.0, t), 1.4);
      const tailTaper = 1 - 0.08 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.07 * bell(t, 0.22, 0.13);
      const haunchFront = 0.055 * bell(t, 0.78, 0.12);
      const halfW = (0.875 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.055 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.036 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.785;
      if (t > 0.70) {
        const hoodT = (t - 0.70) / 0.30;
        const gentleDrop = 0.03 * smoothstep(0.0, 0.52, hoodT);
        const noseDrop = 0.23 * Math.pow(smoothstep(0.50, 1.0, hoodT), 1.38);
        beltY = 0.785 - gentleDrop - noseDrop;
      } else {
        beltY = 0.785 + 0.025 * bell(t, 0.22, 0.16);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.14 && t <= 0.70) {
        const cT = (t - 0.14) / (0.70 - 0.14);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.375 * Math.pow(arch, 0.50);
      }

      const hoodCrown = t > 0.71 ? 0.03 * Math.sin(((t - 0.71) / 0.29) * Math.PI) : 0.02;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  rx7fd: {
    length: 4.36,
    width: 1.88,
    wheelbase: 2.43,
    frontZ: 1.24,
    rearZ: -1.19,
    wheelRadius: 0.32,
    wheelWidth: 0.275,
    trackFront: 0.805,
    trackRear: 0.82,
    tRearDeck: 0.06,
    tWindowRear: 0.18,
    tRoofRear: 0.25,
    tRoofFront: 0.42,
    tCowl: 0.56,
    groundClearance: 0.092,
    frontCurvature: 0.20,
    rearCurvature: 0.16,
    scallopDepth: 0.044,
    spokeStyle: 'deep-dish-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.17 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.13 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.45);
      const haunchRear = 0.092 * bell(t, 0.23, 0.13);
      const haunchFront = 0.072 * bell(t, 0.78, 0.12);
      const halfW = (0.86 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.092 +
        0.055 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.038 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.795;
      if (t > 0.56) {
        const hoodT = (t - 0.56) / 0.44;
        const gentleDrop = 0.035 * smoothstep(0.0, 0.58, hoodT);
        const noseDrop = 0.22 * Math.pow(smoothstep(0.56, 1.0, hoodT), 1.4);
        beltY = 0.795 - gentleDrop - noseDrop;
      } else {
        beltY = 0.795 + 0.035 * bell(t, 0.23, 0.15);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.06 && t <= 0.56) {
        const cT = (t - 0.06) / (0.56 - 0.06);
        const arch = Math.sin(Math.pow(cT, 0.88) * Math.PI);
        roofY = beltY + 0.395 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.57 ? 0.038 * Math.sin(((t - 0.57) / 0.43) * Math.PI) : 0.022;
      const cabinW = halfW * 0.73;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  aventador: {
    length: 4.78,
    width: 2.08,
    wheelbase: 2.70,
    frontZ: 1.37,
    rearZ: -1.33,
    wheelRadius: 0.345,
    wheelWidth: 0.315,
    trackFront: 0.85,
    trackRear: 0.89,
    tRearDeck: 0.10,
    tWindowRear: 0.29,
    tRoofRear: 0.37,
    tRoofFront: 0.57,
    tCowl: 0.72,
    groundClearance: 0.095,
    frontCurvature: 0.24,
    rearCurvature: 0.14,
    scallopDepth: 0.070,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.21 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.09 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.105 * bell(t, 0.21, 0.13);
      const haunchFront = 0.072 * bell(t, 0.79, 0.12);
      const halfW = (0.945 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.075 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.044 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.83;
      if (t > 0.72) {
        const hoodT = (t - 0.72) / 0.28;
        const gentleDrop = 0.022 * smoothstep(0.0, 0.45, hoodT);
        const noseDrop = 0.295 * Math.pow(smoothstep(0.42, 1.0, hoodT), 1.38);
        beltY = 0.83 - gentleDrop - noseDrop;
      } else {
        beltY = 0.83 + 0.045 * bell(t, 0.22, 0.16);
      }

      let roofY = beltY + 0.02;
      if (t >= 0.10 && t <= 0.72) {
        const cT = (t - 0.10) / (0.72 - 0.10);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.365 * Math.pow(arch, 0.48);
      }

      const hoodCrown = t > 0.73 ? 0.03 * Math.sin(((t - 0.73) / 0.27) * Math.PI) : 0.02;
      const cabinW = halfW * 0.73;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  koenig: {
    length: 4.64,
    width: 2.04,
    wheelbase: 2.70,
    frontZ: 1.36,
    rearZ: -1.34,
    wheelRadius: 0.345,
    wheelWidth: 0.31,
    trackFront: 0.845,
    trackRear: 0.88,
    tRearDeck: 0.08,
    tWindowRear: 0.27,
    tRoofRear: 0.36,
    tRoofFront: 0.58,
    tCowl: 0.72,
    groundClearance: 0.095,
    frontCurvature: 0.25,
    rearCurvature: 0.20,
    scallopDepth: 0.072,
    spokeStyle: 'turbine',
    profile: (t: number) => {
      const noseTaper = 1 - 0.20 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.15 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.45);
      const haunchRear = 0.10 * bell(t, 0.21, 0.13);
      const haunchFront = 0.075 * bell(t, 0.80, 0.12);
      const halfW = (0.92 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.08 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.045 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.825;
      if (t > 0.72) {
        const hoodT = (t - 0.72) / 0.28;
        const gentleDrop = 0.024 * smoothstep(0.0, 0.48, hoodT);
        const noseDrop = 0.27 * Math.pow(smoothstep(0.46, 1.0, hoodT), 1.4);
        beltY = 0.825 - gentleDrop - noseDrop;
      } else {
        beltY = 0.825 + 0.048 * bell(t, 0.21, 0.15);
      }

      let roofY = beltY + 0.024;
      if (t >= 0.08 && t <= 0.72) {
        const cT = (t - 0.08) / (0.72 - 0.08);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.395 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.73 ? 0.036 * Math.sin(((t - 0.73) / 0.27) * Math.PI) : 0.022;
      const cabinW = halfW * 0.68;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  pagani: {
    length: 4.58,
    width: 2.02,
    wheelbase: 2.67,
    frontZ: 1.34,
    rearZ: -1.33,
    wheelRadius: 0.34,
    wheelWidth: 0.305,
    trackFront: 0.84,
    trackRear: 0.875,
    tRearDeck: 0.09,
    tWindowRear: 0.28,
    tRoofRear: 0.36,
    tRoofFront: 0.56,
    tCowl: 0.71,
    groundClearance: 0.095,
    frontCurvature: 0.24,
    rearCurvature: 0.19,
    scallopDepth: 0.068,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.19 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.14 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.45);
      const haunchRear = 0.105 * bell(t, 0.21, 0.13);
      const haunchFront = 0.072 * bell(t, 0.79, 0.12);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.078 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.044 * Math.pow(smoothstep(0.90, 1.0, t), 1.8);

      let beltY = 0.815;
      if (t > 0.71) {
        const hoodT = (t - 0.71) / 0.29;
        const gentleDrop = 0.025 * smoothstep(0.0, 0.48, hoodT);
        const noseDrop = 0.26 * Math.pow(smoothstep(0.46, 1.0, hoodT), 1.4);
        beltY = 0.815 - gentleDrop - noseDrop;
      } else {
        beltY = 0.815 + 0.045 * bell(t, 0.21, 0.15);
      }

      let roofY = beltY + 0.024;
      if (t >= 0.09 && t <= 0.71) {
        const cT = (t - 0.09) / (0.71 - 0.09);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.385 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.72 ? 0.02 * Math.sin(((t - 0.72) / 0.28) * Math.PI) : 0.024;
      const cabinW = halfW * 0.67;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  ferrari812: {
    length: 4.66,
    width: 1.98,
    wheelbase: 2.72,
    frontZ: 1.38,
    rearZ: -1.34,
    wheelRadius: 0.34,
    wheelWidth: 0.295,
    trackFront: 0.83,
    trackRear: 0.86,
    tRearDeck: 0.04,
    tWindowRear: 0.18,
    tRoofRear: 0.24,
    tRoofFront: 0.37,
    tCowl: 0.48,
    groundClearance: 0.102,
    frontCurvature: 0.21,
    rearCurvature: 0.16,
    scallopDepth: 0.052,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.16 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.12 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.10 * bell(t, 0.21, 0.13);
      const haunchFront = 0.072 * bell(t, 0.80, 0.12);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.102 +
        0.07 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.042 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.835;
      if (t > 0.48) {
        const hoodT = (t - 0.48) / 0.52;
        const gentleDrop = 0.032 * smoothstep(0.0, 0.68, hoodT);
        const noseDrop = 0.23 * Math.pow(smoothstep(0.68, 1.0, hoodT), 1.4);
        beltY = 0.835 - gentleDrop - noseDrop;
      } else {
        beltY = 0.835 + 0.05 * bell(t, 0.21, 0.14);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.04 && t <= 0.48) {
        const cT = (t - 0.04) / (0.48 - 0.04);
        const arch = Math.sin(Math.pow(cT, 0.84) * Math.PI);
        roofY = beltY + 0.415 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.49 ? 0.052 * Math.sin(smoothstep(0.49, 0.98, t) * Math.PI) : 0.024;
      const cabinW = halfW * 0.72;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  audir8: {
    length: 4.46,
    width: 1.96,
    wheelbase: 2.65,
    frontZ: 1.33,
    rearZ: -1.32,
    wheelRadius: 0.335,
    wheelWidth: 0.295,
    trackFront: 0.825,
    trackRear: 0.855,
    tRearDeck: 0.11,
    tWindowRear: 0.27,
    tRoofRear: 0.34,
    tRoofFront: 0.55,
    tCowl: 0.69,
    groundClearance: 0.10,
    frontCurvature: 0.19,
    rearCurvature: 0.13,
    scallopDepth: 0.044,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.15 * Math.pow(smoothstep(0.85, 1.0, t), 1.4);
      const tailTaper = 1 - 0.10 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.08 * bell(t, 0.21, 0.13);
      const haunchFront = 0.06 * bell(t, 0.79, 0.12);
      const halfW = (0.90 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.10 +
        0.062 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.036 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.82;
      if (t > 0.69) {
        const hoodT = (t - 0.69) / 0.31;
        const gentleDrop = 0.032 * smoothstep(0.0, 0.52, hoodT);
        const noseDrop = 0.24 * Math.pow(smoothstep(0.50, 1.0, hoodT), 1.38);
        beltY = 0.82 - gentleDrop - noseDrop;
      } else {
        beltY = 0.82 + 0.032 * bell(t, 0.21, 0.15);
      }

      let roofY = beltY + 0.024;
      if (t >= 0.11 && t <= 0.69) {
        const cT = (t - 0.11) / (0.69 - 0.11);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.40 * Math.pow(arch, 0.50);
      }

      const hoodCrown = t > 0.70 ? 0.034 * Math.sin(((t - 0.70) / 0.30) * Math.PI) : 0.022;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  astonv12: {
    length: 4.52,
    width: 1.96,
    wheelbase: 2.70,
    frontZ: 1.36,
    rearZ: -1.34,
    wheelRadius: 0.34,
    wheelWidth: 0.295,
    trackFront: 0.825,
    trackRear: 0.855,
    tRearDeck: 0.04,
    tWindowRear: 0.18,
    tRoofRear: 0.24,
    tRoofFront: 0.38,
    tCowl: 0.50,
    groundClearance: 0.10,
    frontCurvature: 0.21,
    rearCurvature: 0.17,
    scallopDepth: 0.052,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.16 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.13 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.105 * bell(t, 0.21, 0.13);
      const haunchFront = 0.068 * bell(t, 0.80, 0.12);
      const halfW = (0.90 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.10 +
        0.07 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.04 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.835;
      if (t > 0.50) {
        const hoodT = (t - 0.50) / 0.50;
        const gentleDrop = 0.032 * smoothstep(0.0, 0.66, hoodT);
        const noseDrop = 0.23 * Math.pow(smoothstep(0.66, 1.0, hoodT), 1.4);
        beltY = 0.835 - gentleDrop - noseDrop;
      } else {
        beltY = 0.835 + 0.052 * bell(t, 0.21, 0.14);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.04 && t <= 0.50) {
        const cT = (t - 0.04) / (0.50 - 0.04);
        const arch = Math.sin(Math.pow(cT, 0.84) * Math.PI);
        roofY = beltY + 0.415 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.51 ? 0.045 * Math.sin(smoothstep(0.51, 0.98, t) * Math.PI) : 0.024;
      const cabinW = halfW * 0.72;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  fordgt: {
    length: 4.68,
    width: 2.02,
    wheelbase: 2.71,
    frontZ: 1.36,
    rearZ: -1.35,
    wheelRadius: 0.34,
    wheelWidth: 0.305,
    trackFront: 0.84,
    trackRear: 0.875,
    tRearDeck: 0.08,
    tWindowRear: 0.27,
    tRoofRear: 0.35,
    tRoofFront: 0.57,
    tCowl: 0.71,
    groundClearance: 0.096,
    frontCurvature: 0.22,
    rearCurvature: 0.16,
    scallopDepth: 0.084,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.18 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.13 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.115 * bell(t, 0.20, 0.12);
      const haunchFront = 0.075 * bell(t, 0.79, 0.12);
      const halfW = (0.915 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.096 +
        0.075 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.042 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.815;
      if (t > 0.71) {
        const hoodT = (t - 0.71) / 0.29;
        const gentleDrop = 0.025 * smoothstep(0.0, 0.50, hoodT);
        const noseDrop = 0.255 * Math.pow(smoothstep(0.48, 1.0, hoodT), 1.4);
        beltY = 0.815 - gentleDrop - noseDrop;
      } else {
        beltY = 0.815 + 0.045 * bell(t, 0.21, 0.15);
      }

      let roofY = beltY + 0.022;
      if (t >= 0.08 && t <= 0.71) {
        const cT = (t - 0.08) / (0.71 - 0.08);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.37 * Math.pow(arch, 0.52);
      }

      const hoodCrown = t > 0.72 ? 0.028 * Math.sin(((t - 0.72) / 0.28) * Math.PI) : 0.02;
      const cabinW = halfW * 0.64;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  mustang500: {
    length: 4.78,
    width: 1.98,
    wheelbase: 2.72,
    frontZ: 1.38,
    rearZ: -1.34,
    wheelRadius: 0.345,
    wheelWidth: 0.30,
    trackFront: 0.835,
    trackRear: 0.86,
    tRearDeck: 0.09,
    tWindowRear: 0.20,
    tRoofRear: 0.27,
    tRoofFront: 0.46,
    tCowl: 0.56,
    groundClearance: 0.108,
    frontCurvature: 0.16,
    rearCurvature: 0.13,
    scallopDepth: 0.040,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.13 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.09 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.085 * bell(t, 0.22, 0.12);
      const haunchFront = 0.070 * bell(t, 0.79, 0.11);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.108 +
        0.055 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.035 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.865;
      if (t > 0.56) {
        const hoodT = (t - 0.56) / 0.44;
        const gentleDrop = 0.038 * smoothstep(0.0, 0.64, hoodT);
        const noseDrop = 0.185 * Math.pow(smoothstep(0.62, 1.0, hoodT), 1.38);
        beltY = 0.865 - gentleDrop - noseDrop;
      } else {
        beltY = 0.865 + 0.03 * bell(t, 0.22, 0.14);
      }

      let roofY = beltY + 0.026;
      if (t >= 0.09 && t <= 0.56) {
        const cT = (t - 0.09) / (0.56 - 0.09);
        const arch = Math.sin(Math.pow(cT, 0.88) * Math.PI);
        roofY = beltY + 0.43 * Math.pow(arch, 0.48);
      }

      const hoodCrown = t > 0.57 ? 0.055 * Math.sin(((t - 0.57) / 0.43) * Math.PI) : 0.025;
      const cabinW = halfW * 0.75;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  taycan: {
    length: 4.82,
    width: 1.98,
    wheelbase: 2.90,
    frontZ: 1.45,
    rearZ: -1.45,
    wheelRadius: 0.345,
    wheelWidth: 0.295,
    trackFront: 0.84,
    trackRear: 0.86,
    tRearDeck: 0.08,
    tWindowRear: 0.22,
    tRoofRear: 0.30,
    tRoofFront: 0.52,
    tCowl: 0.65,
    groundClearance: 0.105,
    frontCurvature: 0.21,
    rearCurvature: 0.17,
    scallopDepth: 0.044,
    spokeStyle: 'turbine',
    profile: (t: number) => {
      const noseTaper = 1 - 0.16 * Math.pow(smoothstep(0.84, 1.0, t), 1.45);
      const tailTaper = 1 - 0.12 * Math.pow(1 - smoothstep(0.0, 0.15, t), 1.4);
      const haunchRear = 0.085 * bell(t, 0.21, 0.13);
      const haunchFront = 0.065 * bell(t, 0.80, 0.12);
      const halfW = (0.91 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.105 +
        0.065 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.04 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.845;
      if (t > 0.65) {
        const hoodT = (t - 0.65) / 0.35;
        const gentleDrop = 0.036 * smoothstep(0.0, 0.56, hoodT);
        const noseDrop = 0.23 * Math.pow(smoothstep(0.55, 1.0, hoodT), 1.4);
        beltY = 0.845 - gentleDrop - noseDrop;
      } else {
        beltY = 0.845 + 0.035 * bell(t, 0.22, 0.15);
      }

      let roofY = beltY + 0.024;
      if (t >= 0.08 && t <= 0.65) {
        const cT = (t - 0.08) / (0.65 - 0.08);
        const arch = Math.sin(Math.pow(cT, 0.88) * Math.PI);
        roofY = beltY + 0.425 * Math.pow(arch, 0.50);
      }

      const hoodCrown = t > 0.66 ? 0.03 * Math.sin(((t - 0.66) / 0.34) * Math.PI) : 0.024;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  gtr35: {
    length: 4.68,
    width: 1.96,
    wheelbase: 2.78,
    frontZ: 1.39,
    rearZ: -1.39,
    wheelRadius: 0.345,
    wheelWidth: 0.295,
    trackFront: 0.83,
    trackRear: 0.85,
    tRearDeck: 0.14,
    tWindowRear: 0.24,
    tRoofRear: 0.32,
    tRoofFront: 0.49,
    tCowl: 0.60,
    groundClearance: 0.105,
    frontCurvature: 0.15,
    rearCurvature: 0.12,
    scallopDepth: 0.036,
    spokeStyle: 'y-split',
    profile: (t: number) => {
      const noseTaper = 1 - 0.13 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.09 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.08 * bell(t, 0.21, 0.12);
      const haunchFront = 0.068 * bell(t, 0.80, 0.11);
      const halfW = (0.905 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.105 +
        0.05 * Math.pow(1 - smoothstep(0.0, 0.11, t), 1.8) +
        0.034 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.86;
      if (t > 0.60) {
        const hoodT = (t - 0.60) / 0.40;
        const gentleDrop = 0.038 * smoothstep(0.0, 0.62, hoodT);
        const noseDrop = 0.21 * Math.pow(smoothstep(0.60, 1.0, hoodT), 1.38);
        beltY = 0.86 - gentleDrop - noseDrop;
      } else {
        beltY = 0.86 + 0.025 * bell(t, 0.22, 0.14);
      }

      let roofY = beltY + 0.028;
      if (t >= 0.14 && t <= 0.60) {
        const cT = (t - 0.14) / (0.60 - 0.14);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.44 * Math.pow(arch, 0.46);
      }

      const hoodCrown = t > 0.61 ? 0.048 * Math.sin(((t - 0.61) / 0.39) * Math.PI) : 0.024;
      const cabinW = halfW * 0.75;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  silvia15: {
    length: 4.44,
    width: 1.88,
    wheelbase: 2.52,
    frontZ: 1.27,
    rearZ: -1.25,
    wheelRadius: 0.325,
    wheelWidth: 0.27,
    trackFront: 0.805,
    trackRear: 0.82,
    tRearDeck: 0.12,
    tWindowRear: 0.22,
    tRoofRear: 0.29,
    tRoofFront: 0.47,
    tCowl: 0.60,
    groundClearance: 0.095,
    frontCurvature: 0.17,
    rearCurvature: 0.14,
    scallopDepth: 0.036,
    spokeStyle: 'deep-dish-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.14 * Math.pow(smoothstep(0.85, 1.0, t), 1.4);
      const tailTaper = 1 - 0.10 * Math.pow(1 - smoothstep(0.0, 0.14, t), 1.4);
      const haunchRear = 0.072 * bell(t, 0.22, 0.12);
      const haunchFront = 0.058 * bell(t, 0.79, 0.11);
      const halfW = (0.875 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.095 +
        0.048 * Math.pow(1 - smoothstep(0.0, 0.10, t), 1.8) +
        0.034 * Math.pow(smoothstep(0.91, 1.0, t), 1.8);

      let beltY = 0.805;
      if (t > 0.60) {
        const hoodT = (t - 0.60) / 0.40;
        const gentleDrop = 0.032 * smoothstep(0.0, 0.60, hoodT);
        const noseDrop = 0.215 * Math.pow(smoothstep(0.58, 1.0, hoodT), 1.38);
        beltY = 0.805 - gentleDrop - noseDrop;
      } else {
        beltY = 0.805 + 0.024 * bell(t, 0.22, 0.14);
      }

      let roofY = beltY + 0.025;
      if (t >= 0.12 && t <= 0.60) {
        const cT = (t - 0.12) / (0.60 - 0.12);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.41 * Math.pow(arch, 0.50);
      }

      const hoodCrown = t > 0.61 ? 0.036 * Math.sin(((t - 0.61) / 0.39) * Math.PI) : 0.022;
      const cabinW = halfW * 0.74;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
  evo9: {
    length: 4.50,
    width: 1.90,
    wheelbase: 2.62,
    frontZ: 1.32,
    rearZ: -1.30,
    wheelRadius: 0.33,
    wheelWidth: 0.275,
    trackFront: 0.815,
    trackRear: 0.83,
    tRearDeck: 0.16,
    tWindowRear: 0.25,
    tRoofRear: 0.33,
    tRoofFront: 0.50,
    tCowl: 0.63,
    groundClearance: 0.11,
    frontCurvature: 0.13,
    rearCurvature: 0.10,
    scallopDepth: 0.030,
    spokeStyle: 'concave-5',
    profile: (t: number) => {
      const noseTaper = 1 - 0.12 * Math.pow(smoothstep(0.86, 1.0, t), 1.4);
      const tailTaper = 1 - 0.08 * Math.pow(1 - smoothstep(0.0, 0.13, t), 1.4);
      const haunchRear = 0.068 * bell(t, 0.21, 0.12);
      const haunchFront = 0.058 * bell(t, 0.79, 0.11);
      const halfW = (0.885 + haunchRear + haunchFront) * noseTaper * tailTaper;

      const bottomY =
        0.11 +
        0.045 * Math.pow(1 - smoothstep(0.0, 0.10, t), 1.8) +
        0.032 * Math.pow(smoothstep(0.92, 1.0, t), 1.8);

      let beltY = 0.84;
      if (t > 0.63) {
        const hoodT = (t - 0.63) / 0.37;
        const gentleDrop = 0.034 * smoothstep(0.0, 0.60, hoodT);
        const noseDrop = 0.20 * Math.pow(smoothstep(0.58, 1.0, hoodT), 1.35);
        beltY = 0.84 - gentleDrop - noseDrop;
      } else {
        beltY = 0.84 + 0.02 * bell(t, 0.22, 0.13);
      }

      let roofY = beltY + 0.03;
      if (t >= 0.16 && t <= 0.63) {
        const cT = (t - 0.16) / (0.63 - 0.16);
        const arch = Math.sin(cT * Math.PI);
        roofY = beltY + 0.445 * Math.pow(arch, 0.44);
      }

      const hoodCrown = t > 0.64 ? 0.042 * Math.sin(((t - 0.64) / 0.36) * Math.PI) : 0.024;
      const cabinW = halfW * 0.77;
      return { halfW, bottomY, beltY, roofY, cabinW, hoodCrown };
    },
  },
};

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw * 0.45, hh * 0.45);
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function evalCabinFrame(spec: CarSpec, t: number) {
  const p = spec.profile(t);
  const { tRearDeck, tRoofRear, tRoofFront, tCowl } = spec;

  let archFactor = 1.0;
  if (t < tRoofRear) {
    archFactor = Math.max(0, (t - tRearDeck) / (tRoofRear - tRearDeck));
    archFactor = Math.pow(archFactor, 0.74);
  } else if (t > tRoofFront) {
    archFactor = Math.max(0, (tCowl - t) / (tCowl - tRoofFront));
    archFactor = Math.pow(archFactor, 0.74);
  }

  const baseRoofY = p.beltY + 0.015;
  const targetRoofY = Math.max(baseRoofY, p.roofY);
  const railY = baseRoofY + archFactor * (targetRoofY - baseRoofY - 0.035);
  const centerY = baseRoofY + archFactor * (targetRoofY - baseRoofY + 0.028);
  const railX = p.halfW * 0.87 + archFactor * (p.cabinW * 0.74 - p.halfW * 0.87);

  return { railX, railY, centerY, beltX: p.halfW * 0.87, beltY: p.beltY };
}

/**
 * Builds an automotive-grade 22-point cross-section lower body hull with:
 * - Accurate circular wheel-arch cutouts with smooth rocker fillets
 * - Sculpted side door scallops & integrated fender haunch lips
 * - Smoothly rounded bumper corners (starting only ahead/behind wheel arches)
 * - Undistorted arc-length UVs so carbon weave & metallic paints stay crisp on flanks
 * - Recessed open cockpit tub for genuine interior depth through glass
 */
function buildLowerBodyHull(spec: CarSpec): THREE.BufferGeometry {
  const zSlices = 104;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfLen = spec.length / 2;
  const maxHalfW = spec.width / 2;
  const ptsPerRing = 22;

  const archR = spec.wheelRadius + 0.050;
  const archProfile = (dist: number, baseBottomY: number) => {
    const maxD = archR * 1.14;
    if (dist >= maxD) return { y: 0, flare: 0 };
    if (dist <= archR * 0.86) {
      const n = dist / archR;
      const h = Math.sqrt(Math.max(0, 1 - n * n));
      return {
        y: spec.wheelRadius + h * archR,
        flare: 0.022 * h,
      };
    }
    const u = (dist - archR * 0.86) / (maxD - archR * 0.86);
    const yAtJoin = spec.wheelRadius + Math.sqrt(1 - 0.86 * 0.86) * archR;
    return {
      y: baseBottomY + (yAtJoin - baseBottomY) * (1 - smoothstep(0, 1, u)),
      flare: 0,
    };
  };

  for (let i = 0; i <= zSlices; i++) {
    const t = i / zSlices;
    const zBase = -halfLen + t * spec.length;
    const rawProf = spec.profile(t);

    // Gentle bumper corner round-off only at extreme tips (ahead of front wheel / behind rear wheel)
    const nosePinch = 1 - 0.16 * Math.pow(smoothstep(0.95, 1.0, t), 1.6);
    const tailPinch = 1 - 0.14 * Math.pow(1 - smoothstep(0.0, 0.05, t), 1.6);
    const halfW = rawProf.halfW * nosePinch * tailPinch;
    const { bottomY, beltY, hoodCrown } = rawProf;

    const archF = archProfile(Math.abs(zBase - spec.frontZ), bottomY);
    const archRInfo = archProfile(Math.abs(zBase - spec.rearZ), bottomY);
    const archCutY = Math.max(archF.y, archRInfo.y);
    const archLipFlare = Math.max(archF.flare, archRInfo.flare * 1.12);

    // Sculpted side door undercut scallop between front and rear arches
    const doorRegion =
      smoothstep(0.27, 0.40, t) * (1 - smoothstep(0.58, 0.71, t));
    const scallop = spec.scallopDepth * doorRegion;

    const outerBottomY = Math.min(beltY - 0.06, Math.max(bottomY, archCutY));
    const lowerFlankY = outerBottomY + (beltY - outerBottomY) * 0.30;
    const midFlankY = outerBottomY + (beltY - outerBottomY) * 0.56;
    const shoulderY = outerBottomY + (beltY - outerBottomY) * 0.84;

    const wBot = halfW * 0.90;
    const wLower = halfW * 0.985 + archLipFlare - scallop * 0.45;
    const wMid = halfW * 1.008 + archLipFlare - scallop;
    const wShoulder = halfW * 0.97 + archLipFlare * 0.55;
    const wBelt = halfW * 0.875;

    // Wrap-around bumper curvature strictly outside the wheelbases
    const frontFactor = smoothstep(0.90, 1.0, t);
    const rearFactor = 1 - smoothstep(0.0, 0.10, t);

    const noseRoll = Math.pow(smoothstep(0.945, 1.0, t), 1.6);
    const tailRoll = Math.pow(1 - smoothstep(0.0, 0.055, t), 1.6);

    const inCockpit = t > spec.tRearDeck + 0.035 && t < spec.tCowl - 0.015;
    const hoodRidge =
      !inCockpit && t > spec.tCowl + 0.04 && t < 0.93
        ? 0.014 * Math.sin(((t - spec.tCowl) / (0.93 - spec.tCowl)) * Math.PI)
        : 0;
    const topInnerY = inCockpit
      ? bottomY + 0.14
      : beltY + hoodCrown * 0.72 - noseRoll * 0.055 - tailRoll * 0.04;
    const topCenterY = inCockpit
      ? bottomY + 0.14
      : beltY + hoodCrown - noseRoll * 0.05 - tailRoll * 0.035;
    const innerRimX = halfW * 0.78;

    const section: Array<[number, number]> = [
      [0, bottomY],
      [-halfW * 0.45, bottomY],
      [-wBot, outerBottomY],
      [-wLower, lowerFlankY],
      [-wMid, midFlankY],
      [-wShoulder, shoulderY],
      [-wBelt, beltY - noseRoll * 0.045 - tailRoll * 0.03],
      [-innerRimX, topInnerY],
      [-halfW * 0.42, (topInnerY + topCenterY) * 0.52 + hoodRidge],
      [-halfW * 0.18, topCenterY - 0.004 + hoodRidge * 0.8],
      [0, topCenterY],
      [halfW * 0.18, topCenterY - 0.004 + hoodRidge * 0.8],
      [halfW * 0.42, (topInnerY + topCenterY) * 0.52 + hoodRidge],
      [innerRimX, topInnerY],
      [wBelt, beltY - noseRoll * 0.045 - tailRoll * 0.03],
      [wShoulder, shoulderY],
      [wMid, midFlankY],
      [wLower, lowerFlankY],
      [wBot, outerBottomY],
      [halfW * 0.45, bottomY],
      [halfW * 0.22, bottomY],
      [0, bottomY],
    ];

    for (let j = 0; j < ptsPerRing; j++) {
      const [px, py] = section[j];
      const xFrac = Math.min(1, Math.abs(px) / Math.max(0.1, halfW));
      const zWrap =
        -frontFactor * spec.frontCurvature * Math.pow(xFrac, 1.8) +
        rearFactor * spec.rearCurvature * Math.pow(xFrac, 1.8);
      const pz = zBase + zWrap;
      positions.push(px, py, pz);

      // Arc-balanced automotive UVs (uniform u/m across both hood & vertical doors)
      let u = 0.5;
      if (j >= 7 && j <= 13) {
        u = 0.5 + (px / Math.max(0.2, halfW)) * 0.16;
      } else if (j >= 2 && j < 7) {
        u = 0.13 + ((j - 2) / 5) * (0.34 - 0.13);
      } else if (j > 13 && j <= 18) {
        u = 0.66 + ((j - 13) / 5) * (0.87 - 0.66);
      } else if (j < 2) {
        u = 0.04 + (j / 2) * (0.13 - 0.04);
      } else {
        u = 0.87 + ((j - 18) / 3) * (0.96 - 0.87);
      }
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < zSlices; i++) {
    for (let j = 0; j < ptsPerRing; j++) {
      const nextJ = (j + 1) % ptsPerRing;
      const a = i * ptsPerRing + j;
      const b = (i + 1) * ptsPerRing + j;
      const c = (i + 1) * ptsPerRing + nextJ;
      const d = i * ptsPerRing + nextJ;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Rounded Rear End Dome Cap (-Z)
  const rearCenterIdx = positions.length / 3;
  const rearProf = spec.profile(0);
  positions.push(0, (rearProf.bottomY + rearProf.beltY) * 0.50, -halfLen - 0.025);
  uvs.push(0.5, 0);
  for (let j = 0; j < ptsPerRing; j++) {
    const nextJ = (j + 1) % ptsPerRing;
    indices.push(rearCenterIdx, j, nextJ);
  }

  // Rounded Front End Dome Cap (+Z)
  const frontCenterIdx = positions.length / 3;
  const frontProf = spec.profile(1);
  positions.push(0, (frontProf.bottomY + frontProf.beltY) * 0.48, halfLen + 0.028);
  uvs.push(0.5, 1);
  const lastRingOffset = zSlices * ptsPerRing;
  for (let j = 0; j < ptsPerRing; j++) {
    const nextJ = (j + 1) % ptsPerRing;
    indices.push(frontCenterIdx, lastRingOffset + nextJ, lastRingOffset + j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeTangents();
  return geom;
}

/**
 * Builds sculpted fender arch liners tucked inside the body fenders and optional proud widebody flares
 */
function buildSculptedWheelArches(
  spec: CarSpec,
  addBoltFlares: boolean,
  bodyMat: THREE.Material,
  linerMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const r = spec.wheelRadius + 0.044;
  const w = spec.wheelWidth + 0.01;

  // Inner arch tub liner tucked inside fender opening
  const linerGeo = new THREE.CylinderGeometry(r, r, w, 28, 1, true, 0, Math.PI);
  linerGeo.rotateZ(Math.PI / 2);
  disposables.push(linerGeo);

  // Subtle curved fender flare lip trim around wheel opening (for widebody builds)
  const flareShape = new THREE.Shape();
  const outerR = r + 0.044;
  flareShape.absarc(0, 0, outerR, -0.05, Math.PI + 0.05, false);
  flareShape.absarc(0, 0, r + 0.004, Math.PI + 0.05, -0.05, true);
  flareShape.closePath();

  const flareGeo = new THREE.ExtrudeGeometry(flareShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 24,
  });
  flareGeo.rotateY(Math.PI / 2);
  flareGeo.translate(-0.02, 0, 0);
  disposables.push(flareGeo);

  const positions = [
    { x: -spec.trackFront + 0.02, z: spec.frontZ, sign: -1, t: (spec.frontZ + spec.length / 2) / spec.length },
    { x: spec.trackFront - 0.02, z: spec.frontZ, sign: 1, t: (spec.frontZ + spec.length / 2) / spec.length },
    { x: -spec.trackRear + 0.02, z: spec.rearZ, sign: -1, t: (spec.rearZ + spec.length / 2) / spec.length },
    { x: spec.trackRear - 0.02, z: spec.rearZ, sign: 1, t: (spec.rearZ + spec.length / 2) / spec.length },
  ];

  for (const pos of positions) {
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.position.set(pos.x, spec.wheelRadius, pos.z);
    group.add(liner);

    const backGeo = new THREE.CircleGeometry(r * 0.96, 22, 0, Math.PI);
    backGeo.rotateY(pos.sign < 0 ? Math.PI / 2 : -Math.PI / 2);
    disposables.push(backGeo);
    const back = new THREE.Mesh(backGeo, linerMat);
    back.position.set(pos.x - pos.sign * (w * 0.48), spec.wheelRadius, pos.z);
    group.add(back);

    if (addBoltFlares) {
      const p = spec.profile(pos.t);
      const flare = new THREE.Mesh(flareGeo, bodyMat);
      flare.position.set(
        pos.sign * (p.halfW * 0.985),
        spec.wheelRadius - 0.008,
        pos.z
      );
      flare.castShadow = true;
      group.add(flare);
    }
  }

  return group;
}

/**
 * Builds the solid painted Roof Canopy, A-Pillars, full Fastback C-Pillar Quarter Sails,
 * matte B-Pillars, flush Windshield, Rear Glass, and curved Teardrop Side Windows!
 */
function buildGreenhouseAssembly(
  carId: CarId,
  spec: CarSpec,
  bodyMat: THREE.Material,
  glassMat: THREE.Material,
  trimMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const halfLen = spec.length / 2;
  const { tRearDeck, tWindowRear, tRoofRear, tRoofFront, tCowl } = spec;

  const evalRearGlassEdgeX = (t: number) => {
    const f = evalCabinFrame(spec, t);
    const u = Math.max(0, Math.min(1, (t - tRearDeck) / Math.max(0.01, tRoofRear - tRearDeck)));
    const pillarW = 0.23 - u * 0.145;
    return Math.max(0.28, f.railX - pillarW);
  };

  // 1. Solid Painted Roof Panel
  {
    const slices = 16;
    const cols = 7;
    const roofThick = 0.036;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i <= slices; i++) {
      const t = tRoofRear + (i / slices) * (tRoofFront - tRoofRear);
      const z = -halfLen + t * spec.length;
      const f = evalCabinFrame(spec, t);

      const pts: Array<[number, number]> = [
        [-f.railX, f.railY],
        [-f.railX * 0.55, (f.railY + f.centerY) * 0.52],
        [0, f.centerY],
        [f.railX * 0.55, (f.railY + f.centerY) * 0.52],
        [f.railX, f.railY],
        [f.railX * 0.92, f.railY - roofThick],
        [-f.railX * 0.92, f.railY - roofThick],
      ];
      for (const [px, py] of pts) {
        pos.push(px, py, z);
        uvs.push(0.5 + (px / Math.max(0.2, f.railX)) * 0.16, t);
      }
    }

    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < cols; j++) {
        const nextJ = (j + 1) % cols;
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + nextJ;
        const d = i * cols + nextJ;
        idx.push(a, b, c, a, c, d);
      }
    }

    for (let j = 1; j < 4; j++) {
      idx.push(0, j + 1, j);
      const off = slices * cols;
      idx.push(off, off + j, off + j + 1);
    }

    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roofGeo.setIndex(idx);
    roofGeo.computeVertexNormals();
    roofGeo.computeTangents();
    disposables.push(roofGeo);
    const roofMesh = new THREE.Mesh(roofGeo, bodyMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    group.add(roofMesh);

    // Panoramic dark gloss glass roof center panel on GT-R15 (leaves painted cantrail edges)
    if (carId === 'gtr15') {
      const pSlices = 14;
      const pCols = 5;
      const pPos: number[] = [];
      const pIdx: number[] = [];
      for (let i = 0; i <= pSlices; i++) {
        const t = tRoofRear + (i / pSlices) * (tRoofFront - tRoofRear);
        const z = -halfLen + t * spec.length;
        const f = evalCabinFrame(spec, t);
        const rx = f.railX * 0.74;
        const ry = f.railY + (f.centerY - f.railY) * 0.25 + 0.003;
        const pts: Array<[number, number]> = [
          [-rx, ry],
          [-rx * 0.5, (ry + f.centerY) * 0.505],
          [0, f.centerY + 0.0035],
          [rx * 0.5, (ry + f.centerY) * 0.505],
          [rx, ry],
        ];
        for (const [px, py] of pts) {
          pPos.push(px, py, z);
        }
      }
      for (let i = 0; i < pSlices; i++) {
        for (let j = 0; j < pCols - 1; j++) {
          const a = i * pCols + j;
          const b = (i + 1) * pCols + j;
          const c = (i + 1) * pCols + j + 1;
          const d = i * pCols + j + 1;
          pIdx.push(a, b, c, a, c, d);
        }
      }
      const panRoofGeo = new THREE.BufferGeometry();
      panRoofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
      panRoofGeo.setIndex(pIdx);
      panRoofGeo.computeVertexNormals();
      const panRoofMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#07090e'),
        metalness: 0.15,
        roughness: 0.03,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.0,
      });
      disposables.push(panRoofGeo, panRoofMat);
      group.add(new THREE.Mesh(panRoofGeo, panRoofMat));
    }
  }

  // 2. Painted A-Pillars
  for (const sign of [-1, 1]) {
    const slices = 12;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const ringCols = 4;

    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      const t = tRoofFront + u * (tCowl - tRoofFront);
      const z = -halfLen + t * spec.length;
      const f = evalCabinFrame(spec, t);
      const w = 0.070 + u * 0.018;
      const thick = 0.038;

      const outerX = sign * f.railX;
      const outerY = f.railY;
      const innerX = sign * (f.railX - w);
      const innerY = f.railY + (f.centerY - f.railY) * (w / f.railX);

      const ring: Array<[number, number]> = [
        [outerX, outerY],
        [innerX, innerY],
        [innerX, innerY - thick],
        [outerX, outerY - thick],
      ];
      for (const [px, py] of ring) {
        pos.push(px, py, z);
        uvs.push(0.5 + (px / Math.max(0.2, f.railX)) * 0.16, t);
      }
    }

    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < ringCols; j++) {
        const nextJ = (j + 1) % ringCols;
        const a = i * ringCols + j;
        const b = (i + 1) * ringCols + j;
        const c = (i + 1) * ringCols + nextJ;
        const d = i * ringCols + nextJ;
        if (sign < 0) {
          idx.push(a, b, c, a, c, d);
        } else {
          idx.push(a, c, b, a, d, c);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeTangents();
    disposables.push(g);
    const mesh = new THREE.Mesh(g, bodyMat);
    mesh.castShadow = true;
    group.add(mesh);
  }

  // 3. Solid Painted Fastback C-Pillar & Rear Quarter Sail Panels (eliminates bubble-dome look!)
  // Bridges seamlessly from rear glass edge -> roof cantrail -> curved side-window rear tip -> rear fender shoulder
  for (const sign of [-1, 1]) {
    const slices = 18;
    const ringCols = 6;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const tStart = tRearDeck - 0.015;
    const tEnd = tRoofRear + 0.01;

    for (let i = 0; i <= slices; i++) {
      const t = tStart + (i / slices) * (tEnd - tStart);
      const z = -halfLen + t * spec.length;
      const f = evalCabinFrame(spec, t);
      const glassEdgeX = evalRearGlassEdgeX(t);
      const glassFrac = glassEdgeX / Math.max(0.01, f.railX);
      const glassY = f.centerY - glassFrac * (f.centerY - f.railY);

      // Ahead of tWindowRear, the lower skirt of the C-pillar sweeps upward above the teardrop window edge
      let lowerY = f.beltY - 0.025;
      let lowerX = f.beltX + 0.008;
      if (t > tWindowRear) {
        const wu = Math.min(1, (t - tWindowRear) / Math.max(0.01, tEnd - tWindowRear));
        const lift = Math.pow(wu, 0.58);
        lowerY = f.beltY + lift * (f.railY - 0.02 - f.beltY);
        lowerX = f.beltX + lift * (f.railX - f.beltX);
      }

      const midX = (f.railX + lowerX) * 0.5 + 0.016;
      const midY = (f.railY + lowerY) * 0.5 + 0.015;

      const ring: Array<[number, number]> = [
        [sign * glassEdgeX, glassY],
        [sign * f.railX, f.railY],
        [sign * midX, midY],
        [sign * lowerX, lowerY],
        [sign * Math.max(0.18, glassEdgeX - 0.04), lowerY],
        [sign * (glassEdgeX - 0.01), glassY - 0.036],
      ];

      for (let j = 0; j < ringCols; j++) {
        const [px, py] = ring[j];
        pos.push(px, py, z);
        const sideU = sign < 0 ? 0.25 : 0.75;
        uvs.push(sideU + (px / Math.max(0.3, spec.width * 0.5)) * 0.14, t);
      }
    }

    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < ringCols; j++) {
        const nextJ = (j + 1) % ringCols;
        const a = i * ringCols + j;
        const b = (i + 1) * ringCols + j;
        const c = (i + 1) * ringCols + nextJ;
        const d = i * ringCols + nextJ;
        if (sign > 0) {
          idx.push(a, b, c, a, c, d);
        } else {
          idx.push(a, c, b, a, d, c);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeTangents();
    disposables.push(g);
    const sailMesh = new THREE.Mesh(g, bodyMat);
    sailMesh.castShadow = true;
    sailMesh.receiveShadow = true;
    group.add(sailMesh);
  }

  // 4. Flush Matte Black B-Pillars (recessed behind continuous teardrop DLO glass on gtr15)
  const bPillarT = (tRoofRear + tRoofFront) * 0.48;
  const bFrame = evalCabinFrame(spec, bPillarT);
  const bZ = -halfLen + bPillarT * spec.length;
  const bInset = carId === 'gtr15' ? -0.018 : -0.005;
  for (const sign of [-1, 1]) {
    const xBot = sign * (bFrame.beltX - 0.008 + bInset);
    const yBot = bFrame.beltY;
    const xTop = sign * (bFrame.railX - 0.006 + bInset);
    const yTop = bFrame.railY - 0.006;
    const xMid = (xBot + xTop) * 0.5 + sign * 0.012;
    const yMid = (yBot + yTop) * 0.5;
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xBot, yBot, bZ),
      new THREE.Vector3(xMid, yMid, bZ),
      new THREE.Vector3(xTop, yTop, bZ),
    ]);
    const bGeo = new THREE.TubeGeometry(bCurve, 8, 0.015, 6, false);
    disposables.push(bGeo);
    const bp = new THREE.Mesh(bGeo, trimMat);
    bp.scale.set(0.65, 1, 1.5);
    group.add(bp);
  }

  // 5. Front Windshield & Rear Fastback Glass
  const buildSlopedGlass = (t0: number, t1: number, isFront: boolean) => {
    const slices = 16;
    const cols = 7;
    const pos: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      const t = t0 + u * (t1 - t0);
      const z = -halfLen + t * spec.length;
      const f = evalCabinFrame(spec, t);
      const edgeX = isFront
        ? Math.max(0.28, f.railX - (0.070 + u * 0.018) * 0.72)
        : evalRearGlassEdgeX(t) + 0.015;
      const yAt = (xFrac: number) => {
        const ax = Math.abs(xFrac) * edgeX;
        const frac = ax / Math.max(0.01, f.railX);
        return f.centerY - frac * (f.centerY - f.railY) - 0.003;
      };

      const row: Array<[number, number]> = [
        [-edgeX, yAt(-1)],
        [-edgeX * 0.66, yAt(-0.66)],
        [-edgeX * 0.33, yAt(-0.33)],
        [0, yAt(0)],
        [edgeX * 0.33, yAt(0.33)],
        [edgeX * 0.66, yAt(0.66)],
        [edgeX, yAt(1)],
      ];
      for (const [rx, ry] of row) {
        pos.push(rx, ry, z);
      }
    }

    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + j + 1;
        const d = i * cols + j + 1;
        idx.push(a, b, c, a, c, d);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    disposables.push(g);
    return new THREE.Mesh(g, glassMat);
  };

  group.add(buildSlopedGlass(tRoofFront, tCowl, true));
  group.add(buildSlopedGlass(tRearDeck, tRoofRear, false));

  // 6. Sleek Curved Teardrop Side Windows + Black Perimeter Seal Trim
  const tS0 = tWindowRear;
  const tS1 = tCowl - 0.02;

  for (const sign of [-1, 1]) {
    const slices = 24;
    const cols = 3;
    const pos: number[] = [];
    const idx: number[] = [];
    const topTrimPts: THREE.Vector3[] = [];
    const botTrimPts: THREE.Vector3[] = [];

    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      const t = tS0 + u * (tS1 - tS0);
      const z = -halfLen + t * spec.length;
      const f = evalCabinFrame(spec, t);

      // Teardrop taper at rear quarter tip & front A-pillar corner
      const rearTaper = smoothstep(0.0, 0.24, u);
      const frontTaper = 1 - Math.pow(smoothstep(0.84, 1.0, u), 1.4);
      const heightScale = Math.pow(rearTaper, 0.56) * Math.max(0.06, frontTaper);

      const xBot = sign * (f.beltX - 0.008);
      const yBot = f.beltY - 0.004;
      const xTop = sign * (f.beltX + (f.railX - f.beltX) * heightScale - 0.006);
      const yTop = yBot + Math.max(0.012, (f.railY - yBot - 0.006) * heightScale);
      const xMid = (xBot + xTop) * 0.5 + sign * 0.014 * heightScale;
      const yMid = (yBot + yTop) * 0.5;

      pos.push(xBot, yBot, z, xMid, yMid, z, xTop, yTop, z);
      topTrimPts.push(new THREE.Vector3(xTop + sign * 0.002, yTop, z));
      botTrimPts.push(new THREE.Vector3(xBot + sign * 0.004, yBot + 0.004, z));
    }

    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + j + 1;
        const d = i * cols + j + 1;
        if (sign < 0) {
          idx.push(a, b, c, a, c, d);
        } else {
          idx.push(a, c, b, a, d, c);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    disposables.push(g);
    group.add(new THREE.Mesh(g, glassMat));

    // Continuous perimeter window surround seal
    const fullLoopPts = [...botTrimPts, ...topTrimPts.reverse()];
    const loopCurve = new THREE.CatmullRomCurve3(fullLoopPts, true);
    const loopGeo = new THREE.TubeGeometry(loopCurve, 36, 0.010, 6, true);
    disposables.push(loopGeo);
    group.add(new THREE.Mesh(loopGeo, trimMat));
  }

  return group;
}

function buildWheelAssembly(
  spec: CarSpec,
  isFront: boolean,
  isLeft: boolean,
  tireMat: THREE.MeshStandardMaterial,
  rimMat: THREE.MeshStandardMaterial,
  lipMat: THREE.MeshStandardMaterial,
  rotorMat: THREE.MeshStandardMaterial,
  caliperMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose: () => void }>
): { steerPivot: THREE.Group; camberPivot: THREE.Group; spinPivot: THREE.Group } {
  const steerPivot = new THREE.Group();
  const camberPivot = new THREE.Group();
  const spinPivot = new THREE.Group();
  steerPivot.add(camberPivot);
  camberPivot.add(spinPivot);

  const R = spec.wheelRadius;
  const W = spec.wheelWidth;
  const rimR = R * 0.73;
  const sign = isLeft ? -1 : 1;

  // Rounded shoulder performance tire profile
  const tirePts = [
    new THREE.Vector2(rimR * 0.94, -W * 0.43),
    new THREE.Vector2(R * 0.91, -W * 0.49),
    new THREE.Vector2(R * 0.985, -W * 0.44),
    new THREE.Vector2(R, -W * 0.32),
    new THREE.Vector2(R, W * 0.32),
    new THREE.Vector2(R * 0.985, W * 0.44),
    new THREE.Vector2(R * 0.91, W * 0.49),
    new THREE.Vector2(rimR * 0.94, W * 0.43),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 48);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeTangents();
  disposables.push(tireGeo);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinPivot.add(tireMesh);

  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, W * 0.86, 40, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  disposables.push(barrelGeo);
  const barrelMesh = new THREE.Mesh(barrelGeo, rimMat);
  spinPivot.add(barrelMesh);

  const lipGeo = new THREE.TorusGeometry(rimR * 0.98, 0.013, 12, 48);
  lipGeo.rotateY(Math.PI / 2);
  disposables.push(lipGeo);
  const lipMesh = new THREE.Mesh(lipGeo, lipMat);
  lipMesh.position.x = sign * (W * 0.43);
  spinPivot.add(lipMesh);

  const spokeGroup = new THREE.Group();
  const outerFaceX = sign * (W * 0.34);
  const spokeCount =
    spec.spokeStyle === 'y-split'
      ? 10
      : spec.spokeStyle === 'turbine'
        ? 12
        : 5;

  const spokeGeo = new THREE.BoxGeometry(
    0.020,
    rimR * 0.88,
    spec.spokeStyle === 'deep-dish-5' ? 0.042 : 0.022
  );
  disposables.push(spokeGeo);

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    if (spec.spokeStyle === 'y-split') {
      for (const delta of [-0.14, 0.14]) {
        const s = new THREE.Mesh(spokeGeo, rimMat);
        const a = angle + delta * 0.35;
        s.position.set(
          outerFaceX,
          Math.cos(a) * (rimR * 0.5),
          Math.sin(a) * (rimR * 0.5)
        );
        s.rotation.x = a + delta;
        s.rotation.z = sign * 0.08;
        s.castShadow = true;
        spokeGroup.add(s);
      }
    } else if (spec.spokeStyle === 'turbine') {
      const s = new THREE.Mesh(spokeGeo, rimMat);
      s.position.set(
        outerFaceX,
        Math.cos(angle) * (rimR * 0.5),
        Math.sin(angle) * (rimR * 0.5)
      );
      s.rotation.x = angle + 0.2;
      s.castShadow = true;
      spokeGroup.add(s);
    } else {
      const dishInset = spec.spokeStyle === 'deep-dish-5' ? -sign * 0.065 : -sign * 0.022;
      const s = new THREE.Mesh(spokeGeo, rimMat);
      s.position.set(
        outerFaceX + dishInset,
        Math.cos(angle) * (rimR * 0.5),
        Math.sin(angle) * (rimR * 0.5)
      );
      s.rotation.x = angle;
      s.rotation.z = sign * 0.15;
      s.castShadow = true;
      spokeGroup.add(s);
    }
  }

  const hubGeo = new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.27, 0.06, 24);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(hubGeo);
  const hubMesh = new THREE.Mesh(hubGeo, rimMat);
  hubMesh.position.x = outerFaceX - sign * 0.03;
  spokeGroup.add(hubMesh);

  const capGeo = new THREE.CylinderGeometry(rimR * 0.11, rimR * 0.11, 0.075, 16);
  capGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.032, 8);
  lugGeo.rotateZ(Math.PI / 2);
  disposables.push(capGeo, lugGeo);
  const capMesh = new THREE.Mesh(capGeo, lipMat);
  capMesh.position.x = outerFaceX - sign * 0.02;
  spokeGroup.add(capMesh);

  // 5-bolt metallic lug nuts around center cap
  const lugRingR = rimR * 0.175;
  for (let l = 0; l < 5; l++) {
    const la = (l / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, rotorMat);
    lug.position.set(
      outerFaceX - sign * 0.024,
      Math.cos(la) * lugRingR,
      Math.sin(la) * lugRingR
    );
    spokeGroup.add(lug);
  }

  spinPivot.add(spokeGroup);

  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.80, rimR * 0.80, 0.025, 36);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorHatGeo = new THREE.CylinderGeometry(rimR * 0.38, rimR * 0.42, 0.042, 24);
  rotorHatGeo.rotateZ(Math.PI / 2);
  disposables.push(rotorGeo, rotorHatGeo);
  const rotorMesh = new THREE.Mesh(rotorGeo, rotorMat);
  rotorMesh.position.x = sign * (W * 0.05);
  const rotorHat = new THREE.Mesh(rotorHatGeo, tireMat);
  rotorHat.position.x = sign * (W * 0.06);
  spinPivot.add(rotorMesh, rotorHat);

  // Curved multi-piston brake caliper (extruded arc instead of brick box)
  const calShape = createRoundedRectShape(rimR * 0.24, rimR * 0.44, 0.025);
  const caliperGeo = new THREE.ExtrudeGeometry(calShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  caliperGeo.rotateY(Math.PI / 2);
  disposables.push(caliperGeo);
  const caliperMesh = new THREE.Mesh(caliperGeo, caliperMat);
  caliperMesh.position.set(
    sign * (W * 0.06),
    rimR * 0.28,
    isFront ? -rimR * 0.52 : rimR * 0.52
  );
  caliperMesh.rotation.x = isFront ? 0.45 : -0.45;
  camberPivot.add(caliperMesh);

  return { steerPivot, camberPivot, spinPivot };
}

export function applyWheelFinish(
  mat: THREE.MeshStandardMaterial,
  finish: WheelFinish
): void {
  switch (finish) {
    case 'gloss-black':
      mat.color.set('#14161a');
      mat.metalness = 0.78;
      mat.roughness = 0.22;
      break;
    case 'satin-bronze':
      mat.color.set('#7a5b3e');
      mat.metalness = 0.85;
      mat.roughness = 0.36;
      break;
    case 'chrome':
      mat.color.set('#e5e9f0');
      mat.metalness = 1.0;
      mat.roughness = 0.07;
      break;
    case 'gunmetal':
      mat.color.set('#464b56');
      mat.metalness = 0.86;
      mat.roughness = 0.28;
      break;
    case 'gold':
      mat.color.set('#c99a3b');
      mat.metalness = 0.92;
      mat.roughness = 0.2;
      break;
  }
  mat.needsUpdate = true;
}

export function buildVehicleModel(
  carId: CarId,
  initialSkin: CarSkinConfig,
  textures: {
    carbonNormalMap: THREE.Texture;
    flakeRoughnessMap: THREE.Texture;
    rotorMap: THREE.Texture;
    tireNormalMap: THREE.Texture;
    tireSidewallMap: THREE.Texture;
    grillMap: THREE.Texture;
  }
): BuiltCarHandle {
  if (isBikeId(carId)) {
    return buildBikeModel(carId, initialSkin, textures);
  }
  const spec = CAR_SPECS[carId];
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);
  const disposables: Array<{ dispose: () => void }> = [];

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.35,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });

  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSkin.accentColor),
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const carbonTrimMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#191b20'),
    metalness: 0.25,
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    normalMap: textures.carbonNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  const darkMeshMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.grillMap,
    metalness: 0.25,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  const matteTrimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0d11'),
    metalness: 0.14,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const chromeTrimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dce2ec'),
    metalness: 0.96,
    roughness: 0.1,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#060a12'),
    metalness: 0.06,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    transparent: true,
    opacity: THREE.MathUtils.clamp(0.24 + initialSkin.windowTint * 0.62, 0.28, 0.88),
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.8,
  });

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.tireSidewallMap,
    normalMap: textures.tireNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.04,
    roughness: 0.72,
  });

  const wheelRimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14161a'),
    metalness: 0.82,
    roughness: 0.2,
  });
  applyWheelFinish(wheelRimMaterial, initialSkin.wheelFinish);

  const rimLipMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.rimPinStripe ? initialSkin.accentColor : '#363b44'),
    metalness: 0.75,
    roughness: 0.22,
  });

  const rotorMaterial = new THREE.MeshStandardMaterial({
    map: textures.rotorMap,
    color: new THREE.Color('#a4acb8'),
    metalness: 0.88,
    roughness: 0.28,
  });

  const caliperMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.caliperColor),
    metalness: 0.45,
    roughness: 0.26,
  });

  const headlightGlowMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.headlightGlow),
    emissive: new THREE.Color(initialSkin.headlightGlow),
    emissiveIntensity: 3.4,
    roughness: 0.15,
  });

  const taillightGlowMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ef4444'),
    emissive: new THREE.Color('#dc2626'),
    emissiveIntensity: 2.6,
    roughness: 0.18,
  });

  const reverseLightMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d8dee9'),
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.06,
    roughness: 0.15,
  });

  const clusterScreenMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0f172a'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });

  disposables.push(
    bodyMaterial,
    accentMaterial,
    carbonTrimMaterial,
    darkMeshMaterial,
    matteTrimMaterial,
    chromeTrimMaterial,
    glassMaterial,
    tireMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    rotorMaterial,
    caliperMaterial,
    headlightGlowMaterial,
    taillightGlowMaterial,
    reverseLightMaterial,
    clusterScreenMaterial
  );

  // 1. Sculpted 22-Point Lower Body Hull
  const bodyGeo = buildLowerBodyHull(spec);
  disposables.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // 2. Detailed Cockpit Interior (visible through smoked optical glass)
  const halfLen = spec.length / 2;
  const cowlZ = -halfLen + spec.tCowl * spec.length;
  const rearDeckZ = -halfLen + spec.tRearDeck * spec.length;
  const cabinCenterZ = (cowlZ + rearDeckZ) * 0.5;
  const cabinLen = Math.max(1.2, cowlZ - rearDeckZ);

  const floorTubGeo = new THREE.BoxGeometry(spec.width * 0.66, 0.12, cabinLen * 0.94);
  disposables.push(floorTubGeo);
  const interiorTub = new THREE.Mesh(floorTubGeo, matteTrimMaterial);
  interiorTub.position.set(0, 0.24, cabinCenterZ);
  root.add(interiorTub);

  // Center tunnel console + gear shifter
  const tunnelGeo = new THREE.CapsuleGeometry(0.11, cabinLen * 0.68, 6, 12);
  tunnelGeo.rotateX(Math.PI / 2);
  const shifterStalkGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.12, 8);
  const shifterKnobGeo = new THREE.SphereGeometry(0.024, 12, 10);
  disposables.push(tunnelGeo, shifterStalkGeo, shifterKnobGeo);
  const tunnel = new THREE.Mesh(tunnelGeo, carbonTrimMaterial);
  tunnel.position.set(0, 0.34, cabinCenterZ + 0.06);
  const shifterStalk = new THREE.Mesh(shifterStalkGeo, chromeTrimMaterial);
  shifterStalk.position.set(0, 0.49, cowlZ - 0.58);
  shifterStalk.rotation.x = -0.18;
  const shifterKnob = new THREE.Mesh(shifterKnobGeo, carbonTrimMaterial);
  shifterKnob.position.set(0, 0.55, cowlZ - 0.59);
  root.add(tunnel, shifterStalk, shifterKnob);

  // Curved rounded dashboard cowl + digital gauge binnacle
  const dashShape = createRoundedRectShape(spec.width * 0.62, 0.19, 0.065);
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  const binnacleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.28, 0.10, 0.03), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  const gaugeScreenGeo = new THREE.PlaneGeometry(0.22, 0.065);
  const centerScreenGeo = new THREE.PlaneGeometry(0.18, 0.11);
  disposables.push(dashGeo, binnacleGeo, gaugeScreenGeo, centerScreenGeo);
  const dashMesh = new THREE.Mesh(dashGeo, matteTrimMaterial);
  dashMesh.position.set(0, 0.63, cowlZ - 0.44);
  root.add(dashMesh);

  // Sculpted sport bucket seats + headrest accent bolsters
  const seatProfile = new THREE.Shape();
  seatProfile.moveTo(0.24, -0.18);
  seatProfile.lineTo(-0.08, -0.18);
  seatProfile.quadraticCurveTo(-0.22, -0.15, -0.24, 0.02);
  seatProfile.lineTo(-0.30, 0.42);
  seatProfile.quadraticCurveTo(-0.31, 0.52, -0.22, 0.52);
  seatProfile.lineTo(-0.14, 0.46);
  seatProfile.lineTo(-0.08, -0.02);
  seatProfile.lineTo(0.24, -0.06);
  seatProfile.quadraticCurveTo(0.28, -0.12, 0.24, -0.18);
  const seatGeo = new THREE.ExtrudeGeometry(seatProfile, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  seatGeo.rotateY(-Math.PI / 2);
  seatGeo.translate(0.18, 0, 0);
  const headrestInsertGeo = new THREE.BoxGeometry(0.16, 0.12, 0.032);
  disposables.push(seatGeo, headrestInsertGeo);
  for (const sx of [-0.33, 0.33]) {
    const seat = new THREE.Mesh(seatGeo, matteTrimMaterial);
    seat.position.set(sx, 0.42, cabinCenterZ - 0.12);
    const headrest = new THREE.Mesh(headrestInsertGeo, accentMaterial);
    headrest.position.set(sx, 0.87, cabinCenterZ - 0.31);
    headrest.rotation.x = -0.18;
    root.add(seat, headrest);
  }

  const steeringGeo = new THREE.TorusGeometry(0.13, 0.018, 10, 24);
  const hubGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.032, 16);
  hubGeo.rotateX(Math.PI / 2);
  const paddleGeo = new THREE.BoxGeometry(0.025, 0.08, 0.008);
  disposables.push(steeringGeo, hubGeo, paddleGeo);
  const isRhd =
    carId === 'jdm180' ||
    carId === 'skyline34' ||
    carId === 'supra98' ||
    carId === 'nsx92' ||
    carId === 'rx7fd' ||
    carId === 'silvia15' ||
    carId === 'evo9';
  const driverX = isRhd ? 0.32 : -0.32;
  const steerGroup = new THREE.Group();
  steerGroup.position.set(driverX, 0.72, cowlZ - 0.45);
  steerGroup.rotation.x = -0.38;
  const steeringWheel = new THREE.Mesh(steeringGeo, carbonTrimMaterial);
  const steeringHub = new THREE.Mesh(hubGeo, matteTrimMaterial);
  steerGroup.add(steeringWheel, steeringHub);
  for (const px of [-0.075, 0.075]) {
    const paddle = new THREE.Mesh(paddleGeo, chromeTrimMaterial);
    paddle.position.set(px, 0.01, 0.025);
    steerGroup.add(paddle);
  }
  root.add(steerGroup);

  const binnacle = new THREE.Mesh(binnacleGeo, matteTrimMaterial);
  binnacle.position.set(driverX, 0.77, cowlZ - 0.34);
  const gaugeScreen = new THREE.Mesh(gaugeScreenGeo, clusterScreenMaterial);
  gaugeScreen.position.set(driverX, 0.78, cowlZ - 0.348);
  gaugeScreen.rotation.y = Math.PI;
  const centerScreen = new THREE.Mesh(centerScreenGeo, clusterScreenMaterial);
  centerScreen.position.set(0, 0.73, cowlZ - 0.38);
  centerScreen.rotation.y = Math.PI;
  centerScreen.rotation.x = 0.25;
  root.add(binnacle, gaugeScreen, centerScreen);

  // Interior rear-view mirror suspended from upper windshield header
  const rvFrame = evalCabinFrame(spec, spec.tRoofFront + 0.02);
  const rvZ = -halfLen + (spec.tRoofFront + 0.02) * spec.length;
  const rvGeo = new THREE.BoxGeometry(0.18, 0.044, 0.028);
  disposables.push(rvGeo);
  const rvMirror = new THREE.Mesh(rvGeo, matteTrimMaterial);
  rvMirror.position.set(0, rvFrame.centerY - 0.065, rvZ);
  root.add(rvMirror);

  // 3. Sculpted Wheel Arch Flares & Inner Tub Liners
  const addBoltFlares = carId === 'dominator' || carId === 'jdm180';
  root.add(
    buildSculptedWheelArches(spec, addBoltFlares, bodyMaterial, matteTrimMaterial, disposables)
  );

  // 4. Painted Roof Canopy + Panoramic Center + A/C Pillars + Flush Glass
  root.add(
    buildGreenhouseAssembly(
      carId,
      spec,
      bodyMaterial,
      glassMaterial,
      matteTrimMaterial,
      disposables
    )
  );

  // 5. Sculpted Lower Aero Package: Integrated Front Chin Lip, Beveled Side Skirts, Contoured Diffuser & Exhausts
  const frontProf = spec.profile(0.98);
  const splitterShape = new THREE.Shape();
  const sW = frontProf.halfW * 0.90;
  splitterShape.moveTo(-sW * 0.88, -0.02);
  splitterShape.lineTo(sW * 0.88, -0.02);
  splitterShape.quadraticCurveTo(sW * 0.94, 0.14, sW * 0.72, 0.27);
  splitterShape.quadraticCurveTo(0, 0.34, -sW * 0.72, 0.27);
  splitterShape.quadraticCurveTo(-sW * 0.94, 0.14, -sW * 0.88, -0.02);
  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.010,
    bevelSegments: 3,
  });
  splitterGeo.rotateX(Math.PI / 2);
  disposables.push(splitterGeo);
  const splitter = new THREE.Mesh(splitterGeo, carbonTrimMaterial);
  splitter.position.set(0, spec.groundClearance + 0.015, halfLen - 0.24);
  splitter.castShadow = true;
  root.add(splitter);

  // Beveled aero side skirts with subtle rear winglets
  const skirtLen = spec.wheelbase - spec.wheelRadius * 2.24;
  const skirtShape = createRoundedRectShape(0.085, skirtLen, 0.03);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  skirtGeo.rotateX(Math.PI / 2);
  disposables.push(skirtGeo);
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, carbonTrimMaterial);
    skirt.position.set(
      sx * (spec.width * 0.452),
      spec.groundClearance + 0.022,
      (spec.frontZ + spec.rearZ) * 0.5
    );
    skirt.castShadow = true;
    root.add(skirt);
  }

  // Contoured curved rear diffuser + shark-fin aero strakes
  const rearProf = spec.profile(0.02);
  const diffShape = new THREE.Shape();
  const dHalf = rearProf.halfW * 0.72;
  diffShape.moveTo(-dHalf, 0);
  diffShape.lineTo(dHalf, 0);
  diffShape.quadraticCurveTo(dHalf * 1.04, 0.10, dHalf * 0.88, 0.14);
  diffShape.lineTo(-dHalf * 0.88, 0.14);
  diffShape.quadraticCurveTo(-dHalf * 1.04, 0.10, -dHalf, 0);
  const diffuserGeo = new THREE.ExtrudeGeometry(diffShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  disposables.push(diffuserGeo);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonTrimMaterial);
  diffuser.position.set(0, spec.groundClearance + 0.01, -halfLen - 0.02);
  root.add(diffuser);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.20, 0.01);
  finShape.quadraticCurveTo(0.18, 0.12, 0.04, 0.13);
  finShape.lineTo(0, 0.11);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  finGeo.rotateY(Math.PI / 2);
  disposables.push(finGeo);
  for (const fx of [-0.40, -0.19, 0.19, 0.40]) {
    const fin = new THREE.Mesh(finGeo, carbonTrimMaterial);
    fin.position.set(fx - 0.006, spec.groundClearance + 0.012, -halfLen + 0.16);
    root.add(fin);
  }

  // Polished rolled exhaust tips
  const exhaustOuterGeo = new THREE.CylinderGeometry(0.048, 0.044, 0.14, 22);
  exhaustOuterGeo.rotateX(Math.PI / 2);
  const exhaustInnerGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.146, 18);
  exhaustInnerGeo.rotateX(Math.PI / 2);
  disposables.push(exhaustOuterGeo, exhaustInnerGeo);
  const exhaustPositions =
    carId === 'taycan'
      ? []
      : carId === 'jdm180' ||
          carId === 'skyline34' ||
          carId === 'supra98' ||
          carId === 'rx7fd' ||
          carId === 'silvia15' ||
          carId === 'evo9'
        ? [-0.48, -0.37]
        : carId === 'veyra' ||
            carId === 'diablo10' ||
            carId === 'corvette8' ||
            carId === 'pagani'
          ? [-0.14, -0.05, 0.05, 0.14]
          : carId === 'apex911' ||
              carId === 'solaris' ||
              carId === 'valkyrie' ||
              carId === 'viperacr' ||
              carId === 'koenig' ||
              carId === 'fordgt' ||
              carId === 'aventador'
            ? [-0.075, 0.075]
            : [-0.54, -0.42, 0.42, 0.54];
  const exhaustY =
    carId === 'pagani' || carId === 'fordgt' || carId === 'aventador'
      ? rearProf.beltY - 0.16
      : spec.groundClearance + 0.09;
  for (const ex of exhaustPositions) {
    const tip = new THREE.Mesh(exhaustOuterGeo, chromeTrimMaterial);
    tip.position.set(ex, exhaustY, -halfLen + 0.02);
    const bore = new THREE.Mesh(exhaustInnerGeo, darkMeshMaterial);
    bore.position.set(ex, exhaustY, -halfLen + 0.015);
    root.add(tip, bore);
  }

  // Sculpted teardrop side mirrors on swept aero stalks
  const mirrorHousingGeo = new THREE.SphereGeometry(0.088, 20, 14);
  mirrorHousingGeo.scale(1.32, 0.55, 0.92);
  const stalkPts = [
    new THREE.Vector3(0, -0.025, 0.01),
    new THREE.Vector3(0.045, -0.01, 0),
    new THREE.Vector3(0.085, 0, -0.01),
  ];
  const stalkCurve = new THREE.CatmullRomCurve3(stalkPts);
  const mirrorStalkGeo = new THREE.TubeGeometry(stalkCurve, 8, 0.013, 8, false);
  disposables.push(mirrorHousingGeo, mirrorStalkGeo);
  for (const sx of [-1, 1]) {
    const mGroup = new THREE.Group();
    const housing = new THREE.Mesh(
      mirrorHousingGeo,
      carId === 'gtr15' ? carbonTrimMaterial : bodyMaterial
    );
    housing.position.x = sx * 0.092;
    const stalk = new THREE.Mesh(mirrorStalkGeo, darkMeshMaterial);
    if (sx < 0) stalk.rotation.y = Math.PI;
    mGroup.add(housing, stalk);
    const mirrorZ = cowlZ - 0.25;
    const mirrorT = (mirrorZ + halfLen) / spec.length;
    const p = spec.profile(mirrorT);
    mGroup.position.set(sx * (p.halfW * 0.89), p.beltY + 0.032, mirrorZ);
    mGroup.rotation.y = sx * -0.18;
    root.add(mGroup);
  }

  // Subtle sculpted door handles, fuel filler cap, windshield wipers & panel shutline seams
  const handleGeo = new THREE.CapsuleGeometry(0.014, 0.14, 4, 8);
  handleGeo.rotateX(Math.PI / 2);
  const wiperGeo = new THREE.BoxGeometry(0.42, 0.012, 0.016);
  const fuelCapGeo = new THREE.TorusGeometry(0.056, 0.005, 6, 20);
  fuelCapGeo.rotateY(Math.PI / 2);
  const revLensGeo = new THREE.BoxGeometry(0.11, 0.026, 0.018);
  disposables.push(handleGeo, wiperGeo, fuelCapGeo, revLensGeo);

  const handleT = (spec.tRoofRear + spec.tRoofFront) * 0.44;
  const handleProf = spec.profile(handleT);
  const handleZ = -halfLen + handleT * spec.length;
  for (const sx of [-1, 1]) {
    const handle = new THREE.Mesh(
      handleGeo,
      carId === 'gtr15' ? carbonTrimMaterial : chromeTrimMaterial
    );
    handle.position.set(sx * (handleProf.halfW * 0.955), handleProf.beltY - 0.075, handleZ);
    root.add(handle);
  }

  // Windshield wiper blades tucked at base of windshield
  const cowlProf = spec.profile(spec.tCowl);
  for (const wx of [-0.26, 0.18]) {
    const wiper = new THREE.Mesh(wiperGeo, matteTrimMaterial);
    wiper.position.set(wx, cowlProf.beltY + 0.016, cowlZ + 0.045);
    wiper.rotation.y = 0.08;
    wiper.rotation.z = -0.04;
    root.add(wiper);
  }

  // Recessed fuel filler door ring on rear quarter
  const fuelT = 0.24;
  const fuelProf = spec.profile(fuelT);
  const fuelZ = -halfLen + fuelT * spec.length;
  const fuelCap = new THREE.Mesh(fuelCapGeo, matteTrimMaterial);
  fuelCap.position.set(-fuelProf.halfW * 0.96, fuelProf.beltY - 0.09, fuelZ);
  fuelCap.rotation.z = -0.18;
  root.add(fuelCap);

  // Subtle recessed door & fender shutline panel gaps
  for (const cutT of [0.39, 0.62]) {
    const cutZ = -halfLen + cutT * spec.length;
    const cp = spec.profile(cutT);
    for (const sx of [-1, 1]) {
      const seamPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        const y = cp.bottomY + 0.06 + u * (cp.beltY - cp.bottomY - 0.075);
        const swell = Math.sin(u * Math.PI) * 0.016;
        seamPts.push(new THREE.Vector3(sx * (cp.halfW * 0.975 + swell), y, cutZ));
      }
      const seamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 8, 0.0042, 4, false);
      disposables.push(seamGeo);
      root.add(new THREE.Mesh(seamGeo, matteTrimMaterial));
    }
  }

  // Dedicated reverse light lenses on lower rear fascia (illuminated when gear === 'R')
  for (const rx of [-0.32, 0.32]) {
    const revLens = new THREE.Mesh(revLensGeo, reverseLightMaterial);
    revLens.position.set(rx, spec.groundClearance + 0.20, -halfLen + 0.016);
    root.add(revLens);
  }

  // 6. Sculpted Cambered Airfoil Rear Wing / Beveled Ducktail
  const wingGroup = new THREE.Group();
  if (carId === 'dominator') {
    const duckShape = createRoundedRectShape(rearProf.halfW * 1.66, 0.12, 0.035);
    const duckGeo = new THREE.ExtrudeGeometry(duckShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    duckGeo.rotateX(Math.PI / 2);
    disposables.push(duckGeo);
    const duck = new THREE.Mesh(duckGeo, carbonTrimMaterial);
    duck.position.set(0, rearProf.beltY + 0.035, -halfLen + 0.14);
    duck.rotation.x = -0.36;
    duck.castShadow = true;
    wingGroup.add(duck);
  } else {
    const wingY =
      carId === 'apex911' || carId === 'viperacr' || carId === 'pagani'
        ? 1.15
        : carId === 'skyline34' || carId === 'f40evo' || carId === 'evo9'
          ? 1.10
          : carId === 'gtr15' || carId === 'valkyrie' || carId === 'aventador'
            ? 1.08
            : carId === 'solaris' || carId === 'supra98' || carId === 'koenig'
              ? 1.04
              : carId === 'veyra' || carId === 'nsx92' || carId === 'astonv12'
                ? 1.00
                : 1.03;
    const wingZ =
      -halfLen +
      (carId === 'gtr15' ||
      carId === 'apex911' ||
      carId === 'viperacr' ||
      carId === 'valkyrie' ||
      carId === 'pagani' ||
      carId === 'aventador'
        ? 0.18
        : 0.22);
    const wingSpan = spec.width * (carId === 'gtr15' ? 0.82 : 0.88);

    // Genuine curved airfoil cross-section
    const foil = new THREE.Shape();
    foil.moveTo(-0.12, 0.016);
    foil.quadraticCurveTo(0, 0.038, 0.12, 0.006);
    foil.quadraticCurveTo(0, -0.007, -0.12, 0.016);
    const bladeGeo = new THREE.ExtrudeGeometry(foil, {
      depth: wingSpan,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    bladeGeo.rotateY(Math.PI / 2);
    bladeGeo.translate(-wingSpan / 2, 0, 0);
    disposables.push(bladeGeo);
    const bodyWingCars =
      carId === 'jdm180' ||
      carId === 'skyline34' ||
      carId === 'supra98' ||
      carId === 'nsx92' ||
      carId === 'f40evo' ||
      carId === 'silvia15' ||
      carId === 'evo9' ||
      carId === 'fordgt';
    const blade = new THREE.Mesh(
      bladeGeo,
      bodyWingCars ? bodyMaterial : carbonTrimMaterial
    );
    blade.position.set(0, wingY, wingZ);
    blade.rotation.x = 0.10;
    blade.castShadow = true;
    wingGroup.add(blade);

    // Swept swan-neck wing pylons anchored directly onto the rear decklid
    const pylonH = Math.max(0.14, wingY - rearProf.beltY + 0.03);
    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(-0.06, 0);
    pylonShape.lineTo(0.07, 0);
    pylonShape.quadraticCurveTo(0.035, pylonH * 0.65, -0.02, pylonH);
    pylonShape.lineTo(-0.09, pylonH);
    pylonShape.quadraticCurveTo(-0.07, pylonH * 0.5, -0.06, 0);
    const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    pylonGeo.rotateY(Math.PI / 2);
    disposables.push(pylonGeo);
    for (const px of [-0.40, 0.40]) {
      const pylon = new THREE.Mesh(pylonGeo, darkMeshMaterial);
      pylon.position.set(px - 0.009, rearProf.beltY - 0.02, wingZ);
      pylon.castShadow = true;
      wingGroup.add(pylon);
    }

    // Beveled aero endplates
    const epShape = new THREE.Shape();
    epShape.moveTo(-0.13, -0.065);
    epShape.lineTo(0.13, -0.04);
    epShape.quadraticCurveTo(0.15, 0.055, 0.09, 0.09);
    epShape.lineTo(-0.11, 0.07);
    epShape.closePath();
    const endplateGeo = new THREE.ExtrudeGeometry(epShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    endplateGeo.rotateY(Math.PI / 2);
    disposables.push(endplateGeo);
    for (const ex of [-wingSpan * 0.5, wingSpan * 0.5]) {
      const endplate = new THREE.Mesh(
        endplateGeo,
        carId === 'gtr15' ? accentMaterial : bodyMaterial
      );
      endplate.position.set(ex - 0.006, wingY, wingZ);
      wingGroup.add(endplate);
    }
  }
  wingGroup.visible = initialSkin.aeroWing;
  root.add(wingGroup);

  // Subtle integrated trunk lip spoiler on GT-R15 when GT wing is hidden
  if (carId === 'gtr15') {
    const lipShape = createRoundedRectShape(rearProf.halfW * 1.48, 0.065, 0.022);
    const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    lipGeo.rotateX(Math.PI / 2);
    disposables.push(lipGeo);
    const trunkLip = new THREE.Mesh(lipGeo, carbonTrimMaterial);
    trunkLip.position.set(0, rearProf.beltY + 0.032, -halfLen + 0.14);
    trunkLip.rotation.x = 0.24;
    root.add(trunkLip);
  }

  // 7. Bespoke Sculpted Front/Rear Fascia, Curved Grilles & Organic Headlamp Clusters
  let popupLeftPivot: THREE.Group | undefined;
  let popupRightPivot: THREE.Group | undefined;

  if (carId === 'gtr15') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Curved Panamericana Shark-Mouth Grille flush in front bumper
    const panShape = new THREE.Shape();
    const gwTop = noseProf.halfW * 0.56;
    const gwBot = noseProf.halfW * 0.72;
    panShape.moveTo(-gwBot, -0.115);
    panShape.lineTo(gwBot, -0.115);
    panShape.quadraticCurveTo(gwBot * 1.05, 0.01, gwTop, 0.115);
    panShape.quadraticCurveTo(0, 0.145, -gwTop, 0.115);
    panShape.quadraticCurveTo(-gwBot * 1.05, 0.01, -gwBot, -0.115);
    const panGeo = new THREE.ExtrudeGeometry(panShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    disposables.push(panGeo);
    const grilleBg = new THREE.Mesh(panGeo, darkMeshMaterial);
    grilleBg.position.set(0, 0.34, halfLen - 0.014);
    grilleBg.rotation.x = 0.04;
    root.add(grilleBg);

    // 15 Curved Vertical Chrome Panamericana Slats following nose curvature
    const slatGeo = new THREE.CapsuleGeometry(0.006, 0.195, 4, 8);
    disposables.push(slatGeo);
    for (let sx = -0.42; sx <= 0.421; sx += 0.06) {
      const slat = new THREE.Mesh(slatGeo, chromeTrimMaterial);
      const xFrac = Math.min(1, Math.abs(sx) / Math.max(0.1, noseProf.halfW));
      const curveOffset = spec.frontCurvature * Math.pow(xFrac, 1.8) * 0.95;
      slat.position.set(sx, 0.34, halfLen + 0.036 - curveOffset);
      slat.rotation.x = 0.04;
      root.add(slat);
    }

    // Iconic Chrome 3-Pointed Star Ring + Three Spokes inside center of grille
    const badgeRingGeo = new THREE.TorusGeometry(0.072, 0.0085, 12, 32);
    const spokeArmGeo = new THREE.ConeGeometry(0.011, 0.066, 6);
    spokeArmGeo.translate(0, 0.033, 0);
    disposables.push(badgeRingGeo, spokeArmGeo);
    const badgeGroup = new THREE.Group();
    badgeGroup.add(new THREE.Mesh(badgeRingGeo, chromeTrimMaterial));
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const arm = new THREE.Mesh(spokeArmGeo, chromeTrimMaterial);
      arm.rotation.z = a;
      badgeGroup.add(arm);
    }
    badgeGroup.position.set(0, 0.35, halfLen + 0.046);
    root.add(badgeGroup);

    // 2. Outer Vertical Bumper Cheek Air Curtains (recessed cleanly on bumper cheeks)
    const cheekShape = createRoundedRectShape(0.19, 0.125, 0.034);
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.009,
      bevelSegments: 2,
    });
    const strakeGeo = new THREE.BoxGeometry(0.15, 0.012, 0.028);
    disposables.push(cheekGeo, strakeGeo);
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, darkMeshMaterial);
      cheek.position.set(sx * 0.585, 0.275, halfLen - 0.16);
      cheek.rotation.y = sx * 0.44;
      root.add(cheek);

      const strake = new THREE.Mesh(strakeGeo, carbonTrimMaterial);
      strake.position.set(sx * 0.60, 0.275, halfLen - 0.145);
      strake.rotation.y = sx * 0.44;
      root.add(strake);
    }

    // 3. Authentic Swept Teardrop AMG GT Headlamps flush on front fender corners
    const projOrbGeo = new THREE.SphereGeometry(0.021, 12, 10);
    disposables.push(projOrbGeo);
    for (const sx of [-1, 1]) {
      const hlShape = new THREE.Shape();
      if (sx > 0) {
        hlShape.moveTo(-0.155, -0.026);
        hlShape.quadraticCurveTo(-0.01, 0.068, 0.165, 0.036);
        hlShape.quadraticCurveTo(0.105, -0.045, -0.155, -0.026);
      } else {
        hlShape.moveTo(0.155, -0.026);
        hlShape.quadraticCurveTo(-0.105, -0.045, -0.165, 0.036);
        hlShape.quadraticCurveTo(0.01, 0.068, 0.155, -0.026);
      }
      const hlBucketGeo = new THREE.ExtrudeGeometry(hlShape, {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 0.011,
        bevelSize: 0.009,
        bevelSegments: 3,
      });
      const drlCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * -0.125, -0.012, 0.074),
        new THREE.Vector3(sx * 0.02, 0.038, 0.078),
        new THREE.Vector3(sx * 0.14, 0.024, 0.070),
        new THREE.Vector3(sx * 0.10, -0.018, 0.068),
      ]);
      const hlDrlGeo = new THREE.TubeGeometry(drlCurve, 16, 0.009, 8, false);
      disposables.push(hlBucketGeo, hlDrlGeo);

      const hlGroup = new THREE.Group();
      hlGroup.add(
        new THREE.Mesh(hlBucketGeo, darkMeshMaterial),
        new THREE.Mesh(hlDrlGeo, headlightGlowMaterial)
      );
      for (const px of [-0.044, 0.044]) {
        const orb = new THREE.Mesh(projOrbGeo, headlightGlowMaterial);
        orb.position.set(px, 0.005, 0.064);
        hlGroup.add(orb);
      }
      // Negative rotation.x pitches lamp face upward onto the sloping hood corner!
      hlGroup.position.set(sx * 0.62, 0.635, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.46;
      hlGroup.rotation.x = -0.32;
      root.add(hlGroup);
    }

    // 4. Signature AMG Front Fender Side Gill Vents (flush behind front wheel arch)
    const gillZ = spec.frontZ - 0.54;
    const gillT = (gillZ + halfLen) / spec.length;
    const gillProf = spec.profile(gillT);
    const gillShape = createRoundedRectShape(0.24, 0.072, 0.020);
    const gillGeo = new THREE.ExtrudeGeometry(gillShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    gillGeo.rotateY(Math.PI / 2);
    gillGeo.translate(-0.012, 0, 0);
    const gillFinGeo = new THREE.CapsuleGeometry(0.006, 0.20, 4, 8);
    gillFinGeo.rotateX(Math.PI / 2);
    disposables.push(gillGeo, gillFinGeo);
    for (const sx of [-1, 1]) {
      const gillPocket = new THREE.Mesh(gillGeo, darkMeshMaterial);
      gillPocket.position.set(sx * (gillProf.halfW * 0.985), 0.61, gillZ);
      root.add(gillPocket);
      for (const fy of [0.595, 0.625]) {
        const fin = new THREE.Mesh(gillFinGeo, chromeTrimMaterial);
        fin.position.set(sx * (gillProf.halfW * 1.002), fy, gillZ);
        root.add(fin);
      }
    }

    // 5. Recessed Dual Cowl Hood Extractor Vents
    const ventShape = createRoundedRectShape(0.21, 0.14, 0.032);
    const ventGeo = new THREE.ExtrudeGeometry(ventShape, {
      depth: 0.010,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    ventGeo.rotateX(Math.PI / 2);
    disposables.push(ventGeo);
    for (const vx of [-0.31, 0.31]) {
      const vent = new THREE.Mesh(ventGeo, darkMeshMaterial);
      vent.position.set(vx, 0.844, 0.36);
      vent.rotation.x = 0.08;
      root.add(vent);
    }

    // 6. Sleek Wrap-Around Boat-Tail OLED Taillight Blades
    const tlShape = createRoundedRectShape(0.42, 0.036, 0.016);
    const tlGeo = new THREE.ExtrudeGeometry(tlShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    disposables.push(tlGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.49, rearProf.beltY - 0.085, -halfLen + 0.045);
      tl.rotation.y = sx * -0.26;
      root.add(tl);
    }
  } else if (carId === 'veyra') {
    const noseProf = spec.profile(0.99);

    // Sculpted Horseshoe Arch Grille + Side Cheek Intakes
    const hsGeo = new THREE.TorusGeometry(0.19, 0.022, 12, 32, Math.PI * 1.45);
    disposables.push(hsGeo);
    const horseshoe = new THREE.Mesh(hsGeo, chromeTrimMaterial);
    horseshoe.position.set(0, 0.30, halfLen + 0.025);
    horseshoe.rotation.z = -Math.PI * 0.225;
    root.add(horseshoe);

    const grilleFillGeo = new THREE.CircleGeometry(0.18, 28);
    disposables.push(grilleFillGeo);
    const grilleFill = new THREE.Mesh(grilleFillGeo, darkMeshMaterial);
    grilleFill.position.set(0, 0.30, halfLen + 0.018);
    root.add(grilleFill);

    // Sculpted outer lower air intake openings
    const intakeShape = createRoundedRectShape(0.32, 0.14, 0.045);
    const intakeGeo = new THREE.ExtrudeGeometry(intakeShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    disposables.push(intakeGeo);
    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeo, darkMeshMaterial);
      intake.position.set(sx * (noseProf.halfW * 0.56), 0.23, halfLen - 0.12);
      intake.rotation.y = sx * 0.32;
      root.add(intake);
    }

    // Recessed Headlamp Pod + Quad LED Projector Eyes
    const podShape = createRoundedRectShape(0.36, 0.085, 0.03);
    const podGeo = new THREE.ExtrudeGeometry(podShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const pipGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12);
    pipGeo.rotateX(Math.PI / 2);
    disposables.push(podGeo, pipGeo);
    for (const sx of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, darkMeshMaterial);
      pod.position.set(sx * 0.52, 0.43, halfLen - 0.16);
      pod.rotation.y = sx * 0.32;
      root.add(pod);
      for (let k = 0; k < 4; k++) {
        const pip = new THREE.Mesh(pipGeo, headlightGlowMaterial);
        pip.position.set(
          sx * (0.40 + k * 0.075),
          0.43 + k * 0.006,
          halfLen - 0.095 - k * 0.032
        );
        pip.rotation.y = sx * 0.32;
        root.add(pip);
      }
    }

    // Iconic Chiron C-Line Signature Side Loop
    const cLoopGeo = new THREE.TorusGeometry(0.41, 0.022, 12, 40, Math.PI * 1.15);
    cLoopGeo.rotateY(Math.PI / 2);
    disposables.push(cLoopGeo);
    for (const sx of [-1, 1]) {
      const cLoop = new THREE.Mesh(cLoopGeo, accentMaterial);
      cLoop.position.set(sx * (spec.width * 0.455), 0.60, -0.22);
      cLoop.rotation.x = -Math.PI * 0.56;
      root.add(cLoop);
    }

    // Full-width curved rear light blade
    const rearBarShape = createRoundedRectShape(rearProf.halfW * 1.54, 0.034, 0.014);
    const rearBarGeo = new THREE.ExtrudeGeometry(rearBarShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    disposables.push(rearBarGeo);
    const rearBar = new THREE.Mesh(rearBarGeo, taillightGlowMaterial);
    rearBar.position.set(0, rearProf.beltY - 0.06, -halfLen - 0.01);
    root.add(rearBar);
  } else if (carId === 'dominator') {
    const noseProf = spec.profile(0.99);

    // Sculpted Split Front Grille Recess
    const frontRecessShape = createRoundedRectShape(noseProf.halfW * 1.68, 0.19, 0.045);
    const frontRecessGeo = new THREE.ExtrudeGeometry(frontRecessShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    disposables.push(frontRecessGeo);
    const recess = new THREE.Mesh(frontRecessGeo, darkMeshMaterial);
    recess.position.set(0, noseProf.beltY - 0.15, halfLen - 0.015);
    root.add(recess);

    // Twin Hood Power Bulge Air Intakes (sculpted beveled scoops)
    const scoopShape = createRoundedRectShape(0.24, 0.055, 0.02);
    const scoopGeo = new THREE.ExtrudeGeometry(scoopShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    disposables.push(scoopGeo);
    for (const sx of [-0.22, 0.22]) {
      const scoop = new THREE.Mesh(scoopGeo, carbonTrimMaterial);
      scoop.position.set(sx, 0.79, 1.05);
      scoop.rotation.x = 0.14;
      root.add(scoop);
    }

    // Quad Halo Projector Headlights + Lower Fog Halos
    const haloGeo = new THREE.TorusGeometry(0.058, 0.013, 12, 24);
    disposables.push(haloGeo);
    for (const sx of [-1, 1]) {
      for (const offset of [0.52, 0.67]) {
        const halo = new THREE.Mesh(haloGeo, headlightGlowMaterial);
        halo.position.set(sx * offset, noseProf.beltY - 0.15, halfLen + 0.036);
        halo.rotation.y = sx * 0.12;
        root.add(halo);
      }
      const fogHalo = new THREE.Mesh(haloGeo, headlightGlowMaterial);
      fogHalo.scale.setScalar(0.65);
      fogHalo.position.set(sx * 0.58, 0.27, halfLen + 0.022);
      root.add(fogHalo);
    }

    // Sculpted Racetrack-Loop Challenger Taillights
    const tailLoopShape = createRoundedRectShape(0.50, 0.11, 0.045);
    const tailLoopGeo = new THREE.ExtrudeGeometry(tailLoopShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    disposables.push(tailLoopGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tailLoopGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.50, rearProf.beltY - 0.08, -halfLen - 0.005);
      tl.rotation.y = sx * -0.10;
      root.add(tl);
    }
  } else if (carId === 'jdm180') {
    const noseProf = spec.profile(0.99);

    // Sculpted Type-X Front Intercooler Mouth
    const mouthShape = createRoundedRectShape(noseProf.halfW * 1.14, 0.18, 0.045);
    const mouthGeo = new THREE.ExtrudeGeometry(mouthShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    disposables.push(mouthGeo);
    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.24, halfLen - 0.02);
    root.add(mouth);

    const fmicShape = createRoundedRectShape(0.70, 0.14, 0.02);
    const fmicGeo = new THREE.ExtrudeGeometry(fmicShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    disposables.push(fmicGeo);
    const fmic = new THREE.Mesh(fmicGeo, chromeTrimMaterial);
    fmic.position.set(0, 0.24, halfLen + 0.004);
    root.add(fmic);

    // Beveled Pop-Up Headlight Pods (curved flush hood lid + recessed glass lens)
    const podShape = createRoundedRectShape(0.25, 0.085, 0.024);
    const podHousingGeo = new THREE.ExtrudeGeometry(podShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    const podLensShape = createRoundedRectShape(0.20, 0.068, 0.015);
    const podLensGeo = new THREE.ExtrudeGeometry(podLensShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    disposables.push(podHousingGeo, podLensGeo);

    const buildPopup = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.49, 0.52, halfLen - 0.34);
      const housing = new THREE.Mesh(podHousingGeo, bodyMaterial);
      housing.position.set(0, 0.03, 0.01);
      housing.castShadow = true;
      const lens = new THREE.Mesh(podLensGeo, headlightGlowMaterial);
      lens.position.set(0, 0.03, 0.225);
      pivot.add(housing, lens);
      pivot.rotation.x = initialSkin.popupsOpen ? -0.44 : 0.0;
      root.add(pivot);
      return pivot;
    };

    popupLeftPivot = buildPopup(-1);
    popupRightPivot = buildPopup(1);

    // Flush rounded corner bumper marker lamps
    const cornerShape = createRoundedRectShape(0.14, 0.048, 0.018);
    const cornerGeo = new THREE.ExtrudeGeometry(cornerShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    disposables.push(cornerGeo);
    for (const sx of [-1, 1]) {
      const corner = new THREE.Mesh(cornerGeo, headlightGlowMaterial);
      corner.position.set(sx * 0.60, 0.32, halfLen - 0.02);
      corner.rotation.y = sx * 0.22;
      root.add(corner);
    }

    // Kouki Triple-Element Rear Taillight Clusters
    const tlShape = createRoundedRectShape(0.46, 0.092, 0.028);
    const tlGeo = new THREE.ExtrudeGeometry(tlShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    disposables.push(tlGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.46, rearProf.beltY - 0.07, -halfLen - 0.005);
      tl.rotation.y = sx * -0.10;
      root.add(tl);
    }
  } else if (carId === 'apex911') {
    const noseProf = spec.profile(0.985);

    // 1. GT3 Three-Zone Front Radiator Intakes
    const centerIntakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 0.96, 0.13, 0.028),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const sideIntakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.11, 0.026),
      { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(centerIntakeGeo, sideIntakeGeo);
    const centerIn = new THREE.Mesh(centerIntakeGeo, darkMeshMaterial);
    centerIn.position.set(0, 0.25, halfLen - 0.02);
    root.add(centerIn);
    for (const sx of [-1, 1]) {
      const sideIn = new THREE.Mesh(sideIntakeGeo, darkMeshMaterial);
      sideIn.position.set(sx * 0.56, 0.26, halfLen - 0.14);
      sideIn.rotation.y = sx * 0.42;
      root.add(sideIn);
    }

    // 2. Iconic Twin Oval Frog-Eye Matrix LED Headlamps on Front Fender Barrels
    const hlBucketGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.075, 24);
    hlBucketGeo.rotateX(Math.PI / 2);
    hlBucketGeo.scale(1.0, 1.24, 1.0);
    const hlRingGeo = new THREE.TorusGeometry(0.088, 0.011, 10, 28);
    hlRingGeo.scale(1.0, 1.24, 1.0);
    const hlOrbGeo = new THREE.SphereGeometry(0.022, 12, 10);
    disposables.push(hlBucketGeo, hlRingGeo, hlOrbGeo);
    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlBucketGeo, darkMeshMaterial));
      const ring = new THREE.Mesh(hlRingGeo, headlightGlowMaterial);
      ring.position.z = 0.038;
      hlGroup.add(ring);
      for (const [ox, oy] of [
        [-0.032, 0.032],
        [0.032, 0.032],
        [-0.032, -0.032],
        [0.032, -0.032],
      ]) {
        const orb = new THREE.Mesh(hlOrbGeo, headlightGlowMaterial);
        orb.position.set(ox, oy, 0.036);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.61, 0.665, halfLen - 0.36);
      hlGroup.rotation.y = sx * 0.24;
      hlGroup.rotation.x = -0.36;
      root.add(hlGroup);
    }

    // 3. Dual Frunk Hood Nostril Extractor Vents
    const nostrilGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.14, 0.025),
      { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 2 }
    );
    nostrilGeo.rotateX(Math.PI / 2);
    disposables.push(nostrilGeo);
    const nostrilZ = halfLen - 0.56;
    const nostrilProf = spec.profile((nostrilZ + halfLen) / spec.length);
    for (const nx of [-0.20, 0.20]) {
      const nostril = new THREE.Mesh(nostrilGeo, darkMeshMaterial);
      nostril.position.set(nx, nostrilProf.beltY + nostrilProf.hoodCrown * 0.5 + 0.004, nostrilZ);
      nostril.rotation.x = 0.22;
      root.add(nostril);
    }

    // 4. Front Fender Top Cooling Louvers + Rear Engine Decklid Grille
    const louverGeo = new THREE.BoxGeometry(0.16, 0.012, 0.025);
    disposables.push(louverGeo);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const louver = new THREE.Mesh(louverGeo, darkMeshMaterial);
        louver.position.set(sx * 0.72, 0.785 - k * 0.008, spec.frontZ + k * 0.055);
        root.add(louver);
      }
    }

    // 5. Full-Width 992 Rear Lightbar
    const lightbarGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.62, 0.028, 0.012),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(lightbarGeo);
    const lightbar = new THREE.Mesh(lightbarGeo, taillightGlowMaterial);
    lightbar.position.set(0, rearProf.beltY - 0.075, -halfLen + 0.015);
    root.add(lightbar);
  } else if (carId === 'diablo10') {
    const noseProf = spec.profile(0.985);

    // 1. Twin Angular Y-Splitter Front Air Intakes
    const intakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.13, 0.024),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const finSplitGeo = new THREE.BoxGeometry(0.14, 0.11, 0.02);
    disposables.push(intakeGeo, finSplitGeo);
    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeo, darkMeshMaterial);
      intake.position.set(sx * (noseProf.halfW * 0.50), 0.24, halfLen - 0.11);
      intake.rotation.y = sx * 0.28;
      root.add(intake);

      const fSplit = new THREE.Mesh(finSplitGeo, bodyMaterial);
      fSplit.position.set(sx * (noseProf.halfW * 0.52), 0.24, halfLen - 0.085);
      fSplit.rotation.y = sx * 0.28;
      fSplit.rotation.z = sx * -0.45;
      root.add(fSplit);
    }

    // 2. Razor Wedge Y-Motif LED Headlamps
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.068, 0.016),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const yDrlCurve = (sx: number) =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * -0.10, 0.0, 0.052),
        new THREE.Vector3(sx * 0.02, 0.0, 0.055),
        new THREE.Vector3(sx * 0.11, 0.022, 0.052),
      ]);
    const yBranchCurve = (sx: number) =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.02, 0.0, 0.055),
        new THREE.Vector3(sx * 0.11, -0.022, 0.052),
      ]);
    disposables.push(hlGeo);
    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const mainTube = new THREE.TubeGeometry(yDrlCurve(sx), 10, 0.009, 6, false);
      const branchTube = new THREE.TubeGeometry(yBranchCurve(sx), 8, 0.009, 6, false);
      disposables.push(mainTube, branchTube);
      hlGroup.add(
        new THREE.Mesh(hlGeo, darkMeshMaterial),
        new THREE.Mesh(mainTube, headlightGlowMaterial),
        new THREE.Mesh(branchTube, headlightGlowMaterial)
      );
      hlGroup.position.set(sx * 0.60, 0.575, halfLen - 0.36);
      hlGroup.rotation.y = sx * 0.36;
      hlGroup.rotation.x = -0.38;
      root.add(hlGroup);
    }

    // 3. Hexagonal Side Intake Scoops + Rear Mid-Engine Bay Louvers
    const scoopSideGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.22, 0.03),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    scoopSideGeo.rotateY(Math.PI / 2);
    scoopSideGeo.translate(-0.025, 0, 0);
    const engineLouvreGeo = new THREE.BoxGeometry(0.86, 0.016, 0.085);
    disposables.push(scoopSideGeo, engineLouvreGeo);
    for (const sx of [-1, 1]) {
      const scoop = new THREE.Mesh(scoopSideGeo, darkMeshMaterial);
      scoop.position.set(sx * (spec.width * 0.455), 0.52, -0.58);
      root.add(scoop);
    }
    for (let k = 0; k < 5; k++) {
      const lz = -halfLen + 0.55 + k * 0.16;
      const lt = (lz + halfLen) / spec.length;
      const lFrame = evalCabinFrame(spec, lt);
      const louvre = new THREE.Mesh(engineLouvreGeo, carbonTrimMaterial);
      louvre.position.set(0, lFrame.centerY - 0.012, lz);
      louvre.rotation.x = -0.26;
      root.add(louvre);
    }

    // 4. Twin Y-Blade Rear LED Taillights
    const tailYGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.044, 0.016),
      { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(tailYGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tailYGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.52, rearProf.beltY - 0.08, -halfLen + 0.02);
      tl.rotation.y = sx * -0.18;
      root.add(tl);
    }
  } else if (carId === 'solaris') {
    const noseProf = spec.profile(0.985);

    // 1. Carbon Dihedral Front Splitter Cheeks
    const cheekGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.12, 0.036),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    disposables.push(cheekGeo);
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, carbonTrimMaterial);
      cheek.position.set(sx * (noseProf.halfW * 0.62), 0.23, halfLen - 0.14);
      cheek.rotation.y = sx * 0.36;
      root.add(cheek);
    }

    // 2. Signature Boomerang Crescent LED Headlamps
    const podGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.11, 0.034),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(podGeo);
    for (const sx of [-1, 1]) {
      const crescentCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * -0.11, -0.028, 0.058),
        new THREE.Vector3(sx * 0.04, 0.022, 0.062),
        new THREE.Vector3(sx * 0.11, 0.042, 0.056),
      ]);
      const crescentGeo = new THREE.TubeGeometry(crescentCurve, 14, 0.010, 8, false);
      disposables.push(crescentGeo);
      const hlGroup = new THREE.Group();
      hlGroup.add(
        new THREE.Mesh(podGeo, darkMeshMaterial),
        new THREE.Mesh(crescentGeo, headlightGlowMaterial)
      );
      hlGroup.position.set(sx * 0.61, 0.58, halfLen - 0.35);
      hlGroup.rotation.y = sx * 0.40;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);
    }

    // 3. Roof-Mounted Carbon Air Snorkel Scoop + Side Door Air Blades
    const snorkelGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.26, 0.095, 0.028),
      { depth: 0.42, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }
    );
    const bladeSideGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.62, 0.24, 0.04),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    bladeSideGeo.rotateY(Math.PI / 2);
    bladeSideGeo.translate(-0.022, 0, 0);
    disposables.push(snorkelGeo, bladeSideGeo);

    const snorkel = new THREE.Mesh(snorkelGeo, carbonTrimMaterial);
    snorkel.position.set(0, 1.24, -0.35);
    snorkel.castShadow = true;
    root.add(snorkel);

    for (const sx of [-1, 1]) {
      const sideScoop = new THREE.Mesh(bladeSideGeo, carbonTrimMaterial);
      sideScoop.position.set(sx * (spec.width * 0.435), 0.54, -0.45);
      root.add(sideScoop);
    }

    // 4. Flowing Curved Rear Perimeter LED Light Ribbon
    for (const sx of [-1, 1]) {
      const ribbonCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.16, rearProf.beltY - 0.11, -halfLen + 0.01),
        new THREE.Vector3(sx * 0.48, rearProf.beltY - 0.06, -halfLen + 0.04),
        new THREE.Vector3(sx * 0.66, rearProf.beltY - 0.14, -halfLen + 0.10),
      ]);
      const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 14, 0.013, 8, false);
      disposables.push(ribbonGeo);
      root.add(new THREE.Mesh(ribbonGeo, taillightGlowMaterial));
    }
  } else if (carId === 'skyline34') {
    const noseProf = spec.profile(0.99);

    // 1. Twin-Tier R34 Upper Grille & Lower Front Intercooler Mouth
    const upperGrilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.05, 0.082, 0.016),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const lowerMouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.18, 0.16, 0.028),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const fmicGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.68, 0.13, 0.015),
      { depth: 0.035, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    disposables.push(upperGrilleGeo, lowerMouthGeo, fmicGeo);
    const upperGrille = new THREE.Mesh(upperGrilleGeo, darkMeshMaterial);
    upperGrille.position.set(0, 0.49, halfLen - 0.015);
    root.add(upperGrille);

    const lowerMouth = new THREE.Mesh(lowerMouthGeo, darkMeshMaterial);
    lowerMouth.position.set(0, 0.25, halfLen - 0.02);
    root.add(lowerMouth);

    const fmic = new THREE.Mesh(fmicGeo, chromeTrimMaterial);
    fmic.position.set(0, 0.25, halfLen + 0.002);
    root.add(fmic);

    // 2. Angular R34 Xenon Headlamps + Hood V-Spec NACA Vent
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.088, 0.018),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const projOrbGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14);
    projOrbGeo.rotateX(Math.PI / 2);
    const nacaGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.18, 0.022),
      { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    nacaGeo.rotateX(Math.PI / 2);
    disposables.push(hlGeo, projOrbGeo, nacaGeo);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.06, 0.05]) {
        const orb = new THREE.Mesh(projOrbGeo, headlightGlowMaterial);
        orb.position.set(ox, 0, 0.044);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.56, 0.535, halfLen - 0.09);
      hlGroup.rotation.y = sx * 0.18;
      hlGroup.rotation.x = -0.14;
      root.add(hlGroup);
    }

    const naca = new THREE.Mesh(nacaGeo, carbonTrimMaterial);
    naca.position.set(0.18, 0.84, 1.05);
    naca.rotation.x = 0.14;
    root.add(naca);

    // 3. Signature Quad Circular Afterburner Taillight Rings (outer larger, inner smaller)
    const outerRingGeo = new THREE.TorusGeometry(0.064, 0.014, 10, 24);
    const innerRingGeo = new THREE.TorusGeometry(0.048, 0.012, 10, 24);
    const tlBackingGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.15, 0.025),
      { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(outerRingGeo, innerRingGeo, tlBackingGeo);
    for (const sx of [-1, 1]) {
      const backing = new THREE.Mesh(tlBackingGeo, darkMeshMaterial);
      backing.position.set(sx * 0.49, rearProf.beltY - 0.12, -halfLen - 0.005);
      backing.rotation.y = sx * -0.08;
      root.add(backing);

      const outerRing = new THREE.Mesh(outerRingGeo, taillightGlowMaterial);
      outerRing.position.set(sx * 0.58, rearProf.beltY - 0.12, -halfLen - 0.016);
      outerRing.rotation.y = sx * -0.08;
      const innerRing = new THREE.Mesh(innerRingGeo, taillightGlowMaterial);
      innerRing.position.set(sx * 0.40, rearProf.beltY - 0.12, -halfLen - 0.012);
      innerRing.rotation.y = sx * -0.08;
      root.add(outerRing, innerRing);
    }
  } else if (carId === 'valkyrie') {
    const noseProf = spec.profile(0.985);

    // 1. Massive Twin Venturi Front Splitter Tunnels + Nose Canards
    const tunnelGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.14, 0.03),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    disposables.push(tunnelGeo);
    for (const sx of [-1, 1]) {
      const tunnel = new THREE.Mesh(tunnelGeo, darkMeshMaterial);
      tunnel.position.set(sx * (noseProf.halfW * 0.52), 0.22, halfLen - 0.12);
      tunnel.rotation.y = sx * 0.34;
      root.add(tunnel);
    }

    // 2. Razor Blade LED Headlamps + Dorsal LMP Shark Fin + Roof Intake
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.042, 0.014),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    const bladeLightGeo = new THREE.CapsuleGeometry(0.009, 0.22, 4, 8);
    bladeLightGeo.rotateZ(Math.PI / 2);
    const sharkFinGeo = new THREE.BoxGeometry(0.022, 0.24, 1.05);
    const roofIntakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.09, 0.026),
      { depth: 0.38, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(hlGeo, bladeLightGeo, sharkFinGeo, roofIntakeGeo);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const bLight = new THREE.Mesh(bladeLightGeo, headlightGlowMaterial);
      bLight.position.z = 0.045;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), bLight);
      hlGroup.position.set(sx * 0.62, 0.60, halfLen - 0.36);
      hlGroup.rotation.y = sx * 0.40;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);
    }

    const roofScoop = new THREE.Mesh(roofIntakeGeo, carbonTrimMaterial);
    roofScoop.position.set(0, 1.21, -0.30);
    root.add(roofScoop);

    const sharkFin = new THREE.Mesh(sharkFinGeo, carbonTrimMaterial);
    sharkFin.position.set(0, 1.06, -1.10);
    sharkFin.rotation.x = 0.22;
    root.add(sharkFin);

    // 3. Full-Width Razor Laser Blade Taillight
    const rearLaserGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.56, 0.022, 0.010),
      { depth: 0.024, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    disposables.push(rearLaserGeo);
    const rearLaser = new THREE.Mesh(rearLaserGeo, taillightGlowMaterial);
    rearLaser.position.set(0, rearProf.beltY - 0.05, -halfLen + 0.01);
    root.add(rearLaser);
  } else if (carId === 'f40evo') {
    const noseProf = spec.profile(0.985);

    // 1. Twin Low Radiator Mouths + Quad Classic Rectangular Spotlamps
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.10, 0.02),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const quadLampGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.068, 0.016),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(mouthGeo, quadLampGeo);

    for (const sx of [-1, 1]) {
      const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
      mouth.position.set(sx * (noseProf.halfW * 0.45), 0.22, halfLen - 0.02);
      mouth.rotation.y = sx * 0.14;
      root.add(mouth);

      const lamp = new THREE.Mesh(quadLampGeo, headlightGlowMaterial);
      lamp.position.set(sx * 0.55, 0.41, halfLen - 0.05);
      lamp.rotation.y = sx * 0.18;
      root.add(lamp);
    }

    // 2. Signature Side NACA Intake Scoops + Hood NACA Ducts + Rear Engine Louvers
    const nacaGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.22, 0.15, 0.02),
      { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    nacaGeo.rotateX(Math.PI / 2);
    const sideScoopGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.50, 0.20, 0.028),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    sideScoopGeo.rotateY(Math.PI / 2);
    sideScoopGeo.translate(-0.022, 0, 0);
    const louverGeo = new THREE.BoxGeometry(0.88, 0.014, 0.075);
    disposables.push(nacaGeo, sideScoopGeo, louverGeo);

    for (const sx of [-1, 1]) {
      const hoodNaca = new THREE.Mesh(nacaGeo, darkMeshMaterial);
      hoodNaca.position.set(sx * 0.26, 0.69, halfLen - 0.56);
      hoodNaca.rotation.x = 0.24;
      root.add(hoodNaca);

      const sideNaca = new THREE.Mesh(sideScoopGeo, darkMeshMaterial);
      sideNaca.position.set(sx * (spec.width * 0.455), 0.50, -0.46);
      root.add(sideNaca);
    }
    for (let k = 0; k < 5; k++) {
      const lz = -halfLen + 0.52 + k * 0.16;
      const lFrame = evalCabinFrame(spec, (lz + halfLen) / spec.length);
      const louvre = new THREE.Mesh(louverGeo, darkMeshMaterial);
      louvre.position.set(0, lFrame.centerY - 0.012, lz);
      louvre.rotation.x = -0.22;
      root.add(louvre);
    }

    // 3. Quad Circular F40 Taillight Rings inside Black Mesh Fascia
    const rearGrilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.66, 0.16, 0.025),
      { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    const roundRingGeo = new THREE.TorusGeometry(0.056, 0.014, 10, 24);
    disposables.push(rearGrilleGeo, roundRingGeo);
    const rearGrille = new THREE.Mesh(rearGrilleGeo, darkMeshMaterial);
    rearGrille.position.set(0, rearProf.beltY - 0.11, -halfLen - 0.005);
    root.add(rearGrille);
    for (const sx of [-1, 1]) {
      for (const ox of [0.42, 0.60]) {
        const ring = new THREE.Mesh(roundRingGeo, taillightGlowMaterial);
        ring.position.set(sx * ox, rearProf.beltY - 0.11, -halfLen - 0.016);
        root.add(ring);
      }
    }
  } else if (carId === 'corvette8') {
    const noseProf = spec.profile(0.985);

    // 1. Tri-Aperture Fighter Nose Front Intakes
    const centerInGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 0.72, 0.12, 0.022),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const sideInGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.13, 0.024),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(centerInGeo, sideInGeo);
    const cIn = new THREE.Mesh(centerInGeo, darkMeshMaterial);
    cIn.position.set(0, 0.24, halfLen - 0.015);
    root.add(cIn);
    for (const sx of [-1, 1]) {
      const sIn = new THREE.Mesh(sideInGeo, darkMeshMaterial);
      sIn.position.set(sx * (noseProf.halfW * 0.58), 0.25, halfLen - 0.14);
      sIn.rotation.y = sx * 0.36;
      root.add(sIn);
    }

    // 2. Swept Boomerang Headlamps + Deep Side Wishbone Airblades
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.075, 0.02),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const drlBarGeo = new THREE.CapsuleGeometry(0.009, 0.24, 4, 8);
    drlBarGeo.rotateZ(Math.PI / 2);
    const wishboneGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.56, 0.26, 0.032),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    wishboneGeo.rotateY(Math.PI / 2);
    wishboneGeo.translate(-0.025, 0, 0);
    disposables.push(hlGeo, drlBarGeo, wishboneGeo);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const drl = new THREE.Mesh(drlBarGeo, headlightGlowMaterial);
      drl.position.set(0, -0.015, 0.054);
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), drl);
      hlGroup.position.set(sx * 0.60, 0.57, halfLen - 0.35);
      hlGroup.rotation.y = sx * 0.38;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);

      const wishbone = new THREE.Mesh(wishboneGeo, carbonTrimMaterial);
      wishbone.position.set(sx * (spec.width * 0.445), 0.52, -0.45);
      root.add(wishbone);
    }

    // 3. Quad Twin-Chevron Rear LED Taillights
    const chevGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.18, 0.065, 0.015),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(chevGeo);
    for (const sx of [-1, 1]) {
      for (const ox of [0.42, 0.62]) {
        const chev = new THREE.Mesh(chevGeo, taillightGlowMaterial);
        chev.position.set(sx * ox, rearProf.beltY - 0.09, -halfLen + 0.01);
        chev.rotation.y = sx * -0.14;
        root.add(chev);
      }
    }
  } else if (carId === 'viperacr') {
    const noseProf = spec.profile(0.985);

    // 1. Crosshair Viper Snout Grille + Dive Plane Front Canards
    const grilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.18, 0.14, 0.032),
      { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const crossVGeo = new THREE.BoxGeometry(0.04, 0.14, 0.02);
    const crossHGeo = new THREE.BoxGeometry(noseProf.halfW * 1.16, 0.032, 0.02);
    const canardGeo = new THREE.BoxGeometry(0.16, 0.014, 0.24);
    disposables.push(grilleGeo, crossVGeo, crossHGeo, canardGeo);

    const grille = new THREE.Mesh(grilleGeo, darkMeshMaterial);
    grille.position.set(0, 0.28, halfLen - 0.015);
    root.add(grille);
    const crossV = new THREE.Mesh(crossVGeo, bodyMaterial);
    crossV.position.set(0, 0.28, halfLen + 0.025);
    const crossH = new THREE.Mesh(crossHGeo, bodyMaterial);
    crossH.position.set(0, 0.28, halfLen + 0.025);
    root.add(crossV, crossH);

    for (const sx of [-1, 1]) {
      const canard = new THREE.Mesh(canardGeo, carbonTrimMaterial);
      canard.position.set(sx * (noseProf.halfW * 0.90), 0.26, halfLen - 0.18);
      canard.rotation.z = sx * -0.22;
      root.add(canard);
    }

    // 2. Angry Viper-Fang LED Headlamps + Massive Hood Extractor Louvers
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.075, 0.02),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const fangGeo = new THREE.CapsuleGeometry(0.009, 0.24, 4, 8);
    fangGeo.rotateZ(Math.PI / 2);
    const hoodVentGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.36, 0.024),
      { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    hoodVentGeo.rotateX(Math.PI / 2);
    disposables.push(hlGeo, fangGeo, hoodVentGeo);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const fang = new THREE.Mesh(fangGeo, headlightGlowMaterial);
      fang.position.set(0, -0.015, 0.054);
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), fang);
      hlGroup.position.set(sx * 0.61, 0.59, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.42;
      hlGroup.rotation.x = -0.32;
      root.add(hlGroup);

      const hVent = new THREE.Mesh(hoodVentGeo, darkMeshMaterial);
      hVent.position.set(sx * 0.32, 0.84, 0.72);
      hVent.rotation.x = 0.08;
      root.add(hVent);
    }

    // 3. Wide Horizontal Viper LED Taillight Blades
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.042, 0.016),
      { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(tlGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.49, rearProf.beltY - 0.08, -halfLen + 0.02);
      tl.rotation.y = sx * -0.22;
      root.add(tl);
    }
  } else if (carId === 'm4gt') {
    const noseProf = spec.profile(0.985);

    // 1. Twin Vertical Kidney Grilles + Outer Lower Brake Ducts
    const kidneyGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.32, 0.04),
      { depth: 0.042, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const kidneyTrimGeo = new THREE.BoxGeometry(0.21, 0.014, 0.016);
    const brakeDuctGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.22, 0.16, 0.025),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(kidneyGeo, kidneyTrimGeo, brakeDuctGeo);

    for (const sx of [-1, 1]) {
      const kidney = new THREE.Mesh(kidneyGeo, darkMeshMaterial);
      kidney.position.set(sx * 0.15, 0.35, halfLen - 0.01);
      kidney.rotation.y = sx * 0.06;
      root.add(kidney);

      for (let ky = 0.24; ky <= 0.46; ky += 0.055) {
        const slat = new THREE.Mesh(kidneyTrimGeo, carbonTrimMaterial);
        slat.position.set(sx * 0.15, ky, halfLen + 0.032);
        root.add(slat);
      }

      const bDuct = new THREE.Mesh(brakeDuctGeo, darkMeshMaterial);
      bDuct.position.set(sx * (noseProf.halfW * 0.64), 0.26, halfLen - 0.10);
      bDuct.rotation.y = sx * 0.26;
      root.add(bDuct);
    }

    // 2. Twin Laser Angel-Eye CSL Headlamps + Fender Breather Gills
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.088, 0.02),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const angelGeo = new THREE.TorusGeometry(0.032, 0.008, 8, 18, Math.PI * 1.4);
    const gillGeo = new THREE.BoxGeometry(0.02, 0.16, 0.065);
    disposables.push(hlGeo, angelGeo, gillGeo);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.065, 0.055]) {
        const angel = new THREE.Mesh(angelGeo, headlightGlowMaterial);
        angel.position.set(ox, -0.005, 0.052);
        angel.rotation.z = -Math.PI * 0.7;
        hlGroup.add(angel);
      }
      hlGroup.position.set(sx * 0.58, 0.61, halfLen - 0.14);
      hlGroup.rotation.y = sx * 0.24;
      hlGroup.rotation.x = -0.18;
      root.add(hlGroup);

      const gPosZ = spec.frontZ - 0.52;
      const gProf = spec.profile((gPosZ + halfLen) / spec.length);
      const gill = new THREE.Mesh(gillGeo, darkMeshMaterial);
      gill.position.set(sx * (gProf.halfW * 0.99), 0.56, gPosZ);
      root.add(gill);
    }

    // 3. Sculpted L-Blade OLED Rear Taillights
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.052, 0.016),
      { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(tlGeo);
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.51, rearProf.beltY - 0.08, -halfLen + 0.01);
      tl.rotation.y = sx * -0.16;
      root.add(tl);
    }
  } else if (carId === 'supra98') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Curved MK4 Intercooler Mouth + Twin Outer Brake Ducts
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.10, 0.17, 0.048),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3 }
    );
    const fmicGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.66, 0.13, 0.02),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    const ductGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.20, 0.11, 0.032),
      { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    disposables.push(mouthGeo, fmicGeo, ductGeo);

    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.25, halfLen - 0.015);
    root.add(mouth);
    const fmic = new THREE.Mesh(fmicGeo, chromeTrimMaterial);
    fmic.position.set(0, 0.25, halfLen + 0.008);
    root.add(fmic);
    for (const sx of [-1, 1]) {
      const duct = new THREE.Mesh(ductGeo, darkMeshMaterial);
      duct.position.set(sx * 0.58, 0.25, halfLen - 0.14);
      duct.rotation.y = sx * 0.40;
      root.add(duct);
    }

    // 2. Signature Smoked Bubble Quad-Projector MK4 Headlamps
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.095, 0.038),
      { depth: 0.055, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 3 }
    );
    const orbGeo = new THREE.SphereGeometry(0.024, 12, 10);
    disposables.push(hlGeo, orbGeo);
    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.085, -0.025, 0.035, 0.09]) {
        const orb = new THREE.Mesh(orbGeo, headlightGlowMaterial);
        orb.position.set(ox, 0, 0.055);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.57, 0.58, halfLen - 0.28);
      hlGroup.rotation.y = sx * 0.36;
      hlGroup.rotation.x = -0.30;
      root.add(hlGroup);
    }

    // 3. Quad-Pod Smoked MK4 Rear Taillight Clusters
    const clusterGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.11, 0.042),
      { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const podGlowGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.026, 16);
    podGlowGeo.rotateX(Math.PI / 2);
    disposables.push(clusterGeo, podGlowGeo);
    for (const sx of [-1, 1]) {
      const cluster = new THREE.Mesh(clusterGeo, darkMeshMaterial);
      cluster.position.set(sx * 0.50, rearProf.beltY - 0.09, -halfLen + 0.01);
      cluster.rotation.y = sx * -0.18;
      root.add(cluster);

      for (let k = 0; k < 4; k++) {
        const pod = new THREE.Mesh(podGlowGeo, taillightGlowMaterial);
        pod.position.set(
          sx * (0.35 + k * 0.092),
          rearProf.beltY - 0.09,
          -halfLen - 0.002 + k * 0.014
        );
        pod.rotation.y = sx * -0.18;
        root.add(pod);
      }
    }
  } else if (carId === 'nsx92') {
    const noseProf = spec.profile(0.985);

    // 1. Sleek Low NSX Front Chin Intake + Animated Pop-Up Headlamps
    const intakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.24, 0.12, 0.03),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const podHousingGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.26, 0.078, 0.02),
      { depth: 0.22, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }
    );
    const podLensGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.21, 0.06, 0.014),
      { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    const turnBarGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.22, 0.04, 0.014),
      { depth: 0.025, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    const sideIntakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.24, 0.032),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    sideIntakeGeo.rotateY(Math.PI / 2);
    sideIntakeGeo.translate(-0.022, 0, 0);
    disposables.push(intakeGeo, podHousingGeo, podLensGeo, turnBarGeo, sideIntakeGeo);

    const fIntake = new THREE.Mesh(intakeGeo, darkMeshMaterial);
    fIntake.position.set(0, 0.22, halfLen - 0.02);
    root.add(fIntake);

    const buildPopup = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.49, 0.515, halfLen - 0.36);
      const housing = new THREE.Mesh(podHousingGeo, bodyMaterial);
      housing.position.set(0, 0.028, 0.01);
      housing.castShadow = true;
      const lens = new THREE.Mesh(podLensGeo, headlightGlowMaterial);
      lens.position.set(0, 0.028, 0.225);
      pivot.add(housing, lens);
      pivot.rotation.x = initialSkin.popupsOpen ? -0.44 : 0.0;
      root.add(pivot);
      return pivot;
    };
    popupLeftPivot = buildPopup(-1);
    popupRightPivot = buildPopup(1);

    for (const sx of [-1, 1]) {
      const turn = new THREE.Mesh(turnBarGeo, headlightGlowMaterial);
      turn.position.set(sx * 0.54, 0.34, halfLen - 0.04);
      turn.rotation.y = sx * 0.22;
      root.add(turn);

      const sIntake = new THREE.Mesh(sideIntakeGeo, darkMeshMaterial);
      sIntake.position.set(sx * (spec.width * 0.455), 0.50, -0.42);
      root.add(sIntake);
    }

    // 2. Iconic Full-Width Smoked NSX Rear Light Bar
    const rearBarGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.66, 0.088, 0.02),
      { depth: 0.024, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(rearBarGeo);
    const rearBar = new THREE.Mesh(rearBarGeo, taillightGlowMaterial);
    rearBar.position.set(0, rearProf.beltY - 0.09, -halfLen - 0.005);
    root.add(rearBar);
  } else if (carId === 'rx7fd') {
    const noseProf = spec.profile(0.985);

    // 1. Smile Lower Radiator Opening + Twin Oil Cooler Cheek Ducts
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 0.96, 0.14, 0.044),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const cheekGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.19, 0.095, 0.028),
      { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const podHousingGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.08, 0.022),
      { depth: 0.20, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }
    );
    const podLensGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.19, 0.062, 0.015),
      { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    const comboLampGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.18, 0.044, 0.018),
      { depth: 0.025, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    disposables.push(mouthGeo, cheekGeo, podHousingGeo, podLensGeo, comboLampGeo);

    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.23, halfLen - 0.018);
    root.add(mouth);

    const buildPopup = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.47, 0.515, halfLen - 0.34);
      const housing = new THREE.Mesh(podHousingGeo, bodyMaterial);
      housing.position.set(0, 0.028, 0.01);
      housing.castShadow = true;
      const lens = new THREE.Mesh(podLensGeo, headlightGlowMaterial);
      lens.position.set(0, 0.028, 0.205);
      pivot.add(housing, lens);
      pivot.rotation.x = initialSkin.popupsOpen ? -0.44 : 0.0;
      root.add(pivot);
      return pivot;
    };
    popupLeftPivot = buildPopup(-1);
    popupRightPivot = buildPopup(1);

    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, darkMeshMaterial);
      cheek.position.set(sx * 0.54, 0.24, halfLen - 0.14);
      cheek.rotation.y = sx * 0.36;
      root.add(cheek);

      const combo = new THREE.Mesh(comboLampGeo, headlightGlowMaterial);
      combo.position.set(sx * 0.52, 0.36, halfLen - 0.06);
      combo.rotation.y = sx * 0.30;
      root.add(combo);
    }

    // 2. Signature FD3S Spirit R Full-Width Smoked Taillight Bar + Triple Circular Rings
    const barGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.56, 0.10, 0.036),
      { depth: 0.024, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    const ringGeo = new THREE.TorusGeometry(0.032, 0.008, 8, 18);
    disposables.push(barGeo, ringGeo);
    const bar = new THREE.Mesh(barGeo, darkMeshMaterial);
    bar.position.set(0, rearProf.beltY - 0.09, -halfLen + 0.01);
    root.add(bar);

    for (const sx of [-1, 1]) {
      for (const ox of [0.34, 0.45, 0.56]) {
        const ring = new THREE.Mesh(ringGeo, taillightGlowMaterial);
        ring.position.set(sx * ox, rearProf.beltY - 0.09, -halfLen - 0.005);
        root.add(ring);
      }
    }
  } else if (carId === 'aventador') {
    const noseProf = spec.profile(0.985);

    // 1. Massive Twin Angular SVJ Intakes + Dual Center Nose Nostrils
    const inGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.48, 0.15, 0.022),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const nostrilGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.18, 0.055, 0.012),
      { depth: 0.035, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.068, 0.015),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const yBarGeo = new THREE.CapsuleGeometry(0.009, 0.24, 4, 8);
    yBarGeo.rotateZ(Math.PI / 2);
    const sideInGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.56, 0.24, 0.026),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    sideInGeo.rotateY(Math.PI / 2);
    sideInGeo.translate(-0.025, 0, 0);
    const svjTailGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.048, 0.016),
      { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(inGeo, nostrilGeo, hlGeo, yBarGeo, sideInGeo, svjTailGeo);

    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(inGeo, darkMeshMaterial);
      intake.position.set(sx * (noseProf.halfW * 0.50), 0.24, halfLen - 0.12);
      intake.rotation.y = sx * 0.28;
      root.add(intake);

      const nos = new THREE.Mesh(nostrilGeo, darkMeshMaterial);
      nos.position.set(sx * 0.14, 0.42, halfLen - 0.06);
      root.add(nos);

      const hlGroup = new THREE.Group();
      const yBar = new THREE.Mesh(yBarGeo, headlightGlowMaterial);
      yBar.position.z = 0.052;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), yBar);
      hlGroup.position.set(sx * 0.62, 0.57, halfLen - 0.36);
      hlGroup.rotation.y = sx * 0.38;
      hlGroup.rotation.x = -0.36;
      root.add(hlGroup);

      const sIn = new THREE.Mesh(sideInGeo, darkMeshMaterial);
      sIn.position.set(sx * (spec.width * 0.455), 0.52, -0.55);
      root.add(sIn);

      const tl = new THREE.Mesh(svjTailGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.54, rearProf.beltY - 0.08, -halfLen + 0.02);
      tl.rotation.y = sx * -0.18;
      root.add(tl);
    }
  } else if (carId === 'koenig') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Carbon Megacar Splitter + Vertical Fang Headlamps + Center Dorsal Aero Fin
    const inGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.12, 0.13, 0.032),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.064, 0.02),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const fangGeo = new THREE.CapsuleGeometry(0.009, 0.22, 4, 8);
    fangGeo.rotateZ(Math.PI / 2);
    const finGeo = new THREE.BoxGeometry(0.024, 0.20, 0.90);
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.36, 0.045, 0.016),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(inGeo, hlGeo, fangGeo, finGeo, tlGeo);

    const fIn = new THREE.Mesh(inGeo, darkMeshMaterial);
    fIn.position.set(0, 0.24, halfLen - 0.02);
    root.add(fIn);

    const dorsalFin = new THREE.Mesh(finGeo, carbonTrimMaterial);
    dorsalFin.position.set(0, 1.05, -1.15);
    dorsalFin.rotation.x = 0.20;
    root.add(dorsalFin);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const fang = new THREE.Mesh(fangGeo, headlightGlowMaterial);
      fang.position.z = 0.05;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), fang);
      hlGroup.position.set(sx * 0.60, 0.58, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.38;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);

      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.52, rearProf.beltY - 0.08, -halfLen + 0.02);
      tl.rotation.y = sx * -0.20;
      root.add(tl);
    }
  } else if (carId === 'pagani') {
    const noseProf = spec.profile(0.985);

    // 1. Zonda Front Chin Intake + Teardrop Quad-Orb Headlamps + Roof Snorkel + Side Scoops
    const inGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.08, 0.13, 0.036),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.11, 0.04),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }
    );
    const orbGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const snorkelGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.26, 0.095, 0.028),
      { depth: 0.44, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }
    );
    const ringTailGeo = new THREE.TorusGeometry(0.036, 0.010, 8, 20);
    const quadRingGeo = new THREE.TorusGeometry(0.11, 0.016, 10, 28);
    disposables.push(inGeo, hlGeo, orbGeo, snorkelGeo, ringTailGeo, quadRingGeo);

    const fIn = new THREE.Mesh(inGeo, darkMeshMaterial);
    fIn.position.set(0, 0.24, halfLen - 0.02);
    root.add(fIn);

    const roofScoop = new THREE.Mesh(snorkelGeo, carbonTrimMaterial);
    roofScoop.position.set(0, 1.21, -0.35);
    root.add(roofScoop);

    // Iconic Zonda Central Circular Exhaust Housing Ring
    const quadHousing = new THREE.Mesh(quadRingGeo, carbonTrimMaterial);
    quadHousing.position.set(0, rearProf.beltY - 0.16, -halfLen - 0.005);
    root.add(quadHousing);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const [ox, oy] of [[-0.04, 0.02], [0.04, 0.02], [-0.04, -0.02], [0.04, -0.02]]) {
        const orb = new THREE.Mesh(orbGeo, headlightGlowMaterial);
        orb.position.set(ox, oy, 0.052);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.60, 0.58, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.36;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);

      for (const ox of [0.42, 0.54, 0.66]) {
        const tr = new THREE.Mesh(ringTailGeo, taillightGlowMaterial);
        tr.position.set(sx * ox, rearProf.beltY - 0.09, -halfLen + 0.01);
        tr.rotation.y = sx * -0.16;
        root.add(tr);
      }
    }
  } else if (carId === 'ferrari812') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Slatted Italian V12 GT Mouth + Vertical Swept Headlamps + Quad Round Taillights
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.24, 0.16, 0.036),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.078, 0.024),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const drlGeo = new THREE.CapsuleGeometry(0.009, 0.24, 4, 8);
    drlGeo.rotateZ(Math.PI / 2);
    const hoodBladeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.84, 0.12, 0.024),
      { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    hoodBladeGeo.rotateX(Math.PI / 2);
    const ringGeo = new THREE.TorusGeometry(0.058, 0.015, 10, 24);
    disposables.push(mouthGeo, hlGeo, drlGeo, hoodBladeGeo, ringGeo);

    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.27, halfLen - 0.015);
    root.add(mouth);

    const hoodBlade = new THREE.Mesh(hoodBladeGeo, carbonTrimMaterial);
    hoodBlade.position.set(0, 0.85, 0.65);
    hoodBlade.rotation.x = 0.08;
    root.add(hoodBlade);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const drl = new THREE.Mesh(drlGeo, headlightGlowMaterial);
      drl.position.z = 0.054;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), drl);
      hlGroup.position.set(sx * 0.61, 0.63, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.44;
      hlGroup.rotation.x = -0.32;
      root.add(hlGroup);

      for (const ox of [0.42, 0.60]) {
        const ring = new THREE.Mesh(ringGeo, taillightGlowMaterial);
        ring.position.set(sx * ox, rearProf.beltY - 0.09, -halfLen + 0.01);
        ring.rotation.y = sx * -0.14;
        root.add(ring);
      }
    }
  } else if (carId === 'audir8') {
    const noseProf = spec.profile(0.985);

    // 1. Hexagonal Singleframe Front Grille + Iconic R8 Carbon Sideblades + Laser Matrix Lamps
    const grilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 0.96, 0.22, 0.032),
      { depth: 0.042, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const sideIntakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.14, 0.024),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.078, 0.018),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const drlGeo = new THREE.CapsuleGeometry(0.009, 0.24, 4, 8);
    drlGeo.rotateZ(Math.PI / 2);
    const sidebladeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.46, 0.42, 0.03),
      { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    sidebladeGeo.rotateY(Math.PI / 2);
    sidebladeGeo.translate(-0.016, 0, 0);
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.048, 0.014),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(grilleGeo, sideIntakeGeo, hlGeo, drlGeo, sidebladeGeo, tlGeo);

    const grille = new THREE.Mesh(grilleGeo, darkMeshMaterial);
    grille.position.set(0, 0.30, halfLen - 0.015);
    root.add(grille);

    for (const sx of [-1, 1]) {
      const sIn = new THREE.Mesh(sideIntakeGeo, darkMeshMaterial);
      sIn.position.set(sx * (noseProf.halfW * 0.62), 0.27, halfLen - 0.12);
      sIn.rotation.y = sx * 0.30;
      root.add(sIn);

      const hlGroup = new THREE.Group();
      const drl = new THREE.Mesh(drlGeo, headlightGlowMaterial);
      drl.position.z = 0.052;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), drl);
      hlGroup.position.set(sx * 0.58, 0.58, halfLen - 0.24);
      hlGroup.rotation.y = sx * 0.28;
      hlGroup.rotation.x = -0.26;
      root.add(hlGroup);

      const blade = new THREE.Mesh(sidebladeGeo, carbonTrimMaterial);
      blade.position.set(sx * (spec.width * 0.455), 0.58, -0.52);
      root.add(blade);

      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.50, rearProf.beltY - 0.08, -halfLen + 0.01);
      tl.rotation.y = sx * -0.14;
      root.add(tl);
    }
  } else if (carId === 'astonv12') {
    const noseProf = spec.profile(0.985);

    // 1. Iconic Wide Aston Horizontal-Mesh Grille + Sleek Continuous Curved Rear Light Blade
    const grilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.18, 0.20, 0.048),
      { depth: 0.042, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3 }
    );
    const barMeshGeo = new THREE.BoxGeometry(noseProf.halfW * 1.12, 0.012, 0.016);
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.30, 0.072, 0.026),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const drlGeo = new THREE.CapsuleGeometry(0.009, 0.22, 4, 8);
    drlGeo.rotateZ(Math.PI / 2);
    const strakeGeo = new THREE.BoxGeometry(0.02, 0.06, 0.28);
    const rearBladeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.58, 0.024, 0.010),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(grilleGeo, barMeshGeo, hlGeo, drlGeo, strakeGeo, rearBladeGeo);

    const grille = new THREE.Mesh(grilleGeo, darkMeshMaterial);
    grille.position.set(0, 0.29, halfLen - 0.015);
    root.add(grille);
    for (const gy of [0.24, 0.29, 0.34]) {
      const slat = new THREE.Mesh(barMeshGeo, chromeTrimMaterial);
      slat.position.set(0, gy, halfLen + 0.028);
      root.add(slat);
    }

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const drl = new THREE.Mesh(drlGeo, headlightGlowMaterial);
      drl.position.z = 0.052;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), drl);
      hlGroup.position.set(sx * 0.60, 0.62, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.44;
      hlGroup.rotation.x = -0.32;
      root.add(hlGroup);

      const gZ = spec.frontZ - 0.50;
      const gProf = spec.profile((gZ + halfLen) / spec.length);
      const strake = new THREE.Mesh(strakeGeo, carbonTrimMaterial);
      strake.position.set(sx * (gProf.halfW * 0.99), 0.58, gZ);
      root.add(strake);
    }

    const rBlade = new THREE.Mesh(rearBladeGeo, taillightGlowMaterial);
    rBlade.position.set(0, rearProf.beltY - 0.075, -halfLen + 0.01);
    root.add(rBlade);
  } else if (carId === 'fordgt') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Low GT Nose + Dual Hood Extractor Nostrils + Flying Buttress Bridges + Twin Round Taillights
    const intakeGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.10, 0.14, 0.034),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.24, 0.10, 0.028),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const projGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const hoodExtractGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.26, 0.18, 0.028),
      { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    hoodExtractGeo.rotateX(Math.PI / 2);
    const buttressGeo = new THREE.BoxGeometry(0.10, 0.12, 0.85);
    const rearRingGeo = new THREE.TorusGeometry(0.088, 0.018, 12, 28);
    disposables.push(intakeGeo, hlGeo, projGeo, hoodExtractGeo, buttressGeo, rearRingGeo);

    const fIn = new THREE.Mesh(intakeGeo, darkMeshMaterial);
    fIn.position.set(0, 0.24, halfLen - 0.015);
    root.add(fIn);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const oy of [-0.022, 0.022]) {
        const p = new THREE.Mesh(projGeo, headlightGlowMaterial);
        p.position.set(0, oy, 0.052);
        hlGroup.add(p);
      }
      hlGroup.position.set(sx * 0.60, 0.58, halfLen - 0.34);
      hlGroup.rotation.y = sx * 0.36;
      hlGroup.rotation.x = -0.34;
      root.add(hlGroup);

      const hEx = new THREE.Mesh(hoodExtractGeo, darkMeshMaterial);
      hEx.position.set(sx * 0.24, 0.76, halfLen - 0.58);
      hEx.rotation.x = 0.24;
      root.add(hEx);

      // Signature Ford GT Flying Buttress wing bridge connecting roof C-pillar to rear haunch
      const buttress = new THREE.Mesh(buttressGeo, bodyMaterial);
      buttress.position.set(sx * 0.66, 0.96, -0.96);
      buttress.rotation.x = 0.22;
      buttress.rotation.y = sx * -0.14;
      buttress.castShadow = true;
      root.add(buttress);

      const ring = new THREE.Mesh(rearRingGeo, taillightGlowMaterial);
      ring.position.set(sx * 0.54, rearProf.beltY - 0.10, -halfLen + 0.005);
      ring.rotation.y = sx * -0.10;
      root.add(ring);
    }
  } else if (carId === 'mustang500') {
    const noseProf = spec.profile(0.985);

    // 1. Double-Tier Hexagonal Blacked-Out Cobra Grille + Tri-Bar Slash Headlamps + Tri-Bar Taillights
    const upperGrilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.18, 0.17, 0.032),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const lowerGrilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.08, 0.13, 0.026),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.088, 0.02),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const slashGeo = new THREE.BoxGeometry(0.022, 0.062, 0.018);
    const louverGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.68, 0.28, 0.028),
      { depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    louverGeo.rotateX(Math.PI / 2);
    const triBarGeo = new THREE.BoxGeometry(0.045, 0.14, 0.028);
    disposables.push(upperGrilleGeo, lowerGrilleGeo, hlGeo, slashGeo, louverGeo, triBarGeo);

    const uGrille = new THREE.Mesh(upperGrilleGeo, darkMeshMaterial);
    uGrille.position.set(0, 0.44, halfLen - 0.015);
    const lGrille = new THREE.Mesh(lowerGrilleGeo, darkMeshMaterial);
    lGrille.position.set(0, 0.25, halfLen - 0.02);
    const hoodLouver = new THREE.Mesh(louverGeo, carbonTrimMaterial);
    hoodLouver.position.set(0, 0.87, 0.92);
    hoodLouver.rotation.x = 0.12;
    root.add(uGrille, lGrille, hoodLouver);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.07, 0.0, 0.07]) {
        const slash = new THREE.Mesh(slashGeo, headlightGlowMaterial);
        slash.position.set(ox, 0, 0.052);
        slash.rotation.z = sx * 0.24;
        hlGroup.add(slash);
      }
      hlGroup.position.set(sx * 0.59, 0.58, halfLen - 0.12);
      hlGroup.rotation.y = sx * 0.20;
      hlGroup.rotation.x = -0.16;
      root.add(hlGroup);

      for (const ox of [0.38, 0.48, 0.58]) {
        const bar = new THREE.Mesh(triBarGeo, taillightGlowMaterial);
        bar.position.set(sx * ox, rearProf.beltY - 0.10, -halfLen + 0.005);
        bar.rotation.y = sx * -0.10;
        root.add(bar);
      }
    }
  } else if (carId === 'taycan') {
    // 1. Clean Seamless EV Nose + Vertical Air-Curtain Cheek Channels + Matrix Headlamps + Full-Width Laser Bar
    const cheekGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.18, 0.22, 0.03),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.28, 0.068, 0.02),
      { depth: 0.044, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const pipGeo = new THREE.SphereGeometry(0.016, 10, 8);
    const evBarGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(rearProf.halfW * 1.62, 0.032, 0.012),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(cheekGeo, hlGeo, pipGeo, evBarGeo);

    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, darkMeshMaterial);
      cheek.position.set(sx * 0.59, 0.34, halfLen - 0.16);
      cheek.rotation.y = sx * 0.38;
      root.add(cheek);

      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const [ox, oy] of [[-0.04, 0.015], [0.04, 0.015], [-0.04, -0.015], [0.04, -0.015]]) {
        const pip = new THREE.Mesh(pipGeo, headlightGlowMaterial);
        pip.position.set(ox, oy, 0.048);
        hlGroup.add(pip);
      }
      hlGroup.position.set(sx * 0.59, 0.56, halfLen - 0.32);
      hlGroup.rotation.y = sx * 0.34;
      hlGroup.rotation.x = -0.28;
      root.add(hlGroup);
    }

    const evBar = new THREE.Mesh(evBarGeo, taillightGlowMaterial);
    evBar.position.set(0, rearProf.beltY - 0.075, -halfLen + 0.01);
    root.add(evBar);
  } else if (carId === 'gtr35') {
    const noseProf = spec.profile(0.985);

    // 1. Wide V-Motion Trapezoidal Carbon Grille + Lightning Bolt Headlamps + Quad Halo Taillights
    const grilleGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.06, 0.30, 0.034),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.088, 0.022),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const boltGeo = new THREE.CapsuleGeometry(0.009, 0.22, 4, 8);
    boltGeo.rotateZ(Math.PI / 2);
    const nacaGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.20, 0.16, 0.02),
      { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }
    );
    nacaGeo.rotateX(Math.PI / 2);
    const outerRingGeo = new THREE.TorusGeometry(0.064, 0.014, 10, 24);
    const innerRingGeo = new THREE.TorusGeometry(0.050, 0.012, 10, 24);
    disposables.push(grilleGeo, hlGeo, boltGeo, nacaGeo, outerRingGeo, innerRingGeo);

    const grille = new THREE.Mesh(grilleGeo, darkMeshMaterial);
    grille.position.set(0, 0.34, halfLen - 0.015);
    root.add(grille);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      const bolt = new THREE.Mesh(boltGeo, headlightGlowMaterial);
      bolt.position.z = 0.054;
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial), bolt);
      hlGroup.position.set(sx * 0.58, 0.60, halfLen - 0.18);
      hlGroup.rotation.y = sx * 0.24;
      hlGroup.rotation.x = -0.22;
      root.add(hlGroup);

      const naca = new THREE.Mesh(nacaGeo, carbonTrimMaterial);
      naca.position.set(sx * 0.26, 0.85, 0.96);
      naca.rotation.x = 0.12;
      root.add(naca);

      const oRing = new THREE.Mesh(outerRingGeo, taillightGlowMaterial);
      oRing.position.set(sx * 0.58, rearProf.beltY - 0.11, -halfLen + 0.005);
      oRing.rotation.y = sx * -0.10;
      const iRing = new THREE.Mesh(innerRingGeo, taillightGlowMaterial);
      iRing.position.set(sx * 0.40, rearProf.beltY - 0.11, -halfLen + 0.008);
      iRing.rotation.y = sx * -0.10;
      root.add(oRing, iRing);
    }
  } else if (carId === 'silvia15') {
    const noseProf = spec.profile(0.985);

    // 1. S15 Aero Intercooler Mouth + Cat-Eye Swept Projector Headlamps + Dual-Bar Taillights
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.12, 0.15, 0.034),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const fmicGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.64, 0.12, 0.018),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.085, 0.022),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const orbGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.088, 0.024),
      { depth: 0.028, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(mouthGeo, fmicGeo, hlGeo, orbGeo, tlGeo);

    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.24, halfLen - 0.018);
    const fmic = new THREE.Mesh(fmicGeo, chromeTrimMaterial);
    fmic.position.set(0, 0.24, halfLen + 0.004);
    root.add(mouth, fmic);

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.055, 0.055]) {
        const orb = new THREE.Mesh(orbGeo, headlightGlowMaterial);
        orb.position.set(ox, 0, 0.052);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.56, 0.55, halfLen - 0.20);
      hlGroup.rotation.y = sx * 0.28;
      hlGroup.rotation.x = -0.24;
      root.add(hlGroup);

      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.48, rearProf.beltY - 0.09, -halfLen + 0.005);
      tl.rotation.y = sx * -0.12;
      root.add(tl);
    }
  } else if (carId === 'evo9') {
    const noseProf = spec.profile(0.985);

    // 1. Wide Rally FMIC Mouth + Angry HID Headlamps + Hood Extractor Vent + Roof Vortex Fins
    const mouthGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(noseProf.halfW * 1.18, 0.19, 0.026),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
    );
    const fmicGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.68, 0.14, 0.016),
      { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    const hlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.32, 0.088, 0.018),
      { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }
    );
    const orbGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const hoodScoopGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.56, 0.24, 0.024),
      { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }
    );
    hoodScoopGeo.rotateX(Math.PI / 2);
    const vortexGeo = new THREE.BoxGeometry(0.014, 0.026, 0.065);
    const tlGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.42, 0.11, 0.022),
      { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }
    );
    disposables.push(mouthGeo, fmicGeo, hlGeo, orbGeo, hoodScoopGeo, vortexGeo, tlGeo);

    const mouth = new THREE.Mesh(mouthGeo, darkMeshMaterial);
    mouth.position.set(0, 0.27, halfLen - 0.018);
    const fmic = new THREE.Mesh(fmicGeo, chromeTrimMaterial);
    fmic.position.set(0, 0.27, halfLen + 0.005);
    const hVent = new THREE.Mesh(hoodScoopGeo, darkMeshMaterial);
    hVent.position.set(0, 0.85, 0.96);
    hVent.rotation.x = 0.12;
    root.add(mouth, fmic, hVent);

    // Signature Evo IX Roof Vortex Generator Fins
    const roofRearZ = -halfLen + spec.tRoofRear * spec.length;
    const roofFrame = evalCabinFrame(spec, spec.tRoofRear + 0.01);
    for (let vx = -0.36; vx <= 0.361; vx += 0.12) {
      const vFin = new THREE.Mesh(vortexGeo, carbonTrimMaterial);
      vFin.position.set(vx, roofFrame.centerY + 0.012, roofRearZ + 0.04);
      root.add(vFin);
    }

    for (const sx of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.add(new THREE.Mesh(hlGeo, darkMeshMaterial));
      for (const ox of [-0.055, 0.055]) {
        const orb = new THREE.Mesh(orbGeo, headlightGlowMaterial);
        orb.position.set(ox, 0, 0.052);
        hlGroup.add(orb);
      }
      hlGroup.position.set(sx * 0.56, 0.54, halfLen - 0.10);
      hlGroup.rotation.y = sx * 0.18;
      hlGroup.rotation.x = -0.14;
      root.add(hlGroup);

      const tl = new THREE.Mesh(tlGeo, taillightGlowMaterial);
      tl.position.set(sx * 0.48, rearProf.beltY - 0.10, -halfLen + 0.005);
      tl.rotation.y = sx * -0.08;
      root.add(tl);
    }
  }

  // 8. Four Precision Wheels
  const frontWheels: THREE.Group[] = [];
  const wheelMeshes: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];

  const wheelConfigs = [
    { x: -spec.trackFront, z: spec.frontZ, isFront: true, isLeft: true },
    { x: spec.trackFront, z: spec.frontZ, isFront: true, isLeft: false },
    { x: -spec.trackRear, z: spec.rearZ, isFront: false, isLeft: true },
    { x: spec.trackRear, z: spec.rearZ, isFront: false, isLeft: false },
  ];

  const camberRad = THREE.MathUtils.degToRad(initialSkin.camberAngle);
  const steerRad = THREE.MathUtils.degToRad(initialSkin.steerAngle);

  for (const wc of wheelConfigs) {
    const { steerPivot, camberPivot, spinPivot } = buildWheelAssembly(
      spec,
      wc.isFront,
      wc.isLeft,
      tireMaterial,
      wheelRimMaterial,
      rimLipMaterial,
      rotorMaterial,
      caliperMaterial,
      disposables
    );
    steerPivot.position.set(wc.x, spec.wheelRadius, wc.z);
    camberPivot.rotation.z = wc.isLeft ? -camberRad : camberRad;
    if (wc.isFront) {
      steerPivot.rotation.y = steerRad;
      frontWheels.push(steerPivot);
    }
    wheelMeshes.push(camberPivot);
    wheelSpinGroups.push(spinPivot);
    root.add(steerPivot);
  }

  // Move non-wheel body/greenhouse/aero parts into chassisGroup for realistic suspension pitch & roll
  const toMove = root.children.filter(
    (c) =>
      c !== chassisGroup &&
      !frontWheels.includes(c as THREE.Group) &&
      !c.children.some((ch) => wheelMeshes.includes(ch as THREE.Group))
  );
  for (const child of toMove) {
    chassisGroup.add(child);
  }

  return {
    root,
    chassisGroup,
    bodyMaterial,
    accentMaterial,
    carbonTrimMaterial,
    glassMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    caliperMaterial,
    headlightGlowMaterial,
    taillightGlowMaterial,
    reverseLightMaterial,
    wheelRadius: spec.wheelRadius,
    frontWheels,
    wheelMeshes,
    wheelSpinGroups,
    wingGroup,
    popupLeftPivot,
    popupRightPivot,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
