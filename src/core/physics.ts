import { CONTROL_CONFIG, MODE_CONFIG, PHYSICS_CONFIG } from './config';
import type { GameState, InputSnapshot } from './types';

export interface PhysicsStepEvents {
  gasTapped: boolean;
  nosActivated: boolean;
  nosChargeEarned: boolean;
  boostEngaged: boolean;
}

/**
 * Deterministic fixed-timestep (60 Hz) 1D drag-race physics step.
 */
export function stepPhysics(
  state: GameState,
  input: InputSnapshot,
  dt: number
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    gasTapped: false,
    nosActivated: false,
    nosChargeEarned: false,
    boostEngaged: false
  };

  if (state.phase !== 'RACING') {
    return events;
  }

  // Sync boost hold/lock/cooldown state from InputArbitrator
  const wasBoostActive = state.isBoostActive;
  state.isBoostHolding = input.isBoostHolding;
  state.boostHoldSec = input.boostHoldDurationSec;
  state.boostCooldownSec = input.boostCooldownSec;
  state.inputLockedByBoost = input.inputLockedByBoost;
  state.isBoostActive = input.isBoostActive;
  if (!wasBoostActive && state.isBoostActive) {
    events.boostEngaged = true;
  }

  // Handle GAS tap (strictly blocked while BOOST is held/active)
  if (input.gasTapQueued && !state.inputLockedByBoost) {
    state.gasImpulse += PHYSICS_CONFIG.gasTapForce;
    // Cap stacked impulse so speed feels punchy yet controlled
    state.gasImpulse = Math.min(state.gasImpulse, PHYSICS_CONFIG.gasTapForce * 2.2);
    state.tapCount += 1;
    state.gasFlashSec = 0.14;
    state.heat = Math.min(PHYSICS_CONFIG.maxHeat, state.heat + PHYSICS_CONFIG.heatGasGain);
    events.gasTapped = true;

    // Award 1 NOS charge every multiple of 15 taps (up to nosMaxCharges)
    if (state.tapCount >= state.nextNosTapAt) {
      if (state.nosCharges < CONTROL_CONFIG.nosMaxCharges) {
        state.nosCharges += 1;
        events.nosChargeEarned = true;
      }
      state.nextNosTapAt += CONTROL_CONFIG.nosTapsPerCharge;
    }
  }

  // Handle NOS activation (100% power for 2.0s)
  if (input.nosTriggerQueued && state.nosCharges > 0 && state.nosTimerSec <= 0) {
    state.nosCharges -= 1;
    state.nosTimerSec = CONTROL_CONFIG.nosDurationSec;
    state.isNosActive = true;
    events.nosActivated = true;
  }

  // Update NOS timer
  if (state.nosTimerSec > 0) {
    state.nosTimerSec = Math.max(0, state.nosTimerSec - dt);
    state.isNosActive = state.nosTimerSec > 0;
  } else {
    state.isNosActive = false;
  }

  // Hyper 500 km/h overdrive condition: NOS active + (heat >= 70 OR tapCount >= 45)
  state.isHyperActive =
    state.isNosActive &&
    (state.heat >= PHYSICS_CONFIG.hyperMinHeat || state.tapCount >= PHYSICS_CONFIG.hyperMinTaps);

  // 1D Newton forces
  const fGas = state.inputLockedByBoost ? 0 : state.gasImpulse;
  const fBoost = state.isBoostActive
    ? PHYSICS_CONFIG.nosPeakForce * PHYSICS_CONFIG.boostForceRatio
    : 0;
  const fNos = state.isNosActive
    ? PHYSICS_CONFIG.nosPeakForce * (state.isHyperActive ? PHYSICS_CONFIG.hyperThrustMultiplier : 1)
    : 0;

  const dragFactor = state.isHyperActive ? 0.55 : state.isNosActive ? 0.72 : 1;
  const fDrag = PHYSICS_CONFIG.airDragCoeff * dragFactor * state.speedMs * Math.abs(state.speedMs);
  const fRoll =
    state.speedMs > 0.01 || fGas + fBoost + fNos > 0
      ? PHYSICS_CONFIG.rollingCoeff * PHYSICS_CONFIG.massKg * PHYSICS_CONFIG.gravity
      : 0;

  // Dynamic speed cap based on active state
  const activeSpeedCapMs = state.isHyperActive
    ? PHYSICS_CONFIG.maxSpeedMs
    : state.isNosActive
      ? PHYSICS_CONFIG.nosSpeedCapMs
      : state.isBoostActive
        ? PHYSICS_CONFIG.boostSpeedCapMs
        : PHYSICS_CONFIG.gasSpeedCapMs;

  const netForce = fGas + fBoost + fNos - fDrag - fRoll;
  const accel = netForce / PHYSICS_CONFIG.massKg;

  state.accelMs2 = accel;
  const nextSpeed = state.speedMs + accel * dt;
  // Soft-clamp above current tier cap so speed smoothly coasts down when NOS/BOOST ends
  state.speedMs = Math.max(
    0,
    nextSpeed <= activeSpeedCapMs
      ? nextSpeed
      : Math.max(activeSpeedCapMs, state.speedMs - 14 * dt)
  );
  state.distanceM += state.speedMs * dt;
  if (state.speedMs > state.maxSpeedMs) {
    state.maxSpeedMs = state.speedMs;
  }

  // Decay gas impulse exponentially
  state.gasImpulse *= Math.exp(-PHYSICS_CONFIG.gasImpulseDecayRate * dt);
  if (state.gasImpulse < 1) {
    state.gasImpulse = 0;
  }

  // Wheel rotation
  state.wheelAngleRad += (state.speedMs / PHYSICS_CONFIG.wheelRadiusM) * dt;

  // Heat indicator
  if (state.isNosActive) {
    state.heat = Math.min(PHYSICS_CONFIG.maxHeat, state.heat + PHYSICS_CONFIG.heatNosRate * dt);
  } else if (state.isBoostActive) {
    state.heat = Math.min(PHYSICS_CONFIG.maxHeat, state.heat + PHYSICS_CONFIG.heatBoostRate * dt);
  } else {
    state.heat = Math.max(0, state.heat - PHYSICS_CONFIG.heatCoolRate * dt);
  }

  // Procedural RPM indicator (0..1) simulating 5-speed gearing feel + NOS spike
  const speedRatio = state.speedMs / PHYSICS_CONFIG.maxSpeedMs;
  const gearCycle = (speedRatio * 4.2) % 1;
  const targetRpm = state.isNosActive
    ? 0.96
    : state.isBoostActive
      ? Math.min(1, 0.55 + speedRatio * 0.4)
      : Math.min(1, 0.12 + gearCycle * 0.55 + speedRatio * 0.3);
  state.rpmNorm += (targetRpm - state.rpmNorm) * Math.min(1, dt * 10);

  // Timers
  state.elapsedSec += dt;
  if (state.mode === 'TIME_RUSH_60') {
    state.remainingSec = Math.max(0, MODE_CONFIG.TIME_RUSH_60.durationSec - state.elapsedSec);
  } else if (state.mode === 'CUTOFF_ENDLESS') {
    state.remainingSec = Math.max(0, state.cutoffDeadlineSec - state.elapsedSec);
  } else {
    state.remainingSec = state.elapsedSec;
  }

  // VFX damping
  const targetFlame = state.isNosActive ? 1 : state.isBoostActive ? 0.52 : state.gasFlashSec > 0 ? 0.25 : 0;
  state.flameIntensity += (targetFlame - state.flameIntensity) * Math.min(1, dt * 14);

  const targetShake = state.isNosActive ? 1 : state.isBoostActive ? 0.28 : 0;
  state.cameraShake += (targetShake - state.cameraShake) * Math.min(1, dt * 10);

  const targetFov = state.isNosActive ? 1 : state.isBoostActive ? 0.38 : speedRatio * 0.22;
  state.fovZoom += (targetFov - state.fovZoom) * Math.min(1, dt * 6);

  if (state.gasFlashSec > 0) {
    state.gasFlashSec = Math.max(0, state.gasFlashSec - dt);
  }
  if (state.cutoffFlashSec > 0) {
    state.cutoffFlashSec = Math.max(0, state.cutoffFlashSec - dt);
  }

  return events;
}
