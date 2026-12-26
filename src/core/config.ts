export const FIXED_HZ = 60;
export const FIXED_DT = 1 / FIXED_HZ;
export const MAX_FRAME_DT = 0.05; // clamp tab switches / stalls

export const PHYSICS_CONFIG = {
  massKg: 1000,
  gravity: 9.81,
  rollingCoeff: 0.01, // ~98 N rolling resistance
  airDragCoeff: 0.42, // quadratic drag
  gasTapForce: 2600, // instant impulse force per tap (decays quickly)
  gasImpulseDecayRate: 8.5, // exponential decay factor per second
  nosPeakForce: 6800, // 100% NOS thrust (N)
  boostForceRatio: 0.5, // 50% of NOS peak force while BOOST is active
  gasSpeedCapMs: 55.56, // ~200 km/h (GAS tap only)
  boostSpeedCapMs: 83.33, // ~300 km/h (BOOST hold)
  nosSpeedCapMs: 111.11, // ~400 km/h (NOS burst)
  maxSpeedMs: 138.89, // 500 km/h (Hyper Overdrive: NOS + (heat>=70 or tapCount>=45))
  hyperMinTaps: 45,
  hyperMinHeat: 70,
  hyperThrustMultiplier: 1.55,
  wheelRadiusM: 0.34,
  heatCoolRate: 18, // heat units/sec when idle
  heatGasGain: 5.5, // heat per tap
  heatBoostRate: 14, // heat/sec during boost
  heatNosRate: 28, // heat/sec during NOS
  maxHeat: 100
} as const;

export const CONTROL_CONFIG = {
  gasAntiGhostSec: 0.05, // minimum 50ms between taps
  boostHoldThresholdSec: 0.5, // must hold 0.5s before boost engages
  boostMaxDurationSec: 5.0, // max continuous active duration before auto cooldown
  boostCooldownSec: 5.0, // cooldown after BOOST ends or is released
  nosTapsPerCharge: 15, // every 15 taps grants 1 NOS charge
  nosMaxCharges: 3,
  nosDurationSec: 2.0
} as const;

export const MODE_CONFIG = {
  TIME_RUSH_60: {
    id: 'TIME_RUSH_60' as const,
    label: '60s Rush',
    shortDesc: 'Jarak terjauh dalam 60 detik',
    durationSec: 60.0
  },
  TARGET_TRACK: {
    id: 'TARGET_TRACK' as const,
    label: 'Target 1000m',
    shortDesc: 'Waktu tercepat capai 1000m',
    targetDistanceM: 1000.0
  },
  CUTOFF_ENDLESS: {
    id: 'CUTOFF_ENDLESS' as const,
    label: 'Cut-Off',
    shortDesc: 'Lolos milestone waktu & jarak',
    initialDistanceM: 400,
    initialTimeSec: 20,
    secondStageDistanceM: 900,
    stageDistanceStepM: 550,
    stageTimeStepSec: 20
  }
} as const;

export const CAR_CATALOG = [
  {
    id: 'f1_red' as const,
    name: 'Apex F1',
    tag: 'Open-Wheel',
    swatch: '#dc2626'
  },
  {
    id: 'muscle_orange' as const,
    name: 'V8 Muscle',
    tag: 'Supercharger',
    swatch: '#f97316'
  },
  {
    id: 'cyber_cyan' as const,
    name: 'Neon Cyber',
    tag: 'Futuristik',
    swatch: '#06b6d4'
  },
  {
    id: 'runner_memei' as const,
    name: 'Memei',
    tag: 'Seragam MI',
    swatch: '#16a34a'
  },
  {
    id: 'runner_gya' as const,
    name: 'Gya',
    tag: 'Polisi',
    swatch: '#0f172a'
  },
  {
    id: 'police_car' as const,
    name: 'Polisi',
    tag: 'Sirine',
    swatch: '#1d4ed8'
  },
  {
    id: 'ambulance' as const,
    name: 'Ambulan',
    tag: 'Medis',
    swatch: '#ef4444'
  },
  {
    id: 'fire_truck' as const,
    name: 'Pemadam',
    tag: 'Damkar',
    swatch: '#b91c1c'
  },
  {
    id: 'helicopter' as const,
    name: 'Helikopter',
    tag: 'Rotor',
    swatch: '#15803d'
  },
  {
    id: 'fighter_jet' as const,
    name: 'Jet Tempur',
    tag: 'Supersonik',
    swatch: '#475569'
  }
] as const;

export const ARENA_CATALOG = [
  {
    id: 'city_sunset' as const,
    name: 'Sunset City',
    tag: 'Senja Kota'
  },
  {
    id: 'desert_canyon' as const,
    name: 'Desert Canyon',
    tag: 'Gurun Merah'
  },
  {
    id: 'neon_night' as const,
    name: 'Neon Night',
    tag: 'Cyber Malam'
  }
] as const;

export const COUNTDOWN_DURATION_SEC = 3.0;
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'push_car_save_v1';

export const WELLBEING_CONFIG = {
  maxRacesBeforeBreak: 5, // friendly break reminder every 5 races
  breakCooldownSec: 30 // 30s eye-rest countdown before next race
} as const;
