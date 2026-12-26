export type GameMode = 'TIME_RUSH_60' | 'TARGET_TRACK' | 'CUTOFF_ENDLESS';

export type CarId =
  | 'f1_red'
  | 'muscle_orange'
  | 'cyber_cyan'
  | 'runner_memei'
  | 'runner_gya'
  | 'police_car'
  | 'ambulance'
  | 'fire_truck'
  | 'helicopter'
  | 'fighter_jet';

export type ArenaId = 'city_sunset' | 'desert_canyon' | 'neon_night';

export type GamePhase = 'MENU' | 'COUNTDOWN' | 'RACING' | 'FINISHED';

export interface InputSnapshot {
  gasTapQueued: boolean;
  isBoostHolding: boolean;
  boostHoldDurationSec: number;
  boostCooldownSec: number;
  isBoostActive: boolean;
  inputLockedByBoost: boolean;
  nosTriggerQueued: boolean;
}

export interface CutoffCheckpoint {
  stage: number;
  targetDistanceM: number;
  deadlineSec: number;
}

export interface RaceResult {
  mode: GameMode;
  success: boolean;
  reason: string;
  distanceM: number;
  elapsedSec: number;
  stageReached: number;
  maxSpeedMs: number;
  tapCount: number;
  isNewBest: boolean;
  bestLabel: string;
}

export interface GameState {
  mode: GameMode;
  carId: CarId;
  arenaId: ArenaId;
  phase: GamePhase;
  countdownSec: number;

  // Motion & 1D drag race state
  speedMs: number;
  maxSpeedMs: number;
  distanceM: number;
  accelMs2: number;
  wheelAngleRad: number;

  // Engine feel indicators
  rpmNorm: number; // 0..1
  heat: number; // 0..100

  // Time
  elapsedSec: number;
  remainingSec: number;

  // Controls & resources
  gasImpulse: number;
  tapCount: number;
  nextNosTapAt: number;
  nosCharges: number;
  nosTimerSec: number;
  isNosActive: boolean;
  isHyperActive: boolean;

  isBoostHolding: boolean;
  boostHoldSec: number;
  boostCooldownSec: number;
  isBoostActive: boolean;
  inputLockedByBoost: boolean;

  // Cut-Off Survival
  cutoffStage: number;
  cutoffTargetDistanceM: number;
  cutoffDeadlineSec: number;
  cutoffFlashSec: number;

  // VFX state
  cameraShake: number; // 0..1
  fovZoom: number; // 0..1
  flameIntensity: number; // 0..1
  gasFlashSec: number;

  result: RaceResult | null;
}

export interface ModeBestScores {
  TIME_RUSH_60: number | null; // highest distance in meters
  TARGET_TRACK: number | null; // lowest time in seconds
  CUTOFF_ENDLESS: {
    distanceM: number;
    stage: number;
  } | null;
}

export interface SaveData {
  schemaVersion: number;
  playerName: string;
  selectedCar: CarId;
  selectedArena: ArenaId;
  best: ModeBestScores;
  soundEnabled: boolean;
  tutorialSeen: boolean;
  dailyRacesDate: string;
  dailyRacesCount: number;
}
