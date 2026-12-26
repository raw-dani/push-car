import { SCHEMA_VERSION, STORAGE_KEY } from '../core/config';
import type { ArenaId, CarId, GameMode, SaveData } from '../core/types';

const VALID_CARS: CarId[] = [
  'f1_red',
  'muscle_orange',
  'cyber_cyan',
  'runner_memei',
  'runner_gya',
  'police_car',
  'ambulance',
  'fire_truck',
  'helicopter',
  'fighter_jet'
];
const VALID_ARENAS: ArenaId[] = ['city_sunset', 'desert_canyon', 'neon_night'];

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultSaveData(): SaveData {
  return {
    schemaVersion: SCHEMA_VERSION,
    playerName: 'Racer',
    selectedCar: 'f1_red',
    selectedArena: 'city_sunset',
    best: {
      TIME_RUSH_60: null,
      TARGET_TRACK: null,
      CUTOFF_ENDLESS: null
    },
    soundEnabled: true,
    tutorialSeen: false,
    dailyRacesDate: getTodayKey(),
    dailyRacesCount: 0
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) {
      return createDefaultSaveData();
    }
    const defaults = createDefaultSaveData();
    const savedCar = parsed.selectedCar;
    const savedArena = parsed.selectedArena;
    const savedName =
      typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
        ? parsed.playerName.trim().slice(0, 16)
        : defaults.playerName;
    return {
      schemaVersion: SCHEMA_VERSION,
      playerName: savedName,
      selectedCar:
        typeof savedCar === 'string' && VALID_CARS.includes(savedCar as CarId)
          ? (savedCar as CarId)
          : defaults.selectedCar,
      selectedArena:
        typeof savedArena === 'string' && VALID_ARENAS.includes(savedArena as ArenaId)
          ? (savedArena as ArenaId)
          : defaults.selectedArena,
      best: {
        TIME_RUSH_60:
          typeof parsed.best?.TIME_RUSH_60 === 'number' ? parsed.best.TIME_RUSH_60 : null,
        TARGET_TRACK:
          typeof parsed.best?.TARGET_TRACK === 'number' ? parsed.best.TARGET_TRACK : null,
        CUTOFF_ENDLESS:
          parsed.best?.CUTOFF_ENDLESS &&
          typeof parsed.best.CUTOFF_ENDLESS.distanceM === 'number' &&
          typeof parsed.best.CUTOFF_ENDLESS.stage === 'number'
            ? {
                distanceM: parsed.best.CUTOFF_ENDLESS.distanceM,
                stage: parsed.best.CUTOFF_ENDLESS.stage
              }
            : null
      },
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
      tutorialSeen:
        typeof parsed.tutorialSeen === 'boolean' ? parsed.tutorialSeen : defaults.tutorialSeen,
      dailyRacesDate:
        parsed.dailyRacesDate === defaults.dailyRacesDate
          ? defaults.dailyRacesDate
          : defaults.dailyRacesDate,
      dailyRacesCount:
        parsed.dailyRacesDate === defaults.dailyRacesDate &&
        typeof parsed.dailyRacesCount === 'number'
          ? parsed.dailyRacesCount
          : 0
    };
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function recordModeBest(
  data: SaveData,
  mode: GameMode,
  metrics: { distanceM: number; elapsedSec: number; stageReached: number; success: boolean }
): { isNewBest: boolean; bestLabel: string } {
  let isNewBest = false;

  if (mode === 'TIME_RUSH_60') {
    const prev = data.best.TIME_RUSH_60;
    if (prev === null || metrics.distanceM > prev) {
      data.best.TIME_RUSH_60 = metrics.distanceM;
      isNewBest = true;
    }
    persistSaveData(data);
    return {
      isNewBest,
      bestLabel: `${(data.best.TIME_RUSH_60 ?? 0).toFixed(1)} m`
    };
  }

  if (mode === 'TARGET_TRACK') {
    if (metrics.success) {
      const prev = data.best.TARGET_TRACK;
      if (prev === null || metrics.elapsedSec < prev) {
        data.best.TARGET_TRACK = metrics.elapsedSec;
        isNewBest = true;
      }
      persistSaveData(data);
    }
    return {
      isNewBest,
      bestLabel: data.best.TARGET_TRACK !== null ? `${data.best.TARGET_TRACK.toFixed(2)} s` : '--'
    };
  }

  // CUTOFF_ENDLESS
  const prev = data.best.CUTOFF_ENDLESS;
  if (!prev || metrics.distanceM > prev.distanceM) {
    data.best.CUTOFF_ENDLESS = {
      distanceM: metrics.distanceM,
      stage: metrics.stageReached
    };
    isNewBest = true;
    persistSaveData(data);
  }
  return {
    isNewBest,
    bestLabel: data.best.CUTOFF_ENDLESS
      ? `${data.best.CUTOFF_ENDLESS.distanceM.toFixed(1)} m (Stage ${data.best.CUTOFF_ENDLESS.stage})`
      : '--'
  };
}

export function formatBestForMenu(data: SaveData, mode: GameMode): string {
  if (mode === 'TIME_RUSH_60') {
    return data.best.TIME_RUSH_60 !== null
      ? `Best: ${data.best.TIME_RUSH_60.toFixed(1)} m`
      : 'Best: --';
  }
  if (mode === 'TARGET_TRACK') {
    return data.best.TARGET_TRACK !== null
      ? `Best: ${data.best.TARGET_TRACK.toFixed(2)} s`
      : 'Best: --';
  }
  return data.best.CUTOFF_ENDLESS
    ? `Best: ${data.best.CUTOFF_ENDLESS.distanceM.toFixed(0)} m (S${data.best.CUTOFF_ENDLESS.stage})`
    : 'Best: --';
}
