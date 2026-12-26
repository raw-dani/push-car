import { CONTROL_CONFIG, MODE_CONFIG } from './config';
import type { ArenaId, CarId, CutoffCheckpoint, GameMode, GameState } from './types';

export function getCutoffCheckpoint(stage: number): CutoffCheckpoint {
  const cfg = MODE_CONFIG.CUTOFF_ENDLESS;
  if (stage <= 1) {
    return {
      stage: 1,
      targetDistanceM: cfg.initialDistanceM,
      deadlineSec: cfg.initialTimeSec
    };
  }
  if (stage === 2) {
    return {
      stage: 2,
      targetDistanceM: cfg.secondStageDistanceM,
      deadlineSec: cfg.initialTimeSec + cfg.stageTimeStepSec
    };
  }
  const extraStages = stage - 2;
  return {
    stage,
    targetDistanceM: cfg.secondStageDistanceM + extraStages * cfg.stageDistanceStepM,
    deadlineSec: cfg.initialTimeSec + (stage - 1) * cfg.stageTimeStepSec
  };
}

export function createInitialState(
  mode: GameMode,
  carId: CarId = 'f1_red',
  arenaId: ArenaId = 'city_sunset'
): GameState {
  const firstCheckpoint = getCutoffCheckpoint(1);
  return {
    mode,
    carId,
    arenaId,
    phase: 'MENU',
    countdownSec: 0,

    speedMs: 0,
    maxSpeedMs: 0,
    distanceM: 0,
    accelMs2: 0,
    wheelAngleRad: 0,

    rpmNorm: 0,
    heat: 0,

    elapsedSec: 0,
    remainingSec: mode === 'TIME_RUSH_60' ? MODE_CONFIG.TIME_RUSH_60.durationSec : 0,

    gasImpulse: 0,
    tapCount: 0,
    nextNosTapAt: CONTROL_CONFIG.nosTapsPerCharge,
    nosCharges: 0,
    nosTimerSec: 0,
    isNosActive: false,
    isHyperActive: false,

    isBoostHolding: false,
    boostHoldSec: 0,
    boostCooldownSec: 0,
    isBoostActive: false,
    inputLockedByBoost: false,

    cutoffStage: firstCheckpoint.stage,
    cutoffTargetDistanceM: firstCheckpoint.targetDistanceM,
    cutoffDeadlineSec: firstCheckpoint.deadlineSec,
    cutoffFlashSec: 0,

    cameraShake: 0,
    fovZoom: 0,
    flameIntensity: 0,
    gasFlashSec: 0,

    result: null
  };
}

export function evaluateModeEnd(state: GameState): {
  ended: boolean;
  success: boolean;
  reason: string;
  stagePassed?: boolean;
} {
  if (state.mode === 'TIME_RUSH_60') {
    if (state.elapsedSec >= MODE_CONFIG.TIME_RUSH_60.durationSec) {
      return {
        ended: true,
        success: true,
        reason: 'Waktu 60 detik selesai!'
      };
    }
    return { ended: false, success: false, reason: '' };
  }

  if (state.mode === 'TARGET_TRACK') {
    if (state.distanceM >= MODE_CONFIG.TARGET_TRACK.targetDistanceM) {
      return {
        ended: true,
        success: true,
        reason: `Finish ${MODE_CONFIG.TARGET_TRACK.targetDistanceM}m tercapai!`
      };
    }
    return { ended: false, success: false, reason: '' };
  }

  // CUTOFF_ENDLESS
  if (state.distanceM >= state.cutoffTargetDistanceM) {
    const nextStage = state.cutoffStage + 1;
    const nextCp = getCutoffCheckpoint(nextStage);
    state.cutoffStage = nextCp.stage;
    state.cutoffTargetDistanceM = nextCp.targetDistanceM;
    state.cutoffDeadlineSec = nextCp.deadlineSec;
    state.cutoffFlashSec = 1.1;
    return { ended: false, success: true, reason: '', stagePassed: true };
  }

  if (state.elapsedSec >= state.cutoffDeadlineSec) {
    return {
      ended: true,
      success: false,
      reason: `Gagal mencapai ${state.cutoffTargetDistanceM}m dalam ${state.cutoffDeadlineSec}s`
    };
  }

  return { ended: false, success: false, reason: '' };
}
