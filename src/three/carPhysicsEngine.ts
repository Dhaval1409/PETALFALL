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
  /** Sine of forward hill gradient: > 0 going uphill, < 0 going downhill */
  slopeSin?: number;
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

export interface TerrainFollowSample {
  /** Damped visual ground Y so wheels stay planted without snapping */
  visualY: number;
  /** Damped local X pitch in radians (< 0 nose up uphill, > 0 nose down downhill) */
  pitch: number;
  /** Damped local Z roll in radians (> 0 left side higher than right side) */
  roll: number;
  /** Forward slope gradient sine (> 0 uphill, < 0 downhill) */
  slopeSin: number;
}

const MAX_SLOPE_RAD = THREE.MathUtils.degToRad(30); // Clamped to 30 deg so vehicles match steep hills without flipping

/**
 * 4-point terrain sampler & zero-ramp-lag damper for ALL rideable vehicles
 * (cars, superbikes, cycles, scooters, hoverboards).
 * Samples front, rear, left, and right footprint heights in the vehicle's own
 * heading basis, rejects vertical cliff/curb outliers, tracks continuous hills
 * with zero downhill/uphill lag so both tires stay glued to the road, and
 * smoothly damps abrupt bumps/curbs & slope pitch/roll every frame.
 */
export class VehicleTerrainFollower {
  private smoothY = 0;
  private prevTargetY = 0;
  private yResidual = 0;
  private smoothPitch = 0;
  private smoothRoll = 0;
  private smoothSlopeSin = 0;
  private initialized = false;

  private readonly out: TerrainFollowSample = {
    visualY: 0,
    pitch: 0,
    roll: 0,
    slopeSin: 0,
  };

  public reset(y = 0): void {
    this.smoothY = y;
    this.prevTargetY = y;
    this.yResidual = 0;
    this.smoothPitch = 0;
    this.smoothRoll = 0;
    this.smoothSlopeSin = 0;
    this.initialized = false;
  }

  public sample(
    dt: number,
    x: number,
    y: number,
    z: number,
    heading: number,
    grounded: boolean,
    halfWheelbase: number,
    halfTrack: number,
    getGroundHeight: (gx: number, gz: number, refY?: number) => number,
    isTwoWheeler = false,
  ): TerrainFollowSample {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    // In Three.js right-handed space (+Y up, +Z forward), local +X (left) = up × fwd = (cos, 0, -sin)
    const leftX = Math.cos(heading);
    const leftZ = -Math.sin(heading);

    const refY = y + 0.85;
    const centerY = getGroundHeight(x, z, refY);

    let rawPitch = 0;
    let rawRoll = 0;
    let rawSlopeSin = 0;
    let targetY = y;

    if (grounded) {
      const fRaw = getGroundHeight(x + fwdX * halfWheelbase, z + fwdZ * halfWheelbase, refY);
      const rRaw = getGroundHeight(x - fwdX * halfWheelbase, z - fwdZ * halfWheelbase, refY);
      const lRaw = getGroundHeight(x + leftX * halfTrack, z + leftZ * halfTrack, refY);
      const riRaw = getGroundHeight(x - leftX * halfTrack, z - leftZ * halfTrack, refY);

      // Clamp extreme vertical cliff/wall outliers relative to center height
      const maxDelta = Math.max(1.0, halfWheelbase * 0.95);
      const frontY = Math.abs(fRaw - centerY) <= maxDelta ? fRaw : centerY;
      const rearY = Math.abs(rRaw - centerY) <= maxDelta ? rRaw : centerY;
      const sideDelta = Math.max(0.65, halfTrack * 0.95);
      const leftY = Math.abs(lRaw - centerY) <= sideDelta ? lRaw : centerY;
      const rightY = Math.abs(riRaw - centerY) <= sideDelta ? riRaw : centerY;

      const wheelbase = Math.max(0.6, halfWheelbase * 2);
      const trackWidth = Math.max(0.5, halfTrack * 2);

      // Uphill (frontY > rearY) => negative rotation.x tilts nose (+Z) UP
      // Downhill (frontY < rearY) => positive rotation.x tilts nose (+Z) DOWN
      rawPitch = THREE.MathUtils.clamp(Math.atan2(rearY - frontY, wheelbase), -MAX_SLOPE_RAD, MAX_SLOPE_RAD);
      // Left higher than right (leftY > rightY) => positive rotation.z lifts left (+X) UP
      rawRoll = THREE.MathUtils.clamp(Math.atan2(leftY - rightY, trackWidth), -MAX_SLOPE_RAD, MAX_SLOPE_RAD);
      rawSlopeSin = THREE.MathUtils.clamp((frontY - rearY) / wheelbase, -0.5, 0.5);

      const axleMidY = (frontY + rearY) * 0.5;
      if (isTwoWheeler) {
        // Two-wheelers (cycle/scooter/bike) contact along the centerline only: never let a side curb lift the tires!
        targetY = THREE.MathUtils.clamp(centerY * 0.35 + axleMidY * 0.65, centerY - 0.14, centerY + 0.12);
      } else {
        const wheelAvgY = (frontY + rearY + leftY + rightY) * 0.25;
        targetY = THREE.MathUtils.clamp(centerY * 0.42 + wheelAvgY * 0.58, centerY - 0.10, centerY + 0.12);
      }
    } else {
      // Gently level out while airborne and track actual vertical trajectory smoothly
      rawPitch = 0;
      rawRoll = 0;
      rawSlopeSin = 0;
      targetY = y;
    }

    if (!this.initialized || Math.abs(targetY - this.smoothY) > 4.0) {
      this.smoothY = targetY;
      this.prevTargetY = targetY;
      this.yResidual = 0;
      this.smoothPitch = rawPitch;
      this.smoothRoll = rawRoll;
      this.smoothSlopeSin = rawSlopeSin;
      this.initialized = true;
    } else {
      // Zero-ramp-lag vertical smoothing:
      // Smooth continuous road gradients track directly so tires never float downhill or sink uphill;
      // abrupt steps/curbs/landings enter yResidual and damp out smoothly without snapping!
      const stepDelta = targetY - this.prevTargetY;
      this.prevTargetY = targetY;
      if (grounded) {
        const smoothSlopeCap = 0.08 + 14.0 * safeDt;
        if (Math.abs(stepDelta) > smoothSlopeCap) {
          this.yResidual -= stepDelta;
        }
        this.yResidual = THREE.MathUtils.damp(this.yResidual, 0, 14.0, safeDt);
        this.smoothY = targetY + this.yResidual;
      } else {
        this.yResidual = 0;
        this.smoothY = THREE.MathUtils.damp(this.smoothY, targetY, 26.0, safeDt);
      }

      const angleLambda = grounded ? 12.0 : 3.2;
      this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, rawPitch, angleLambda, safeDt);
      this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, rawRoll, angleLambda, safeDt);
      this.smoothSlopeSin = THREE.MathUtils.damp(this.smoothSlopeSin, rawSlopeSin, 9.0, safeDt);
    }

    this.out.visualY = this.smoothY;
    this.out.pitch = this.smoothPitch;
    this.out.roll = this.smoothRoll;
    this.out.slopeSin = this.smoothSlopeSin;
    return this.out;
  }
}

/**
 * Arcade-Sim 4-Wheel Car Physics Engine (Forza / GTA style):
 * - Authentic throttle, braking, coasting, reverse transition & hill gravity resistance/assist
 * - Speed-sensitive Ackermann front-wheel steering (turns visibly even at 0 km/h)
 * - Lateral tire grip vs handbrake drifting & countersteer slip angle
 * - 6-speed automatic gearbox with RPM curve & upshift kick
 * - Critically damped spring-damper suspension (squat, brake nose-dive, cornering roll, zero flat-road bounce)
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

  /**
   * Call after horizontal wall collision resolution.
   * Only modifies velocity when a genuine barrier push occurred (> 4mm),
   * preventing floating-point dt jitter or false suspension jolts on open roads.
   */
  public syncAfterCollision(
    prevX: number,
    prevZ: number,
    intendedX: number,
    intendedZ: number,
    resolvedX: number,
    resolvedZ: number,
    dt: number,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    const pushDist = Math.hypot(resolvedX - intendedX, resolvedZ - intendedZ);
    if (pushDist < 0.004) return;

    const actualVx = (resolvedX - prevX) / safeDt;
    const actualVz = (resolvedZ - prevZ) / safeDt;
    const prevSpd = Math.hypot(this.vx, this.vz);
    const nextSpd = Math.hypot(actualVx, actualVz);

    // Only jolt suspension on genuine solid-barrier impacts
    if (prevSpd - nextSpd > 5.5 && pushDist > 0.02) {
      this.suspPitchVel += Math.min(2.4, (prevSpd - nextSpd) * 0.16);
      this.suspHeaveVel -= Math.min(0.28, (prevSpd - nextSpd) * 0.02);
    }

    // Clamp post-collision velocity so it can never spike above previous speed
    if (nextSpd > prevSpd + 0.5 && nextSpd > 0.001) {
      const scale = prevSpd / nextSpd;
      this.vx = actualVx * scale;
      this.vz = actualVz * scale;
    } else {
      this.vx = actualVx;
      this.vz = actualVz;
    }
  }

  /** Trigger a downward suspension compression impulse when landing from a jump/drop */
  public triggerLandingImpact(impactSpeedY: number): void {
    const mag = THREE.MathUtils.clamp((Math.abs(impactSpeedY) - 2.5) * 0.075, 0, 0.95);
    if (mag <= 0.01) return;
    this.suspHeaveVel -= mag * 1.1;
    this.suspPitchVel += mag * 0.35;
  }

  public step(
    dt: number,
    posX: number,
    posZ: number,
    grounded: boolean,
    input: CarPhysicsInput,
  ): CarPhysicsFrame {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);

    // 1. Decompose world velocity into Car Forward (+Z local) & Car Left (+X local)
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const leftX = Math.cos(this.heading);
    const leftZ = -Math.sin(this.heading);

    let fwdSpd = this.vx * fwdX + this.vz * fwdZ;
    let latSpd = this.vx * leftX + this.vz * leftZ;

    // 2. Smooth Front-Wheel Steering Angle (turns visibly even at 0 km/h!)
    const absSpd = Math.abs(fwdSpd);
    const speedSteerScale = THREE.MathUtils.lerp(1.0, 0.52, THREE.MathUtils.clamp(absSpd / 45, 0, 1));
    const targetSteer = THREE.MathUtils.clamp(input.steer, -1, 1);
    const steerRate = Math.abs(targetSteer) > 0.05 ? 11.5 : 14.0;
    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, targetSteer, steerRate, safeDt);

    // 3. Longitudinal Engine Force, Braking, Reverse & Hill Gravity Physics
    const slopeSin = THREE.MathUtils.clamp(input.slopeSin ?? 0, -0.48, 0.48);
    // Uphill slightly lowers sustainable top speed; downhill allows slightly higher roll speed
    const hillTopSpeedMult = 1 - Math.max(0, slopeSin) * 0.22 + Math.max(0, -slopeSin) * 0.14;
    const topSpeed = (input.boost ? input.boostSpeed : input.maxSpeed) * hillTopSpeedMult;
    const maxReverseSpeed = 14.5;
    let isBraking = false;
    let isReversing = false;
    let engineAccel = 0;

    if (grounded) {
      if (input.handbrake) {
        isBraking = absSpd > 0.8;
        const hbDecel = 14.0 * safeDt;
        if (Math.abs(fwdSpd) <= hbDecel) fwdSpd = 0;
        else fwdSpd -= Math.sign(fwdSpd) * hbDecel;
      } else if (input.throttle > 0.05 && fwdSpd >= -1.2) {
        // Accelerating forward — punchy low-end torque curve + boost kick
        const speedRatio = THREE.MathUtils.clamp(fwdSpd / Math.max(1, topSpeed), 0, 1.15);
        const torqueCurve = Math.max(0.22, 1.28 - speedRatio * 0.90);
        const shiftCut = this.shiftPauseTimer > 0 ? 0.55 : 1.0;
        const baseAccel = (input.boost ? 28.5 : 19.8) * (input.accel / 11.5);
        engineAccel = baseAccel * torqueCurve * input.throttle * shiftCut;
        fwdSpd += engineAccel * safeDt;
        if (fwdSpd > topSpeed) {
          fwdSpd = THREE.MathUtils.damp(fwdSpd, topSpeed, 4.0, safeDt);
        }
      } else if (input.throttle > 0.05 && fwdSpd < -1.2) {
        isBraking = true;
        fwdSpd = Math.min(0, fwdSpd + 36.0 * safeDt);
      } else if (input.brake > 0.05) {
        if (fwdSpd > 1.2) {
          isBraking = true;
          engineAccel = -34.0 * input.brake;
          fwdSpd = Math.max(0, fwdSpd + engineAccel * safeDt);
        } else {
          isReversing = true;
          const revAccel = -12.5 * input.brake;
          fwdSpd = Math.max(-maxReverseSpeed, fwdSpd + revAccel * safeDt);
        }
      } else {
        // Natural rolling resistance + aerodynamic drag coasting
        const rollingDrag = 2.6;
        const aeroDrag = 0.016 * absSpd * absSpd;
        const totalDecel = (rollingDrag + aeroDrag) * safeDt;
        if (Math.abs(fwdSpd) <= totalDecel) {
          fwdSpd = 0;
        } else {
          fwdSpd -= Math.sign(fwdSpd) * totalDecel;
        }
      }

      // Authentic hill gravity component along vehicle forward axis (slows uphill, assists downhill)
      // Only applied when moving or on steep slopes without brake held so parked cars don't creep on slight grades
      if (Math.abs(slopeSin) > 0.025 && !input.handbrake && !(input.brake > 0.05 && absSpd < 1.0)) {
        const isParkedOnMildHill = absSpd < 0.25 && input.throttle < 0.05 && Math.abs(slopeSin) < 0.14;
        if (!isParkedOnMildHill) {
          const hillGravity = -slopeSin * (slopeSin > 0 ? 10.5 : 9.5);
          fwdSpd = THREE.MathUtils.clamp(fwdSpd + hillGravity * safeDt, -maxReverseSpeed, topSpeed * 1.08);
        }
      }

      if (fwdSpd < -0.35) isReversing = true;

      // 4. Ackermann Yaw Rate + Handbrake Drift Oversteer
      const moveFactor = THREE.MathUtils.clamp(Math.abs(fwdSpd) / 4.2, 0, 1);
      const dirSign = fwdSpd >= -0.05 ? 1 : -1;
      const driftTurnBoost = input.handbrake && absSpd > 7 ? 1.48 : 1.0;
      const baseTurnRate = 2.55 * speedSteerScale * driftTurnBoost;
      const targetYawVel = this.steerVisual * baseTurnRate * moveFactor * dirSign;

      const yawLambda = input.handbrake && absSpd > 8 ? 5.5 : 10.5;
      this.yawVel = THREE.MathUtils.damp(this.yawVel, targetYawVel, yawLambda, safeDt);
      this.heading += this.yawVel * safeDt;

      // Recompute forward/left basis after heading update to preserve real drift inertia
      const newFwdX = Math.sin(this.heading);
      const newFwdZ = Math.cos(this.heading);
      const newLeftX = Math.cos(this.heading);
      const newLeftZ = -Math.sin(this.heading);

      const worldVxPre = fwdX * fwdSpd + leftX * latSpd;
      const worldVzPre = fwdZ * fwdSpd + leftZ * latSpd;
      fwdSpd = worldVxPre * newFwdX + worldVzPre * newFwdZ;
      latSpd = worldVxPre * newLeftX + worldVzPre * newLeftZ;

      // 5. Tire Lateral Grip vs Drift Slide Physics
      const hardCornerDrift =
        absSpd > 17 && Math.abs(this.steerVisual) > 0.72 && input.throttle > 0.2;
      const lateralGrip = input.handbrake
        ? 1.75
        : hardCornerDrift
          ? 3.6
          : 9.2;
      latSpd = THREE.MathUtils.damp(latSpd, 0, lateralGrip, safeDt);

      // Reconstruct final world velocity
      this.vx = newFwdX * fwdSpd + newLeftX * latSpd;
      this.vz = newFwdZ * fwdSpd + newLeftZ * latSpd;
    } else {
      // Airborne: preserve horizontal momentum & gentle air drag
      this.vx = THREE.MathUtils.damp(this.vx, 0, 0.25, safeDt);
      this.vz = THREE.MathUtils.damp(this.vz, 0, 0.25, safeDt);
    }

    // 6. Compute Drift & Launch Burnout Intensities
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

    // 8. Critically-Damped Spring-Damper Chassis Suspension (Zero flat-road jitter/bounce!)
    const longAccel = (fwdSpd - this.prevForwardSpeed) / Math.max(0.01, safeDt);
    this.prevForwardSpeed = fwdSpd;
    const clampedLongAccel = THREE.MathUtils.clamp(longAccel, -32, 28);

    // Pitch: Negative = rear squat (nose lifts on accel); Positive = nose dive on heavy braking
    const targetPitch =
      THREE.MathUtils.clamp(-clampedLongAccel * 0.0019, -0.052, 0.062) +
      (justShiftedUp ? 0.014 : 0);
    const pitchStiffness = 72;
    const pitchDamping = 14.5;
    this.suspPitchVel += ((targetPitch - this.suspPitch) * pitchStiffness - this.suspPitchVel * pitchDamping) * safeDt;
    this.suspPitch = THREE.MathUtils.clamp(this.suspPitch + this.suspPitchVel * safeDt, -0.09, 0.09);

    // Roll: Lateral G-force leans body cleanly toward outside of corner
    const lateralG = THREE.MathUtils.clamp(this.yawVel * fwdSpd * 0.014 + latSpd * 0.010, -1.5, 1.5);
    const targetRoll = THREE.MathUtils.clamp(lateralG * 0.05, -0.075, 0.075);
    const rollStiffness = 64;
    const rollDamping = 13.5;
    this.suspRollVel += ((targetRoll - this.suspRoll) * rollStiffness - this.suspRollVel * rollDamping) * safeDt;
    this.suspRoll = THREE.MathUtils.clamp(this.suspRoll + this.suspRollVel * safeDt, -0.10, 0.10);

    // Critically-damped heave recovery (settles cleanly to 0 on flat ground with zero oscillation)
    const heaveStiffness = 88;
    const heaveDamping = 17.5;
    this.suspHeaveVel += (-this.suspHeave * heaveStiffness - this.suspHeaveVel * heaveDamping) * safeDt;
    this.suspHeave = THREE.MathUtils.clamp(this.suspHeave + this.suspHeaveVel * safeDt, -0.09, 0.07);
    if (Math.abs(this.suspHeave) < 0.0004 && Math.abs(this.suspHeaveVel) < 0.002) {
      this.suspHeave = 0;
      this.suspHeaveVel = 0;
    }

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
