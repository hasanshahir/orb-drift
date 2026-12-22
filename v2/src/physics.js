// ============================================================================
// LIGHTWEIGHT RIGID-BODY SHIP PHYSICS (120 Hz Fixed-Timestep)
// - Two-skid terrain contact (front + rear), penetration resolution, tangent
//   projection, rolling friction, slope gravity acceleration, cruise assist.
// - One-input hold: thrust + nose-up torque -> flips past flipThresholdSec
//   -> damped stabilizer aligns nose with velocity vector on release.
// - Coyote time (~100ms), jump buffer (~100ms), energy reserve, Perfect
//   Landing / Normal / Wipeout (NOT death), 80% hazard hitbox crash.
// ============================================================================

import { TUNING } from './tuning.js';

const RAD_TO_DEG = 180 / Math.PI;
const TWO_PI = Math.PI * 2;

export function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= TWO_PI;
  while (r < -Math.PI) r += TWO_PI;
  return r;
}

export function createPhysics(terrain) {
  // Pre-allocated scratch sample structs (zero per-step GC allocations!)
  const sCenter = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  const sFront = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  const sRear = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };

  const ship = {
    x: 42,
    y: 52,
    vx: 118,
    vy: 0,
    angle: 0,
    angVel: 0,

    // Previous step snapshot for smooth render interpolation
    prevX: 42,
    prevY: 52,
    prevAngle: 0,

    grounded: true,
    isThrusting: false,
    energy: 1.0,
    altitudeKm: 0,
    maxAltitudeKm: 0,
    speed: 118,

    // Timers & state flags
    airTime: 0,
    airThrustTime: 0,
    coyoteTimer: 0,
    inputBufferTimer: 0,
    wipeoutTimer: 0,
    flipping: false,
    airRotationAccum: 0,
    pendingFlips: 0,
    perfectFlashTimer: 0,
    invulnTimer: 0, // Brief grace after debug teleport

    // Run scoring & stats
    score: 0,
    multiplier: 1,
    bestMultiplier: 1,
    multiplierTimer: 0,
    totalFlips: 0,
    totalPerfects: 0,
    stardustLadder: 0,
    stardustLadderTimer: 0,
    crashed: false,

    // Debug telemetry (read by ?debug=1 physics overlay)
    debug: {
      frontX: 0, frontY: 0, frontGroundY: 0, frontHit: false,
      rearX: 0, rearY: 0, rearGroundY: 0, rearHit: false,
      normalX: 0, normalY: 1,
      slopeDeg: 0,
      gravScale: 1
    }
  };

  function resetShip(startX = 42) {
    terrain.updateWindow(startX - 200, startX + 900);
    terrain.sampleInto(startX, sCenter);

    ship.x = startX;
    ship.y = sCenter.y + TUNING.skidClearance + 0.5;
    ship.angle = sCenter.angle;
    ship.vx = Math.cos(sCenter.angle) * TUNING.cruiseSpeed * 0.9;
    ship.vy = Math.sin(sCenter.angle) * TUNING.cruiseSpeed * 0.9;
    ship.angVel = 0;

    ship.prevX = ship.x;
    ship.prevY = ship.y;
    ship.prevAngle = ship.angle;

    ship.grounded = true;
    ship.isThrusting = false;
    ship.energy = 1.0;
    ship.altitudeKm = Math.max(0, (ship.y - terrain.baseY) * TUNING.altitudeKmPerUnit);
    ship.maxAltitudeKm = ship.altitudeKm;
    ship.speed = Math.hypot(ship.vx, ship.vy);

    ship.airTime = 0;
    ship.airThrustTime = 0;
    ship.coyoteTimer = TUNING.coyoteTimeMs / 1000;
    ship.inputBufferTimer = 0;
    ship.wipeoutTimer = 0;
    ship.flipping = false;
    ship.airRotationAccum = 0;
    ship.pendingFlips = 0;
    ship.perfectFlashTimer = 0;
    ship.invulnTimer = 0;

    ship.score = 0;
    ship.multiplier = 1;
    ship.bestMultiplier = 1;
    ship.multiplierTimer = 0;
    ship.totalFlips = 0;
    ship.totalPerfects = 0;
    ship.stardustLadder = 0;
    ship.stardustLadderTimer = 0;
    ship.crashed = false;
  }

  function teleportToAltitudeKm(km) {
    const tx = terrain.xForAltitudeKm(km);
    terrain.updateWindow(tx - 200, tx + 900);
    terrain.sampleInto(tx, sCenter);
    ship.x = tx;
    ship.y = sCenter.y + TUNING.skidClearance + 22;
    ship.prevX = ship.x;
    ship.prevY = ship.y;
    ship.angle = sCenter.angle;
    ship.prevAngle = ship.angle;
    ship.vx = Math.max(TUNING.cruiseSpeed, ship.vx);
    ship.vy = 20;
    ship.angVel = 0;
    ship.grounded = false;
    ship.wipeoutTimer = 0;
    ship.energy = 1.0;
    ship.invulnTimer = 1.5;
    ship.altitudeKm = Math.max(0, (ship.y - terrain.baseY) * TUNING.altitudeKmPerUnit);
    ship.maxAltitudeKm = Math.max(ship.maxAltitudeKm, ship.altitudeKm);
  }

  function applyTakeoffKick(nx, ny, events) {
    ship.vx += nx * TUNING.takeoffKick * 0.35 + 16;
    ship.vy += ny * TUNING.takeoffKick + 18;
    ship.grounded = false;
    ship.coyoteTimer = 0;
    ship.inputBufferTimer = 0;
    ship.angVel = Math.max(ship.angVel, 1.8);
    if (events.onTakeoff) events.onTakeoff(ship.x, ship.y);
  }

  function step(dt, held, justPressed, events) {
    if (ship.crashed) return;

    // Save snapshot for render interpolation
    ship.prevX = ship.x;
    ship.prevY = ship.y;
    ship.prevAngle = ship.angle;

    // Tick auxiliary timers
    if (ship.wipeoutTimer > 0) ship.wipeoutTimer = Math.max(0, ship.wipeoutTimer - dt);
    if (ship.perfectFlashTimer > 0) ship.perfectFlashTimer = Math.max(0, ship.perfectFlashTimer - dt);
    if (ship.invulnTimer > 0) ship.invulnTimer = Math.max(0, ship.invulnTimer - dt);
    if (ship.stardustLadderTimer > 0) {
      ship.stardustLadderTimer -= dt;
      if (ship.stardustLadderTimer <= 0) ship.stardustLadder = 0;
    }

    // Multiplier decay every ~8s without another star/charge
    if (ship.multiplier > 1) {
      ship.multiplierTimer -= dt;
      if (ship.multiplierTimer <= 0) {
        ship.multiplier = Math.max(1, ship.multiplier - 1);
        ship.multiplierTimer = ship.multiplier > 1 ? TUNING.multiplierDecaySec : 0;
      }
    }

    // Input buffer (~100ms): remember presses just before touchdown
    if (justPressed) {
      ship.inputBufferTimer = TUNING.jumpBufferMs / 1000;
    } else if (ship.inputBufferTimer > 0) {
      ship.inputBufferTimer = Math.max(0, ship.inputBufferTimer - dt);
    }

    // Altitude & gentle gravity scaling (floatier higher up, clamped by minGravityScale)
    ship.altitudeKm = Math.max(0, (ship.y - terrain.baseY) * TUNING.altitudeKmPerUnit);
    if (ship.altitudeKm > ship.maxAltitudeKm) ship.maxAltitudeKm = ship.altitudeKm;
    const gravScale = Math.max(
      TUNING.minGravityScale,
      1.0 - ship.altitudeKm * TUNING.gravityAltitudeFalloff
    );
    const effGravity = TUNING.gravity * gravScale;
    ship.debug.gravScale = gravScale;

    // Sample center terrain for takeoff/coyote normal
    terrain.sampleInto(ship.x, sCenter);

    // Determine whether engine can thrust right now
    const canThrust = held && ship.wipeoutTimer <= 0 && ship.energy > TUNING.minThrustEnergy;
    ship.isThrusting = canThrust;

    // Coyote time takeoff kick: pressing thrust right after leaving ridge still gets a crisp hop!
    if (canThrust && ship.inputBufferTimer > 0 && (ship.grounded || ship.coyoteTimer > 0)) {
      applyTakeoffKick(sCenter.nx, sCenter.ny, events);
    }

    // --- 1. FORCES & TORQUES ---
    if (canThrust) {
      ship.energy = Math.max(0, ship.energy - TUNING.energyDrainRate * dt);

      const cosA = Math.cos(ship.angle);
      const sinA = Math.sin(ship.angle);
      const bias = TUNING.thrustLiftBias;

      // During a backflip (pointing backward/downward), preserve graceful forward/upward arc sustain
      // instead of slamming the ship downward into the ridge.
      let dirX, dirY;
      if (ship.flipping && (cosA < 0.1 || sinA < -0.15)) {
        dirX = 0.42;
        dirY = 0.91;
      } else {
        const bx = cosA * (1 - bias) + 0.28 * bias;
        const by = sinA * (1 - bias) + 0.96 * bias;
        const inv = 1 / Math.hypot(bx, by);
        dirX = bx * inv;
        dirY = by * inv;
      }

      ship.vx += dirX * TUNING.thrustAccel * dt;
      ship.vy += dirY * TUNING.thrustAccel * dt;

      if (!ship.grounded) {
        ship.airThrustTime += dt;
        if (ship.airThrustTime >= TUNING.flipThresholdSec) {
          ship.flipping = true;
          ship.angVel += TUNING.flipTorque * dt;
        } else {
          // Gentle nose-up pitch for controlled climbs & hops before committing to a flip
          const targetPitchVel = 2.6;
          if (ship.angVel < targetPitchVel) {
            ship.angVel += TUNING.noseUpTorque * dt;
          }
        }
        if (ship.angVel > TUNING.maxAngularVel) ship.angVel = TUNING.maxAngularVel;
      }
    } else {
      // Thrust released (or out of energy): reset flip commit, recharge energy, engage stabilizer
      ship.flipping = false;
      ship.airThrustTime = 0;

      const recharge = ship.grounded ? TUNING.energyGroundRecharge : TUNING.energyAirRecharge;
      ship.energy = Math.min(1.0, ship.energy + recharge * dt);

      if (!ship.grounded) {
        // Damped attitude stabilizer aligns ship nose smoothly with velocity vector
        const velAngle = Math.atan2(ship.vy, Math.max(30, ship.vx));
        const err = wrapAngle(velAngle - ship.angle);
        ship.angVel += (err * TUNING.stabilizerStiffness - ship.angVel * TUNING.stabilizerDamping) * dt;
      }
    }

    // Apply gravity & mild air drag
    ship.vy -= effGravity * dt;
    if (!ship.grounded) {
      const dragFactor = Math.max(0, 1 - TUNING.airDrag * dt);
      ship.vx *= dragFactor;
      ship.vy *= dragFactor;
    }

    // Integrate linear and angular motion
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    const prevAng = ship.angle;
    ship.angle += ship.angVel * dt;

    // Track cumulative airborne backflip rotation (CCW positive)
    if (!ship.grounded) {
      ship.airTime += dt;
      if (ship.coyoteTimer > 0) ship.coyoteTimer = Math.max(0, ship.coyoteTimer - dt);

      const dAng = ship.angle - prevAng;
      if (dAng > 0) {
        ship.airRotationAccum += dAng;
        const flipThreshRad = TUNING.flipCompleteDeg / RAD_TO_DEG;
        if (ship.airRotationAccum >= flipThreshRad) {
          ship.airRotationAccum -= TWO_PI;
          ship.pendingFlips += 1;
          // Slightly release flip lock after full 360 so releasing lets stabilizer catch cleanly
          if (!canThrust) ship.flipping = false;
          if (events.onFlipComplete) events.onFlipComplete(ship.pendingFlips, ship.x, ship.y);
        }
      }
    }

    // --- 2. TWO-SKID TERRAIN CONTACT ---
    const cA = Math.cos(ship.angle);
    const sA = Math.sin(ship.angle);
    const halfSpan = TUNING.skidHalfSpan;

    const frontX = ship.x + cA * halfSpan;
    const frontY = ship.y + sA * halfSpan;
    const rearX = ship.x - cA * halfSpan;
    const rearY = ship.y - sA * halfSpan;

    terrain.sampleInto(frontX, sFront);
    terrain.sampleInto(rearX, sRear);
    terrain.sampleInto(ship.x, sCenter);

    const clearance = TUNING.skidClearance;
    const penFront = (sFront.y + clearance) - frontY;
    const penRear = (sRear.y + clearance) - rearY;
    const penCenter = (sCenter.y + clearance) - ship.y;
    const maxPen = Math.max(penFront, penRear, penCenter);

    // Store debug overlay telemetry
    ship.debug.frontX = frontX;
    ship.debug.frontY = frontY;
    ship.debug.frontGroundY = sFront.y;
    ship.debug.frontHit = penFront > 0;
    ship.debug.rearX = rearX;
    ship.debug.rearY = rearY;
    ship.debug.rearGroundY = sRear.y;
    ship.debug.rearHit = penRear > 0;
    ship.debug.normalX = sCenter.nx;
    ship.debug.normalY = sCenter.ny;
    ship.debug.slopeDeg = sCenter.angle * RAD_TO_DEG;

    const wasGrounded = ship.grounded;

    if (maxPen > 0) {
      // Blend contact normal from whichever skids touched
      let nx = sCenter.nx;
      let ny = sCenter.ny;
      let slopeAngle = sCenter.angle;
      if (penFront > 0 && penRear > 0) {
        nx = (sFront.nx + sRear.nx) * 0.5;
        ny = (sFront.ny + sRear.ny) * 0.5;
        const invN = 1 / Math.hypot(nx, ny);
        nx *= invN;
        ny *= invN;
        slopeAngle = Math.atan2(-nx, ny);
      } else if (penFront > penRear && penFront > 0) {
        nx = sFront.nx; ny = sFront.ny; slopeAngle = sFront.angle;
      } else if (penRear > 0) {
        nx = sRear.nx; ny = sRear.ny; slopeAngle = sRear.angle;
      }
      const tx = ny;
      const ty = -nx;

      // Resolve penetration cleanly along surface normal
      ship.x += nx * maxPen;
      ship.y += ny * maxPen;

      const vn = ship.vx * nx + ship.vy * ny;
      let vt = ship.vx * tx + ship.vy * ty;

      // Landing evaluation when arriving from meaningful air
      if (!wasGrounded && vn <= 12) {
        const evalAir = ship.airTime >= TUNING.minAirTimeForEval;
        const angleDiffDeg = Math.abs(wrapAngle(ship.angle - slopeAngle)) * RAD_TO_DEG;

        if (evalAir && angleDiffDeg > TUNING.wipeoutAngleDeg) {
          // WIPEOUT: lose speed, halve multiplier, short tumble — NOT death!
          vt = Math.max(TUNING.minGroundSpeed * 0.75, vt * TUNING.wipeoutSpeedFactor);
          ship.multiplier = Math.max(1, Math.floor(ship.multiplier / 2));
          ship.multiplierTimer = ship.multiplier > 1 ? TUNING.multiplierDecaySec : 0;
          ship.wipeoutTimer = TUNING.wipeoutDurationSec;
          ship.pendingFlips = 0;
          ship.airRotationAccum = 0;
          ship.angVel = 0;
          if (events.onWipeout) events.onWipeout(ship.x, ship.y);
        } else if (evalAir && angleDiffDeg <= TUNING.perfectAngleDeg) {
          // PERFECT LANDING: speed boost, energy refill, sparkle, chime, flip awards!
          vt = Math.min(TUNING.maxSpeed, vt + TUNING.perfectSpeedBoost);
          ship.energy = Math.min(1.0, ship.energy + TUNING.energyPerfectRefill);
          ship.perfectFlashTimer = 0.45;
          ship.totalPerfects += 1;
          const flipsLanded = ship.pendingFlips;
          if (flipsLanded > 0) ship.totalFlips += flipsLanded;

          // Multiplier charge: perfect landing refreshes timer and boosts mult on flips or streak
          const multGain = flipsLanded > 0 ? flipsLanded : 1;
          ship.multiplier = Math.min(TUNING.maxMultiplier, ship.multiplier + multGain);
          if (ship.multiplier > ship.bestMultiplier) ship.bestMultiplier = ship.multiplier;
          ship.multiplierTimer = TUNING.multiplierDecaySec;

          const bonus = (TUNING.perfectBonusScore + flipsLanded * TUNING.flipBonusScore) * ship.multiplier;
          ship.score += bonus;
          ship.pendingFlips = 0;
          ship.airRotationAccum = 0;
          if (events.onPerfectLanding) events.onPerfectLanding(ship.x, ship.y, flipsLanded, bonus);
        } else {
          // Normal landing (still awards any completed flips!)
          const flipsLanded = evalAir ? ship.pendingFlips : 0;
          let bonus = 0;
          if (flipsLanded > 0) {
            ship.totalFlips += flipsLanded;
            ship.multiplier = Math.min(TUNING.maxMultiplier, ship.multiplier + flipsLanded);
            if (ship.multiplier > ship.bestMultiplier) ship.bestMultiplier = ship.multiplier;
            ship.multiplierTimer = TUNING.multiplierDecaySec;
            bonus = flipsLanded * TUNING.flipBonusScore * ship.multiplier;
            ship.score += bonus;
          }
          ship.pendingFlips = 0;
          ship.airRotationAccum = 0;
          if (evalAir && events.onNormalLanding) events.onNormalLanding(ship.x, ship.y, flipsLanded, bonus);
        }
      }

      // Natural Newtonian crest lift-off: if the ridge curves downward beneath the ship faster
      // than gravity pulls it down (centrifugal accel v^2 * curvature > g * cos(slope)), the
      // normal force drops to zero and the ship launches smoothly off the ramp into free air!
      const convexCurvature = Math.max(0, (sRear.angle - sFront.angle) / (2 * halfSpan));
      const centrifugalLift = (vt * vt) * convexCurvature;
      const normalGrav = effGravity * Math.max(0.2, ny);

      if (vn > TUNING.takeoffMinNormalVel || (wasGrounded && vt > 95 && centrifugalLift > normalGrav * 0.72)) {
        ship.grounded = false;
        // Preserve upward ramp-lip tangent trajectory cleanly off the crest
        if (wasGrounded && centrifugalLift > normalGrav * 0.72) {
          const lipAngle = Math.max(sRear.angle, slopeAngle);
          ship.y += 1.6;
          ship.vx = Math.cos(lipAngle) * vt;
          ship.vy = Math.sin(lipAngle) * vt;
        }
      } else {
        // Stay glued & slide along the ridge tangent
        ship.grounded = true;
        ship.airTime = 0;
        ship.airThrustTime = 0;
        ship.flipping = false;
        ship.coyoteTimer = TUNING.coyoteTimeMs / 1000;

        // Rolling friction along tangent (mild so downhill momentum carries up ramps!)
        vt *= Math.max(0, 1 - TUNING.rollingFriction * dt);

        // NOTE: effGravity was already integrated into (vx, vy) before projection, which
        // already applied -g * sin(slope) along the tangent once. Here we tune only the
        // net delta: boost downhill thrill (slopeGravityMult) & soften uphill drag so
        // downhill momentum launches effortlessly off crests and ramps!
        const sinSlope = Math.sin(slopeAngle);
        if (slopeAngle < 0) {
          vt += -effGravity * sinSlope * Math.max(0, TUNING.slopeGravityMult - 1.0) * dt;
        } else {
          // Soften uphill deceleration by compensating 55% of raw gravity along the slope
          vt += effGravity * sinSlope * 0.55 * dt;
        }

        // Gentle cruise assist so uphill climbs never stall (downhills still blast past cruiseSpeed!)
        if (ship.wipeoutTimer <= 0 && vt < TUNING.cruiseSpeed) {
          vt += Math.min(TUNING.cruiseSpeed - vt, TUNING.cruiseAssist * dt);
        }
        if (vt < TUNING.minGroundSpeed) {
          vt = TUNING.minGroundSpeed;
        }

        ship.vx = vt * tx;
        ship.vy = vt * ty;

        // Align ship smoothly to ridge tangent (with brief tumble wobble during wipeout)
        const targetAngle = ship.wipeoutTimer > 0
          ? slopeAngle + Math.sin(ship.wipeoutTimer * 28) * 0.42
          : slopeAngle;
        ship.angle += wrapAngle(targetAngle - ship.angle) * Math.min(1, dt * 24);
        ship.angVel *= Math.max(0, 1 - 18 * dt);

        // Honor buffered press right upon touchdown!
        if (ship.inputBufferTimer > 0 && canThrust) {
          applyTakeoffKick(nx, ny, events);
        }
      }
    } else {
      // Airborne (natural lift-off when ridge curves away beneath ship!)
      ship.grounded = false;
    }

    // Clamp terminal velocity & keep moving forward
    const curSpd = Math.hypot(ship.vx, ship.vy);
    if (curSpd > TUNING.maxSpeed) {
      const s = TUNING.maxSpeed / curSpd;
      ship.vx *= s;
      ship.vy *= s;
    }
    if (ship.vx < TUNING.minGroundSpeed * 0.65) {
      ship.vx = TUNING.minGroundSpeed * 0.65;
    }
    ship.speed = Math.hypot(ship.vx, ship.vy);

    // --- 3. COLLECTIBLES & 80%-HITBOX HAZARDS ---
    const chunks = terrain.activeChunks;
    const dustR2 = (TUNING.stardustRadius + TUNING.shipHitRadius) ** 2;
    const starR2 = (TUNING.starRadius + TUNING.shipHitRadius) ** 2;

    for (let c = 0; c < chunks.length; c++) {
      const ch = chunks[c];
      if (ship.x < ch.startX - 40 || ship.x > ch.endX + 40) continue;

      // Stardust coins
      const dusts = ch.stardust;
      for (let i = 0; i < dusts.length; i++) {
        const d = dusts[i];
        if (d.collected) continue;
        const dx = ship.x - d.x;
        const dy = ship.y - d.y;
        if (dx * dx + dy * dy <= dustR2) {
          d.collected = true;
          const pts = TUNING.stardustScore * ship.multiplier;
          ship.score += pts;
          ship.energy = Math.min(1.0, ship.energy + TUNING.energyPickupBoost * 0.65);
          ship.stardustLadder = Math.min(10, ship.stardustLadder + 1);
          ship.stardustLadderTimer = 1.1;
          if (events.onStardust) events.onStardust(d.x, d.y, pts, ship.stardustLadder);
        }
      }

      // Multiplier Stars
      const stars = ch.stars;
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (st.collected) continue;
        const dx = ship.x - st.x;
        const dy = ship.y - st.y;
        if (dx * dx + dy * dy <= starR2) {
          st.collected = true;
          ship.multiplier = Math.min(TUNING.maxMultiplier, ship.multiplier + 1);
          if (ship.multiplier > ship.bestMultiplier) ship.bestMultiplier = ship.multiplier;
          ship.multiplierTimer = TUNING.multiplierDecaySec;
          ship.energy = Math.min(1.0, ship.energy + TUNING.energyPickupBoost);
          const pts = 25 * ship.multiplier;
          ship.score += pts;
          if (events.onStar) events.onStar(st.x, st.y, ship.multiplier, pts);
        }
      }

      // Phase-1 Test Hazards (strictly 80% forgiving hitbox via TUNING.hitboxScale!)
      if (ship.invulnTimer <= 0) {
        const hazards = ch.hazards;
        for (let i = 0; i < hazards.length; i++) {
          const hz = hazards[i];
          const hitR = (hz.radius + TUNING.shipHitRadius) * TUNING.hitboxScale;
          const dx = ship.x - hz.x;
          const dy = ship.y - hz.y;
          if (dx * dx + dy * dy <= hitR * hitR) {
            ship.crashed = true;
            ship.isThrusting = false;
            if (events.onCrash) events.onCrash(ship.x, ship.y, hz);
            return;
          }
        }
      }
    }
  }

  return {
    ship,
    resetShip,
    teleportToAltitudeKm,
    step
  };
}
