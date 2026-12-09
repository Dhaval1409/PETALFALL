import type { AnimationName, ItemHand, RigPoseMap } from '../types/rig';
import { createZeroPose } from '../types/rig';
import { getBatSwingPhase, getEatBitePhase, getGunShotPhase } from './robloxProps';
import { BIKE_CONFIG } from './stageProps';

export interface EvaluatedRigFrame {
  pose: RigPoseMap;
  rootOffsetX?: number;
  rootOffsetY: number;
  rootOffsetZ: number;
  rootPitchX?: number; // Continuous pitch degrees for flips (e.g. Backflip)
  rootYawY?: number;   // Continuous yaw degrees for spins (e.g. Siuuu)
  directRootRotation?: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates procedural kinematics for every bone in the R15+ hierarchy:
 * 1. Neck (Gardan) -> Head -> Hair
 * 2. Shoulder (Kandu) -> Upper Arm -> Elbow (Koni) -> Wrist
 * 3. Pelvis -> Thigh -> Knee (Pag na Dhinchan) -> Shin -> Ankle (Pag ni Koni) -> Foot / Toe
 */
export function evaluateAnimationFrame(
  animation: AnimationName,
  time: number,
  customPose: RigPoseMap,
  itemHand: ItemHand = 'right',
): EvaluatedRigFrame {
  if (animation === 'custom') {
    return {
      pose: customPose,
      rootOffsetY: 0,
      rootOffsetZ: 0,
    };
  }

  const p = createZeroPose();
  let rootOffsetY = 0;
  let rootOffsetZ = 0;

  if (animation === 'tpose') {
    p.leftShoulder.z = 90;
    p.rightShoulder.z = -90;
    return { pose: p, rootOffsetY: 0, rootOffsetZ: 0 };
  }

  if (animation === 'apose') {
    p.leftShoulder.z = 36;
    p.rightShoulder.z = -36;
    p.leftElbow.x = -12;
    p.rightElbow.x = -12;
    p.leftHip.z = 6;
    p.rightHip.z = -6;
    return { pose: p, rootOffsetY: 0, rootOffsetZ: 0 };
  }

  if (animation === 'idle') {
    const breath = Math.sin(time * 2.1);
    const sway = Math.sin(time * 1.05);
    const look = Math.sin(time * 0.72);

    rootOffsetY = breath * 0.025;
    p.pelvis.y = sway * 3.5;
    p.pelvis.z = sway * 1.4;

    p.waist.x = 2 + breath * 2.2;
    p.waist.y = -sway * 2.5;

    p.neck.x = -breath * 1.8;
    p.neck.y = look * 6;
    p.head.y = look * 8;
    p.head.z = sway * 2.2;
    p.hair.x = -breath * 2.5;
    p.hair.z = -sway * 2.5;

    p.leftShoulder.z = 7 + breath * 1.8;
    p.leftShoulder.x = 3 + sway * 2.5;
    p.leftElbow.x = -14 - breath * 2;
    p.leftWrist.z = -4;

    p.rightShoulder.z = -7 - breath * 1.8;
    p.rightShoulder.x = 3 - sway * 2.5;
    p.rightElbow.x = -14 - breath * 2;
    p.rightWrist.z = 4;

    p.leftHip.z = 3;
    p.rightHip.z = -3;
    p.leftKnee.x = 4 + (breath + 1) * 1.2;
    p.rightKnee.x = 4 + (breath + 1) * 1.2;
    p.leftAnkle.x = -3 - (breath + 1) * 1.0;
    p.rightAnkle.x = -3 - (breath + 1) * 1.0;
    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'walk') {
    const w = time * 4.6;
    const s = Math.sin(w);
    const c = Math.cos(w);
    const bob = Math.abs(c);

    rootOffsetY = -0.06 + bob * 0.09;
    p.pelvis.y = s * 8;
    p.pelvis.z = c * 2.5;

    p.waist.x = 5;
    p.waist.y = -s * 10;
    p.waist.z = -c * 2;

    p.neck.y = s * 3;
    p.head.x = -3 + Math.sin(w * 2) * 1.5;
    p.hair.x = -6 + Math.sin(w * 2 - 0.5) * 4;
    p.hair.z = -s * 3;

    // Counter-swinging arms (Shoulder -> Elbow -> Wrist)
    p.leftShoulder.x = -s * 30;
    p.leftShoulder.z = 6;
    p.leftElbow.x = -18 - Math.max(0, s) * 24;
    p.leftWrist.x = -s * 6;

    p.rightShoulder.x = s * 30;
    p.rightShoulder.z = -6;
    p.rightElbow.x = -18 - Math.max(0, -s) * 24;
    p.rightWrist.x = s * 6;

    // Legs (Hip -> Knee -> Ankle -> Toe roll-off)
    const leftSwing = s;
    const rightSwing = -s;

    p.leftHip.x = leftSwing * 34;
    p.leftKnee.x = Math.max(4, (Math.sin(w - 1.15) * 0.5 + 0.5) * 52);
    p.leftAnkle.x = -p.leftHip.x * 0.32 - p.leftKnee.x * 0.3 + Math.sin(w + 0.6) * 10;
    p.leftToe.x = Math.max(0, -leftSwing) * 24;

    p.rightHip.x = rightSwing * 34;
    p.rightKnee.x = Math.max(4, (Math.sin(w + Math.PI - 1.15) * 0.5 + 0.5) * 52);
    p.rightAnkle.x = -p.rightHip.x * 0.32 - p.rightKnee.x * 0.3 + Math.sin(w + Math.PI + 0.6) * 10;
    p.rightToe.x = Math.max(0, -rightSwing) * 24;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'run') {
    const w = time * 8.2;
    const s = Math.sin(w);
    const c = Math.cos(w);

    rootOffsetY = -0.14 + Math.abs(c) * 0.22;
    p.pelvis.x = 12;
    p.pelvis.y = s * 14;
    p.pelvis.z = c * 4;

    p.waist.x = 14;
    p.waist.y = -s * 18;

    p.neck.x = -12;
    p.head.x = -8 + Math.sin(w * 2) * 3;
    p.hair.x = -16 + Math.sin(w * 2 - 0.7) * 7;
    p.hair.z = -s * 6;

    // Dynamic sprint arm pump
    p.leftShoulder.x = -s * 62;
    p.leftShoulder.z = 10;
    p.leftElbow.x = -76 - Math.max(0, s) * 28;
    p.leftWrist.x = -10;

    p.rightShoulder.x = s * 62;
    p.rightShoulder.z = -10;
    p.rightElbow.x = -76 - Math.max(0, -s) * 28;
    p.rightWrist.x = -10;

    // High knee drive & toe push-off
    p.leftHip.x = s * 58 - 8;
    p.leftKnee.x = Math.max(8, (Math.sin(w - 1.05) * 0.5 + 0.5) * 96);
    p.leftAnkle.x = Math.sin(w + 0.7) * 22 - 8;
    p.leftToe.x = Math.max(0, -s) * 32;

    p.rightHip.x = -s * 58 - 8;
    p.rightKnee.x = Math.max(8, (Math.sin(w + Math.PI - 1.05) * 0.5 + 0.5) * 96);
    p.rightAnkle.x = Math.sin(w + Math.PI + 0.7) * 22 - 8;
    p.rightToe.x = Math.max(0, s) * 32;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'jump') {
    const cycle = (time * 0.85) % 1; // 0..1 repeating jump arc
    let crouch = 0;
    let air = 0;

    if (cycle < 0.22) {
      // Anticipation crouch
      crouch = Math.sin((cycle / 0.22) * Math.PI);
      rootOffsetY = -crouch * 0.34;
    } else if (cycle < 0.76) {
      // Airborne parabolic arc
      const t = (cycle - 0.22) / 0.54;
      air = Math.sin(t * Math.PI);
      rootOffsetY = air * 1.15;
    } else {
      // Landing compression
      const t = (cycle - 0.76) / 0.24;
      crouch = Math.sin(t * Math.PI) * 0.75;
      rootOffsetY = -crouch * 0.28;
    }

    p.waist.x = crouch * 24 - air * 10;
    p.neck.x = -crouch * 12 + air * 6;
    p.hair.x = crouch * 8 - air * 14;

    p.leftShoulder.x = crouch * 40 - air * 125;
    p.leftShoulder.z = 12 + air * 22;
    p.leftElbow.x = -25 - air * 32;

    p.rightShoulder.x = crouch * 40 - air * 125;
    p.rightShoulder.z = -12 - air * 22;
    p.rightElbow.x = -25 - air * 32;

    p.leftHip.x = -crouch * 46 - air * 36;
    p.leftKnee.x = crouch * 86 + air * 68;
    p.leftAnkle.x = -crouch * 36 + air * 26;
    p.leftToe.x = crouch * 14 - air * 12;

    p.rightHip.x = -crouch * 46 - air * 22;
    p.rightKnee.x = crouch * 86 + air * 44;
    p.rightAnkle.x = -crouch * 36 + air * 20;
    p.rightToe.x = crouch * 14 - air * 12;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'wave') {
    const waveOsc = Math.sin(time * 6.5);
    const breath = Math.sin(time * 2.0);
    rootOffsetY = breath * 0.02;

    p.pelvis.y = -8;
    p.waist.y = 10;
    p.waist.z = -4;
    p.neck.y = 4;
    p.head.z = 8 + waveOsc * 3;
    p.hair.z = -4 - waveOsc * 3;

    // Right arm raised high waving hello
    p.rightShoulder.z = -132;
    p.rightShoulder.x = -18;
    p.rightElbow.x = -24;
    p.rightElbow.z = waveOsc * 16;
    p.rightWrist.z = waveOsc * 26;

    // Left arm relaxed on hip
    p.leftShoulder.z = 16;
    p.leftShoulder.x = 8;
    p.leftElbow.x = -36;
    p.leftWrist.z = -12;

    p.leftHip.z = 5;
    p.rightHip.z = -5;
    p.leftKnee.x = 6;
    p.rightKnee.x = 6;
    p.leftAnkle.x = -4;
    p.rightAnkle.x = -4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'dance') {
    const beat = time * 5.2;
    const s = Math.sin(beat);
    const s2 = Math.sin(beat * 2);
    const c = Math.cos(beat);

    rootOffsetY = -0.09 + Math.abs(s) * 0.14;
    p.pelvis.y = s * 18;
    p.pelvis.z = c * 8;

    p.waist.y = -s * 22;
    p.waist.z = -c * 10;
    p.waist.x = 6 + s2 * 5;

    p.neck.y = s * 10;
    p.head.z = c * 11;
    p.head.x = s2 * 6;
    p.hair.z = -c * 12;
    p.hair.x = -s2 * 8;

    p.leftShoulder.x = -55 + s * 42;
    p.leftShoulder.z = 34 + c * 28;
    p.leftElbow.x = -72 + s2 * 24;
    p.leftWrist.z = s * 28;

    p.rightShoulder.x = -55 - s * 42;
    p.rightShoulder.z = -34 + c * 28;
    p.rightElbow.x = -72 - s2 * 24;
    p.rightWrist.z = -s * 28;

    p.leftHip.x = -14 + Math.max(0, s) * -22;
    p.leftHip.z = 8 + c * 6;
    p.leftKnee.x = 24 + Math.max(0, s) * 34;
    p.leftAnkle.x = -12 - Math.max(0, s) * 14;
    p.leftToe.x = Math.max(0, -s) * 18;

    p.rightHip.x = -14 + Math.max(0, -s) * -22;
    p.rightHip.z = -8 + c * 6;
    p.rightKnee.x = 24 + Math.max(0, -s) * 34;
    p.rightAnkle.x = -12 - Math.max(0, -s) * 14;
    p.rightToe.x = Math.max(0, s) * 18;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'batSwing') {
    const { cycle } = getBatSwingPhase(time);
    const side = itemHand === 'right' ? 1 : -1;

    // 0.00..0.38 = wind-up coil, 0.38..0.58 = explosive strike sweep, 0.58..0.74 = follow-through hold, 0.74..1.00 = recover
    let swing = 0; // -1 = full coil back, +1 = full follow-through
    if (cycle < 0.38) {
      swing = lerp(-0.35, -1, smoothstep(cycle / 0.38));
    } else if (cycle < 0.58) {
      const t = (cycle - 0.38) / 0.2;
      // Fast snap through the strike zone
      const snap = 1 - Math.pow(1 - t, 3);
      swing = lerp(-1, 1, snap);
    } else if (cycle < 0.74) {
      swing = 1;
    } else {
      swing = lerp(1, -0.35, smoothstep((cycle - 0.74) / 0.26));
    }

    const s01 = (swing + 1) * 0.5; // 0 = coiled back, 1 = follow-through
    const strikePower = Math.sin(s01 * Math.PI); // Peaks mid-swing

    rootOffsetY = -0.13 + strikePower * 0.04;

    // Hips & torso drive rotation first for realistic batting power
    p.pelvis.y = lerp(-34, 38, s01) * side;
    p.pelvis.x = 6;
    p.pelvis.z = lerp(-4, 6, s01) * side;

    p.waist.y = lerp(-46, 56, s01) * side;
    p.waist.x = 12 - strikePower * 4;
    p.waist.z = lerp(-8, 10, s01) * side;

    // Keep eyes locked on target throughout the swing
    p.neck.y = lerp(32, -34, s01) * side;
    p.head.y = lerp(44, -46, s01) * side;
    p.head.x = -6;
    p.hair.y = -strikePower * 16 * side;
    p.hair.z = -strikePower * 10 * side;

    // Primary bat-wielding arm vs support arm
    const primaryShoulder = itemHand === 'right' ? p.rightShoulder : p.leftShoulder;
    const primaryElbow = itemHand === 'right' ? p.rightElbow : p.leftElbow;
    const primaryWrist = itemHand === 'right' ? p.rightWrist : p.leftWrist;
    const supportShoulder = itemHand === 'right' ? p.leftShoulder : p.rightShoulder;
    const supportElbow = itemHand === 'right' ? p.leftElbow : p.rightElbow;
    const supportWrist = itemHand === 'right' ? p.leftWrist : p.rightWrist;

    primaryShoulder.x = lerp(-112, -84, s01);
    primaryShoulder.y = lerp(-26, 48, s01) * side;
    primaryShoulder.z = lerp(-34, 14, s01) * side;
    primaryElbow.x = lerp(-72, -16, s01) + strikePower * 10;
    primaryWrist.x = lerp(-18, 22, s01);
    primaryWrist.y = lerp(-16, 28, s01) * side;

    supportShoulder.x = lerp(-78, -68, s01);
    supportShoulder.y = lerp(-46, 42, s01) * side;
    supportShoulder.z = lerp(18, 26, s01) * side;
    supportElbow.x = lerp(-68, -44, s01);
    supportWrist.z = -12 * side;

    // Grounded wide batting stance with back-foot pivot
    const backHip = itemHand === 'right' ? p.rightHip : p.leftHip;
    const backKnee = itemHand === 'right' ? p.rightKnee : p.leftKnee;
    const backAnkle = itemHand === 'right' ? p.rightAnkle : p.leftAnkle;
    const backToe = itemHand === 'right' ? p.rightToe : p.leftToe;

    const frontHip = itemHand === 'right' ? p.leftHip : p.rightHip;
    const frontKnee = itemHand === 'right' ? p.leftKnee : p.rightKnee;
    const frontAnkle = itemHand === 'right' ? p.leftAnkle : p.rightAnkle;

    backHip.x = -14;
    backHip.z = -14 * side;
    backHip.y = lerp(-10, 22, s01) * side;
    backKnee.x = 28;
    backAnkle.x = -16;
    backToe.x = lerp(4, 24, s01);

    frontHip.x = -18;
    frontHip.z = 14 * side;
    frontKnee.x = lerp(26, 14, s01);
    frontAnkle.x = -12;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'gunShoot') {
    const { recoil } = getGunShotPhase(time);
    const breath = Math.sin(time * 2.2);
    const side = itemHand === 'right' ? 1 : -1;

    rootOffsetY = -0.1 + breath * 0.015;

    // Squared tactical shooting stance with crisp recoil absorption
    p.pelvis.y = -22 * side;
    p.pelvis.x = 4;

    p.waist.y = 20 * side;
    p.waist.x = 9 - recoil * 3.8;
    p.waist.z = -3 * side;

    p.neck.y = 4 * side;
    p.neck.x = -4 + recoil * 2;
    p.head.y = 2 * side;
    p.head.x = -5 + recoil * 1.5;
    p.head.z = -5 * side;
    p.hair.x = -recoil * 8;

    const primaryShoulder = itemHand === 'right' ? p.rightShoulder : p.leftShoulder;
    const primaryElbow = itemHand === 'right' ? p.rightElbow : p.leftElbow;
    const primaryWrist = itemHand === 'right' ? p.rightWrist : p.leftWrist;
    const supportShoulder = itemHand === 'right' ? p.leftShoulder : p.rightShoulder;
    const supportElbow = itemHand === 'right' ? p.leftElbow : p.rightElbow;
    const supportWrist = itemHand === 'right' ? p.leftWrist : p.rightWrist;

    // Primary arm aims level along +Z with snappy upward muzzle recoil
    primaryShoulder.x = -88 - recoil * 13;
    primaryShoulder.y = 4 * side;
    primaryShoulder.z = -3 * side;
    primaryElbow.x = -5 - recoil * 8;
    primaryWrist.x = -recoil * 16;

    // Support arm reaches forward-inward to stabilize the weapon
    supportShoulder.x = -76 - recoil * 9;
    supportShoulder.y = -32 * side;
    supportShoulder.z = 12 * side;
    supportElbow.x = -42 - recoil * 6;
    supportWrist.y = 18 * side;

    // Grounded tactical footing (lead foot forward, back foot braced)
    const backHip = itemHand === 'right' ? p.rightHip : p.leftHip;
    const backKnee = itemHand === 'right' ? p.rightKnee : p.leftKnee;
    const backAnkle = itemHand === 'right' ? p.rightAnkle : p.leftAnkle;
    const backToe = itemHand === 'right' ? p.rightToe : p.leftToe;

    const frontHip = itemHand === 'right' ? p.leftHip : p.rightHip;
    const frontKnee = itemHand === 'right' ? p.leftKnee : p.rightKnee;
    const frontAnkle = itemHand === 'right' ? p.leftAnkle : p.rightAnkle;

    frontHip.x = -24;
    frontHip.z = 8 * side;
    frontKnee.x = 30;
    frontAnkle.x = -10;

    backHip.x = 12;
    backHip.z = -10 * side;
    backKnee.x = 20;
    backAnkle.x = -24;
    backToe.x = 14;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  // ==================================================================
  // FAMOUS EMOTES — VIRAL DANCES
  // ==================================================================
  if (animation === 'griddy') {
    // Rhythmic heel-tap bounce + arms swinging low-back then framing eyes ("bino")
    const beat = time * ((122 / 60) * Math.PI);
    const step = Math.sin(beat);
    const bounce = Math.abs(Math.sin(beat * 2));
    const phase = ((time * (122 / 60) * 0.25) % 1 + 1) % 1;
    // Alternate between low arm-swing (0..0.5) and iconic eye-frame "bino" (0.5..1.0)
    const binoBlend = smoothstep((Math.sin(phase * Math.PI * 2 - Math.PI * 0.5) + 1) * 0.5);

    rootOffsetY = -0.14 + bounce * 0.14;
    const rootOffsetX = step * 0.18;

    p.pelvis.x = 12;
    p.pelvis.y = step * 14;
    p.pelvis.z = -step * 5;

    p.waist.x = 16 + bounce * 5;
    p.waist.y = -step * 12;

    p.neck.x = -12;
    p.head.x = -10 + bounce * 7;
    p.head.y = step * 10;
    p.hair.x = -bounce * 10;

    // Swing arms back vs raise hands near eyes
    const swingArmX = 36 + Math.sin(beat * 2) * 34;
    p.leftShoulder.x = lerp(swingArmX, -116 + bounce * 8, binoBlend);
    p.leftShoulder.y = lerp(6, -24, binoBlend);
    p.leftShoulder.z = lerp(18, 28, binoBlend);
    p.leftElbow.x = lerp(-24, -108, binoBlend);
    p.leftWrist.z = lerp(-8, -32, binoBlend);

    p.rightShoulder.x = lerp(swingArmX, -116 + bounce * 8, binoBlend);
    p.rightShoulder.y = lerp(-6, 24, binoBlend);
    p.rightShoulder.z = lerp(-18, -28, binoBlend);
    p.rightElbow.x = lerp(-24, -108, binoBlend);
    p.rightWrist.z = lerp(8, 32, binoBlend);

    // Alternating heel taps out front
    const leftTap = Math.max(0, step);
    const rightTap = Math.max(0, -step);
    p.leftHip.x = -16 - leftTap * 34;
    p.leftHip.z = 8 + leftTap * 8;
    p.leftKnee.x = 26 - leftTap * 12 + rightTap * 28;
    p.leftAnkle.x = -10 - leftTap * 28;
    p.leftToe.x = leftTap * 16;

    p.rightHip.x = -16 - rightTap * 34;
    p.rightHip.z = -8 - rightTap * 8;
    p.rightKnee.x = 26 - rightTap * 12 + leftTap * 28;
    p.rightAnkle.x = -10 - rightTap * 28;
    p.rightToe.x = rightTap * 16;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'floss') {
    // Classic high-tempo Floss: hips snap side-to-side while straight arms whip front/back
    const beat = time * ((128 / 60) * Math.PI * 1.15);
    const sway = Math.sin(beat);
    const doubleWave = Math.sin(beat * 2);

    rootOffsetY = -0.05 + Math.abs(Math.cos(beat)) * 0.05;
    const rootOffsetX = sway * 0.24;

    p.pelvis.z = -sway * 18;
    p.pelvis.y = sway * 10;

    p.waist.z = sway * 16;
    p.waist.y = -sway * 8;
    p.waist.x = 4;

    p.neck.z = -sway * 6;
    p.head.z = -sway * 5;
    p.head.y = sway * 4;
    p.hair.z = sway * 12;

    // Straight rigid arms swinging opposite to the hips, alternating front vs behind back
    const armSide = -sway * 46;
    const frontBack = Math.sign(sway) * 28 * Math.abs(sway);

    p.leftShoulder.z = 12 + armSide;
    p.leftShoulder.x = -10 + frontBack + doubleWave * 16;
    p.leftElbow.x = -6;
    p.leftWrist.z = -8;

    p.rightShoulder.z = -12 + armSide;
    p.rightShoulder.x = -10 - frontBack - doubleWave * 16;
    p.rightElbow.x = -6;
    p.rightWrist.z = 8;

    // Planted wide bouncy legs absorbing the lateral hip snap
    p.leftHip.z = 10 + sway * 12;
    p.leftHip.x = -6;
    p.leftKnee.x = 14 + Math.max(0, sway) * 10;
    p.leftAnkle.x = -8;

    p.rightHip.z = -10 + sway * 12;
    p.rightHip.x = -6;
    p.rightKnee.x = 14 + Math.max(0, -sway) * 10;
    p.rightAnkle.x = -8;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'defaultDance') {
    // 4-phase upbeat Default Dance cycle: clap -> arm-cross groove -> hip swing -> clap finish
    const cycle = ((time * (116 / 60) * 0.125) % 1 + 1) % 1;
    const b = time * ((116 / 60) * Math.PI * 2);
    const pulse = Math.sin(b);
    const bounce = Math.abs(Math.sin(b * 0.5));

    rootOffsetY = -0.09 + bounce * 0.11;

    if (cycle < 0.25) {
      // Phase 1: Energetic double clap & side step
      const clap = Math.pow(Math.max(0, Math.sin(b)), 2);
      p.pelvis.y = 14;
      p.waist.y = -10;
      p.waist.x = 6;
      p.head.z = 8 * Math.sin(b * 0.5);

      p.leftShoulder.x = -66;
      p.leftShoulder.y = -28 - clap * 22;
      p.leftShoulder.z = 18 - clap * 14;
      p.leftElbow.x = -64;

      p.rightShoulder.x = -66;
      p.rightShoulder.y = 28 + clap * 22;
      p.rightShoulder.z = -18 + clap * 14;
      p.rightElbow.x = -64;

      p.leftHip.x = -12;
      p.leftHip.z = 14;
      p.leftKnee.x = 24;
      p.rightHip.x = 6;
      p.rightHip.z = -8;
      p.rightKnee.x = 14;
    } else if (cycle < 0.55) {
      // Phase 2: Iconic swinging arm-drop + funky hip twist
      const s = Math.sin(b * 0.5);
      p.pelvis.y = s * 28;
      p.pelvis.z = -s * 10;
      p.waist.y = -s * 24;
      p.waist.z = s * 10;
      p.head.z = -s * 12;
      p.hair.z = s * 12;

      p.leftShoulder.x = -48 + s * 46;
      p.leftShoulder.z = 26 + s * 22;
      p.leftElbow.x = -82 + Math.abs(s) * 24;

      p.rightShoulder.x = -48 - s * 46;
      p.rightShoulder.z = -26 + s * 22;
      p.rightElbow.x = -82 + Math.abs(s) * 24;

      p.leftHip.x = -14 + Math.max(0, s) * -22;
      p.leftKnee.x = 24 + Math.max(0, s) * 32;
      p.leftAnkle.x = -12;

      p.rightHip.x = -14 + Math.max(0, -s) * -22;
      p.rightKnee.x = 24 + Math.max(0, -s) * 32;
      p.rightAnkle.x = -12;
    } else if (cycle < 0.8) {
      // Phase 3: Cross-body point & strut kick
      const s = Math.sin(b * 0.5);
      p.pelvis.y = -20 + s * 18;
      p.waist.y = 24;
      p.waist.x = -4;
      p.head.y = -14;
      p.head.z = 8;

      p.rightShoulder.x = -96 + pulse * 10;
      p.rightShoulder.y = 18;
      p.rightShoulder.z = -26;
      p.rightElbow.x = -14;

      p.leftShoulder.x = -26;
      p.leftShoulder.z = 36;
      p.leftElbow.x = -76;

      p.leftHip.x = -38 * Math.max(0, s) - 8;
      p.leftKnee.x = 18 + Math.max(0, -s) * 34;
      p.rightHip.x = -10;
      p.rightKnee.x = 20;
    } else {
      // Phase 4: Upbeat snap clap finish
      const clap = Math.pow(Math.max(0, Math.sin(b)), 2);
      p.pelvis.y = 0;
      p.waist.x = 5;
      p.head.x = -6 + clap * 8;
      p.leftShoulder.x = -74;
      p.leftShoulder.y = -24 - clap * 24;
      p.leftElbow.x = -58;
      p.rightShoulder.x = -74;
      p.rightShoulder.y = 24 + clap * 24;
      p.rightElbow.x = -58;
      p.leftHip.z = 10;
      p.rightHip.z = -10;
      p.leftKnee.x = 18;
      p.rightKnee.x = 18;
    }

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'takeTheL') {
    // Alternating high-knee hop skips + right hand held to forehead ("L") + left hand on hip
    const beat = time * ((132 / 60) * Math.PI);
    const s = Math.sin(beat);
    const hop = Math.abs(Math.sin(beat));

    rootOffsetY = -0.06 + hop * 0.24;
    const rootOffsetX = Math.cos(beat) * 0.14;

    p.pelvis.z = -s * 9;
    p.pelvis.y = s * 12;
    p.waist.z = s * 10;
    p.waist.x = -5;

    // Cheeky rhythmic head tilt
    p.neck.z = -s * 8;
    p.head.z = -s * 12;
    p.head.y = -s * 8;
    p.hair.z = s * 12;

    // Right arm raised neatly to forehead ("L" salute)
    p.rightShoulder.x = -126;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -24;
    p.rightElbow.x = -96;
    p.rightWrist.x = 14;
    p.rightWrist.z = 16;

    // Left hand cocked confidently on hip
    p.leftShoulder.x = 10;
    p.leftShoulder.z = 42;
    p.leftElbow.x = -86;
    p.leftWrist.z = -24;

    // Alternating high-knee cross-kicks
    const leftKick = Math.max(0, s);
    const rightKick = Math.max(0, -s);

    p.leftHip.x = -10 - leftKick * 68;
    p.leftHip.z = 8 - leftKick * 16;
    p.leftKnee.x = 16 + leftKick * 58;
    p.leftAnkle.x = -8 + leftKick * 18;

    p.rightHip.x = -10 - rightKick * 68;
    p.rightHip.z = -8 + rightKick * 16;
    p.rightKnee.x = 16 + rightKick * 58;
    p.rightAnkle.x = -8 + rightKick * 18;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ };
  }

  // ==================================================================
  // FAMOUS EMOTES — CLASSIC ROBLOX (/e)
  // ==================================================================
  if (animation === 'dance2') {
    // Classic Roblox /e dance2: bouncy rhythmic sway, alternating bent arm sweeps & shoulder pops
    const beat = time * ((114 / 60) * Math.PI);
    const s = Math.sin(beat);
    const c = Math.cos(beat);
    const dip = Math.abs(s);

    rootOffsetY = -0.14 + dip * 0.14;
    const rootOffsetX = s * 0.22;

    p.pelvis.y = s * 18;
    p.pelvis.z = c * 7;

    p.waist.y = -s * 14;
    p.waist.z = -c * 9;
    p.waist.x = 6 + (1 - dip) * 6;

    p.neck.y = s * 8;
    p.head.z = c * 10;
    p.head.x = (1 - dip) * 8;
    p.hair.z = -c * 11;

    // Alternating classic bent-elbow disco/funk sweeps
    p.leftShoulder.x = -44 + s * 36;
    p.leftShoulder.z = 38 + c * 22;
    p.leftElbow.x = -76 + s * 22;
    p.leftWrist.z = -18 + s * 16;

    p.rightShoulder.x = -44 - s * 36;
    p.rightShoulder.z = -38 + c * 22;
    p.rightElbow.x = -76 - s * 22;
    p.rightWrist.z = 18 - s * 16;

    // Rhythmic side-step knee bounce
    p.leftHip.x = -12 - Math.max(0, s) * 16;
    p.leftHip.z = 12 + s * 6;
    p.leftKnee.x = 22 + (1 - dip) * 20;
    p.leftAnkle.x = -12;

    p.rightHip.x = -12 - Math.max(0, -s) * 16;
    p.rightHip.z = -12 + s * 6;
    p.rightKnee.x = 22 + (1 - dip) * 20;
    p.rightAnkle.x = -12;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'cheer') {
    // Classic Roblox /e cheer: double joyful jumps with arms flung high in victory V
    const cycle = ((time * (126 / 60) * 0.5) % 1 + 1) % 1;
    let air = 0;
    let crouch = 0;
    if (cycle < 0.18) {
      crouch = Math.sin((cycle / 0.18) * Math.PI);
    } else if (cycle < 0.78) {
      air = Math.sin(((cycle - 0.18) / 0.6) * Math.PI);
    } else {
      crouch = Math.sin(((cycle - 0.78) / 0.22) * Math.PI) * 0.7;
    }

    rootOffsetY = -crouch * 0.24 + air * 0.78;
    const armPump = Math.sin(time * 12) * 10;

    p.waist.x = crouch * 14 - air * 12;
    p.head.x = -12 * air;
    p.head.z = Math.sin(time * 6) * 8;
    p.hair.x = -air * 14;

    p.leftShoulder.x = -146 + crouch * 30 + armPump;
    p.leftShoulder.z = 32 + air * 14;
    p.leftElbow.x = -18 + crouch * 18;
    p.leftWrist.z = 12;

    p.rightShoulder.x = -146 + crouch * 30 - armPump;
    p.rightShoulder.z = -32 - air * 14;
    p.rightElbow.x = -18 + crouch * 18;
    p.rightWrist.z = -12;

    // Playful heel kick while airborne
    p.leftHip.x = -crouch * 32 - air * 14;
    p.leftHip.z = 8 + air * 10;
    p.leftKnee.x = crouch * 62 + air * 56;
    p.leftAnkle.x = -crouch * 26 + air * 18;

    p.rightHip.x = -crouch * 32 - air * 14;
    p.rightHip.z = -8 - air * 10;
    p.rightKnee.x = crouch * 62 + air * 56;
    p.rightAnkle.x = -crouch * 26 + air * 18;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'laugh') {
    // Classic Roblox /e laugh: doubling over clutching belly, rapid chuckle shakes & head throw
    const chuckle = Math.sin(time * 18);
    const wave = Math.sin(time * 3.4);
    const bend = 0.55 + (wave + 1) * 0.22; // Oscillates between doubling over and leaning back

    rootOffsetY = -0.14 - bend * 0.14;

    p.pelvis.x = 12 * bend;
    p.waist.x = 24 * bend + chuckle * 4.5;
    p.waist.z = Math.sin(time * 5.2) * 5;

    // Toss head back while laughing hard
    p.neck.x = -18 + chuckle * 5;
    p.head.x = -20 + chuckle * 7;
    p.head.z = Math.sin(time * 4.2) * 10;
    p.hair.x = chuckle * 8;

    // Left arm clutching belly, right arm slapping knee/chest
    p.leftShoulder.x = -46 + chuckle * 6;
    p.leftShoulder.y = -28;
    p.leftShoulder.z = 18;
    p.leftElbow.x = -88;

    p.rightShoulder.x = -48 - chuckle * 8;
    p.rightShoulder.y = 24;
    p.rightShoulder.z = -20;
    p.rightElbow.x = -84 + Math.max(0, wave) * 26;

    // Stance bends with laughter
    p.leftHip.x = -24 * bend;
    p.leftHip.z = 10;
    p.leftKnee.x = 38 * bend;
    p.leftAnkle.x = -16 * bend;

    p.rightHip.x = -24 * bend;
    p.rightHip.z = -10;
    p.rightKnee.x = 38 * bend;
    p.rightAnkle.x = -16 * bend;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'stadium') {
    // Classic Roblox /e stadium: big crowd wave sweeping both arms high overhead side-to-side
    const wave = Math.sin(time * ((120 / 60) * Math.PI * 0.75));
    const bounce = Math.abs(Math.cos(time * ((120 / 60) * Math.PI * 0.75)));

    rootOffsetY = -0.06 + bounce * 0.08;
    const rootOffsetX = wave * 0.16;

    p.pelvis.z = -wave * 7;
    p.waist.z = -wave * 14;
    p.waist.x = -6;

    p.neck.z = -wave * 6;
    p.head.z = -wave * 8;
    p.head.x = -8;
    p.hair.z = wave * 10;

    // Both arms raised high sweeping together like a stadium crowd wave
    p.leftShoulder.x = -152;
    p.leftShoulder.z = 18 - wave * 34;
    p.leftElbow.x = -14;
    p.leftWrist.z = -wave * 18;

    p.rightShoulder.x = -152;
    p.rightShoulder.z = -18 - wave * 34;
    p.rightElbow.x = -14;
    p.rightWrist.z = -wave * 18;

    p.leftHip.z = 10 + wave * 6;
    p.leftKnee.x = 12 + (1 - bounce) * 14;
    p.leftAnkle.x = -8;

    p.rightHip.z = -10 + wave * 6;
    p.rightKnee.x = 12 + (1 - bounce) * 14;
    p.rightAnkle.x = -8;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ };
  }

  // ==================================================================
  // FAMOUS EMOTES — VICTORY & ACTION
  // ==================================================================
  if (animation === 'backflip') {
    // Full acrobatic 360° backward tucked somersault!
    // 0.00..0.24: deep coil crouch | 0.24..0.76: airborne 360° backflip | 0.76..1.00: landing & stand
    const cycle = ((time * 0.56) % 1 + 1) % 1;
    let rootPitchX = 0;

    if (cycle < 0.24) {
      // Deep anticipation crouch
      const t = smoothstep(cycle / 0.24);
      rootOffsetY = -t * 0.48;
      p.waist.x = t * 34;
      p.head.x = -t * 16;

      p.leftShoulder.x = t * 62;
      p.leftShoulder.z = 10;
      p.leftElbow.x = -t * 28;
      p.rightShoulder.x = t * 62;
      p.rightShoulder.z = -10;
      p.rightElbow.x = -t * 28;

      p.leftHip.x = -t * 62;
      p.leftKnee.x = t * 108;
      p.leftAnkle.x = -t * 42;
      p.rightHip.x = -t * 62;
      p.rightKnee.x = t * 108;
      p.rightAnkle.x = -t * 42;
    } else if (cycle < 0.76) {
      // Airborne parabolic arc + continuous -360° backward somersault pitch
      const t = (cycle - 0.24) / 0.52;
      const air = Math.sin(t * Math.PI);
      const tuck = Math.sin(Math.min(1, t * 1.15) * Math.PI);

      rootOffsetY = air * 2.15;
      rootPitchX = -smoothstep(t) * 360;

      // Tight mid-air tuck
      p.waist.x = -12 + tuck * 44;
      p.head.x = -18 + tuck * 34;
      p.hair.x = -24;

      p.leftShoulder.x = lerp(-138, -68, tuck);
      p.leftShoulder.z = 16;
      p.leftElbow.x = -22 - tuck * 82;

      p.rightShoulder.x = lerp(-138, -68, tuck);
      p.rightShoulder.z = -16;
      p.rightElbow.x = -22 - tuck * 82;

      p.leftHip.x = -tuck * 92;
      p.leftKnee.x = 18 + tuck * 112;
      p.leftAnkle.x = 18 * tuck;

      p.rightHip.x = -tuck * 92;
      p.rightKnee.x = 18 + tuck * 112;
      p.rightAnkle.x = 18 * tuck;
    } else {
      // Cushioned superhero landing -> clean upright finish
      const t = (cycle - 0.76) / 0.24;
      const impact = Math.sin(t * Math.PI);
      rootOffsetY = -impact * 0.34;
      rootPitchX = -360;

      p.waist.x = impact * 22;
      p.head.x = -impact * 10;

      p.leftShoulder.x = -impact * 24;
      p.leftShoulder.z = 12 + impact * 34;
      p.leftElbow.x = -16 - impact * 18;

      p.rightShoulder.x = -impact * 24;
      p.rightShoulder.z = -12 - impact * 34;
      p.rightElbow.x = -16 - impact * 18;

      p.leftHip.x = -impact * 44;
      p.leftHip.z = 8;
      p.leftKnee.x = impact * 82;
      p.leftAnkle.x = -impact * 34;

      p.rightHip.x = -impact * 44;
      p.rightHip.z = -8;
      p.rightKnee.x = impact * 82;
      p.rightAnkle.x = -impact * 34;
    }

    return {
      pose: p,
      rootOffsetY,
      rootOffsetZ,
      rootPitchX,
      directRootRotation: true,
    };
  }

  if (animation === 'dab') {
    // Rhythmic prep bounce -> snappy Dab hit -> proud hold -> alternate
    const cycle = ((time * (118 / 60) * 0.32) % 1 + 1) % 1;
    let dab = 0;
    if (cycle < 0.22) {
      dab = smoothstep(cycle / 0.22);
    } else if (cycle < 0.72) {
      dab = 1;
    } else {
      dab = 1 - smoothstep((cycle - 0.72) / 0.28);
    }

    const pulse = Math.sin(time * ((118 / 60) * Math.PI * 2)) * 0.04;
    rootOffsetY = -dab * 0.22 + pulse;

    p.pelvis.y = -dab * 22;
    p.waist.y = -dab * 16;
    p.waist.x = dab * 16;
    p.waist.z = dab * 14;

    // Head tucked cleanly into the left inner elbow
    p.neck.x = dab * 24;
    p.neck.y = dab * 26;
    p.head.x = dab * 26;
    p.head.y = dab * 20;
    p.head.z = -dab * 16;
    p.hair.x = dab * 10;

    // Right arm extended straight high & diagonal
    p.rightShoulder.x = -dab * 124;
    p.rightShoulder.y = -dab * 18;
    p.rightShoulder.z = -dab * 52;
    p.rightElbow.x = -6;

    // Left arm folded sharply across face
    p.leftShoulder.x = -dab * 108;
    p.leftShoulder.y = -dab * 38;
    p.leftShoulder.z = dab * 16;
    p.leftElbow.x = -dab * 102;
    p.leftWrist.z = -dab * 22;

    // Low stylish knee-dip stance
    p.leftHip.x = -dab * 28;
    p.leftHip.z = 8 + dab * 10;
    p.leftKnee.x = 8 + dab * 48;
    p.leftAnkle.x = -dab * 22;

    p.rightHip.x = -dab * 22;
    p.rightHip.z = -8 - dab * 12;
    p.rightKnee.x = 8 + dab * 40;
    p.rightAnkle.x = -dab * 18;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'siuuu') {
    // Iconic SIUUU celebration: run-up hop -> soaring 360° air spin -> explosive wide power landing!
    const cycle = ((time * 0.45) % 1 + 1) % 1;
    let rootYawY = 0;

    if (cycle < 0.2) {
      // Quick coiled hop launch
      const t = smoothstep(cycle / 0.2);
      rootOffsetY = -t * 0.3;
      p.waist.x = t * 18;
      p.leftShoulder.x = -t * 48;
      p.rightShoulder.x = -t * 48;
      p.leftElbow.x = -t * 58;
      p.rightElbow.x = -t * 58;
      p.leftHip.x = -t * 42;
      p.leftKnee.x = t * 76;
      p.rightHip.x = -t * 42;
      p.rightKnee.x = t * 76;
    } else if (cycle < 0.56) {
      // High airborne leap + full 360° mid-air spin with crossed chest arms
      const t = (cycle - 0.2) / 0.36;
      const air = Math.sin(t * Math.PI);
      rootOffsetY = air * 1.65;
      rootYawY = smoothstep(t) * 360;

      p.waist.x = -8;
      p.head.x = -10;
      p.hair.y = -20 * air;

      // Crossed hands tucked tight during the spin before bursting open
      p.leftShoulder.x = -68;
      p.leftShoulder.y = -32;
      p.leftShoulder.z = 12;
      p.leftElbow.x = -82;

      p.rightShoulder.x = -68;
      p.rightShoulder.y = 32;
      p.rightShoulder.z = -12;
      p.rightElbow.x = -82;

      p.leftHip.x = -24 * air;
      p.leftKnee.x = 46 * air;
      p.rightHip.x = -16 * air;
      p.rightKnee.x = 38 * air;
    } else if (cycle < 0.88) {
      // BOOM! Signature wide-leg power landing, arms flung sharply down-and-back, chest proud
      const t = Math.min(1, (cycle - 0.56) / 0.1);
      const snap = smoothstep(t);
      const impact = Math.sin(Math.min(1, (cycle - 0.56) / 0.16) * Math.PI);

      rootYawY = 360;
      rootOffsetY = -0.26 - impact * 0.1;

      p.pelvis.x = 8;
      p.waist.x = -12 * snap;
      p.head.x = -14 * snap;
      p.hair.x = -10;

      p.leftShoulder.x = lerp(-40, 28, snap);
      p.leftShoulder.z = lerp(18, 44, snap);
      p.leftElbow.x = -10;
      p.leftWrist.z = -14;

      p.rightShoulder.x = lerp(-40, 28, snap);
      p.rightShoulder.z = lerp(-18, -44, snap);
      p.rightElbow.x = -10;
      p.rightWrist.z = 14;

      p.leftHip.x = -22;
      p.leftHip.z = 22 * snap;
      p.leftKnee.x = 34 + impact * 18;
      p.leftAnkle.x = -14;

      p.rightHip.x = -22;
      p.rightHip.z = -22 * snap;
      p.rightKnee.x = 34 + impact * 18;
      p.rightAnkle.x = -14;
    } else {
      // Smooth reset from heroic stance
      const t = smoothstep((cycle - 0.88) / 0.12);
      rootYawY = 360;
      rootOffsetY = lerp(-0.26, 0, t);
      p.leftShoulder.x = lerp(28, 0, t);
      p.leftShoulder.z = lerp(44, 6, t);
      p.rightShoulder.x = lerp(28, 0, t);
      p.rightShoulder.z = lerp(-44, -6, t);
      p.leftHip.z = lerp(22, 4, t);
      p.rightHip.z = lerp(-22, -4, t);
      p.leftKnee.x = lerp(34, 4, t);
      p.rightKnee.x = lerp(34, 4, t);
    }

    return {
      pose: p,
      rootOffsetY,
      rootOffsetZ,
      rootYawY,
      directRootRotation: true,
    };
  }

  if (animation === 'salute') {
    // Crisp formal military salute held at attention with steady breathing
    const breath = Math.sin(time * 2.0);
    const cycle = ((time * 0.28) % 1 + 1) % 1;
    let hold = 1;
    if (cycle < 0.14) hold = smoothstep(cycle / 0.14);
    else if (cycle > 0.86) hold = 1 - smoothstep((cycle - 0.86) / 0.14);

    rootOffsetY = breath * 0.015;
    p.waist.x = -3 * hold + breath * 1.2;
    p.head.x = -2 * hold;

    // Right arm crisp 45° brow salute
    p.rightShoulder.x = -114 * hold;
    p.rightShoulder.y = 10 * hold;
    p.rightShoulder.z = -46 * hold;
    p.rightElbow.x = -118 * hold;
    p.rightWrist.x = 10 * hold;
    p.rightWrist.z = 16 * hold;

    // Left arm straight and sharp at side
    p.leftShoulder.z = 4;
    p.leftElbow.x = -6;

    // Heels neat together at attention
    p.leftHip.z = 1;
    p.rightHip.z = -1;
    p.leftKnee.x = 2;
    p.rightKnee.x = 2;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  // ==================================================================
  // FAMOUS EMOTES — CHILL & SOCIAL
  // ==================================================================
  if (animation === 'moonwalk') {
    // Smooth moonwalk glide-in-place: alternating flat back-slide & popped-heel toe balance
    const w = time * ((117 / 60) * Math.PI);
    const s = Math.sin(w);
    const c = Math.cos(w);

    rootOffsetY = -0.07 + Math.abs(c) * 0.05;
    // Slight smooth forward-back illusion ripple
    rootOffsetZ = Math.sin(w * 2) * 0.06;

    p.pelvis.x = 5;
    p.pelvis.y = s * 10;
    p.waist.x = 8;
    p.waist.y = -s * 8;

    // Smooth forward head/neck glide bob
    p.neck.x = -6 + Math.sin(w * 2) * 5;
    p.head.x = -4 - Math.sin(w * 2) * 4;
    p.head.y = -12;
    p.hair.x = -5;

    // Right hand touching brim of invisible fedora; left arm gliding smoothly
    p.rightShoulder.x = -112;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -24;
    p.rightElbow.x = -96;
    p.rightWrist.x = 14;

    p.leftShoulder.x = -s * 26 + 8;
    p.leftShoulder.z = 14;
    p.leftElbow.x = -24 - Math.max(0, s) * 18;
    p.leftWrist.z = -10;

    // Moonwalk footwork: one leg straight sliding back flat, other knee bent with heel popped on toe!
    const leftPop = Math.max(0, s);
    const rightPop = Math.max(0, -s);

    p.leftHip.x = -s * 24 - 4;
    p.leftKnee.x = 6 + leftPop * 46;
    p.leftAnkle.x = -leftPop * 38 + rightPop * 16;
    p.leftToe.x = leftPop * 38;

    p.rightHip.x = s * 24 - 4;
    p.rightKnee.x = 6 + rightPop * 46;
    p.rightAnkle.x = -rightPop * 38 + leftPop * 16;
    p.rightToe.x = rightPop * 38;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'headbang') {
    // High-energy rock headbang: deep torso & head whip + hair thrash + dual fist pumps
    const beat = time * ((138 / 60) * Math.PI * 2);
    const whip = Math.sin(beat);
    const pump = Math.sin(beat - 0.5);

    rootOffsetY = -0.18 + Math.max(0, -whip) * 0.08;

    p.pelvis.x = 12;
    p.waist.x = 18 + whip * 18;
    p.waist.z = Math.sin(beat * 0.5) * 6;

    // Aggressive neck + head thrashing with delayed hair whip
    p.neck.x = 10 + whip * 24;
    p.head.x = 12 + whip * 28;
    p.hair.x = Math.sin(beat - 0.85) * 24;

    // Dual bent rock fist pumps
    p.leftShoulder.x = -56 + pump * 26;
    p.leftShoulder.z = 26;
    p.leftElbow.x = -92 - pump * 16;

    p.rightShoulder.x = -56 - pump * 26;
    p.rightShoulder.z = -26;
    p.rightElbow.x = -92 + pump * 16;

    // Wide grounded rock stance
    p.leftHip.x = -24;
    p.leftHip.z = 16;
    p.leftKnee.x = 38 + Math.max(0, whip) * 14;
    p.leftAnkle.x = -16;

    p.rightHip.x = -24;
    p.rightHip.z = -16;
    p.rightKnee.x = 38 + Math.max(0, whip) * 14;
    p.rightAnkle.x = -16;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'sit') {
    // Relaxed seated pose with subtle breathing, casual head look-around & gentle foot tap
    const breath = Math.sin(time * 1.9);
    const look = Math.sin(time * 0.75);
    const footTap = Math.sin(time * 4.2);

    rootOffsetY = -0.96;

    p.pelvis.x = -4;
    p.waist.x = 6 + breath * 2.2;
    p.neck.y = look * 10;
    p.head.y = look * 14;
    p.head.z = Math.sin(time * 0.5) * 4;
    p.hair.x = -breath * 2;

    // Hands resting naturally forward toward knees/thighs
    p.leftShoulder.x = -34 + breath * 2;
    p.leftShoulder.y = -10;
    p.leftShoulder.z = 10;
    p.leftElbow.x = -26;
    p.leftWrist.x = 14;

    p.rightShoulder.x = -34 + breath * 2;
    p.rightShoulder.y = 10;
    p.rightShoulder.z = -10;
    p.rightElbow.x = -26;
    p.rightWrist.x = 14;

    // Horizontal seated thighs & vertical shins
    p.leftHip.x = -88;
    p.leftHip.z = 8;
    p.leftKnee.x = 90;
    p.leftAnkle.x = -4 + Math.max(0, footTap) * 12;

    p.rightHip.x = -88;
    p.rightHip.z = -8;
    p.rightKnee.x = 90;
    p.rightAnkle.x = -4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'shrug') {
    // Expressive "I dunno" shrug: elbows tucked, forearms & palms flared outward, quizzical head tilt
    const cycle = ((time * 0.55) % 1 + 1) % 1;
    let shrugAmt = 0;
    if (cycle < 0.25) shrugAmt = smoothstep(cycle / 0.25);
    else if (cycle < 0.72) shrugAmt = 1;
    else shrugAmt = 1 - smoothstep((cycle - 0.72) / 0.28);

    const micro = Math.sin(time * 2.8) * 0.03;
    rootOffsetY = shrugAmt * 0.04 + micro;

    p.waist.x = -4 * shrugAmt;
    p.waist.z = 5 * shrugAmt;

    // Playful head tilt
    p.neck.z = 10 * shrugAmt;
    p.head.z = 16 * shrugAmt;
    p.head.y = -8 * shrugAmt;
    p.hair.z = -8 * shrugAmt;

    // Arms tucked at ribs, forearms bent up & flared outward with palms up
    p.leftShoulder.x = -12 * shrugAmt;
    p.leftShoulder.y = 26 * shrugAmt;
    p.leftShoulder.z = 26 * shrugAmt + 6;
    p.leftElbow.x = -102 * shrugAmt - 12;
    p.leftWrist.y = 48 * shrugAmt;
    p.leftWrist.z = -24 * shrugAmt;

    p.rightShoulder.x = -12 * shrugAmt;
    p.rightShoulder.y = -26 * shrugAmt;
    p.rightShoulder.z = -26 * shrugAmt - 6;
    p.rightElbow.x = -102 * shrugAmt - 12;
    p.rightWrist.y = -48 * shrugAmt;
    p.rightWrist.z = 24 * shrugAmt;

    p.leftHip.z = 5;
    p.rightHip.z = -5;
    p.leftKnee.x = 6;
    p.rightKnee.x = 6;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'eat') {
    // Rhythmic Gourmet Burger eating: raise to mouth -> take bite -> happy chew nods -> savor
    const { raise, bite, chew } = getEatBitePhase(time);
    const sway = Math.sin(time * 2.1);
    const breath = Math.sin(time * 3.0);
    const isRight = itemHand === 'right';
    const side = isRight ? 1 : -1;

    rootOffsetY = breath * 0.02 - bite * 0.025 + Math.abs(chew) * 0.015;

    // Relaxed, cheerful standing posture with subtle weight shift while chewing
    p.pelvis.y = side * (-6 + raise * 5);
    p.pelvis.z = sway * 2.5;
    p.waist.x = 3 + bite * 5 + Math.abs(chew) * 2;
    p.waist.y = side * (6 - raise * 8);
    p.waist.z = -sway * 2.5;

    // Head leans in for the bite, then bobs happily while chewing
    p.neck.x = 4 + bite * 8 + chew * 3;
    p.neck.y = side * (-6 * raise);
    p.head.x = 6 + bite * 14 + chew * 9;
    p.head.y = side * (-10 * raise) + Math.sin(time * 1.4) * 4 * (1 - bite);
    p.head.z = sway * 5 * (1 - bite) - side * bite * 4;
    p.hair.x = -bite * 6 - chew * 4;

    // Wielding arm lifts the burger cleanly up to the mouth, then holds near chest while chewing
    const wieldShoulder = isRight ? p.rightShoulder : p.leftShoulder;
    const wieldElbow = isRight ? p.rightElbow : p.leftElbow;
    const wieldWrist = isRight ? p.rightWrist : p.leftWrist;
    const offShoulder = isRight ? p.leftShoulder : p.rightShoulder;
    const offElbow = isRight ? p.leftElbow : p.rightElbow;
    const offWrist = isRight ? p.leftWrist : p.rightWrist;

    wieldShoulder.x = lerp(-24, -76, raise) - bite * 6;
    wieldShoulder.y = side * lerp(10, 34, raise);
    wieldShoulder.z = -side * lerp(10, 22, raise);
    wieldElbow.x = lerp(-42, -104, raise) - bite * 8;
    wieldWrist.x = lerp(10, -18, raise) - bite * 6;
    wieldWrist.y = side * lerp(8, 22, raise);

    // Off-hand rests comfortably at side / subtle happy balance gesture while chewing
    offShoulder.x = -8 + breath * 2 - Math.abs(chew) * 6;
    offShoulder.z = side * (12 + Math.abs(chew) * 4);
    offElbow.x = -18 - Math.abs(chew) * 8;
    offWrist.x = 6;

    // Grounded, relaxed stance
    p.leftHip.z = 5;
    p.rightHip.z = -5;
    p.leftHip.x = -4 - breath * 1.5;
    p.rightHip.x = 4 + breath * 1.5;
    p.leftKnee.x = 8 + Math.max(0, sway) * 4;
    p.rightKnee.x = 8 + Math.max(0, -sway) * 4;
    p.leftAnkle.x = -4;
    p.rightAnkle.x = -4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'bikeRide') {
    // Athletic seated bicycle ride synced to BIKE_CONFIG crankset & handlebar steering
    const crankAngle = time * BIKE_CONFIG.crankRate;
    const steerWave = Math.sin(time * BIKE_CONFIG.steerRate);
    const cadenceBob = Math.sin(crankAngle * 2) * 0.025;

    rootOffsetY = 0.24 + cadenceBob;
    rootOffsetZ = -0.22;

    // Slight forward cycling lean with subtle left-right shoulder rhythm
    const pelvisPitch = 8;
    p.pelvis.x = pelvisPitch;
    p.pelvis.y = steerWave * 4;
    p.pelvis.z = -Math.cos(crankAngle) * 2.8;

    p.waist.x = 18 + Math.sin(crankAngle * 2) * 1.6;
    p.waist.y = steerWave * 6;
    p.waist.z = Math.cos(crankAngle) * 3.2;

    // Head looks forward down the road, counter-tilting torso pitch
    p.neck.x = -10;
    p.neck.y = steerWave * 8;
    p.head.x = -14 + Math.sin(crankAngle * 2) * 1.5;
    p.head.y = steerWave * 10;
    p.head.z = -steerWave * 4;
    // Wind-swept hair bounce while cruising
    p.hair.x = -12 - Math.abs(Math.sin(crankAngle)) * 5;
    p.hair.z = steerWave * 6;

    // Both hands reaching forward to grip the swept handlebars with steering follow
    p.leftShoulder.x = -62 - steerWave * 5;
    p.leftShoulder.y = -14;
    p.leftShoulder.z = 8;
    p.leftElbow.x = -34 + steerWave * 4;
    p.leftWrist.x = 24;
    p.leftWrist.y = 12;

    p.rightShoulder.x = -62 + steerWave * 5;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -8;
    p.rightElbow.x = -34 - steerWave * 4;
    p.rightWrist.x = 24;
    p.rightWrist.y = -12;

    // Exact 2-bone leg IK tracking the rotating left & right pedals
    const hipY = 2.0 + rootOffsetY;
    const hipZ = rootOffsetZ;
    const L1 = 0.82; // Thigh length
    const L2 = 1.04; // Shin + ankle to pedal top
    const radToDeg = 180 / Math.PI;

    const solvePedalLeg = (pedalPhase: number) => {
      const pedY = BIKE_CONFIG.bbY + BIKE_CONFIG.crankRadius * Math.cos(pedalPhase) + 0.04;
      const pedZ = BIKE_CONFIG.bbZ + BIKE_CONFIG.crankRadius * Math.sin(pedalPhase);
      const dy = hipY - pedY;
      const dz = pedZ - hipZ;
      const d = Math.max(0.4, Math.min(L1 + L2 - 0.04, Math.hypot(dy, dz)));

      const alpha = Math.atan2(dz, dy);
      const cosPhi = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
      const phi = Math.acos(cosPhi);
      const thighFwdDeg = (alpha + phi) * radToDeg;

      const cosKnee = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
      const kneeBendDeg = (Math.PI - Math.acos(cosKnee)) * radToDeg;

      // Subtract pelvisPitch because hip is a child of pelvis
      const hipX = -thighFwdDeg - pelvisPitch;
      const ankleX = -(hipX + pelvisPitch + kneeBendDeg) + 6;
      return { hipX, kneeX: kneeBendDeg, ankleX };
    };

    const leftLeg = solvePedalLeg(crankAngle);
    const rightLeg = solvePedalLeg(crankAngle + Math.PI);

    p.leftHip.x = leftLeg.hipX;
    p.leftHip.z = 5;
    p.leftKnee.x = leftLeg.kneeX;
    p.leftAnkle.x = leftLeg.ankleX;

    p.rightHip.x = rightLeg.hipX;
    p.rightHip.z = -5;
    p.rightKnee.x = rightLeg.kneeX;
    p.rightAnkle.x = rightLeg.ankleX;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'campfireSit') {
    // Cozy seated pose on the rustic log bench, leaning gently forward and warming hands over the flames
    const breath = Math.sin(time * 1.9);
    const warmCycle = Math.sin(time * 3.4);
    const rubCycle = Math.cos(time * 5.2);
    const gaze = Math.sin(time * 0.72);

    rootOffsetY = -0.96;
    rootOffsetZ = -0.62;

    // Seated firmly on top of the log bench with a cozy forward lean toward the fire
    p.pelvis.x = -3;
    p.waist.x = 16 + breath * 2.4;
    p.waist.y = gaze * 5;
    p.waist.z = Math.sin(time * 0.95) * 2.2;

    // Looking warmly down toward the crackling flames with gentle occasional glances
    p.neck.x = 8 + breath * 1.5;
    p.neck.y = gaze * 8;
    p.head.x = 10 + Math.sin(time * 1.5) * 2.5;
    p.head.y = gaze * 12;
    p.head.z = Math.sin(time * 0.65) * 4.5;
    p.hair.x = -4 - breath * 1.5;

    // Both arms extended out in front, palms warming & rubbing gently over the firelight
    p.leftShoulder.x = -56 + warmCycle * 4.5 + breath * 2;
    p.leftShoulder.y = -24 + rubCycle * 3.5;
    p.leftShoulder.z = 12;
    p.leftElbow.x = -38 - warmCycle * 5;
    p.leftWrist.x = 18 + rubCycle * 7;
    p.leftWrist.y = -22;
    p.leftWrist.z = 14;

    p.rightShoulder.x = -56 - warmCycle * 4.5 + breath * 2;
    p.rightShoulder.y = 24 - rubCycle * 3.5;
    p.rightShoulder.z = -12;
    p.rightElbow.x = -38 + warmCycle * 5;
    p.rightWrist.x = 18 - rubCycle * 7;
    p.rightWrist.y = 22;
    p.rightWrist.z = -14;

    // Relaxed seated thighs on log & feet grounded cleanly in front of the stone ring
    p.leftHip.x = -86;
    p.leftHip.z = 11;
    p.leftKnee.x = 90;
    p.leftAnkle.x = -4 + Math.max(0, Math.sin(time * 2.3)) * 5;

    p.rightHip.x = -86;
    p.rightHip.z = -11;
    p.rightKnee.x = 90;
    p.rightAnkle.x = -4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'fly') {
    // Heroic airborne flight: elevated hover-glide, rhythmic air-current bob, banking turns,
    // swept arms, athletic one-knee-bent / trailing-leg flight silhouette, and wind-blown hair.
    const wingBeat = Math.sin(time * 2.8);
    const wingLift = Math.cos(time * 2.8);
    const bank = Math.sin(time * 1.15);
    const windFlutter = Math.sin(time * 8.5);

    const rootOffsetX = bank * 0.34;
    rootOffsetY = 1.55 + wingBeat * 0.24;
    rootOffsetZ = Math.cos(time * 1.4) * 0.14;

    // Forward aerodynamic flight pitch + gentle left-right banking
    const rootPitchX = 36 + wingLift * 4.5;
    const rootYawY = bank * 10;

    p.pelvis.z = -bank * 12;
    p.waist.x = 6 + wingBeat * 3;
    p.waist.y = bank * 8;
    p.waist.z = -bank * 6;

    // Head tilts upward to counter the forward flight pitch and scan the horizon ahead
    p.neck.x = -18 - wingLift * 2;
    p.neck.y = bank * 8;
    p.head.x = -22 + Math.sin(time * 1.6) * 2.5;
    p.head.y = bank * 10;
    p.head.z = bank * 7;

    // Hair streaming back in high-speed slipstream
    p.hair.x = -20 + windFlutter * 4.5;
    p.hair.z = bank * 6 + Math.cos(time * 7.2) * 3;

    // Arms swept back & slightly flared in an athletic gliding flight stance
    p.leftShoulder.x = 24 - wingLift * 7;
    p.leftShoulder.y = -14;
    p.leftShoulder.z = 26 + wingBeat * 6 - bank * 6;
    p.leftElbow.x = -22 - wingBeat * 5;
    p.leftWrist.x = 18;
    p.leftWrist.z = 8;

    p.rightShoulder.x = 24 - wingLift * 7;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -26 - wingBeat * 6 - bank * 6;
    p.rightElbow.x = -22 - wingBeat * 5;
    p.rightWrist.x = 18;
    p.rightWrist.z = -8;

    // Classic heroic airborne leg pose: left knee bent forward, right leg extended gracefully back
    p.leftHip.x = -28 + wingBeat * 5;
    p.leftHip.z = 6;
    p.leftKnee.x = 58 - wingLift * 7;
    p.leftAnkle.x = 34 + wingBeat * 4;
    p.leftToe.x = 14;

    p.rightHip.x = 18 - wingBeat * 5;
    p.rightHip.z = -6;
    p.rightKnee.x = 16 + wingLift * 5;
    p.rightAnkle.x = 38 - wingBeat * 4;
    p.rightToe.x = 18;

    return { pose: p, rootOffsetX, rootOffsetY, rootOffsetZ, rootPitchX, rootYawY };
  }

  if (animation === 'darkKingThrone') {
    // Legendary: Imperial crossed-leg pose on a royal black-and-gold throne, elbow propped & chin resting regally
    const breath = Math.sin(time * 1.65);
    const gaze = Math.sin(time * 0.55);

    rootOffsetY = -0.78;
    rootOffsetZ = -0.45;

    // Imperious relaxed recline against the tall gothic backrest
    p.pelvis.x = -6;
    p.waist.x = -8 + breath * 1.4;
    p.waist.y = -6 + gaze * 3;
    p.waist.z = 5;

    // Slight regal head tilt leaning toward propped right hand
    p.neck.x = 4 + breath * 1.1;
    p.neck.y = 6 + gaze * 7;
    p.head.x = 6 + Math.sin(time * 1.1) * 1.5;
    p.head.y = 8 + gaze * 10;
    p.head.z = -9;
    p.hair.x = -3 - breath * 1.2;

    // Right arm propped on golden armrest with hand supporting cheek/chin (Lelouch sovereign pose)
    p.rightShoulder.x = -42 + breath * 1.2;
    p.rightShoulder.y = 22;
    p.rightShoulder.z = -24;
    p.rightElbow.x = -96;
    p.rightWrist.x = 18;
    p.rightWrist.z = 16;

    // Left arm draped casually across the left throne armrest
    p.leftShoulder.x = -32 + breath * 1.4;
    p.leftShoulder.y = -12;
    p.leftShoulder.z = 26;
    p.leftElbow.x = -56;
    p.leftWrist.x = 16 + Math.sin(time * 2.1) * 3;

    // Left leg firmly planted on dais; right leg casually crossed over left knee!
    p.leftHip.x = -86;
    p.leftHip.z = 10;
    p.leftKnee.x = 86;
    p.leftAnkle.x = -4;

    p.rightHip.x = -98;
    p.rightHip.y = 22;
    p.rightHip.z = 24;
    p.rightKnee.x = 96 + Math.sin(time * 1.3) * 3;
    p.rightAnkle.x = 14 + Math.sin(time * 1.3) * 4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'floatingMeditation') {
    // Legendary: Levitating mid-air in serene crossed-leg lotus meditation pose with glowing energy aura!
    const hover = Math.sin(time * 1.85);
    const breath = Math.sin(time * 1.25);

    rootOffsetY = 1.28 + hover * 0.16;
    rootOffsetZ = 0;

    // Perfectly centered upright meditative posture
    p.pelvis.x = -2;
    p.waist.x = -2 + breath * 1.6;
    p.waist.z = Math.sin(time * 0.75) * 1.4;

    p.neck.x = 4 + breath * 1.2;
    p.head.x = 6 + breath * 1.5;
    p.head.y = Math.sin(time * 0.5) * 3.5;
    p.hair.x = -8 - hover * 3.2;

    // Both hands resting calmly on crossed knees with upward open palms
    p.leftShoulder.x = -24 + breath * 1.8;
    p.leftShoulder.y = -16;
    p.leftShoulder.z = 30;
    p.leftElbow.x = -48;
    p.leftWrist.x = -18;
    p.leftWrist.y = 24;

    p.rightShoulder.x = -24 + breath * 1.8;
    p.rightShoulder.y = 16;
    p.rightShoulder.z = -30;
    p.rightElbow.x = -48;
    p.rightWrist.x = -18;
    p.rightWrist.y = -24;

    // Full symmetric lotus crossed legs hovering off the ground
    p.leftHip.x = -76;
    p.leftHip.y = 42;
    p.leftHip.z = 48;
    p.leftKnee.x = 122;
    p.leftAnkle.x = 24;

    p.rightHip.x = -76;
    p.rightHip.y = -42;
    p.rightHip.z = -48;
    p.rightKnee.x = 122;
    p.rightAnkle.x = 24;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'swordThrone') {
    // Mythic: Commanding seated conqueror posture atop a massive forged sword throne!
    const breath = Math.sin(time * 1.8);
    const scan = Math.sin(time * 0.62);

    rootOffsetY = -0.68;
    rootOffsetZ = -0.44;

    // Heavy dominant forward-leaning warlord silhouette
    p.pelvis.x = -2;
    p.waist.x = 11 + breath * 1.8;
    p.waist.y = scan * 4;

    // Chin slightly lowered with piercing upward glare
    p.neck.x = 4;
    p.neck.y = scan * 6;
    p.head.x = -7 + breath * 1.2;
    p.head.y = scan * 11;
    p.head.z = Math.sin(time * 0.55) * 3;
    p.hair.x = -5 - breath * 1.5;

    // Both forearms braced powerfully along the forged iron sword armrests
    p.leftShoulder.x = -38 + breath * 1.5;
    p.leftShoulder.y = -14;
    p.leftShoulder.z = 26;
    p.leftElbow.x = -54;
    p.leftWrist.x = 12;

    p.rightShoulder.x = -38 + breath * 1.5;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -26;
    p.rightElbow.x = -54;
    p.rightWrist.x = 12;

    // Wide commanding stance with boots grounded squarely on the obsidian dais
    p.leftHip.x = -84;
    p.leftHip.z = 16;
    p.leftKnee.x = 88;
    p.leftAnkle.x = -4;

    p.rightHip.x = -84;
    p.rightHip.z = -16;
    p.rightKnee.x = 88;
    p.rightAnkle.x = -4;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'skyEmperor') {
    // Mythic: Sovereign seated pose atop a golden floating celestial throne cradled by drifting clouds!
    const hover = Math.sin(time * 1.55) * 0.22;
    const breath = Math.sin(time * 1.6);
    const sovereignWave = Math.sin(time * 1.2);

    rootOffsetY = 0.06 + hover;
    rootOffsetZ = -0.42;

    p.pelvis.x = -4;
    p.waist.x = -4 + breath * 1.5;
    p.waist.y = sovereignWave * 4;

    // Proud elevated sovereign head surveying the realm below
    p.neck.x = -4;
    p.head.x = -6 + breath * 1.4;
    p.head.y = sovereignWave * 9;
    p.head.z = sovereignWave * 3;
    p.hair.x = -9 - Math.sin(time * 2.4) * 2.5;

    // Right arm resting on golden celestial armrest; left hand raised in commanding imperial gesture
    p.rightShoulder.x = -34 + breath * 1.2;
    p.rightShoulder.y = 12;
    p.rightShoulder.z = -25;
    p.rightElbow.x = -58;
    p.rightWrist.x = 14;

    p.leftShoulder.x = -52 + sovereignWave * 5;
    p.leftShoulder.y = -18;
    p.leftShoulder.z = 34 + breath * 3;
    p.leftElbow.x = -42 - sovereignWave * 4;
    p.leftWrist.x = -16 + sovereignWave * 6;
    p.leftWrist.z = 12;

    // Regal asymmetrical throne stance above the clouds
    p.leftHip.x = -84;
    p.leftHip.z = 12;
    p.leftKnee.x = 86;
    p.leftAnkle.x = 8;

    p.rightHip.x = -74;
    p.rightHip.z = -15;
    p.rightKnee.x = 76;
    p.rightAnkle.x = 16;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  if (animation === 'royalKneel') {
    // Epic: Chivalric one-knee royal salute/vow — head lowered solemnly, right hand pressed over chest!
    const breath = Math.sin(time * 1.55);

    rootOffsetY = -1.16;
    rootOffsetZ = 0.06;

    // Solemn forward bow from waist while kneeling on right knee
    p.pelvis.x = 4;
    p.waist.x = 18 + breath * 1.5;
    p.waist.y = -4;

    // Head respectfully lowered in chivalric oath
    p.neck.x = 15 + breath * 1.1;
    p.head.x = 22 + breath * 1.4;
    p.head.y = 2;
    p.hair.x = 10 + breath * 1.2;

    // Right arm folded across torso with right fist/palm resting firmly over heart!
    p.rightShoulder.x = -56 + breath * 1.4;
    p.rightShoulder.y = 46;
    p.rightShoulder.z = -14;
    p.rightElbow.x = -96;
    p.rightWrist.x = 14;
    p.rightWrist.y = -20;

    // Left forearm resting steadily atop the raised left knee
    p.leftShoulder.x = -38 + breath * 1.2;
    p.leftShoulder.y = -12;
    p.leftShoulder.z = 14;
    p.leftElbow.x = -46;
    p.leftWrist.x = 18;

    // Left foot planted forward at 90 degrees; right knee grounded behind!
    p.leftHip.x = -88;
    p.leftHip.z = 10;
    p.leftKnee.x = 92;
    p.leftAnkle.x = -4;

    p.rightHip.x = 12;
    p.rightHip.z = -8;
    p.rightKnee.x = 104;
    p.rightAnkle.x = 38;
    p.rightToe.x = -24;

    return { pose: p, rootOffsetY, rootOffsetZ };
  }

  return { pose: p, rootOffsetY, rootOffsetZ };
}

/**
 * Real-time procedural Swing Ride animation driven by the swing's live pendulum angle & velocity:
 * - Both hands reach up & grip the twin swing ropes on left & right
 * - Torso leans back gracefully on forward upswing & tilts forward on backswing
 * - Both legs kick straight out forward at the forward apex and tuck smoothly back under the seat on the backswing
 * - Hair streams dynamically with swing speed & breeze
 */
export function evaluateSwingRideFrame(
  angleRad: number,
  angVel: number,
  time: number,
): EvaluatedRigFrame {
  const p = createZeroPose();
  const a = Math.max(-1, Math.min(1, angleRad / 0.72));
  const v = Math.max(-1, Math.min(1, angVel / 2.2));
  const breath = Math.sin(time * 2.1);
  const gaze = Math.sin(time * 0.78);

  const rootOffsetY = -0.94;
  const rootOffsetZ = 0;

  // Pelvis & torso counter-lean naturally with pendulum arc
  p.pelvis.x = -5 - a * 11;
  p.waist.x = -6 - a * 19 + breath * 1.6;
  p.waist.y = gaze * 4;
  p.waist.z = Math.sin(time * 0.9) * 2.0;

  // Head tilts gently up into the breeze on forward upswing & looks around happily
  p.neck.x = -3 - a * 6;
  p.neck.y = gaze * 7;
  p.head.x = -5 - a * 11 + breath * 1.2;
  p.head.y = gaze * 10;
  p.head.z = Math.sin(time * 0.65) * 4.5;
  p.hair.x = -12 - v * 22 - a * 12;
  p.hair.z = -gaze * 4;

  // Both arms raised & reaching out slightly to grip the left & right swing ropes!
  p.leftShoulder.x = -68 - a * 10 + breath * 1.5;
  p.leftShoulder.y = 10;
  p.leftShoulder.z = 22;
  p.leftElbow.x = -44 + a * 8;
  p.leftWrist.x = 12;
  p.leftWrist.z = -18;

  p.rightShoulder.x = -68 - a * 10 + breath * 1.5;
  p.rightShoulder.y = -10;
  p.rightShoulder.z = -22;
  p.rightElbow.x = -44 + a * 8;
  p.rightWrist.x = 12;
  p.rightWrist.z = 18;

  // Authentic pumping leg kick: extend straight forward on upswing, tuck knees back under plank on backswing!
  const kickOut = Math.max(0, a);
  const tuckBack = Math.max(0, -a);
  const hipX = -86 - kickOut * 14 + tuckBack * 12;
  const kneeX = 82 - kickOut * 66 + tuckBack * 36;
  const ankleX = 10 + kickOut * 28 - tuckBack * 14;
  const subtleOffset = Math.sin(time * 2.6) * 2.5;

  p.leftHip.x = hipX + subtleOffset * 0.4;
  p.leftHip.z = 7;
  p.leftKnee.x = kneeX - subtleOffset * 0.6;
  p.leftAnkle.x = ankleX;

  p.rightHip.x = hipX - subtleOffset * 0.4;
  p.rightHip.z = -7;
  p.rightKnee.x = kneeX + subtleOffset * 0.6;
  p.rightAnkle.x = ankleX;

  return { pose: p, rootOffsetY, rootOffsetZ };
}

/**
 * Procedural Fishing character animation (works both seated on dock benches AND standing on the pier):
 * - 'casting': overhead cast forward sweep
 * - 'waiting': calm two-handed lakeside fishing hold with gentle rod tip sway
 * - 'biting': urgent rod tug & body lean as a fish strikes!
 * - 'reeling': energetic back-pull & cranking motion
 * - 'caught': celebratory rod lift!
 */
export function evaluateFishingFrame(
  phase: 'casting' | 'waiting' | 'biting' | 'reeling' | 'caught',
  isSeated: boolean,
  time: number,
  phaseProgress = 0,
): EvaluatedRigFrame {
  const p = createZeroPose();
  const breath = Math.sin(time * 2.0);
  const rootOffsetY = isSeated ? -0.94 : -0.02 + breath * 0.015;
  const rootOffsetZ = 0;

  if (isSeated) {
    // Relaxed seated dock legs dangling cleanly over the wooden edge
    p.leftHip.x = -88;
    p.leftHip.z = 8;
    p.leftKnee.x = 88 + Math.sin(time * 1.6) * 5;
    p.leftAnkle.x = -4;
    p.rightHip.x = -88;
    p.rightHip.z = -8;
    p.rightKnee.x = 88 - Math.sin(time * 1.6) * 5;
    p.rightAnkle.x = -4;
  } else {
    // Grounded lakeside fishing stance
    p.leftHip.x = -6;
    p.leftHip.z = 6;
    p.leftKnee.x = 10;
    p.rightHip.x = 6;
    p.rightHip.z = -6;
    p.rightKnee.x = 12;
  }

  if (phase === 'casting') {
    const s = Math.sin(Math.min(1, phaseProgress) * Math.PI);
    p.waist.x = -14 + s * 28;
    p.rightShoulder.x = -125 + s * 78;
    p.rightShoulder.z = -12;
    p.rightElbow.x = -30;
    p.leftShoulder.x = -55 + s * 22;
    p.leftShoulder.y = -18;
    p.leftElbow.x = -45;
  } else if (phase === 'biting') {
    const tug = Math.sin(time * 22) * 8;
    p.waist.x = -8 + tug * 0.35;
    p.head.x = 6;
    p.rightShoulder.x = -76 + tug;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -8;
    p.rightElbow.x = -52;
    p.leftShoulder.x = -58 + tug * 0.6;
    p.leftShoulder.y = -24;
    p.leftElbow.x = -64;
  } else if (phase === 'reeling') {
    const crank = Math.sin(time * 15);
    const pull = Math.cos(time * 7.5) * 9;
    p.waist.x = -12 + pull * 0.4;
    p.waist.y = -8;
    p.head.y = 8;
    p.rightShoulder.x = -82 + pull;
    p.rightShoulder.y = 18;
    p.rightShoulder.z = -10;
    p.rightElbow.x = -58;
    // Left hand actively cranking the fishing reel!
    p.leftShoulder.x = -54 + crank * 14;
    p.leftShoulder.y = -28;
    p.leftShoulder.z = 12;
    p.leftElbow.x = -76 + crank * 18;
  } else if (phase === 'caught') {
    p.waist.x = -10;
    p.head.x = -12;
    p.rightShoulder.x = -118;
    p.rightShoulder.z = -14;
    p.rightElbow.x = -24;
    p.leftShoulder.x = -96;
    p.leftShoulder.z = 26;
    p.leftElbow.x = -22;
  } else {
    // 'waiting' — serene lakeside cast hold
    const sway = Math.sin(time * 1.4) * 3;
    p.waist.x = 6 + breath * 1.8;
    p.head.x = 5;
    p.head.y = Math.sin(time * 0.7) * 8;
    p.rightShoulder.x = -58 + sway;
    p.rightShoulder.y = 14;
    p.rightShoulder.z = -10;
    p.rightElbow.x = -46;
    p.leftShoulder.x = -48 + sway * 0.7;
    p.leftShoulder.y = -22;
    p.leftShoulder.z = 14;
    p.leftElbow.x = -54;
  }

  return { pose: p, rootOffsetY, rootOffsetZ };
}


