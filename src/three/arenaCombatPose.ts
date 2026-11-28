import type { ArenaWeaponId } from '../types/arena';
import type { JointEulerDeg, JointId, RigPoseMap } from '../types/rig';
import { createZeroPose } from '../types/rig';

export interface CombatPoseInput {
  time: number;
  weapon: ArenaWeaponId;
  moveSpeedNorm: number; // 0..1
  strafeNorm: number; // -1..+1
  forwardNorm: number; // -1..+1
  isAirborne: boolean;
  velY: number;
  isSliding: boolean;
  slideBlend?: number; // 0..1 smooth slide entry/exit blend
  aimPitchDeg: number; // camera vertical look pitch in degrees (+ = up, - = down)
  isAiming: boolean;
  combatReady?: number; // 0..1 (1 when aiming or actively firing, 0 during free two-handed sprint)
  recoil: number; // 0..1
  isReloading: boolean;
  reloadProgress: number; // 0..1
  switchProgress?: number; // 0..1 weapon switch animation (0..0.38 holster, 0.38..1 draw)
  isSwitching?: boolean;
  meleeSwingProgress: number; // 0..1
  meleeComboIndex: number;
  isHeavyMelee: boolean;
  abilityBurst: number; // 0..1 when Surge Nova fires
}

export interface CombatPoseResult {
  pose: RigPoseMap;
  rootOffsetY: number;
  rootPitchX: number;
  rootYawY: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function blendJoint(a: JointEulerDeg, b: JointEulerDeg, t: number): JointEulerDeg {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

/**
 * Composes a layered Lower-Body (idle / run & strafe / jump / smooth long low-profile slide)
 * + Upper-Body (natural shoulder-level TWO-HANDED Surge Gun & Big Surge Blaster firing,
 * 4-stage magazine-eject/insert/bolt-rack reloading, 2-phase weapon-switch holster/draw,
 * and Combat Scissors 3-hit snip-slash combos).
 */
export function composeCombatPose(input: CombatPoseInput): CombatPoseResult {
  const pose = createZeroPose();
  const t = input.time;
  const slideT = input.slideBlend !== undefined ? input.slideBlend : input.isSliding ? 1 : 0;

  let baseOffsetY = 0;
  let basePitchX = 0;
  const rootYawY = 0;

  // =========================================================================
  // 1. BASE LOWER BODY (Standing / Running / Airborne)
  // =========================================================================
  const spd = Math.min(1, input.moveSpeedNorm);
  const combatReady = input.combatReady ?? (input.isAiming || input.recoil > 0.03 ? 1 : 0);
  const runFreq = input.isAiming ? 8.8 : 11.8;
  const runPhase = t * runFreq;

  if (input.isAirborne && slideT < 0.5) {
    const riseFactor = Math.max(-1, Math.min(1, input.velY / 15));
    basePitchX = riseFactor * 5;
    pose.pelvis = { x: 4, y: 0, z: 0 };

    pose.rightHip = { x: -46 - riseFactor * 14, y: 4, z: -6 };
    pose.rightKnee = { x: 64 + riseFactor * 16, y: 0, z: 0 };
    pose.rightAnkle = { x: 18, y: 0, z: 0 };

    pose.leftHip = { x: 14 - riseFactor * 10, y: -4, z: 6 };
    pose.leftKnee = { x: 46 + riseFactor * 12, y: 0, z: 0 };
    pose.leftAnkle = { x: 22, y: 0, z: 0 };
  } else if (spd > 0.08) {
    // Clean, symmetric straight-forward athletic running legs (zero crooked sideways twist!)
    const sprintBoost = 1 - combatReady * 0.22;
    const stride = Math.sin(runPhase) * (input.isAiming ? 34 : 54) * spd * sprintBoost;
    const oppStride = -stride;

    baseOffsetY = Math.abs(Math.sin(runPhase)) * 0.14 * spd - 0.07 * spd;
    basePitchX = input.forwardNorm * (input.isAiming ? 5.0 : 8.5) * spd;

    const strafeHipZ = input.strafeNorm * 10 * spd;
    pose.pelvis = {
      x: 4 * spd,
      y: Math.sin(runPhase) * 4 * spd - input.strafeNorm * 10 * spd,
      z: -input.strafeNorm * 5 * spd,
    };

    pose.rightHip = { x: stride, y: 0, z: -2 + strafeHipZ };
    pose.rightKnee = { x: Math.max(8, -Math.cos(runPhase) * 50 * spd + 26 * spd), y: 0, z: 0 };
    pose.rightAnkle = { x: -stride * 0.26 + Math.max(0, Math.cos(runPhase)) * 12 * spd, y: 0, z: 0 };

    pose.leftHip = { x: oppStride, y: 0, z: 2 + strafeHipZ };
    pose.leftKnee = { x: Math.max(8, Math.cos(runPhase) * 50 * spd + 26 * spd), y: 0, z: 0 };
    pose.leftAnkle = { x: -oppStride * 0.26 + Math.max(0, -Math.cos(runPhase)) * 12 * spd, y: 0, z: 0 };
  } else {
    const breath = Math.sin(t * 2.5);
    baseOffsetY = -0.04 + breath * 0.018;
    pose.pelvis = { x: 0, y: 4, z: 0 };
    pose.rightHip = { x: 4, y: -4, z: -4 };
    pose.rightKnee = { x: 10, y: 0, z: 0 };
    pose.rightAnkle = { x: -6, y: 0, z: 0 };
    pose.leftHip = { x: -4, y: 4, z: 4 };
    pose.leftKnee = { x: 10, y: 0, z: 0 };
    pose.leftAnkle = { x: -6, y: 0, z: 0 };
  }

  // =========================================================================
  // 2. SMOOTH LOW-PROFILE COMBAT SLIDE BLEND (keeps character close to ground)
  // =========================================================================
  let rootOffsetY = baseOffsetY;
  let rootPitchX = basePitchX;

  if (slideT > 0.005) {
    const s = smoothstep(slideT);
    const carveZ = -input.strafeNorm * 12;
    rootOffsetY = lerp(baseOffsetY, -1.24, s);
    rootPitchX = lerp(basePitchX, -32, s);

    const slideLower: Partial<Record<JointId, JointEulerDeg>> = {
      pelvis: { x: -16, y: -14, z: 8 + carveZ * 0.5 },
      rightHip: { x: -72, y: 10, z: -8 },
      rightKnee: { x: 18, y: 0, z: 0 },
      rightAnkle: { x: 34, y: 0, z: 0 },
      leftHip: { x: 24, y: -14, z: 22 },
      leftKnee: { x: 118, y: 0, z: 0 },
      leftAnkle: { x: 26, y: 0, z: 0 },
    };

    const lowerKeys: JointId[] = [
      'pelvis',
      'rightHip',
      'rightKnee',
      'rightAnkle',
      'leftHip',
      'leftKnee',
      'leftAnkle',
    ];
    for (let i = 0; i < lowerKeys.length; i++) {
      const k = lowerKeys[i];
      const target = slideLower[k];
      if (target) {
        pose[k] = blendJoint(pose[k], target, s);
      }
    }
  }

  // =========================================================================
  // 3. UPPER BODY: Shoulder-Level TWO-HANDED Firing, Reload & Weapon Switch
  // =========================================================================
  const pitchClamp = Math.max(-44, Math.min(44, input.aimPitchDeg));
  const slideCompensateX = slideT * 30;

  if (input.abilityBurst > 0.04) {
    const b = input.abilityBurst;
    pose.waist = { x: -16 * b + slideCompensateX, y: 0, z: 0 };
    pose.neck = { x: -12 * b, y: 0, z: 0 };
    pose.rightShoulder = { x: -45 * b, y: 18 * b, z: -78 * b };
    pose.rightElbow = { x: -24 * b, y: 0, z: 0 };
    pose.leftShoulder = { x: -45 * b, y: -18 * b, z: 78 * b };
    pose.leftElbow = { x: -24 * b, y: 0, z: 0 };
    return { pose, rootOffsetY: rootOffsetY + b * 0.45, rootPitchX, rootYawY };
  }

  if (
    input.weapon === 'surgeGun' ||
    input.weapon === 'surgeBlaster' ||
    input.weapon === 'surgeSmg' ||
    input.weapon === 'surgeShotgun'
  ) {
    const isSniper = input.weapon === 'surgeBlaster' || input.weapon === 'surgeShotgun';
    const recoilKick = input.recoil * (input.weapon === 'surgeBlaster' ? 19 : input.weapon === 'surgeShotgun' ? 15 : 9.0);
    const adsTight = input.isAiming ? 1 : 0;

    // Two-handed tactical sprint carry factor (0 = aiming/firing/idle, 1 = full athletic run holding gun with BOTH hands!)
    const runCarry =
      !input.isReloading && !input.isSwitching
        ? Math.max(0, (spd - 0.12) / 0.88) * (1 - combatReady) * (1 - slideT) * (input.isAirborne ? 0.35 : 1)
        : 0;
    const runSway = Math.sin(runPhase) * runCarry;
    const runPump = Math.cos(runPhase * 2) * runCarry;

    // Square-shouldered straight-forward running torso (0° twist while running -> ZERO crooked lean!)
    // Smoothly turns to a subtle athletic -22°..-24° rifle stance only when aiming/firing!
    const baseWaistTurnY = isSniper ? -24 : -22;
    const waistTurnY = lerp(baseWaistTurnY, 0, runCarry);
    const waistLeanX =
      6 +
      slideCompensateX +
      runCarry * 7.5 +
      Math.abs(Math.sin(runPhase)) * 2.2 * runCarry -
      pitchClamp * (0.22 * (1 - runCarry * 0.65)) -
      recoilKick * 0.28;

    pose.waist = {
      x: waistLeanX,
      y: waistTurnY,
      z: slideT > 0.05 ? -8 * slideT : 0,
    };
    pose.neck = { x: -pitchClamp * 0.22 - runCarry * 3, y: -waistTurnY * 0.5, z: 0 };
    pose.head = {
      x: -pitchClamp * 0.28 - runCarry * 4 - recoilKick * 0.10,
      y: -waistTurnY * 0.5,
      z: isSniper && adsTight > 0.5 ? -5 : 0,
    };

    if (input.isReloading) {
      // 4-STAGE TACTICAL TWO-HANDED RELOAD ANIMATION:
      //  0.00..0.22: Right hand tilts gun sideways, left hand reaches to magazine
      //  0.22..0.52: Left hand pulls spent Surge energy cell down toward hip pouch
      //  0.52..0.78: Left hand slams fresh energy cell straight up into magwell (+gun bump!)
      //  0.78..1.00: Left hand pulls back the bolt/charging handle and returns to forend
      const p = input.reloadProgress;

      const cant = p < 0.2 ? smoothstep(p / 0.2) : p > 0.85 ? 1 - smoothstep((p - 0.85) / 0.15) : 1;
      const magBump = p >= 0.7 && p <= 0.82 ? Math.sin(((p - 0.7) / 0.12) * Math.PI) : 0;
      const boltPull = p >= 0.82 && p <= 0.96 ? Math.sin(((p - 0.82) / 0.14) * Math.PI) : 0;

      pose.waist = {
        x: slideCompensateX + 8 - cant * 4 - magBump * 4,
        y: -30 + cant * 6,
        z: -cant * 3,
      };
      pose.neck = { x: 4 * cant, y: 14, z: 0 };
      pose.head = {
        x: 12 * cant,
        y: 14,
        z: 5 * cant,
      };

      // Right hand holds rifle tilted at chest height with crisp bump on mag lock & bolt rack
      pose.rightShoulder = {
        x: -20 - cant * 6 - magBump * 9 + boltPull * 4,
        y: 42 - cant * 8,
        z: 20 + cant * 6,
      };
      pose.rightElbow = { x: -74 - magBump * 6, y: 0, z: 0 };
      pose.rightWrist = { x: 6 * cant, y: 0, z: -10 + cant * 32 };

      // Left hand animates inward (negative Z & negative Y!) through eject -> pouch -> insert -> bolt rack
      if (p < 0.22) {
        const u = smoothstep(p / 0.22);
        pose.leftShoulder = { x: lerp(-34, -26, u), y: lerp(-30, -24, u), z: lerp(-18, -14, u) };
        pose.leftElbow = { x: lerp(-66, -78, u), y: 0, z: 0 };
      } else if (p < 0.52) {
        const u = smoothstep((p - 0.22) / 0.30);
        pose.leftShoulder = { x: lerp(-26, 12, u), y: lerp(-24, -4, u), z: lerp(-14, 14, u) };
        pose.leftElbow = { x: lerp(-78, -44, u), y: 0, z: 0 };
      } else if (p < 0.78) {
        const u = smoothstep((p - 0.52) / 0.26);
        pose.leftShoulder = { x: lerp(12, -30, u), y: lerp(-4, -26, u), z: lerp(14, -16, u) };
        pose.leftElbow = { x: lerp(-44, -76, u), y: 0, z: 0 };
      } else {
        const u = smoothstep((p - 0.78) / 0.22);
        const rackBack = Math.sin(u * Math.PI);
        pose.leftShoulder = {
          x: -34 + rackBack * 16,
          y: -28 + rackBack * 10,
          z: -18,
        };
        pose.leftElbow = { x: -68 - rackBack * 26, y: 0, z: 0 };
      }
      pose.leftWrist = { x: 0, y: 20, z: 8 };
    } else {
      // TWO-HANDED SHOULDER-LEVEL FIRING & SQUARE-SHOULDERED STRAIGHT RUNNING:
      //  - Firing/aiming (`runCarry = 0`): Rifle tucked into right shoulder, right hand centered
      //    near sternum (`y: +48, z: +26`), right wrist counters inward yaw (`z: -24..-26`) so
      //    the barrel points DEAD STRAIGHT at the crosshair while 2-bone IK locks left hand on foregrip!
      //  - Running (`runCarry = 1`): Chest & shoulders stay 100% STRAIGHT FORWARD (waist.y = 0°),
      //    arms cradle the gun neatly across the front torso with gentle rhythmic stride pump —
      //    BOTH hands physically locked on grip & foregrip with zero sideways body crookedness!
      const shootShX = (isSniper ? -14 : -12) - pitchClamp * 0.62 - recoilKick * 0.85 - adsTight * 3;
      const shootShY = isSniper ? 50 : 48;
      const shootShZ = (isSniper ? 26 : 25) - recoilKick * 0.14;
      const shootElX = (isSniper ? -80 : -82) + adsTight * 3 - recoilKick * 0.22;
      const shootWrX = -pitchClamp * 0.16 - recoilKick * 0.26;
      const shootWrZ = isSniper ? -26 : -26;

      // Clean straight-forward two-handed chest-carry while running!
      const runShX = -12 + runPump * 2.8 - pitchClamp * 0.14;
      const runShY = 48 + runSway * 2.8;
      const runShZ = 26;
      const runElX = -78 - runPump * 2.4;
      const runWrX = 4 + runPump * 1.8;
      const runWrZ = 14 + runSway * 2.5;

      pose.rightShoulder = {
        x: lerp(shootShX, runShX, runCarry),
        y: lerp(shootShY, runShY, runCarry),
        z: lerp(shootShZ, runShZ, runCarry),
      };
      pose.rightElbow = {
        x: lerp(shootElX, runElX, runCarry),
        y: 0,
        z: 0,
      };
      pose.rightWrist = {
        x: lerp(shootWrX, runWrX, runCarry),
        y: 0,
        z: lerp(shootWrZ, runWrZ, runCarry),
      };

      // Clean baseline left support arm (refined to 0.00mm precision by solveLeftArmTwoHandGrip IK!)
      pose.leftShoulder = {
        x: lerp(-34 - pitchClamp * 0.56 - recoilKick * 0.68, -22 + runPump * 3.2, runCarry),
        y: lerp(isSniper ? -34 : -30, -36 - runSway * 5.0, runCarry),
        z: lerp(-18, -22, runCarry),
      };
      pose.leftElbow = {
        x: lerp((isSniper ? -58 : -64) - recoilKick * 0.22, -72 - runPump * 3.0, runCarry),
        y: 0,
        z: 0,
      };
      pose.leftWrist = {
        x: -pitchClamp * 0.12,
        y: 20,
        z: 8,
      };
    }
  } else {
    // =========================================================================
    // WEAPON 3: COMBAT SCISSORS (Close-Range Hold + 3-Hit Snip-Slash Combo)
    // =========================================================================
    const swing = input.meleeSwingProgress;

    if (swing > 0) {
      const dir = input.meleeComboIndex % 2 === 0 ? 1 : -1;
      const windUp = swing < 0.3 ? swing / 0.3 : 0;
      const strike = swing >= 0.3 && swing < 0.66 ? (swing - 0.3) / 0.36 : 0;
      const recover = swing >= 0.66 ? (swing - 0.66) / 0.34 : 0;

      let sweep = 0;
      if (swing < 0.3) {
        sweep = -windUp;
      } else if (swing < 0.66) {
        const eased = 1 - Math.pow(1 - strike, 3);
        sweep = -1 + eased * 2.25;
      } else {
        sweep = 1.25 * (1 - recover);
      }

      if (input.isHeavyMelee) {
        pose.waist = { x: slideCompensateX + 12 + sweep * 18, y: -sweep * 22, z: 0 };
        pose.neck = { x: -8, y: sweep * 12, z: 0 };
        pose.head = { x: -pitchClamp * 0.3, y: sweep * 10, z: 0 };

        pose.rightShoulder = { x: -72 - pitchClamp * 0.45 - sweep * 36, y: 10 + sweep * 24, z: -16 };
        pose.rightElbow = { x: -38 + Math.max(0, sweep) * 28, y: 0, z: 0 };
        pose.rightWrist = { x: sweep * 22, y: 0, z: 0 };

        pose.leftShoulder = { x: -20 + sweep * 42, y: -8, z: 32 };
        pose.leftElbow = { x: -44, y: 0, z: 0 };
      } else {
        pose.waist = { x: slideCompensateX + 10, y: dir * sweep * 42, z: -dir * sweep * 8 };
        pose.neck = { x: 0, y: -dir * sweep * 20, z: 0 };
        pose.head = { x: -pitchClamp * 0.3, y: -dir * sweep * 18, z: 0 };

        pose.rightShoulder = {
          x: -64 - pitchClamp * 0.38 - Math.abs(sweep) * 18,
          y: dir * (16 + sweep * 52),
          z: -22 - dir * sweep * 24,
        };
        pose.rightElbow = { x: -34 + Math.max(0, sweep) * 24, y: 0, z: 0 };
        pose.rightWrist = { x: 0, y: dir * sweep * 26, z: dir * 24 };

        pose.leftShoulder = { x: -16 - sweep * 34, y: -12, z: 36 };
        pose.leftElbow = { x: -52, y: 0, z: 0 };
      }
    } else {
      const sway = Math.sin(t * 3.8) * 4;
      pose.waist = { x: slideCompensateX + 8 + spd * 10, y: -16, z: slideT > 0.05 ? -8 * slideT : 0 };
      pose.neck = { x: -pitchClamp * 0.22, y: 8, z: 0 };
      pose.head = { x: -pitchClamp * 0.35, y: 8, z: 0 };

      pose.rightShoulder = {
        x: -46 - pitchClamp * 0.35 + sway - spd * 12,
        y: -12,
        z: -20,
      };
      pose.rightElbow = { x: -46, y: 0, z: 0 };
      pose.rightWrist = { x: 10, y: 0, z: -10 };

      pose.leftShoulder = {
        x: (slideT > 0.05 ? 28 * slideT : 0) + Math.sin(runPhase) * 34 * spd - sway,
        y: 6,
        z: 20 + slideT * 24,
      };
      pose.leftElbow = { x: -40, y: 0, z: 0 };
    }
  }

  // =========================================================================
  // 4. TWO-PHASE WEAPON SWITCH ANIMATION OVERLAY (Holster Dip -> Draw & Rack)
  // =========================================================================
  if (input.isSwitching && input.switchProgress !== undefined && input.switchProgress < 1) {
    const sp = input.switchProgress;
    // Peaks at sp = 0.38 right when the weapon mesh swaps cleanly at the hip/back!
    const dip =
      sp < 0.38
        ? smoothstep(sp / 0.38)
        : 1 - smoothstep((sp - 0.38) / 0.62);

    // Subtle draw-rack snap right as the new weapon locks into shoulder position (0.72..0.95)
    const rackSnap = sp >= 0.70 && sp <= 0.96 ? Math.sin(((sp - 0.70) / 0.26) * Math.PI) : 0;

    const holsterPose: Partial<Record<JointId, JointEulerDeg>> = {
      waist: { x: slideCompensateX + 10, y: -12, z: -6 },
      rightShoulder: { x: 18, y: -18, z: -26 },
      rightElbow: { x: -42, y: 0, z: 0 },
      rightWrist: { x: 24, y: 0, z: 22 },
      leftShoulder: { x: 6, y: -12, z: 18 },
      leftElbow: { x: -38, y: 0, z: 0 },
    };

    const upperKeys: JointId[] = [
      'waist',
      'rightShoulder',
      'rightElbow',
      'rightWrist',
      'leftShoulder',
      'leftElbow',
    ];
    for (let i = 0; i < upperKeys.length; i++) {
      const k = upperKeys[i];
      const target = holsterPose[k];
      if (target) {
        pose[k] = blendJoint(pose[k], target, dip);
      }
    }

    if (rackSnap > 0.01 && input.weapon !== 'scissors') {
      pose.leftShoulder = {
        ...pose.leftShoulder,
        x: pose.leftShoulder.x + rackSnap * 14,
      };
      pose.leftElbow = {
        ...pose.leftElbow,
        x: pose.leftElbow.x - rackSnap * 22,
      };
    }
  }

  return { pose, rootOffsetY, rootPitchX, rootYawY };
}
