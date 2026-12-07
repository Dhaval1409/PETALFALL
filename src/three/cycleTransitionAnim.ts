import * as THREE from 'three';
import { createZeroPose, type RigPoseMap } from '../types/rig';

export type CycleTransitionKind =
  | 'pickup-stand'
  | 'pickup-ground'
  | 'drop-stand'
  | 'drop-ground';

export interface CycleTransitionState {
  kind: CycleTransitionKind;
  elapsed: number;
  duration: number;
  // Starting player world position & yaw when transition began
  startPlayerX: number;
  startPlayerY: number;
  startPlayerZ: number;
  startPlayerYaw: number;
  // Starting bike world transform
  startBikeX: number;
  startBikeY: number;
  startBikeZ: number;
  startBikeYaw: number;
  // Target bike world transform (apron for pickup-stand, bay for drop-stand, stop spot for drop-ground)
  endBikeX: number;
  endBikeY: number;
  endBikeZ: number;
  endBikeYaw: number;
  // Initial bike visual state (e.g., parked lean vs upright)
  startLeanRoll: number;
  startSteerRad: number;
  startKickstand: number;
  // Stand metadata (if interacting with a Cycle Stand bay)
  standId: string | null;
  standName: string | null;
  standBayIndex: number;
  // Previous frame bike position for exact wheel-roll distance calculation
  prevBikeX: number;
  prevBikeZ: number;
}

export interface CycleTransitionFrame {
  bikeX: number;
  bikeY: number;
  bikeZ: number;
  bikeYaw: number;
  bikeLeanRoll: number;
  bikeSteerRad: number;
  kickstandDeploy: number;
  wheelRollDelta: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  pose: RigPoseMap;
  rootOffsetY: number;
  rootOffsetX: number;
  rootOffsetZ: number;
  rootPitchX: number;
  rootYawY: number;
  done: boolean;
}

const smoothstep = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const easeOutCubic = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return 1 - (1 - t) * (1 - t) * (1 - t);
};

const lerp = THREE.MathUtils.lerp;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function resetPoseInPlace(p: RigPoseMap): void {
  p.pelvis.x = 0; p.pelvis.y = 0; p.pelvis.z = 0;
  p.waist.x = 0; p.waist.y = 0; p.waist.z = 0;
  p.neck.x = 0; p.neck.y = 0; p.neck.z = 0;
  p.head.x = 0; p.head.y = 0; p.head.z = 0;
  p.hair.x = 0; p.hair.y = 0; p.hair.z = 0;
  p.leftShoulder.x = 0; p.leftShoulder.y = 0; p.leftShoulder.z = 0;
  p.leftElbow.x = 0; p.leftElbow.y = 0; p.leftElbow.z = 0;
  p.leftWrist.x = 0; p.leftWrist.y = 0; p.leftWrist.z = 0;
  p.rightShoulder.x = 0; p.rightShoulder.y = 0; p.rightShoulder.z = 0;
  p.rightElbow.x = 0; p.rightElbow.y = 0; p.rightElbow.z = 0;
  p.rightWrist.x = 0; p.rightWrist.y = 0; p.rightWrist.z = 0;
  p.leftHip.x = 0; p.leftHip.y = 0; p.leftHip.z = 0;
  p.leftKnee.x = 0; p.leftKnee.y = 0; p.leftKnee.z = 0;
  p.leftAnkle.x = 0; p.leftAnkle.y = 0; p.leftAnkle.z = 0;
  p.rightHip.x = 0; p.rightHip.y = 0; p.rightHip.z = 0;
  p.rightKnee.x = 0; p.rightKnee.y = 0; p.rightKnee.z = 0;
  p.rightAnkle.x = 0; p.rightAnkle.y = 0; p.rightAnkle.z = 0;
}

// Reusable zero-GC scratch objects
const _poseScratch: RigPoseMap = createZeroPose();
const _frameScratch: CycleTransitionFrame = {
  bikeX: 0,
  bikeY: 0,
  bikeZ: 0,
  bikeYaw: 0,
  bikeLeanRoll: 0,
  bikeSteerRad: 0,
  kickstandDeploy: 0,
  wheelRollDelta: 0,
  playerX: 0,
  playerY: 0,
  playerZ: 0,
  playerYaw: 0,
  pose: _poseScratch,
  rootOffsetY: 0,
  rootOffsetX: 0,
  rootOffsetZ: 0,
  rootPitchX: 0,
  rootYawY: 0,
  done: false,
};

/**
 * Evaluates one frame of a realistic physical bicycle pickup (mount) or drop (dismount/park)
 * animation. Mutates `state.elapsed` and returns a shared scratch frame (zero per-frame GC).
 *
 * Coordinate convention (matching robloxRig.ts & sakuraVehicles.ts):
 * - Bike local +Z (forward) = (+sin(yaw), 0, +cos(yaw))
 * - Bike local +X (LEFT side, where rider mounts/dismounts & kickstand sits) = (+cos(yaw), 0, -sin(yaw))
 * - Rider leftHip is at +X, rightHip is at -X, so swinging the RIGHT leg over the saddle uses
 *   negative `rightHip.z` abduction + raised `rightHip.x` + tucked `rightKnee.x`.
 */
export function stepCycleTransition(
  state: CycleTransitionState,
  dt: number,
  getGroundHeight: (x: number, z: number, refY?: number) => number,
): CycleTransitionFrame {
  const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
  state.elapsed = Math.min(state.duration, state.elapsed + safeDt);
  const u = state.duration > 0 ? state.elapsed / state.duration : 1;

  resetPoseInPlace(_poseScratch);
  const p = _poseScratch;

  let bikeX = state.startBikeX;
  let bikeZ = state.startBikeZ;
  let bikeYaw = state.startBikeYaw;
  let bikeLeanRoll = 0;
  let bikeSteerRad = 0;
  let kickstandDeploy = 0;

  let playerX = state.startPlayerX;
  let playerY = state.startPlayerY;
  let playerZ = state.startPlayerZ;
  let playerYaw = state.startPlayerYaw;

  let rootOffsetY = 0;
  let rootOffsetX = 0;
  let rootOffsetZ = 0;
  let rootPitchX = 0;
  let rootYawY = 0;

  // Helper: place player relative to current bike frame
  // sideDist > 0 is LEFT side of bike (+X local), fwdDist > 0 is FORWARD (+Z local)
  const placeBesideBike = (
    bx: number,
    by: number,
    bz: number,
    byaw: number,
    sideDist: number,
    fwdDist: number,
    yOff = 0,
  ) => {
    const sinY = Math.sin(byaw);
    const cosY = Math.cos(byaw);
    playerX = bx + cosY * sideDist + sinY * fwdDist;
    playerZ = bz - sinY * sideDist + cosY * fwdDist;
    const groundY = yOff > 0.02 ? by : getGroundHeight(playerX, playerZ, by + 0.5);
    playerY = groundY + yOff;
  };

  // Helper: apply natural walking stride pose while guiding handlebars
  const applyWalkWithBarsPose = (walkCycleRad: number, barBlend: number, reachRightExtra = 0) => {
    const stride = Math.sin(walkCycleRad);
    const liftL = Math.max(0, Math.cos(walkCycleRad));
    const liftR = Math.max(0, -Math.cos(walkCycleRad));

    p.waist.x = lerp(4, 11, barBlend);
    p.waist.y = -6 * barBlend + stride * 3;
    p.head.x = -5 * barBlend;
    p.head.y = 8 * barBlend;

    // Hands gripping handlebars (left closer, right reaching slightly across the stem)
    p.leftShoulder.x = lerp(stride * 18, -52, barBlend);
    p.leftShoulder.y = -6 * barBlend;
    p.leftShoulder.z = 8 * barBlend;
    p.leftElbow.x = lerp(-12, -24, barBlend);

    p.rightShoulder.x = lerp(-stride * 18, -58 - reachRightExtra * 6, barBlend);
    p.rightShoulder.y = 18 * barBlend;
    p.rightShoulder.z = -10 * barBlend;
    p.rightElbow.x = lerp(-12, -16, barBlend);

    p.leftHip.x = -stride * 24;
    p.leftKnee.x = 8 + liftL * 32;
    p.leftAnkle.x = -liftL * 10;

    p.rightHip.x = stride * 24;
    p.rightKnee.x = 8 + liftR * 32;
    p.rightAnkle.x = -liftR * 10;

    rootOffsetY = Math.abs(stride) * 0.04;
  };

  // Helper: apply exact leg-over-saddle mount/dismount arc (`mountU = 0` standing on left, `mountU = 1` seated on saddle)
  const applyMountArcPose = (mountU: number) => {
    const t = smoothstep(mountU);
    const swingBell = Math.sin(t * Math.PI); // peaks smoothly at mid-swing (0.5)

    // Torso leans forward over the bars while swinging leg over the rear wheel
    p.waist.x = lerp(12, 18, t) + swingBell * 10;
    p.waist.y = -12 * (1 - t) * (1 - t) - swingBell * 6;
    p.waist.z = swingBell * 9;
    p.pelvis.z = swingBell * 10;
    p.head.x = lerp(-6, -12, t) - swingBell * 6;
    p.head.y = lerp(12, 0, t);

    // Both hands stay firmly planted on the handlebars throughout the mount/dismount!
    p.leftShoulder.x = lerp(-54, -54, t) - swingBell * 4;
    p.leftShoulder.y = lerp(-8, -8, t);
    p.leftShoulder.z = lerp(6, 0, t);
    p.leftElbow.x = lerp(-22, -18, t);

    p.rightShoulder.x = lerp(-58, -54, t) - swingBell * 4;
    p.rightShoulder.y = lerp(16, 8, t);
    p.rightShoulder.z = lerp(-8, 0, t);
    p.rightElbow.x = lerp(-16, -18, t);

    // Left leg stays planted on ground while bracing, then lifts smoothly onto left pedal
    const leftLift = smoothstep((t - 0.55) / 0.45);
    p.leftHip.x = lerp(-6, -46, leftLift);
    p.leftHip.z = 5 * (1 - leftLift) + 4 * swingBell;
    p.leftKnee.x = lerp(10, 54, leftLift);
    p.leftAnkle.x = lerp(-4, 0, leftLift);

    // Right leg swings HIGH up, outward (-Z hip abduction), and cleanly over the rear saddle!
    p.rightHip.x = lerp(0, -46, t) - swingBell * 38;
    p.rightHip.z = -swingBell * 58;
    p.rightKnee.x = lerp(6, 54, t) + swingBell * 56;
    p.rightAnkle.x = -swingBell * 16;

    rootOffsetY = swingBell * 0.08;
  };

  if (state.kind === 'pickup-stand') {
    // 0.00..0.24: Walk up to bay bike left side & grab handlebars
    // 0.24..0.62: Roll bike smoothly out of stand bay onto front apron (wheels spinning + walking stride)
    // 0.62..1.00: Swing right leg high over saddle & settle onto seat
    if (u < 0.24) {
      const s = smoothstep(u / 0.24);
      bikeX = state.startBikeX;
      bikeZ = state.startBikeZ;
      bikeYaw = state.startBikeYaw;
      bikeLeanRoll = 0;
      bikeSteerRad = 0;
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.startBikeY + 0.5);
      const sinY = Math.sin(bikeYaw);
      const cosY = Math.cos(bikeYaw);
      const targetPX = bikeX + cosY * 0.56 + sinY * -0.14;
      const targetPZ = bikeZ - sinY * 0.56 + cosY * -0.14;
      playerX = lerp(state.startPlayerX, targetPX, s);
      playerZ = lerp(state.startPlayerZ, targetPZ, s);
      playerY = getGroundHeight(playerX, playerZ, by + 0.5);
      playerYaw = lerpAngle(state.startPlayerYaw, bikeYaw - 0.16, s);

      applyWalkWithBarsPose(u * 14, smoothstep((u - 0.06) / 0.18), 0.5);
    } else if (u < 0.62) {
      const s = smoothstep((u - 0.24) / 0.38);
      bikeX = lerp(state.startBikeX, state.endBikeX, s);
      bikeZ = lerp(state.startBikeZ, state.endBikeZ, s);
      bikeYaw = lerpAngle(state.startBikeYaw, state.endBikeYaw, s);
      bikeLeanRoll = -0.05 * Math.sin(s * Math.PI);
      bikeSteerRad = Math.sin(s * Math.PI * 1.5) * 0.14;
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, 0.56, -0.14, 0);
      playerYaw = lerpAngle(bikeYaw - 0.16, bikeYaw - 0.08, s);

      applyWalkWithBarsPose(0.24 * 14 + ((u - 0.24) / 0.38) * Math.PI * 2.4, 1.0, 0.35);
    } else {
      const mountU = (u - 0.62) / 0.38;
      const t = smoothstep(mountU);
      const swingBell = Math.sin(t * Math.PI);
      bikeX = state.endBikeX;
      bikeZ = state.endBikeZ;
      bikeYaw = state.endBikeYaw;
      bikeLeanRoll = -0.10 * swingBell;
      bikeSteerRad = 0;
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      const sideDist = lerp(0.56, 0.0, t);
      const fwdDist = lerp(-0.14, -0.18, t);
      const yOff = lerp(0.0, 0.14, t);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, sideDist, fwdDist, yOff);
      playerYaw = lerpAngle(bikeYaw - 0.08, bikeYaw, t);

      applyMountArcPose(mountU);
    }
  } else if (state.kind === 'pickup-ground') {
    // 0.00..0.38: Step to left side of parked bike, grab bars, lift upright & flick kickstand up
    // 0.38..1.00: Swing right leg high over saddle & mount smoothly into ride pose
    bikeX = state.endBikeX;
    bikeZ = state.endBikeZ;
    bikeYaw = state.endBikeYaw;
    const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);

    if (u < 0.38) {
      const stepU = smoothstep(Math.min(1, u / 0.22));
      const liftU = smoothstep((u - 0.14) / 0.24);
      const kickBell = Math.sin(liftU * Math.PI);

      bikeLeanRoll = lerp(state.startLeanRoll, -0.05, liftU);
      bikeSteerRad = lerp(state.startSteerRad, 0, liftU);
      kickstandDeploy = lerp(state.startKickstand, 0, liftU);

      const sinY = Math.sin(bikeYaw);
      const cosY = Math.cos(bikeYaw);
      const targetPX = bikeX + cosY * 0.56 + sinY * -0.16;
      const targetPZ = bikeZ - sinY * 0.56 + cosY * -0.16;
      playerX = lerp(state.startPlayerX, targetPX, stepU);
      playerZ = lerp(state.startPlayerZ, targetPZ, stepU);
      playerY = getGroundHeight(playerX, playerZ, by + 0.5);
      playerYaw = lerpAngle(state.startPlayerYaw, bikeYaw - 0.14, stepU);

      applyWalkWithBarsPose(stepU * Math.PI * 1.1, smoothstep(u / 0.20), 0.5);
      // Crisp left-foot flick to fold up the kickstand!
      if (state.startKickstand > 0.1) {
        p.leftHip.x += 22 * kickBell;
        p.leftKnee.x += 34 * kickBell;
      }
    } else {
      const mountU = (u - 0.38) / 0.62;
      const t = smoothstep(mountU);
      const swingBell = Math.sin(t * Math.PI);

      bikeLeanRoll = lerp(-0.05, 0, t) - 0.08 * swingBell;
      bikeSteerRad = 0;
      kickstandDeploy = 0;

      const sideDist = lerp(0.56, 0.0, t);
      const fwdDist = lerp(-0.16, -0.18, t);
      const yOff = lerp(0.0, 0.14, t);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, sideDist, fwdDist, yOff);
      playerYaw = lerpAngle(bikeYaw - 0.14, bikeYaw, t);

      applyMountArcPose(mountU);
    }
  } else if (state.kind === 'drop-ground') {
    // 0.00..0.22: Brake to a smooth stop & plant left foot
    // 0.22..0.60: Swing right leg high over saddle & step down onto left side
    // 0.60..0.86: Kick 3D kickstand down, lean bike to -11.5°, turn handlebar left
    // 0.86..1.00: Release handlebars & stand naturally beside the REAL visible parked cycle
    if (u < 0.22) {
      const brakeU = easeOutCubic(u / 0.22);
      bikeX = lerp(state.startBikeX, state.endBikeX, brakeU);
      bikeZ = lerp(state.startBikeZ, state.endBikeZ, brakeU);
      bikeYaw = lerpAngle(state.startBikeYaw, state.endBikeYaw, brakeU);
      bikeLeanRoll = lerp(state.startLeanRoll, -0.06, brakeU);
      bikeSteerRad = lerp(state.startSteerRad, 0.04, brakeU);
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, 0.0, -0.18, 0.14);
      playerYaw = bikeYaw;

      // Rider braces on handlebars and lowers left foot toward pavement as cycle slows
      applyMountArcPose(1.0);
      p.leftHip.x = lerp(-46, -18, brakeU);
      p.leftKnee.x = lerp(54, 24, brakeU);
      p.waist.x = lerp(18, 15, brakeU);
    } else if (u < 0.60) {
      const dismountU = (u - 0.22) / 0.38;
      const t = smoothstep(dismountU);
      const swingBell = Math.sin(t * Math.PI);

      bikeX = state.endBikeX;
      bikeZ = state.endBikeZ;
      bikeYaw = state.endBikeYaw;
      bikeLeanRoll = -0.06 - 0.06 * swingBell;
      bikeSteerRad = lerp(0.04, 0.10, t);
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      const sideDist = lerp(0.0, 0.56, t);
      const fwdDist = lerp(-0.18, -0.16, t);
      const yOff = lerp(0.14, 0.0, t);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, sideDist, fwdDist, yOff);
      playerYaw = lerpAngle(bikeYaw, bikeYaw - 0.16, t);

      // Reverse mount arc: 1 -> 0 swings right leg cleanly back over the saddle!
      applyMountArcPose(1.0 - dismountU);
    } else if (u < 0.86) {
      const parkU = smoothstep((u - 0.60) / 0.26);
      const kickBell = Math.sin(parkU * Math.PI);

      bikeX = state.endBikeX;
      bikeZ = state.endBikeZ;
      bikeYaw = state.endBikeYaw;
      bikeLeanRoll = lerp(-0.06, -0.20, parkU);
      bikeSteerRad = lerp(0.10, 0.34, parkU);
      kickstandDeploy = parkU;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, lerp(0.56, 0.60, parkU), -0.16, 0);
      playerYaw = lerpAngle(bikeYaw - 0.16, bikeYaw - 0.26, parkU);

      // Steady handlebars with hands while tapping foot down to deploy the 3D kickstand
      p.waist.x = lerp(12, 8, parkU);
      p.waist.y = -12;
      p.head.x = 6 * kickBell;
      p.head.y = 14;
      p.leftShoulder.x = -52;
      p.leftShoulder.y = -6;
      p.leftElbow.x = -22;
      p.rightShoulder.x = -56;
      p.rightShoulder.y = 18;
      p.rightElbow.x = -16;
      // Right foot (closer to kickstand) kicks kickstand down cleanly
      p.rightHip.x = 18 * kickBell;
      p.rightHip.z = -12 * kickBell;
      p.rightKnee.x = 30 * kickBell;
      p.leftKnee.x = 6;
    } else {
      const releaseU = smoothstep((u - 0.86) / 0.14);
      bikeX = state.endBikeX;
      bikeZ = state.endBikeZ;
      bikeYaw = state.endBikeYaw;
      bikeLeanRoll = -0.20;
      bikeSteerRad = 0.34;
      kickstandDeploy = 1.0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, lerp(0.60, 0.72, releaseU), -0.16, 0);
      playerYaw = lerpAngle(bikeYaw - 0.26, bikeYaw - 0.14, releaseU);

      // Smoothly lower hands from handlebars back to relaxed standing pose
      p.waist.x = lerp(8, 0, releaseU);
      p.waist.y = lerp(-12, 0, releaseU);
      p.head.y = lerp(14, 0, releaseU);
      p.leftShoulder.x = lerp(-52, 0, releaseU);
      p.leftShoulder.y = lerp(-6, 0, releaseU);
      p.leftElbow.x = lerp(-22, 0, releaseU);
      p.rightShoulder.x = lerp(-56, 0, releaseU);
      p.rightShoulder.y = lerp(18, 0, releaseU);
      p.rightElbow.x = lerp(-16, 0, releaseU);
      p.leftKnee.x = lerp(6, 0, releaseU);
    }
  } else {
    // 'drop-stand' (parking cycle smoothly back into a Cycle Stand bay!)
    // 0.00..0.38: Swing right leg off saddle & step to left side of bike
    // 0.38..0.84: Walk beside bike rolling it smoothly into the exact target bay
    // 0.84..1.00: Release handlebars & step clear as static stand bike takes over
    if (u < 0.38) {
      const dismountU = u / 0.38;
      const t = smoothstep(dismountU);
      const swingBell = Math.sin(t * Math.PI);

      bikeX = state.startBikeX;
      bikeZ = state.startBikeZ;
      bikeYaw = state.startBikeYaw;
      bikeLeanRoll = lerp(state.startLeanRoll, 0, t) - 0.07 * swingBell;
      bikeSteerRad = lerp(state.startSteerRad, 0, t);
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.startBikeY + 0.5);
      const sideDist = lerp(0.0, 0.56, t);
      const fwdDist = lerp(-0.18, -0.14, t);
      const yOff = lerp(0.14, 0.0, t);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, sideDist, fwdDist, yOff);
      playerYaw = lerpAngle(bikeYaw, bikeYaw - 0.14, t);

      applyMountArcPose(1.0 - dismountU);
    } else if (u < 0.84) {
      const rollU = smoothstep((u - 0.38) / 0.46);
      bikeX = lerp(state.startBikeX, state.endBikeX, rollU);
      bikeZ = lerp(state.startBikeZ, state.endBikeZ, rollU);
      bikeYaw = lerpAngle(state.startBikeYaw, state.endBikeYaw, rollU);
      bikeLeanRoll = -0.04 * Math.sin(rollU * Math.PI);
      bikeSteerRad = Math.sin(rollU * Math.PI) * -0.12;
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(bikeX, by, bikeZ, bikeYaw, 0.56, -0.14, 0);
      playerYaw = lerpAngle(bikeYaw - 0.14, bikeYaw - 0.12, rollU);

      applyWalkWithBarsPose(((u - 0.38) / 0.46) * Math.PI * 2.6, 1.0, 0.35);
    } else {
      const releaseU = smoothstep((u - 0.84) / 0.16);
      bikeX = state.endBikeX;
      bikeZ = state.endBikeZ;
      bikeYaw = state.endBikeYaw;
      bikeLeanRoll = 0;
      bikeSteerRad = 0;
      kickstandDeploy = 0;

      const by = getGroundHeight(bikeX, bikeZ, state.endBikeY + 0.5);
      placeBesideBike(
        bikeX,
        by,
        bikeZ,
        bikeYaw,
        lerp(0.56, 0.72, releaseU),
        lerp(-0.14, 0.48, releaseU),
        0,
      );
      playerYaw = lerpAngle(bikeYaw - 0.12, bikeYaw, releaseU);

      p.waist.x = lerp(10, 0, releaseU);
      p.waist.y = lerp(-6, 0, releaseU);
      p.leftShoulder.x = lerp(-52, 0, releaseU);
      p.leftElbow.x = lerp(-24, 0, releaseU);
      p.rightShoulder.x = lerp(-58, 0, releaseU);
      p.rightShoulder.y = lerp(18, 0, releaseU);
      p.rightElbow.x = lerp(-16, 0, releaseU);
    }
  }

  const bikeY =
    state.kind === 'drop-stand' && u >= 0.82
      ? state.endBikeY
      : state.kind === 'pickup-stand' && u <= 0.26
        ? state.startBikeY
        : getGroundHeight(bikeX, bikeZ, Math.max(state.startBikeY, state.endBikeY) + 0.5);

  // Signed rolling distance along bike forward axis so wheels spin accurately forward OR backward!
  const dx = bikeX - state.prevBikeX;
  const dz = bikeZ - state.prevBikeZ;
  const wheelRollDelta = dx * Math.sin(bikeYaw) + dz * Math.cos(bikeYaw);
  state.prevBikeX = bikeX;
  state.prevBikeZ = bikeZ;

  _frameScratch.bikeX = bikeX;
  _frameScratch.bikeY = bikeY;
  _frameScratch.bikeZ = bikeZ;
  _frameScratch.bikeYaw = bikeYaw;
  _frameScratch.bikeLeanRoll = bikeLeanRoll;
  _frameScratch.bikeSteerRad = bikeSteerRad;
  _frameScratch.kickstandDeploy = kickstandDeploy;
  _frameScratch.wheelRollDelta = wheelRollDelta;
  _frameScratch.playerX = playerX;
  _frameScratch.playerY = playerY;
  _frameScratch.playerZ = playerZ;
  _frameScratch.playerYaw = playerYaw;
  _frameScratch.rootOffsetY = rootOffsetY;
  _frameScratch.rootOffsetX = rootOffsetX;
  _frameScratch.rootOffsetZ = rootOffsetZ;
  _frameScratch.rootPitchX = rootPitchX;
  _frameScratch.rootYawY = rootYawY;
  _frameScratch.done = state.elapsed >= state.duration;

  return _frameScratch;
}
