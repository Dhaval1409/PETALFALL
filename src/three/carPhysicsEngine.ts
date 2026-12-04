import * as THREE from 'three';

export interface CarPhysicsInput {
  throttle: number; // 0..1 (W / Up)
  brake: number; // 0..1 (S / Down)
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean; // Spacebar drift!
  boost: boolean; // Shift nitro!
  maxSpeed: number; // m/s normal top speed
  boostSpeed: number; // m/s nitro top speed
  accel: number; // responsiveness multiplier
}

export interface CarPhysicsFrame {
  posX: number;
  posZ: number;
  vx: number;
  vz: number;
  heading: number;
  forwardSpeed: number; // signed m/s (+ forward, - reverse)
  lateralSpeed: number; // sideways slip m/s
  speedAbs: number;
  steerVisual: number; // -1 (right) .. +1 (left), works even at 0 km/h!
  isBraking: boolean;
  isReversing: boolean;
  isDrifting: boolean;
  driftIntensity: number; // 0..1
  burnoutIntensity: number; // 0..1 (launch wheelspin)
  gear: number; // 0 = R, 1..6 = forward gears
  rpm: number; // 0..1 normalized
  justShiftedUp: boolean;
  suspPitch: number; // radians (+ nose dive, - accel squat)
  suspRoll: number; // radians (body lean during cornering)
  suspHeave: number; // meters vertical chassis bounce
}

/**
 * Arcade-Sim 4-Wheel Car Physics Engine (Forza / GTA style):
 * - Authentic throttle, braking, coasting, and reverse transition
 * - Speed-sensitive Ackermann front-wheel steering (turns visibly even at 0 km/h)
 * - Lateral tire grip vs handbrake drifting & countersteer slip angle
 * - 6-speed automatic gearbox with RPM curve & upshift kick
 * - Second-order spring-damper suspension (squat, brake nose-dive, cornering roll, bump heave)
 */
export class RealisticCarPhysics {
  public vx = 0;
  public vz = 0;
  public heading = 0;
  public yawVel = 0;
  public steerVisual = 0;

  // Suspension spring-damper states
  private suspPitch = 0;
  private suspPitchVel = 0;
  private suspRoll = 0;
  private suspRollVel = 0;
  private suspHeave = 0;
  private suspHeaveVel = 0;

  // Engine / Gearbox state
  private prevForwardSpeed = 0;
  private gear = 1;
  private rpm = 0.14;
  private shiftPauseTimer = 0;
  private roadRipplePhase = 0;

  private readonly out: CarPhysicsFrame = {
    posX: 0,
    posZ: 0,
    vx: 0,
    vz: 0,
    heading: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    speedAbs: 0,
    steerVisual: 0,
    isBraking: false,
    isReversing: false,
    isDrifting: false,
    driftIntensity: 0,
    burnoutIntensity: 0,
    gear: 1,
    rpm: 0.14,
    justShiftedUp: false,
    suspPitch: 0,
    suspRoll: 0,
    suspHeave: 0,
  };

  public reset(heading: number, vx = 0, vz = 0): void {
    this.heading = heading;
    this.vx = vx;
    this.vz = vz;
    this.yawVel = 0;
    this.steerVisual = 0;
    this.suspPitch = 0;
    this.suspPitchVel = 0;
    this.suspRoll = 0;
    this.suspRollVel = 0;
    this.suspHeave = 0;
    this.suspHeaveVel = 0;
    this.prevForwardSpeed = 0;
    this.gear = 1;
    this.rpm = 0.14;
    this.shiftPauseTimer = 0;
  }

  /** Call after world wall collision so velocity cancels cleanly into the barrier */
  public syncAfterCollision(dxApplied: number, dzApplied: number, dt: number): void {
    if (dt <= 0.0001) return;
    const actualVx = dxApplied / dt;
    const actualVz = dzApplied / dt;
    const prevSpd = Math.hypot(this.vx, this.vz);
    const nextSpd = Math.hypot(actualVx, actualVz);
    // If we hit a solid wall and lost significant speed, jolt suspension & clamp velocity
    if (prevSpd - nextSpd > 4.5) {
      this.suspPitchVel += Math.min(3.5, (prevSpd - nextSpd) * 0.22);
      this.suspHeaveVel -= 0.45;
    }
    this.vx = actualVx;
    this.vz = actualVz;
  }

  /** Trigger a downward suspension compression impulse when landing from a jump/drop */
  public triggerLandingImpact(impactSpeedY: number): void {
    const mag = THREE.MathUtils.clamp(Math.abs(impactSpeedY) * 0.09, 0, 1.4);
    this.suspHeaveVel -= mag * 1.4;
    this.suspPitchVel += mag * 0.45;
  }

  public step(
    dt: number,
    posX: number,
    posZ: number,
    grounded: boolean,
    input: CarPhysicsInput,
  ): CarPhysicsFrame {
    const safeDt = Math.min(dt, 0.05);

    // 1. Decompose world velocity into Car Forward (+Z local) & Car Right (+X local)
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    let fwdSpd = this.vx * fwdX + this.vz * fwdZ;
    let latSpd = this.vx * rightX + this.vz * rightZ;

    // 2. Smooth Front-Wheel Steering Angle (turns visibly even at 0 km/h!)
    const absSpd = Math.abs(fwdSpd);
    // Slight high-speed steering authority reduction so 200 km/h stays rock-stable
    const speedSteerScale = THREE.MathUtils.lerp(1.0, 0.52, THREE.MathUtils.clamp(absSpd / 45, 0, 1));
    const targetSteer = THREE.MathUtils.clamp(input.steer, -1, 1);
    const steerRate = Math.abs(targetSteer) > 0.05 ? 11.5 : 14.0;
    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, targetSteer, steerRate, safeDt);

    // 3. Longitudinal Engine Force, Braking & Reverse Logic
    const topSpeed = input.boost ? input.boostSpeed : input.maxSpeed;
    const maxReverseSpeed = 14.5;
    let isBraking = false;
    let isReversing = false;
    let engineAccel = 0;

    if (grounded) {
      if (input.handbrake) {
        isBraking = absSpd > 0.8;
        // Handbrake slows smoothly while breaking rear traction for drifting
        const hbDecel = 14.0 * safeDt;
        if (Math.abs(fwdSpd) <= hbDecel) fwdSpd = 0;
        else fwdSpd -= Math.sign(fwdSpd) * hbDecel;
      } else if (input.throttle > 0.05 && fwdSpd >= -1.2) {
        // Accelerating forward — punchy low-end torque curve + boost kick!
        const speedRatio = THREE.MathUtils.clamp(fwdSpd / Math.max(1, topSpeed), 0, 1.15);
        const torqueCurve = Math.max(0.18, 1.28 - speedRatio * 0.92);
        const shiftCut = this.shiftPauseTimer > 0 ? 0.45 : 1.0;
        const baseAccel = (input.boost ? 28.5 : 19.8) * (input.accel / 11.5);
        engineAccel = baseAccel * torqueCurve * input.throttle * shiftCut;
        fwdSpd += engineAccel * safeDt;
        if (fwdSpd > topSpeed) {
          fwdSpd = THREE.MathUtils.damp(fwdSpd, topSpeed, 4.0, safeDt);
        }
      } else if (input.throttle > 0.05 && fwdSpd < -1.2) {
        // Pressing W while reversing = strong braking back to 0
        isBraking = true;
        fwdSpd = Math.min(0, fwdSpd + 36.0 * safeDt);
      } else if (input.brake > 0.05) {
        if (fwdSpd > 1.2) {
          // Pressing S while moving forward = strong disc braking!
          isBraking = true;
          engineAccel = -34.0 * input.brake;
          fwdSpd = Math.max(0, fwdSpd + engineAccel * safeDt);
        } else {
          // Stopped or already reversing = engage Reverse gear!
          isReversing = true;
          const revAccel = -12.5 * input.brake;
          fwdSpd = Math.max(-maxReverseSpeed, fwdSpd + revAccel * safeDt);
        }
      } else {
        // Natural rolling resistance + aerodynamic drag coasting (real car glides smoothly!)
        const rollingDrag = 2.6;
        const aeroDrag = 0.016 * absSpd * absSpd;
        const totalDecel = (rollingDrag + aeroDrag) * safeDt;
        if (Math.abs(fwdSpd) <= totalDecel) {
          fwdSpd = 0;
        } else {
          fwdSpd -= Math.sign(fwdSpd) * totalDecel;
        }
      }

      if (fwdSpd < -0.35) isReversing = true;

      // 4. Ackermann Yaw Rate + Handbrake Drift Oversteer!
      // Car ONLY turns its heading while moving (zero spin-in-place!), reversing flips turn direction naturally!
      const moveFactor = THREE.MathUtils.clamp(absSpd / 4.2, 0, 1);
      const dirSign = fwdSpd >= -0.05 ? 1 : -1;
      const driftTurnBoost = input.handbrake && absSpd > 7 ? 1.48 : 1.0;
      const baseTurnRate = 2.55 * speedSteerScale * driftTurnBoost;
      const targetYawVel = this.steerVisual * baseTurnRate * moveFactor * dirSign;

      // Slightly looser yaw damping during handbrake drift so the tail swings out dramatically!
      const yawLambda = input.handbrake && absSpd > 8 ? 5.5 : 10.5;
      this.yawVel = THREE.MathUtils.damp(this.yawVel, targetYawVel, yawLambda, safeDt);
      this.heading += this.yawVel * safeDt;

      // Recompute forward/right basis after heading update so lateral slip builds naturally!
      const newFwdX = Math.sin(this.heading);
      const newFwdZ = Math.cos(this.heading);
      const newRightX = Math.cos(this.heading);
      const newRightZ = -Math.sin(this.heading);

      // Blend previous world velocity into new heading basis to preserve real drift inertia!
      const worldVxPre = fwdX * fwdSpd + rightX * latSpd;
      const worldVzPre = fwdZ * fwdSpd + rightZ * latSpd;
      fwdSpd = worldVxPre * newFwdX + worldVzPre * newFwdZ;
      latSpd = worldVxPre * newRightX + worldVzPre * newRightZ;

      // 5. Tire Lateral Grip vs Drift Slide Physics!
      // Normal driving: strong sticky sports tires (grip ~ 8.5)
      // Handbrake / Hard High-Speed Cornering: controlled rear slide (grip ~ 1.9..3.2)!
      const hardCornerDrift =
        absSpd > 17 && Math.abs(this.steerVisual) > 0.72 && input.throttle > 0.2;
      const lateralGrip = input.handbrake
        ? 1.75
        : hardCornerDrift
          ? 3.6
          : 9.2;
      latSpd = THREE.MathUtils.damp(latSpd, 0, lateralGrip, safeDt);

      // Reconstruct final world velocity
      this.vx = newFwdX * fwdSpd + newRightX * latSpd;
      this.vz = newFwdZ * fwdSpd + newRightZ * latSpd;
    } else {
      // Airborne: preserve horizontal momentum & gentle air drag
      this.vx = THREE.MathUtils.damp(this.vx, 0, 0.25, safeDt);
      this.vz = THREE.MathUtils.damp(this.vz, 0, 0.25, safeDt);
    }

    // 6. Compute Drift & Launch Burnout Intensities (for 3D tire smoke + audio screech!)
    const slipSpeed = Math.abs(latSpd);
    const isDrifting =
      grounded &&
      ((slipSpeed > 2.4 && absSpd > 5.0) || (input.handbrake && absSpd > 6.5 && Math.abs(this.steerVisual) > 0.15));
    const driftIntensity = grounded
      ? THREE.MathUtils.clamp((slipSpeed - 1.8) / 8.5 + (input.handbrake && absSpd > 7 ? 0.35 : 0), 0, 1)
      : 0;
    const burnoutIntensity =
      grounded && input.boost && input.throttle > 0.5 && absSpd > 0.4 && absSpd < 13.5
        ? THREE.MathUtils.clamp(1 - absSpd / 14, 0, 1)
        : 0;

    // 7. Automatic 6-Speed Gearbox & Realistic RPM Sawtooth Curve
    let justShiftedUp = false;
    if (this.shiftPauseTimer > 0) {
      this.shiftPauseTimer = Math.max(0, this.shiftPauseTimer - safeDt);
    }

    const gearTopSpeeds = [14.5, 11.5, 19.5, 28.0, 36.5, 46.5, 62.0];
    let nextGear = this.gear;
    if (isReversing) {
      nextGear = 0;
    } else {
      if (this.gear === 0) nextGear = 1;
      const curMax = gearTopSpeeds[nextGear] ?? 62;
      const prevMax = nextGear > 1 ? gearTopSpeeds[nextGear - 1] * 0.72 : 0;
      if (fwdSpd > curMax * 0.94 && nextGear < 6) {
        nextGear += 1;
        justShiftedUp = true;
        this.shiftPauseTimer = 0.095;
      } else if (fwdSpd < prevMax && nextGear > 1) {
        nextGear -= 1;
      }
    }
    this.gear = nextGear;

    const gMin = nextGear <= 1 ? 0 : gearTopSpeeds[nextGear - 1] * 0.58;
    const gMax = gearTopSpeeds[nextGear] ?? 62;
    const speedRpm = THREE.MathUtils.clamp((Math.abs(fwdSpd) - gMin) / Math.max(2, gMax - gMin), 0, 1);
    const revBlip = grounded && absSpd < 0.8 && input.throttle > 0.1 ? 0.42 * input.throttle : 0;
    const targetRpm = THREE.MathUtils.clamp(
      0.14 + speedRpm * 0.84 + revBlip + (input.boost ? 0.08 : 0),
      0.12,
      1.0,
    );
    this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, justShiftedUp ? 18 : 11, safeDt);

    // 8. Second-Order Spring-Damper Chassis Suspension (Squat, Dive, Cornering Roll, Road Heave!)
    const longAccel = (fwdSpd - this.prevForwardSpeed) / Math.max(0.008, safeDt);
    this.prevForwardSpeed = fwdSpd;
    const clampedLongAccel = THREE.MathUtils.clamp(longAccel, -36, 32);

    // Pitch: Negative = nose lifts (rear squat on acceleration); Positive = nose dives on heavy braking!
    const targetPitch =
      THREE.MathUtils.clamp(-clampedLongAccel * 0.0022, -0.058, 0.068) +
      (justShiftedUp ? 0.018 : 0);
    const pitchStiffness = 78;
    const pitchDamping = 11.5;
    this.suspPitchVel += ((targetPitch - this.suspPitch) * pitchStiffness - this.suspPitchVel * pitchDamping) * safeDt;
    this.suspPitch += this.suspPitchVel * safeDt;

    // Roll: Lateral G-force leans body cleanly toward outside of corner!
    const lateralG = THREE.MathUtils.clamp(this.yawVel * fwdSpd * 0.015 + latSpd * 0.012, -1.5, 1.5);
    const targetRoll = THREE.MathUtils.clamp(lateralG * 0.055, -0.082, 0.082);
    const rollStiffness = 68;
    const rollDamping = 10.5;
    this.suspRollVel += ((targetRoll - this.suspRoll) * rollStiffness - this.suspRollVel * rollDamping) * safeDt;
    this.suspRoll += this.suspRollVel * safeDt;

    // Subtle high-frequency asphalt road micro-vibration + spring heave recovery
    this.roadRipplePhase += Math.abs(fwdSpd) * safeDt * 1.65;
    const roadMicro = grounded && absSpd > 2 ? Math.sin(this.roadRipplePhase * 2.3) * 0.0045 * Math.min(1, absSpd / 20) : 0;
    const heaveStiffness = 95;
    const heaveDamping = 12.5;
    this.suspHeaveVel += ((roadMicro - this.suspHeave) * heaveStiffness - this.suspHeaveVel * heaveDamping) * safeDt;
    this.suspHeave = THREE.MathUtils.clamp(this.suspHeave + this.suspHeaveVel * safeDt, -0.11, 0.09);

    // Populate zero-GC output frame
    const o = this.out;
    o.posX = posX + this.vx * safeDt;
    o.posZ = posZ + this.vz * safeDt;
    o.vx = this.vx;
    o.vz = this.vz;
    o.heading = this.heading;
    o.forwardSpeed = fwdSpd;
    o.lateralSpeed = latSpd;
    o.speedAbs = Math.hypot(this.vx, this.vz);
    o.steerVisual = this.steerVisual;
    o.isBraking = isBraking;
    o.isReversing = isReversing;
    o.isDrifting = isDrifting;
    o.driftIntensity = driftIntensity;
    o.burnoutIntensity = burnoutIntensity;
    o.gear = this.gear;
    o.rpm = this.rpm;
    o.justShiftedUp = justShiftedUp;
    o.suspPitch = this.suspPitch;
    o.suspRoll = this.suspRoll;
    o.suspHeave = this.suspHeave;
    return o;
  }
}
