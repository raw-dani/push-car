import './ui/styles.css';

import { triggerHaptic } from './audio/haptics';
import { SoundEngine } from './audio/sound';
import { COUNTDOWN_DURATION_SEC, MODE_CONFIG, WELLBEING_CONFIG } from './core/config';
import { GameLoop } from './core/gameLoop';
import { createInitialState, evaluateModeEnd } from './core/modes';
import { stepPhysics } from './core/physics';
import type { GameMode, GameState } from './core/types';
import { loadSaveData, persistSaveData, recordModeBest } from './data/storage';
import { InputArbitrator } from './input/inputArbitrator';
import { GameRenderer } from './render/renderer';
import { shareResultImage } from './render/shareCard';
import { GameHud } from './ui/hud';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  if (!canvas || !hudRoot) {
    throw new Error('Required root DOM elements missing');
  }

  const saveData = loadSaveData();
  const input = new InputArbitrator();
  const renderer = new GameRenderer(canvas);
  const sound = new SoundEngine();
  sound.setEnabled(saveData.soundEnabled);

  let selectedMode: GameMode = 'TIME_RUSH_60';
  let selectedCar = saveData.selectedCar;
  let selectedArena = saveData.selectedArena;
  let state: GameState = createInitialState(selectedMode, selectedCar, selectedArena);
  let lastCountdownBeep = 4;
  let isPaused = false;

  const setPaused = (paused: boolean) => {
    isPaused = paused;
    hud.setPaused(paused);
    if (paused) {
      input.resetAll();
      sound.stopEngine();
    } else {
      loop.resetAccumulator();
    }
  };

  const startRace = () => {
    const doStart = () => {
      setPaused(false);
      input.resetAll();
      state = createInitialState(selectedMode, selectedCar, selectedArena);
      state.phase = 'COUNTDOWN';
      state.countdownSec = COUNTDOWN_DURATION_SEC;
      lastCountdownBeep = 4;
      loop.resetAccumulator();
    };

    if (
      saveData.dailyRacesCount > 0 &&
      saveData.dailyRacesCount % WELLBEING_CONFIG.maxRacesBeforeBreak === 0
    ) {
      hud.showBreakReminder(saveData.dailyRacesCount, WELLBEING_CONFIG.breakCooldownSec, doStart);
      return;
    }

    doStart();
  };

  const returnMenu = () => {
    setPaused(false);
    input.resetAll();
    sound.stopEngine();
    state = createInitialState(selectedMode, selectedCar, selectedArena);
    state.phase = 'MENU';
  };

  const hud = new GameHud(hudRoot, input, {
    onSelectMode: (mode) => {
      selectedMode = mode;
      state.mode = mode;
    },
    onSelectCar: (carId) => {
      selectedCar = carId;
      state.carId = carId;
      saveData.selectedCar = carId;
      persistSaveData(saveData);
    },
    onSelectArena: (arenaId) => {
      selectedArena = arenaId;
      state.arenaId = arenaId;
      saveData.selectedArena = arenaId;
      persistSaveData(saveData);
    },
    onStartRace: startRace,
    onShareResult: () => shareResultImage(canvas, state),
    onReturnMenu: returnMenu,
    onToggleSound: () => {
      saveData.soundEnabled = !saveData.soundEnabled;
      sound.setEnabled(saveData.soundEnabled);
      persistSaveData(saveData);
    },
    onTogglePause: () => {
      if (state.phase === 'RACING' || state.phase === 'COUNTDOWN') {
        setPaused(!isPaused);
      }
    },
    onDismissTutorial: () => {
      saveData.tutorialSeen = true;
      persistSaveData(saveData);
      hud.setTutorialVisible(false);
    },
    onResetBest: () => {
      saveData.best.TIME_RUSH_60 = null;
      saveData.best.TARGET_TRACK = null;
      saveData.best.CUTOFF_ENDLESS = null;
      persistSaveData(saveData);
    },
    onChangePlayerName: (name) => {
      saveData.playerName = name;
      persistSaveData(saveData);
    },
    onUserGesture: () => {
      sound.unlock();
    },
    onBoostPress: () => {
      sound.playBoostPress(state.carId);
    }
  });

  const handleResize = () => renderer.resize();
  window.addEventListener('resize', handleResize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sound.suspend();
    } else {
      sound.resume();
    }
  });

  if (!saveData.tutorialSeen) {
    hud.setTutorialVisible(true);
  }

  const loop = new GameLoop({
    onFixedUpdate: (dt) => {
      if (isPaused) {
        return;
      }
      if (state.phase === 'COUNTDOWN') {
        state.countdownSec -= dt;
        const ceilVal = Math.ceil(state.countdownSec);
        if (ceilVal < lastCountdownBeep && ceilVal >= 1) {
          lastCountdownBeep = ceilVal;
          sound.playCountdownBeep(false);
        }
        if (state.countdownSec <= 0) {
          state.countdownSec = 0;
          state.phase = 'RACING';
          sound.playCountdownBeep(true);
          input.resetAll();
        }
        return;
      }

      if (state.phase !== 'RACING') {
        return;
      }

      const snapshot = input.step(dt);
      const events = stepPhysics(state, snapshot, dt);

      if (events.gasTapped) {
        sound.playGasTap(state.rpmNorm, state.carId);
        triggerHaptic('tap');
      }
      if (events.boostEngaged) {
        sound.playBoostEngage(state.carId);
        triggerHaptic('boost');
      }
      if (events.nosChargeEarned) sound.playNosChargeReady();
      if (events.nosActivated) {
        sound.playNosRoar(state.carId);
        triggerHaptic('nos');
      }

      const modeStatus = evaluateModeEnd(state);
      if (modeStatus.stagePassed) {
        sound.playNosChargeReady();
        triggerHaptic('stage');
      }

      if (modeStatus.ended) {
        input.resetAll();
        state.phase = 'FINISHED';
        saveData.dailyRacesCount += 1;
        const bestInfo = recordModeBest(saveData, state.mode, {
          distanceM: state.distanceM,
          elapsedSec: state.elapsedSec,
          stageReached: state.cutoffStage,
          success: modeStatus.success
        });
        state.result = {
          mode: state.mode,
          success: modeStatus.success,
          reason: modeStatus.reason,
          distanceM: state.distanceM,
          elapsedSec: state.elapsedSec,
          stageReached: state.cutoffStage,
          maxSpeedMs: state.maxSpeedMs,
          tapCount: state.tapCount,
          isNewBest: bestInfo.isNewBest,
          bestLabel: bestInfo.bestLabel
        };
        sound.playFinish(modeStatus.success);
        triggerHaptic('finish');
      }
    },
    onRender: () => {
      let ghostDist: number | null = null;
      if (state.phase === 'RACING') {
        if (state.mode === 'TIME_RUSH_60' && saveData.best.TIME_RUSH_60 !== null) {
          ghostDist = (saveData.best.TIME_RUSH_60 / MODE_CONFIG.TIME_RUSH_60.durationSec) * state.elapsedSec;
        } else if (state.mode === 'TARGET_TRACK' && saveData.best.TARGET_TRACK !== null) {
          ghostDist = (MODE_CONFIG.TARGET_TRACK.targetDistanceM / saveData.best.TARGET_TRACK) * state.elapsedSec;
        }
      }
      renderer.render(state, ghostDist);
      hud.update(state, saveData);
      sound.updateEngine(
        state.phase === 'RACING',
        state.rpmNorm,
        state.speedMs,
        state.carId,
        state.isBoostActive,
        state.isNosActive
      );
    }
  });

  loop.start();
}

bootstrap();
