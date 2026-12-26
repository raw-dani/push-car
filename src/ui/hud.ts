import { ARENA_CATALOG, CAR_CATALOG, CONTROL_CONFIG, MODE_CONFIG } from '../core/config';
import type { ArenaId, CarId, GameMode, GameState, SaveData } from '../core/types';
import { formatBestForMenu } from '../data/storage';
import type { InputArbitrator } from '../input/inputArbitrator';
import { GameRenderer } from '../render/renderer';

export interface HudCallbacks {
  onSelectMode: (mode: GameMode) => void;
  onSelectCar: (carId: CarId) => void;
  onSelectArena: (arenaId: ArenaId) => void;
  onStartRace: () => void;
  onShareResult: () => Promise<'shared' | 'downloaded' | 'failed'>;
  onReturnMenu: () => void;
  onToggleSound: () => void;
  onTogglePause: () => void;
  onDismissTutorial: () => void;
  onResetBest: () => void;
  onChangePlayerName: (name: string) => void;
  onUserGesture: () => void;
  onBoostPress: () => void;
}

export class GameHud {
  private readonly root: HTMLElement;
  private readonly input: InputArbitrator;
  private readonly callbacks: HudCallbacks;

  private topBarEl!: HTMLElement;
  private controlsEl!: HTMLElement;
  private countdownEl!: HTMLElement;
  private countdownNumEl!: HTMLElement;
  private menuOverlayEl!: HTMLElement;
  private resultOverlayEl!: HTMLElement;

  private speedEl!: HTMLElement;
  private distanceEl!: HTMLElement;
  private timerLabelEl!: HTMLElement;
  private timerEl!: HTMLElement;
  private stagePillEl!: HTMLElement;
  private stageValEl!: HTMLElement;
  private rpmNeedleEl!: SVGElement;
  private rpmTextEl!: HTMLElement;
  private heatFillEl!: HTMLElement;
  private soundBtnEl!: HTMLButtonElement;

  private boostBtnEl!: HTMLButtonElement;
  private boostSubEl!: HTMLElement;
  private boostBarEl!: HTMLElement;
  private nosBtnEl!: HTMLButtonElement;
  private nosSubEl!: HTMLElement;
  private gasBtnEl!: HTMLButtonElement;
  private gasSubEl!: HTMLElement;
  private gasLockEl!: HTMLElement;

  private modeButtons = new Map<GameMode, HTMLButtonElement>();
  private modeBestEls = new Map<GameMode, HTMLElement>();
  private carButtons = new Map<CarId, HTMLButtonElement>();
  private arenaButtons = new Map<ArenaId, HTMLButtonElement>();

  private resultTitleEl!: HTMLElement;
  private resultReasonEl!: HTMLElement;
  private resultBadgeEl!: HTMLElement;
  private resultDistEl!: HTMLElement;
  private resultTimeEl!: HTMLElement;
  private resultMaxSpeedEl!: HTMLElement;
  private resultBestEl!: HTMLElement;

  constructor(root: HTMLElement, input: InputArbitrator, callbacks: HudCallbacks) {
    this.root = root;
    this.input = input;
    this.callbacks = callbacks;
    this.buildDom();
    this.bindEvents();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <div class="top-bar hidden" id="top-bar">
        <div class="telemetry-group">
          <div class="stat-pill">
            <div class="stat-label">Speed</div>
            <div class="stat-value accent-cyan" id="hud-speed">0 km/h</div>
          </div>
          <div class="stat-pill">
            <div class="stat-label">Jarak</div>
            <div class="stat-value" id="hud-distance">0.0 m</div>
          </div>
          <div class="stat-pill">
            <div class="stat-label" id="hud-timer-label">Waktu</div>
            <div class="stat-value accent-amber" id="hud-timer">60.0 s</div>
          </div>
          <div class="stat-pill hidden" id="hud-stage-pill">
            <div class="stat-label">Cut-Off Target</div>
            <div class="stat-value accent-red" id="hud-stage-val">S1 · 400m</div>
          </div>
        </div>

        <div style="display:flex; gap:8px; align-items:flex-start;">
          <div class="tachometer-card">
            <svg class="rpm-dial" viewBox="0 0 120 76" aria-label="Analog RPM">
              <defs>
                <linearGradient id="rpmArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#22c55e" />
                  <stop offset="65%" stop-color="#facc15" />
                  <stop offset="100%" stop-color="#ef4444" />
                </linearGradient>
              </defs>
              <path d="M 16 62 A 44 44 0 0 1 104 62" fill="none" stroke="rgba(71,85,105,0.65)" stroke-width="8" stroke-linecap="round" />
              <path d="M 16 62 A 44 44 0 0 1 104 62" fill="none" stroke="url(#rpmArcGrad)" stroke-width="5" stroke-linecap="round" />
              <g stroke="rgba(226,232,240,0.75)" stroke-width="1.6">
                <line x1="20" y1="60" x2="26" y2="58" />
                <line x1="25" y1="40" x2="31" y2="43" />
                <line x1="42" y1="24" x2="45" y2="30" />
                <line x1="60" y1="19" x2="60" y2="26" />
                <line x1="78" y1="24" x2="75" y2="30" />
                <line x1="95" y1="40" x2="89" y2="43" />
                <line x1="100" y1="60" x2="94" y2="58" />
              </g>
              <g id="rpm-needle" style="transform-origin: 60px 62px; transform: rotate(-90deg);">
                <line x1="60" y1="62" x2="60" y2="24" stroke="#f87171" stroke-width="3" stroke-linecap="round" />
              </g>
              <circle cx="60" cy="62" r="5.5" fill="#e2e8f0" stroke="#0f172a" stroke-width="2" />
            </svg>
            <div class="rpm-readout" id="hud-rpm-text">RPM</div>
            <div class="gauge-row heat-mini">
              <span class="gauge-name">HEAT</span>
              <div class="gauge-track"><div class="gauge-fill heat" id="hud-heat"></div></div>
            </div>
          </div>
          <button class="icon-btn" id="btn-sound" type="button">SFX ON</button>
          <button class="icon-btn" id="btn-pause" type="button">Pause</button>
          <button class="icon-btn" id="btn-menu-top" type="button">Menu</button>
        </div>
      </div>

      <div class="controls-layer hidden" id="controls-layer">
        <button class="ctrl-btn btn-boost" id="btn-boost" type="button">
          <span class="ctrl-gloss"></span>
          <span class="ctrl-icon">⚡</span>
          <span class="ctrl-title">BOOST</span>
          <span class="ctrl-sub" id="boost-sub">TAHAN 0.5s</span>
          <div class="boost-progress-bar" id="boost-bar"></div>
        </button>

        <button class="ctrl-btn btn-nos" id="btn-nos" type="button">
          <span class="ctrl-gloss"></span>
          <span class="ctrl-icon">🔥</span>
          <span class="ctrl-title">NOS</span>
          <span class="ctrl-sub" id="nos-sub">0/15 TAP</span>
        </button>

        <button class="ctrl-btn btn-gas" id="btn-gas" type="button">
          <span class="ctrl-gloss"></span>
          <span class="lock-badge hidden" id="gas-lock">🔒</span>
          <span class="ctrl-icon">»</span>
          <span class="ctrl-title">GAS</span>
          <span class="ctrl-sub" id="gas-sub">TAP! (0)</span>
        </button>
      </div>

      <div class="countdown-overlay hidden" id="countdown-overlay">
        <div class="countdown-num" id="countdown-num">3</div>
      </div>

      <div class="modal-overlay" id="menu-overlay">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h1 class="game-title">PUSH CAR</h1>
              <p class="subtitle">1D Drag Race MVP · <span id="daily-play-badge">Hari ini: 0 ronde</span></p>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button class="icon-btn" id="btn-player-name" type="button">👤 Racer</button>
              <button class="icon-btn" id="btn-sound-menu" type="button">SFX ON</button>
            </div>
          </div>

          <div class="mode-grid">
            ${(['TIME_RUSH_60', 'TARGET_TRACK', 'CUTOFF_ENDLESS'] as GameMode[])
              .map(
                (m) => `
              <button class="mode-card" data-mode="${m}" type="button">
                <span class="mode-name">${MODE_CONFIG[m].label}</span>
                <span class="mode-desc">${MODE_CONFIG[m].shortDesc}</span>
                <span class="mode-best" id="best-${m}">Best: --</span>
              </button>`
              )
              .join('')}
          </div>

          <div class="car-strip">
            ${CAR_CATALOG.map(
              (c) => `
              <button class="car-chip" data-car="${c.id}" type="button">
                <canvas class="car-preview" id="preview-${c.id}" width="112" height="52"></canvas>
                <span class="car-meta">
                  <span class="car-name">${c.name}</span>
                  <span class="car-tag">${c.tag}</span>
                </span>
              </button>`
            ).join('')}
          </div>

          <div class="car-strip">
            ${ARENA_CATALOG.map(
              (a) => `
              <button class="car-chip" data-arena="${a.id}" type="button">
                <canvas class="arena-preview" id="arena-preview-${a.id}" width="160" height="52"></canvas>
                <span class="car-meta">
                  <span class="car-name">${a.name}</span>
                  <span class="car-tag">${a.tag}</span>
                </span>
              </button>`
            ).join('')}
          </div>

          <div class="tips-line">
            Tap <strong>GAS</strong> (kanan) berkali-kali · Tahan <strong>BOOST</strong> (kiri) 0.5s untuk dorongan 50% (mengunci GAS) · <strong>NOS</strong> terbuka tiap 15 tap
          </div>

          <div class="btn-row" style="align-items:center;">
            <button class="secondary-btn" id="btn-reset-best" type="button" style="flex-shrink:0;">Reset Rekor</button>
            <button class="primary-btn" id="btn-start" type="button" style="flex:1;">MULAI BALAPAN</button>
          </div>
        </div>
      </div>

      <div class="modal-overlay hidden" id="result-overlay">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="game-title" id="result-title">FINISH!</h2>
              <p class="subtitle" id="result-reason"></p>
            </div>
            <span class="badge-new hidden" id="result-badge">NEW BEST!</span>
          </div>

          <div class="result-grid">
            <div class="stat-pill">
              <div class="stat-label">Jarak</div>
              <div class="stat-value" id="res-dist">0 m</div>
            </div>
            <div class="stat-pill">
              <div class="stat-label">Waktu</div>
              <div class="stat-value accent-amber" id="res-time">0 s</div>
            </div>
            <div class="stat-pill">
              <div class="stat-label">Top Speed</div>
              <div class="stat-value accent-cyan" id="res-speed">0 km/h</div>
            </div>
            <div class="stat-pill">
              <div class="stat-label">Best Mode</div>
              <div class="stat-value" id="res-best">--</div>
            </div>
          </div>

          <div class="btn-row">
            <button class="secondary-btn" id="btn-share" type="button">Share Hasil</button>
            <button class="secondary-btn" id="btn-result-menu" type="button">Menu</button>
            <button class="primary-btn" id="btn-replay" type="button">Main Lagi</button>
          </div>
        </div>
      </div>
      <div class="modal-overlay hidden" id="pause-overlay">
        <div class="modal-card" style="max-width:340px; text-align:center;">
          <h2 class="game-title" style="font-size:24px;">DIJEDA</h2>
          <p class="subtitle">Balapan sedang dihentikan sementara.</p>
          <div class="btn-row" style="justify-content:center;">
            <button class="secondary-btn" id="btn-pause-menu" type="button">Menu</button>
            <button class="primary-btn" id="btn-resume" type="button">Lanjut</button>
          </div>
        </div>
      </div>

      <div class="modal-overlay hidden" id="tutorial-overlay">
        <div class="modal-card" style="max-width:460px;">
          <h2 class="game-title" style="font-size:22px;">Cara Bermain</h2>
          <p class="subtitle" style="font-size:13px; color:#e2e8f0; line-height:1.5;">
            1. <strong>Tap GAS</strong> (kanan) berkali-kali untuk melaju.<br />
            2. <strong>Tahan BOOST</strong> (kiri) 0.5 detik setelah GAS ditekan minimal sekali (aktif maks 5s, lalu cooldown 5s; mengunci GAS saat ditahan).<br />
            3. <strong>NOS</strong> (tengah) terbuka tiap 15 tap GAS! Aktifkan saat Heat ≥ 70 atau Tap ≥ 45 untuk tembus <strong>500 km/jam</strong>.
          </p>
          <div class="btn-row" style="justify-content:flex-end;">
            <button class="primary-btn" id="btn-tutorial-ok" type="button">Mengerti!</button>
          </div>
        </div>
      </div>

      <div class="modal-overlay hidden" id="break-overlay">
        <div class="modal-card" style="max-width:440px; text-align:center;">
          <h2 class="game-title" style="font-size:24px;">Waktunya Istirahat!</h2>
          <p class="subtitle" id="break-reason" style="font-size:13px; color:#e2e8f0; line-height:1.45;">
            Kamu sudah bermain cukup banyak ronde hari ini. Istirahatkan mata, minum air putih, dan peregangan sebentar ya!
          </p>
          <div class="btn-row" style="justify-content:center;">
            <button class="secondary-btn" id="btn-break-menu" type="button">Kembali ke Menu</button>
            <button class="primary-btn" id="btn-break-continue" type="button" disabled>Tunggu 30s</button>
          </div>
        </div>
      </div>
    `;

    this.topBarEl = this.q('#top-bar');
    this.controlsEl = this.q('#controls-layer');
    this.countdownEl = this.q('#countdown-overlay');
    this.countdownNumEl = this.q('#countdown-num');
    this.menuOverlayEl = this.q('#menu-overlay');
    this.resultOverlayEl = this.q('#result-overlay');

    this.speedEl = this.q('#hud-speed');
    this.distanceEl = this.q('#hud-distance');
    this.timerLabelEl = this.q('#hud-timer-label');
    this.timerEl = this.q('#hud-timer');
    this.stagePillEl = this.q('#hud-stage-pill');
    this.stageValEl = this.q('#hud-stage-val');
    this.rpmNeedleEl = this.root.querySelector<SVGElement>('#rpm-needle') as SVGElement;
    this.rpmTextEl = this.q('#hud-rpm-text');
    this.heatFillEl = this.q('#hud-heat');
    this.soundBtnEl = this.q('#btn-sound');

    this.boostBtnEl = this.q('#btn-boost');
    this.boostSubEl = this.q('#boost-sub');
    this.boostBarEl = this.q('#boost-bar');
    this.nosBtnEl = this.q('#btn-nos');
    this.nosSubEl = this.q('#nos-sub');
    this.gasBtnEl = this.q('#btn-gas');
    this.gasSubEl = this.q('#gas-sub');
    this.gasLockEl = this.q('#gas-lock');

    this.resultTitleEl = this.q('#result-title');
    this.resultReasonEl = this.q('#result-reason');
    this.resultBadgeEl = this.q('#result-badge');
    this.resultDistEl = this.q('#res-dist');
    this.resultTimeEl = this.q('#res-time');
    this.resultMaxSpeedEl = this.q('#res-speed');
    this.resultBestEl = this.q('#res-best');

    (['TIME_RUSH_60', 'TARGET_TRACK', 'CUTOFF_ENDLESS'] as GameMode[]).forEach((m) => {
      const btn = this.root.querySelector<HTMLButtonElement>(`.mode-card[data-mode="${m}"]`);
      const bestEl = this.root.querySelector<HTMLElement>(`#best-${m}`);
      if (btn) this.modeButtons.set(m, btn);
      if (bestEl) this.modeBestEls.set(m, bestEl);
    });

    CAR_CATALOG.forEach((c) => {
      const btn = this.root.querySelector<HTMLButtonElement>(`.car-chip[data-car="${c.id}"]`);
      if (btn) this.carButtons.set(c.id, btn);
      const previewCanvas = this.root.querySelector<HTMLCanvasElement>(`#preview-${c.id}`);
      if (previewCanvas) {
        GameRenderer.renderCarPreview(previewCanvas, c.id);
      }
    });

    ARENA_CATALOG.forEach((a) => {
      const btn = this.root.querySelector<HTMLButtonElement>(`.car-chip[data-arena="${a.id}"]`);
      if (btn) this.arenaButtons.set(a.id, btn);
      const previewCanvas = this.root.querySelector<HTMLCanvasElement>(`#arena-preview-${a.id}`);
      if (previewCanvas) {
        GameRenderer.renderArenaPreview(previewCanvas, a.id);
      }
    });
  }

  private bindEvents(): void {
    // Mode selection
    this.modeButtons.forEach((btn, mode) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserGesture();
        this.callbacks.onSelectMode(mode);
      });
    });

    // Car selection
    this.carButtons.forEach((btn, carId) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserGesture();
        this.callbacks.onSelectCar(carId);
      });
    });

    // Arena selection
    this.arenaButtons.forEach((btn, arenaId) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserGesture();
        this.callbacks.onSelectArena(arenaId);
      });
    });

    this.q('#btn-start').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onStartRace();
    });
    this.q('#btn-replay').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onStartRace();
    });
    this.q('#btn-result-menu').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onReturnMenu();
    });
    const shareBtn = this.q<HTMLButtonElement>('#btn-share');
    shareBtn.addEventListener('click', async () => {
      this.callbacks.onUserGesture();
      shareBtn.textContent = 'Menyiapkan...';
      const status = await this.callbacks.onShareResult();
      shareBtn.textContent =
        status === 'downloaded' ? 'Tersimpan!' : status === 'shared' ? 'Terkirim!' : 'Share Hasil';
      setTimeout(() => {
        shareBtn.textContent = 'Share Hasil';
      }, 1800);
    });
    this.q('#btn-menu-top').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onReturnMenu();
    });
    this.q('#btn-pause').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onTogglePause();
    });
    this.q('#btn-resume').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onTogglePause();
    });
    this.q('#btn-pause-menu').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onReturnMenu();
    });
    this.q('#btn-tutorial-ok').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      this.callbacks.onDismissTutorial();
    });
    this.q('#btn-reset-best').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      if (window.confirm('Reset semua rekor terbaik?')) {
        this.callbacks.onResetBest();
      }
    });
    this.q('#btn-player-name').addEventListener('click', () => {
      this.callbacks.onUserGesture();
      const current = this.q('#btn-player-name').textContent?.replace(/^👤\s*/, '') ?? 'Racer';
      const next = window.prompt('Masukkan nama panggilan (maks 16 huruf):', current);
      if (next !== null && next.trim().length > 0) {
        this.callbacks.onChangePlayerName(next.trim().slice(0, 16));
      }
    });
    this.q('#btn-sound').addEventListener('click', () => {
      this.callbacks.onToggleSound();
    });
    this.q('#btn-sound-menu').addEventListener('click', () => {
      this.callbacks.onToggleSound();
    });

    // GAS button (multi-touch safe pointer events + capture)
    this.gasBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.callbacks.onUserGesture();
      this.gasBtnEl.setPointerCapture(e.pointerId);
      this.input.handleGasPointerDown(e.pointerId, performance.now() / 1000);
    });
    const releaseGas = (e: PointerEvent) => {
      this.input.handleGasPointerUp(e.pointerId);
    };
    this.gasBtnEl.addEventListener('pointerup', releaseGas);
    this.gasBtnEl.addEventListener('pointercancel', releaseGas);

    // BOOST button (requires at least 1 GAS tap, hold >= 0.5s, locks GAS, respects cooldown)
    this.boostBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.callbacks.onUserGesture();
      if (this.boostBtnEl.dataset.unlocked !== '1') return;
      this.boostBtnEl.setPointerCapture(e.pointerId);
      if (this.input.handleBoostPointerDown(e.pointerId)) {
        this.callbacks.onBoostPress();
      }
    });
    const releaseBoost = (e: PointerEvent) => {
      this.input.handleBoostPointerUp(e.pointerId);
    };
    this.boostBtnEl.addEventListener('pointerup', releaseBoost);
    this.boostBtnEl.addEventListener('pointercancel', releaseBoost);

    // NOS button
    this.nosBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.callbacks.onUserGesture();
      this.input.handleNosTrigger();
    });
  }

  public update(state: GameState, saveData: SaveData): void {
    const soundLabel = saveData.soundEnabled ? 'SFX ON' : 'SFX OFF';
    this.soundBtnEl.textContent = soundLabel;
    this.q('#btn-sound-menu').textContent = soundLabel;

    // Phase visibility
    const inRace = state.phase === 'RACING' || state.phase === 'COUNTDOWN';
    this.topBarEl.classList.toggle('hidden', !inRace);
    this.controlsEl.classList.toggle('hidden', !inRace);
    this.countdownEl.classList.toggle('hidden', state.phase !== 'COUNTDOWN');
    this.menuOverlayEl.classList.toggle('hidden', state.phase !== 'MENU');
    this.resultOverlayEl.classList.toggle('hidden', state.phase !== 'FINISHED');

    const dailyBadge = this.root.querySelector<HTMLElement>('#daily-play-badge');
    if (dailyBadge) {
      dailyBadge.textContent = `Hari ini: ${saveData.dailyRacesCount} ronde`;
    }
    const nameBtn = this.root.querySelector<HTMLElement>('#btn-player-name');
    if (nameBtn) {
      nameBtn.textContent = `👤 ${saveData.playerName}`;
    }

    if (state.phase === 'MENU') {
      this.modeButtons.forEach((btn, mode) => {
        btn.classList.toggle('selected', mode === state.mode);
      });
      this.modeBestEls.forEach((el, mode) => {
        el.textContent = formatBestForMenu(saveData, mode);
      });
      this.carButtons.forEach((btn, carId) => {
        btn.classList.toggle('selected', carId === state.carId);
      });
      this.arenaButtons.forEach((btn, arenaId) => {
        btn.classList.toggle('selected', arenaId === state.arenaId);
      });
      return;
    }

    if (state.phase === 'COUNTDOWN') {
      const n = Math.ceil(state.countdownSec);
      this.countdownNumEl.textContent = n > 0 ? String(n) : 'GO!';
    }

    // Telemetry
    const kmh = state.speedMs * 3.6;
    this.speedEl.textContent = `${kmh.toFixed(0)} km/h`;
    this.speedEl.classList.toggle('hyper-glow', state.isHyperActive);
    this.distanceEl.textContent = `${state.distanceM.toFixed(1)} m`;

    if (state.mode === 'TIME_RUSH_60') {
      this.timerLabelEl.textContent = 'Sisa Waktu';
      this.timerEl.textContent = `${state.remainingSec.toFixed(1)} s`;
      this.stagePillEl.classList.add('hidden');
    } else if (state.mode === 'TARGET_TRACK') {
      this.timerLabelEl.textContent = 'Waktu';
      this.timerEl.textContent = `${state.elapsedSec.toFixed(2)} s`;
      this.stagePillEl.classList.add('hidden');
    } else {
      this.timerLabelEl.textContent = 'Sisa Waktu';
      this.timerEl.textContent = `${state.remainingSec.toFixed(1)} s`;
      this.stagePillEl.classList.remove('hidden');
      this.stageValEl.textContent = `S${state.cutoffStage} · ${state.cutoffTargetDistanceM}m`;
    }

    // Analog RPM needle (-90 deg = idle, +90 deg = redline)
    const needleDeg = -90 + Math.max(0, Math.min(1, state.rpmNorm)) * 180;
    this.rpmNeedleEl.style.transform = `rotate(${needleDeg.toFixed(1)}deg)`;
    const rpmK = (1 + state.rpmNorm * 8.5).toFixed(1);
    this.rpmTextEl.textContent = `${rpmK}k RPM`;
    this.heatFillEl.style.width = `${Math.round(state.heat)}%`;

    // BOOST visual state, start-lock & cooldown
    const holdProg = this.input.boostHoldProgress;
    const unlockedByGas = state.tapCount >= 1;
    const onCooldown = state.boostCooldownSec > 0;
    this.boostBtnEl.dataset.unlocked = unlockedByGas ? '1' : '0';
    this.boostBtnEl.classList.toggle('holding', state.isBoostHolding && !state.isBoostActive);
    this.boostBtnEl.classList.toggle('active', state.isBoostActive);
    this.boostBtnEl.classList.toggle('cooldown', (!unlockedByGas || onCooldown) && !state.isBoostHolding);
    this.boostBarEl.style.width = `${Math.round(holdProg * 100)}%`;
    const activeRem = Math.max(
      0,
      CONTROL_CONFIG.boostMaxDurationSec -
        Math.max(0, state.boostHoldSec - CONTROL_CONFIG.boostHoldThresholdSec)
    );
    this.boostSubEl.textContent = !unlockedByGas
      ? 'TAP GAS DULU'
      : onCooldown
        ? `CD ${state.boostCooldownSec.toFixed(1)}s`
        : state.isBoostActive
          ? `ACTIVE ${activeRem.toFixed(1)}s`
          : state.isBoostHolding
            ? `${Math.round(holdProg * 100)}%`
            : 'TAHAN 0.5s';

    // GAS visual state & lock indicator
    const locked = state.inputLockedByBoost;
    this.gasBtnEl.classList.toggle('locked', locked);
    this.gasBtnEl.classList.toggle('pressed', this.input.isGasButtonDown);
    this.gasLockEl.classList.toggle('hidden', !locked);
    this.gasSubEl.textContent = locked ? 'TERKUNCI' : `TAP! (${state.tapCount})`;

    // NOS visual state
    const tapsIntoCharge = state.tapCount % CONTROL_CONFIG.nosTapsPerCharge;
    const isReady = state.nosCharges > 0 && !state.isNosActive;
    this.nosBtnEl.classList.toggle('ready', isReady);
    this.nosBtnEl.classList.toggle('firing', state.isNosActive);
    if (state.isNosActive) {
      this.nosSubEl.textContent = `ACTIVE ${state.nosTimerSec.toFixed(1)}s`;
    } else if (state.nosCharges > 0) {
      this.nosSubEl.textContent = `READY x${state.nosCharges}`;
    } else {
      this.nosSubEl.textContent = `${tapsIntoCharge}/${CONTROL_CONFIG.nosTapsPerCharge} TAP`;
    }

    // Result screen
    if (state.phase === 'FINISHED' && state.result) {
      const r = state.result;
      this.resultTitleEl.textContent = r.success ? 'FINISH!' : 'CUT-OFF GAGAL';
      this.resultReasonEl.textContent = r.reason;
      this.resultBadgeEl.classList.toggle('hidden', !r.isNewBest);
      this.resultDistEl.textContent = `${r.distanceM.toFixed(1)} m`;
      this.resultTimeEl.textContent = `${r.elapsedSec.toFixed(2)} s`;
      this.resultMaxSpeedEl.textContent = `${(r.maxSpeedMs * 3.6).toFixed(0)} km/h`;
      this.resultBestEl.textContent = r.bestLabel;
    }
  }

  public setPaused(paused: boolean): void {
    const el = this.root.querySelector<HTMLElement>('#pause-overlay');
    if (el) el.classList.toggle('hidden', !paused);
  }

  public setTutorialVisible(visible: boolean): void {
    const el = this.root.querySelector<HTMLElement>('#tutorial-overlay');
    if (el) el.classList.toggle('hidden', !visible);
  }

  public showBreakReminder(racesPlayed: number, cooldownSec: number, onDismiss: () => void): void {
    const overlay = this.root.querySelector<HTMLElement>('#break-overlay');
    const reasonEl = this.root.querySelector<HTMLElement>('#break-reason');
    const continueBtn = this.root.querySelector<HTMLButtonElement>('#btn-break-continue');
    const menuBtn = this.root.querySelector<HTMLButtonElement>('#btn-break-menu');
    if (!overlay || !reasonEl || !continueBtn || !menuBtn) {
      onDismiss();
      return;
    }

    reasonEl.textContent = `Kamu sudah bermain ${racesPlayed} ronde hari ini. Yuk istirahatkan mata, minum air putih, dan peregangan sebentar!`;
    overlay.classList.remove('hidden');

    let remaining = cooldownSec;
    continueBtn.disabled = true;
    continueBtn.textContent = `Istirahat ${remaining}s`;

    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        continueBtn.disabled = false;
        continueBtn.textContent = 'Lanjut Main';
      } else {
        continueBtn.textContent = `Istirahat ${remaining}s`;
      }
    }, 1000);

    const cleanup = () => {
      window.clearInterval(timer);
      overlay.classList.add('hidden');
      continueBtn.onclick = null;
      menuBtn.onclick = null;
    };

    continueBtn.onclick = () => {
      cleanup();
      onDismiss();
    };
    menuBtn.onclick = () => {
      cleanup();
      this.callbacks.onReturnMenu();
    };
  }

  private q<T extends HTMLElement>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`Missing HUD element: ${selector}`);
    return el;
  }
}
