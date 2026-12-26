import type { ArenaId, CarId, GameState } from '../core/types';

function carScaleFrom(w: number, h: number): number {
  return Math.min(1.18, Math.max(0.75, Math.min(w / 820, h / 460)));
}

export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 450;
  private dpr = 1;
  private timeSec = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width || window.innerWidth);
    this.height = Math.max(200, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public render(state: GameState, ghostDistanceM: number | null = null): void {
    this.timeSec += 1 / 60;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();

    // Camera shake + subtle FOV zoom during NOS / high speed
    const shakeMag = state.cameraShake * 7;
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;
    const zoom = 1 + state.fovZoom * 0.045;

    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);

    const horizonY = h * 0.56;
    const roadTopY = horizonY;
    const roadHeight = h - horizonY;

    this.drawSky(ctx, w, horizonY, state);
    this.drawParallaxMountains(ctx, w, horizonY, state.distanceM, state.arenaId);
    this.drawParallaxCity(ctx, w, horizonY, state.distanceM, state.arenaId);
    this.drawRoad(ctx, w, roadTopY, roadHeight, state);
    if (ghostDistanceM !== null && state.phase === 'RACING') {
      this.drawGhostCar(ctx, w, roadTopY + roadHeight * 0.42, carScaleFrom(w, h), state, ghostDistanceM);
    }
    this.drawSpeedLines(ctx, w, h, state);

    // Car position (stays slightly left of center for strong forward sightline)
    const carX = w * 0.34;
    const carY = roadTopY + roadHeight * 0.42;
    const carScale = carScaleFrom(w, h);

    this.drawExhaustFlame(ctx, carX, carY, carScale, state);
    this.drawGasSmoke(ctx, carX, carY, carScale, state);
    this.drawCar(ctx, carX, carY, carScale, state);

    // Stage passed flash overlay (Cut-Off Survival)
    if (state.cutoffFlashSec > 0) {
      const alpha = Math.min(0.42, state.cutoffFlashSec * 0.38);
      ctx.fillStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // NOS vignette glow
    if (state.isNosActive) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.65);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  public static renderCarPreview(canvas: HTMLCanvasElement, carId: CarId): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle track floor line
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(6, h - 10, w - 12, 2);

    const previewState: GameState = {
      mode: 'TIME_RUSH_60',
      carId,
      arenaId: 'city_sunset',
      phase: 'MENU',
      countdownSec: 0,
      speedMs: 0,
      maxSpeedMs: 0,
      distanceM: 0,
      accelMs2: 0,
      wheelAngleRad: 0.4,
      rpmNorm: 0,
      heat: 0,
      elapsedSec: 0,
      remainingSec: 60,
      gasImpulse: 0,
      tapCount: 0,
      nextNosTapAt: 15,
      nosCharges: 0,
      nosTimerSec: 0,
      isNosActive: false,
      isHyperActive: false,
      isBoostHolding: false,
      boostHoldSec: 0,
      boostCooldownSec: 0,
      isBoostActive: false,
      inputLockedByBoost: false,
      cutoffStage: 1,
      cutoffTargetDistanceM: 400,
      cutoffDeadlineSec: 20,
      cutoffFlashSec: 0,
      cameraShake: 0,
      fovZoom: 0,
      flameIntensity: 0,
      gasFlashSec: 0,
      result: null
    };

    const tempRenderer = Object.create(GameRenderer.prototype) as GameRenderer;
    tempRenderer.drawCar.call(tempRenderer, ctx, w * 0.5, h - 18, 0.46, previewState);
  }

  public static renderArenaPreview(canvas: HTMLCanvasElement, arenaId: ArenaId): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const horizonY = h * 0.6;
    const previewState: GameState = {
      mode: 'TIME_RUSH_60',
      carId: 'f1_red',
      arenaId,
      phase: 'MENU',
      countdownSec: 0,
      speedMs: 0,
      maxSpeedMs: 0,
      distanceM: 120,
      accelMs2: 0,
      wheelAngleRad: 0,
      rpmNorm: 0,
      heat: 0,
      elapsedSec: 0,
      remainingSec: 60,
      gasImpulse: 0,
      tapCount: 0,
      nextNosTapAt: 15,
      nosCharges: 0,
      nosTimerSec: 0,
      isNosActive: false,
      isHyperActive: false,
      isBoostHolding: false,
      boostHoldSec: 0,
      boostCooldownSec: 0,
      isBoostActive: false,
      inputLockedByBoost: false,
      cutoffStage: 1,
      cutoffTargetDistanceM: 400,
      cutoffDeadlineSec: 20,
      cutoffFlashSec: 0,
      cameraShake: 0,
      fovZoom: 0,
      flameIntensity: 0,
      gasFlashSec: 0,
      result: null
    };

    const temp = Object.create(GameRenderer.prototype) as GameRenderer;
    temp.drawSky.call(temp, ctx, w, horizonY, previewState);
    temp.drawParallaxMountains.call(temp, ctx, w, horizonY, 24, arenaId);
    temp.drawParallaxCity.call(temp, ctx, w, horizonY, 24, arenaId);
    ctx.fillStyle = arenaId === 'desert_canyon' ? '#78350f' : arenaId === 'neon_night' ? '#09090b' : '#1f2937';
    ctx.fillRect(0, horizonY, w, h - horizonY);
    ctx.fillStyle = arenaId === 'neon_night' ? '#22d3ee' : arenaId === 'desert_canyon' ? '#fde68a' : '#e2e8f0';
    for (let x = 6; x < w; x += 28) {
      ctx.fillRect(x, horizonY + (h - horizonY) * 0.5, 14, 2);
    }
  }

  private drawSky(ctx: CanvasRenderingContext2D, w: number, horizonY: number, state: GameState): void {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
    if (state.isNosActive) {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.6, '#0c4a6e');
      grad.addColorStop(1, '#38bdf8');
    } else if (state.arenaId === 'desert_canyon') {
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.55, '#38bdf8');
      grad.addColorStop(1, '#fde68a');
    } else if (state.arenaId === 'neon_night') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.55, '#1e1b4b');
      grad.addColorStop(1, '#701a75');
    } else {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#1e293b');
      grad.addColorStop(1, '#f97316');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Distant sun/moon glow
    const sunX = w * 0.74;
    const sunY = horizonY * 0.68;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    if (state.arenaId === 'neon_night') {
      sunGrad.addColorStop(0, 'rgba(240,171,252,0.9)');
      sunGrad.addColorStop(0.35, 'rgba(192,38,211,0.32)');
    } else if (state.arenaId === 'desert_canyon') {
      sunGrad.addColorStop(0, 'rgba(254,249,195,0.95)');
      sunGrad.addColorStop(0.35, 'rgba(251,191,36,0.32)');
    } else {
      sunGrad.addColorStop(0, state.isNosActive ? 'rgba(186,230,253,0.9)' : 'rgba(254,215,170,0.85)');
      sunGrad.addColorStop(0.35, state.isNosActive ? 'rgba(56,189,248,0.28)' : 'rgba(249,115,22,0.28)');
    }
    sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  }

  private drawParallaxMountains(
    ctx: CanvasRenderingContext2D,
    w: number,
    horizonY: number,
    distanceM: number,
    arenaId: ArenaId
  ): void {
    const span = 260;
    const offset = (distanceM * 1.4) % span;
    ctx.fillStyle =
      arenaId === 'desert_canyon' ? '#9a3412' : arenaId === 'neon_night' ? '#312e81' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = -span; x <= w + span; x += span) {
      const px = x - offset;
      if (arenaId === 'desert_canyon') {
        // Flat-top mesa cliffs
        ctx.lineTo(px + span * 0.14, horizonY - 58);
        ctx.lineTo(px + span * 0.42, horizonY - 58);
        ctx.lineTo(px + span * 0.56, horizonY - 18);
        ctx.lineTo(px + span * 0.68, horizonY - 40);
        ctx.lineTo(px + span * 0.9, horizonY - 40);
        ctx.lineTo(px + span, horizonY);
      } else {
        ctx.lineTo(px + span * 0.2, horizonY - 58);
        ctx.lineTo(px + span * 0.5, horizonY - 92);
        ctx.lineTo(px + span * 0.8, horizonY - 42);
        ctx.lineTo(px + span, horizonY);
      }
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
  }

  private drawParallaxCity(
    ctx: CanvasRenderingContext2D,
    w: number,
    horizonY: number,
    distanceM: number,
    arenaId: ArenaId
  ): void {
    const blockW = 64;
    const patternLen = blockW * 8;
    const offset = (distanceM * 5.2) % patternLen;
    const heights = [36, 54, 28, 72, 46, 62, 32, 48];

    if (arenaId === 'desert_canyon') {
      // Low desert dunes / rocks
      ctx.fillStyle = '#c2410c';
      for (let x = -patternLen; x <= w + patternLen; x += blockW) {
        const idx = Math.abs(Math.round(x / blockW)) % heights.length;
        const bh = Math.round(heights[idx] * 0.35);
        const bx = x - offset;
        ctx.beginPath();
        ctx.arc(bx + blockW * 0.5, horizonY + 2, bh + 18, Math.PI, 0);
        ctx.fill();
      }
      return;
    }

    ctx.fillStyle = arenaId === 'neon_night' ? '#09090b' : '#0f172a';
    for (let x = -patternLen; x <= w + patternLen; x += blockW) {
      const idx = Math.abs(Math.round(x / blockW)) % heights.length;
      const bh = heights[idx];
      const bx = x - offset;
      ctx.fillRect(bx, horizonY - bh, blockW - 6, bh + 1);
      if (arenaId === 'neon_night') {
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(34,211,238,0.65)' : 'rgba(232,121,249,0.65)';
        ctx.fillRect(bx + 6, horizonY - bh + 6, blockW - 18, 3);
        ctx.fillStyle = '#09090b';
      }
    }
  }

  private drawRoad(
    ctx: CanvasRenderingContext2D,
    w: number,
    topY: number,
    roadH: number,
    state: GameState
  ): void {
    // Curb / shoulder
    ctx.fillStyle =
      state.arenaId === 'desert_canyon'
        ? '#b45309'
        : state.arenaId === 'neon_night'
          ? '#0891b2'
          : '#334155';
    ctx.fillRect(0, topY, w, 8);

    // Asphalt gradient
    const roadGrad = ctx.createLinearGradient(0, topY, 0, topY + roadH);
    if (state.arenaId === 'desert_canyon') {
      roadGrad.addColorStop(0, '#57534e');
      roadGrad.addColorStop(1, '#292524');
    } else if (state.arenaId === 'neon_night') {
      roadGrad.addColorStop(0, '#0f172a');
      roadGrad.addColorStop(1, '#020617');
    } else {
      roadGrad.addColorStop(0, '#1f2937');
      roadGrad.addColorStop(1, '#0b1120');
    }
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, topY + 6, w, roadH - 6);

    // Looping dashed center lane stripes
    const stripePeriod = 110;
    const pixelsPerMeter = 16;
    const offset = (state.distanceM * pixelsPerMeter) % stripePeriod;
    const stripeY = topY + roadH * 0.56;

    ctx.fillStyle =
      state.arenaId === 'neon_night'
        ? '#22d3ee'
        : state.arenaId === 'desert_canyon'
          ? '#fde68a'
          : '#e2e8f0';
    for (let x = -stripePeriod; x <= w + stripePeriod; x += stripePeriod) {
      ctx.fillRect(x - offset, stripeY, 54, 5);
    }

    // Distance marker posts every 50m
    const postSpacingM = 50;
    const firstPostM = Math.floor(state.distanceM / postSpacingM) * postSpacingM;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let m = firstPostM; m <= firstPostM + 200; m += postSpacingM) {
      if (m < 0) continue;
      const screenX = w * 0.34 + (m - state.distanceM) * pixelsPerMeter;
      if (screenX < -40 || screenX > w + 40) continue;
      ctx.fillStyle = '#64748b';
      ctx.fillRect(screenX - 2, topY - 26, 4, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(screenX - 20, topY - 40, 40, 16);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${m}m`, screenX, topY - 28);
    }

    // Start line (0m), Finish line (1000m on TARGET_TRACK), and Cut-Off checkpoint line
    const drawCheckeredLine = (meter: number, label: string, accentColor: string) => {
      const sx = w * 0.34 + (meter - state.distanceM) * pixelsPerMeter;
      if (sx < -60 || sx > w + 60) return;
      const sq = 10;
      const rows = Math.ceil(roadH / sq);
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = r % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(sx - 8, topY + 6 + r * sq, sq, sq);
        ctx.fillStyle = r % 2 === 0 ? '#0f172a' : '#f8fafc';
        ctx.fillRect(sx + 2, topY + 6 + r * sq, sq, sq);
      }
      ctx.fillStyle = accentColor;
      ctx.fillRect(sx - 34, topY - 46, 68, 18);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx, topY - 33);
    };

    drawCheckeredLine(0, 'START', '#4ade80');
    if (state.mode === 'TARGET_TRACK') {
      drawCheckeredLine(1000, 'FINISH', '#facc15');
    } else if (state.mode === 'CUTOFF_ENDLESS') {
      drawCheckeredLine(state.cutoffTargetDistanceM, `CP S${state.cutoffStage}`, '#fb923c');
    }

    // Subtle ground line under car
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, topY + roadH * 0.16, w, 2);
  }

  private drawGhostCar(
    ctx: CanvasRenderingContext2D,
    w: number,
    carY: number,
    scale: number,
    state: GameState,
    ghostDistanceM: number
  ): void {
    const pixelsPerMeter = 16;
    const gx = w * 0.34 + (ghostDistanceM - state.distanceM) * pixelsPerMeter;
    if (gx < -160 || gx > w + 160) return;

    ctx.save();
    ctx.globalAlpha = 0.34;
    this.drawCar(ctx, gx, carY - 10, scale * 0.96, state);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GHOST', gx, carY - 78 * scale);
    ctx.restore();
  }

  private drawSpeedLines(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    state: GameState
  ): void {
    const intensity = Math.max(
      state.isNosActive ? 1 : 0,
      state.isBoostActive ? 0.5 : 0,
      Math.max(0, (state.speedMs - 22) / 30) * 0.65
    );
    if (intensity <= 0.05) return;

    const count = Math.round(14 * intensity);
    ctx.strokeStyle = state.isNosActive
      ? `rgba(125, 211, 252, ${(0.45 * intensity).toFixed(2)})`
      : `rgba(248, 250, 252, ${(0.28 * intensity).toFixed(2)})`;
    ctx.lineWidth = state.isNosActive ? 2.5 : 1.5;

    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = (i * 97 + Math.floor(this.timeSec * 30) * 13) % 1000;
      const y = (seed / 1000) * h;
      const len = 60 + (i % 5) * 35;
      const x = ((w - ((this.timeSec * 1400 + i * 211) % (w + len * 2))) + len);
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y);
    }
    ctx.stroke();
  }

  private drawGasSmoke(
    ctx: CanvasRenderingContext2D,
    carX: number,
    carY: number,
    scale: number,
    state: GameState
  ): void {
    // Runners and aircraft don't emit ground tire smoke
    if (
      state.carId === 'runner_memei' ||
      state.carId === 'runner_gya' ||
      state.carId === 'fighter_jet' ||
      state.carId === 'helicopter'
    ) {
      return;
    }
    if (state.gasFlashSec <= 0.01 && state.speedMs < 2) return;
    const strength = state.gasFlashSec > 0 ? Math.min(1, state.gasFlashSec * 7) : 0;
    if (strength <= 0.05) return;

    ctx.save();
    ctx.translate(carX, carY);
    ctx.scale(scale, scale);

    if (state.carId === 'muscle_orange') {
      // V8 Muscle: thick dark burnt-rubber smoke puffs
      for (let i = 0; i < 4; i++) {
        const puffX = -82 - i * 18 - (1 - strength) * 32;
        const puffY = 4 - i * 5 - Math.sin(this.timeSec * 28 + i) * 3;
        const r = (9 + i * 5) * strength;
        ctx.fillStyle = `rgba(71, 85, 105, ${(0.62 * strength).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(puffX, puffY, Math.max(1, r), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.carId === 'cyber_cyan') {
      // Neon Cyber: sharp electric-teal plasma pips
      ctx.fillStyle = `rgba(34, 211, 238, ${(0.85 * strength).toFixed(2)})`;
      for (let i = 0; i < 4; i++) {
        const px = -86 - i * 16 - (1 - strength) * 24;
        const py = -4 + Math.sin(this.timeSec * 40 + i * 2) * 8;
        ctx.fillRect(px, py, 8 * strength, 3);
      }
    } else {
      // Apex F1: crisp white tire-smoke puffs behind the rear wheel
      for (let i = 0; i < 3; i++) {
        const puffX = -82 - i * 16 - (1 - strength) * 28;
        const puffY = 4 - i * 4 - Math.sin(this.timeSec * 30 + i) * 3;
        const r = (7 + i * 4) * strength;
        ctx.fillStyle = `rgba(241, 245, 249, ${(0.55 * strength).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(puffX, puffY, Math.max(1, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawExhaustFlame(
    ctx: CanvasRenderingContext2D,
    carX: number,
    carY: number,
    scale: number,
    state: GameState
  ): void {
    if (state.flameIntensity <= 0.04 && state.gasFlashSec <= 0.01) return;

    ctx.save();
    ctx.translate(carX, carY);
    ctx.scale(scale, scale);

    let baseX = -88;
    let baseY = -14;
    if (state.carId === 'fighter_jet') {
      const hoverY = -30 + Math.sin(this.timeSec * 7) * 3;
      baseX = -78;
      baseY = -26 + hoverY;
    } else if (state.carId === 'helicopter') {
      const hoverY = -28 + Math.sin(this.timeSec * 6) * 4;
      baseX = -32;
      baseY = -30 + hoverY;
    }
    const flicker = 0.82 + Math.random() * 0.36;

    if (state.isNosActive) {
      if (state.carId === 'muscle_orange') {
        // === V8 MUSCLE NOS: Purple-Magenta & Gold Inferno Burst ===
        const len = (118 + state.flameIntensity * 95) * flicker;
        for (let i = 0; i < 3; i++) {
          const phase = (this.timeSec * 6.5 + i * 0.33) % 1;
          const rx = baseX - 20 - phase * 115;
          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.8 * (1 - phase)).toFixed(2)})`;
          ctx.lineWidth = 4 * (1 - phase) + 1;
          ctx.beginPath();
          ctx.ellipse(rx, baseY, 8 + phase * 10, 12 + phase * 24, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        const grad = ctx.createLinearGradient(baseX, baseY, baseX - len, baseY);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
        grad.addColorStop(0.4, 'rgba(249, 115, 22, 0.95)');
        grad.addColorStop(0.8, 'rgba(192, 38, 211, 0.85)');
        grad.addColorStop(1, 'rgba(147, 51, 234, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 18);
        ctx.lineTo(baseX - len * 0.6, baseY - 10);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX - len * 0.6, baseY + 10);
        ctx.lineTo(baseX, baseY + 18);
        ctx.closePath();
        ctx.fill();
      } else if (state.carId === 'cyber_cyan') {
        // === NEON CYBER NOS: Violet & Cyan Warp Beam + Diamond Rings ===
        const len = (130 + state.flameIntensity * 100) * flicker;
        for (let i = 0; i < 4; i++) {
          const phase = (this.timeSec * 8 + i * 0.25) % 1;
          const dx = baseX - 18 - phase * 130;
          const s = 10 + phase * 24;
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(192, 132, 252, ${(0.85 * (1 - phase)).toFixed(2)})`
              : `rgba(34, 211, 238, ${(0.85 * (1 - phase)).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(dx + s * 0.4, baseY);
          ctx.lineTo(dx, baseY - s);
          ctx.lineTo(dx - s * 0.4, baseY);
          ctx.lineTo(dx, baseY + s);
          ctx.closePath();
          ctx.stroke();
        }
        const grad = ctx.createLinearGradient(baseX, baseY, baseX - len, baseY);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.35, 'rgba(34, 211, 238, 0.95)');
        grad.addColorStop(0.75, 'rgba(168, 85, 247, 0.85)');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 12);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX, baseY + 12);
        ctx.closePath();
        ctx.fill();
      } else {
        // === APEX F1 NOS: Cyan-blue afterburner plasma cone + Mach shock diamonds ===
        const len = (115 + state.flameIntensity * 90) * flicker;
        for (let i = 0; i < 3; i++) {
          const phase = (this.timeSec * 7 + i * 0.33) % 1;
          const rx = baseX - 18 - phase * 110;
          const radY = 10 + phase * 22;
          ctx.strokeStyle = `rgba(125, 211, 252, ${(0.75 * (1 - phase)).toFixed(2)})`;
          ctx.lineWidth = 3 * (1 - phase) + 1;
          ctx.beginPath();
          ctx.ellipse(rx, baseY, 6 + phase * 8, radY, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        const outerGrad = ctx.createLinearGradient(baseX, baseY, baseX - len, baseY);
        outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.96)');
        outerGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.85)');
        outerGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 14);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX, baseY + 14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(240, 249, 255, 0.96)';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 6);
        ctx.lineTo(baseX - len * 0.62, baseY);
        ctx.lineTo(baseX, baseY + 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for (let i = 0; i < 3; i++) {
          const dx = baseX - 24 - i * 28;
          ctx.beginPath();
          ctx.moveTo(dx + 8, baseY);
          ctx.lineTo(dx, baseY - 5 + i);
          ctx.lineTo(dx - 8, baseY);
          ctx.lineTo(dx, baseY + 5 - i);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (state.isBoostActive) {
      if (state.carId === 'muscle_orange') {
        // === V8 MUSCLE BOOST: Roaring crimson-orange twin header flames ===
        const len = (68 + state.flameIntensity * 38) * flicker;
        for (const offsetY of [-7, 5]) {
          const grad = ctx.createLinearGradient(baseX, baseY + offsetY, baseX - len, baseY + offsetY);
          grad.addColorStop(0, 'rgba(254, 215, 170, 0.96)');
          grad.addColorStop(0.5, 'rgba(234, 88, 12, 0.92)');
          grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY + offsetY - 7);
          ctx.lineTo(baseX - len, baseY + offsetY);
          ctx.lineTo(baseX, baseY + offsetY + 7);
          ctx.closePath();
          ctx.fill();
        }
      } else if (state.carId === 'cyber_cyan') {
        // === NEON CYBER BOOST: Twin emerald-cyan laser jet beams ===
        const len = (72 + state.flameIntensity * 40) * flicker;
        for (const offsetY of [-5, 4]) {
          const grad = ctx.createLinearGradient(baseX, baseY + offsetY, baseX - len, baseY + offsetY);
          grad.addColorStop(0, 'rgba(236, 254, 255, 0.98)');
          grad.addColorStop(0.45, 'rgba(16, 185, 129, 0.92)');
          grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(baseX - len, baseY + offsetY - 2.5, len, 5);
        }
      } else if (state.carId === 'police_car') {
        // === POLICE BOOST: Alternating red-blue strobe turbo jet ===
        const len = (72 + state.flameIntensity * 38) * flicker;
        const blink = Math.floor(this.timeSec * 12) % 2 === 0;
        for (const [offsetY, col] of [
          [-6, blink ? '#ef4444' : '#3b82f6'],
          [5, blink ? '#3b82f6' : '#ef4444']
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY + offsetY - 5);
          ctx.lineTo(baseX - len, baseY + offsetY);
          ctx.lineTo(baseX, baseY + offsetY + 5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (state.carId === 'ambulance') {
        // === AMBULANCE BOOST: Red-white emergency pulse + cross pips ===
        const len = (66 + state.flameIntensity * 34) * flicker;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 8);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX, baseY + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        for (let i = 0; i < 3; i++) {
          const px = baseX - 24 - ((this.timeSec * 240 + i * 32) % 88);
          ctx.fillRect(px - 2, baseY - 6, 4, 12);
          ctx.fillRect(px - 6, baseY - 2, 12, 4);
        }
      } else if (state.carId === 'fire_truck') {
        // === FIRE TRUCK BOOST: High-pressure water-steam & amber flare ===
        const len = (82 + state.flameIntensity * 40) * flicker;
        const grad = ctx.createLinearGradient(baseX, baseY, baseX - len, baseY);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        grad.addColorStop(0.35, 'rgba(186, 230, 253, 0.9)');
        grad.addColorStop(1, 'rgba(241, 245, 249, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 12);
        ctx.lineTo(baseX - len, baseY - 4);
        ctx.lineTo(baseX - len, baseY + 4);
        ctx.lineTo(baseX, baseY + 12);
        ctx.closePath();
        ctx.fill();
      } else if (state.carId === 'helicopter') {
        // === HELICOPTER BOOST: Green-gold spiraling rotor wash rings ===
        for (let i = 0; i < 3; i++) {
          const phase = (this.timeSec * 6 + i * 0.33) % 1;
          const rx = baseX - 10 - phase * 76;
          ctx.strokeStyle = i % 2 === 0 ? `rgba(74,222,128,${(1 - phase).toFixed(2)})` : `rgba(250,204,21,${(1 - phase).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(rx, baseY, 6 + phase * 6, 12 + phase * 16, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (state.carId === 'fighter_jet') {
        // === FIGHTER JET BOOST: Supersonic Mach gold-blue afterburner ===
        const len = (96 + state.flameIntensity * 46) * flicker;
        const grad = ctx.createLinearGradient(baseX, baseY, baseX - len, baseY);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.35, 'rgba(250, 204, 21, 0.95)');
        grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.85)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 11);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX, baseY + 11);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          const rx = baseX - 24 - i * 28;
          ctx.beginPath();
          ctx.ellipse(rx, baseY, 5, 13 + i * 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (state.carId === 'runner_memei') {
        // === MEMEI BOOST: Emerald-green & white ribbon streaks ===
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.9)';
        ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) {
          const yOff = -44 + i * 18;
          ctx.beginPath();
          ctx.moveTo(-18, yOff);
          ctx.quadraticCurveTo(-56, yOff + Math.sin(this.timeSec * 14 + i) * 8, -96, yOff);
          ctx.stroke();
        }
      } else if (state.carId === 'runner_gya') {
        // === GYA BOOST: Blue-white police wind arcs ===
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.95)';
        ctx.lineWidth = 3.5;
        for (let i = 0; i < 3; i++) {
          const yOff = -48 + i * 18;
          ctx.beginPath();
          ctx.moveTo(-16, yOff);
          ctx.lineTo(-82 - i * 12, yOff);
          ctx.stroke();
        }
      } else {
        // === APEX F1 BOOST: Twin golden-amber energy jet streams + sparks ===
        const len = (62 + state.flameIntensity * 34) * flicker;
        for (const offsetY of [-6, 4]) {
          const grad = ctx.createLinearGradient(baseX, baseY + offsetY, baseX - len, baseY + offsetY);
          grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
          grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.9)');
          grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY + offsetY - 5);
          ctx.lineTo(baseX - len, baseY + offsetY);
          ctx.lineTo(baseX, baseY + offsetY + 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const sy = -34 + i * 16;
          const sx = baseX - 20 - ((this.timeSec * 360 + i * 45) % 85);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 22, sy);
          ctx.stroke();
        }
      }
    } else if (state.gasFlashSec > 0.01) {
      // Runners don't have exhaust backfire flames on GAS tap
      if (state.carId === 'runner_memei' || state.carId === 'runner_gya') {
        ctx.restore();
        return;
      }
      const pop = Math.min(1, state.gasFlashSec * 7.5);
      const len = (24 + pop * 28) * flicker;

      if (state.carId === 'cyber_cyan') {
        ctx.fillStyle = `rgba(34, 211, 238, ${(0.95 * pop).toFixed(2)})`;
        ctx.fillRect(baseX - len, baseY - 3 * pop, len, 6 * pop);
      } else if (state.carId === 'muscle_orange') {
        ctx.fillStyle = `rgba(220, 38, 38, ${(0.95 * pop).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 11 * pop);
        ctx.lineTo(baseX - len * 1.1, baseY);
        ctx.lineTo(baseX, baseY + 11 * pop);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(249, 115, 22, ${(0.92 * pop).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 9 * pop);
        ctx.lineTo(baseX - len, baseY);
        ctx.lineTo(baseX, baseY + 9 * pop);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.95 * pop).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 4 * pop);
        ctx.lineTo(baseX - len * 0.52, baseY);
        ctx.lineTo(baseX, baseY + 4 * pop);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawCar(
    ctx: CanvasRenderingContext2D,
    carX: number,
    carY: number,
    scale: number,
    state: GameState
  ): void {
    ctx.save();
    ctx.translate(carX, carY);
    ctx.scale(scale, scale);

    // Subtle chassis pitch & quick GAS squat bounce
    const squatY = state.gasFlashSec > 0 ? Math.sin(state.gasFlashSec * 24) * 2.2 : 0;
    const pitch = -Math.min(0.055, Math.max(-0.02, state.accelMs2 * 0.008));
    ctx.translate(0, squatY);
    ctx.rotate(pitch);

    // Ground shadow (glows cyan during NOS, amber during BOOST)
    if (state.isNosActive) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 108, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.isBoostActive) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 102, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 98, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (state.carId === 'muscle_orange') {
      this.drawMuscleCar(ctx, state);
    } else if (state.carId === 'cyber_cyan') {
      this.drawCyberCar(ctx, state);
    } else if (state.carId === 'runner_memei') {
      this.drawRunner(ctx, state, 'memei');
    } else if (state.carId === 'runner_gya') {
      this.drawRunner(ctx, state, 'gya');
    } else if (state.carId === 'police_car') {
      this.drawPoliceCar(ctx, state);
    } else if (state.carId === 'ambulance') {
      this.drawAmbulance(ctx, state);
    } else if (state.carId === 'fire_truck') {
      this.drawFireTruck(ctx, state);
    } else if (state.carId === 'helicopter') {
      this.drawHelicopter(ctx, state);
    } else if (state.carId === 'fighter_jet') {
      this.drawFighterJet(ctx, state);
    } else {
      this.drawF1Car(ctx, state);
    }

    ctx.restore();
  }

  private drawPoliceCar(ctx: CanvasRenderingContext2D, state: GameState): void {
    const blink = Math.floor(this.timeSec * 8) % 2 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    // Body (black & white)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-88, -6);
    ctx.lineTo(-84, -34);
    ctx.lineTo(-42, -38);
    ctx.lineTo(-14, -58);
    ctx.lineTo(34, -56);
    ctx.lineTo(64, -34);
    ctx.lineTo(94, -26);
    ctx.lineTo(94, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // White door panel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-36, -34, 72, 26);
    // Windows
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-36, -38);
    ctx.lineTo(-12, -52);
    ctx.lineTo(28, -50);
    ctx.lineTo(48, -36);
    ctx.closePath();
    ctx.fill();
    // Flashing red/blue siren bar
    ctx.fillStyle = blink ? '#ef4444' : '#1e293b';
    ctx.fillRect(-4, -66, 14, 9);
    ctx.fillStyle = blink ? '#1e293b' : '#3b82f6';
    ctx.fillRect(10, -66, 14, 9);
    ctx.strokeRect(-4, -66, 28, 9);
    // Headlight
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(88, -22, 7, 7);
    this.drawWheel(ctx, -54, -2, 21, state.wheelAngleRad);
    this.drawWheel(ctx, 54, -2, 21, state.wheelAngleRad);
  }

  private drawAmbulance(ctx: CanvasRenderingContext2D, state: GameState): void {
    const blink = Math.floor(this.timeSec * 6) % 2 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    // Van body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-86, -64, 152, 58, 10);
    ctx.fill();
    ctx.stroke();
    // Cab front
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(48, -60);
    ctx.lineTo(74, -44);
    ctx.lineTo(94, -28);
    ctx.lineTo(94, -6);
    ctx.lineTo(48, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red stripe & cross
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-84, -26, 134, 8);
    ctx.fillRect(-32, -54, 10, 26);
    ctx.fillRect(-40, -46, 26, 10);
    // Windshield
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(50, -54);
    ctx.lineTo(72, -40);
    ctx.lineTo(50, -34);
    ctx.closePath();
    ctx.fill();
    // Siren
    ctx.fillStyle = blink ? '#ef4444' : '#fca5a5';
    ctx.fillRect(28, -73, 18, 9);
    ctx.strokeRect(28, -73, 18, 9);
    this.drawWheel(ctx, -50, -2, 21, state.wheelAngleRad);
    this.drawWheel(ctx, 56, -2, 21, state.wheelAngleRad);
  }

  private drawFireTruck(ctx: CanvasRenderingContext2D, state: GameState): void {
    const blink = Math.floor(this.timeSec * 7) % 2 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    // Heavy red truck body
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-92, -60, 146, 54, 6);
    ctx.fill();
    ctx.stroke();
    // Cab
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(44, -64, 52, 58, 8);
    ctx.fill();
    ctx.stroke();
    // White stripe
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-90, -28, 184, 8);
    // Ladder on roof
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-84, -72, 118, 8);
    ctx.strokeRect(-84, -72, 118, 8);
    // Cab window
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(62, -56, 28, 22);
    // Siren light
    ctx.fillStyle = blink ? '#facc15' : '#ef4444';
    ctx.fillRect(62, -73, 18, 9);
    this.drawWheel(ctx, -56, -2, 22, state.wheelAngleRad);
    this.drawWheel(ctx, 64, -2, 22, state.wheelAngleRad);
  }

  private drawHelicopter(ctx: CanvasRenderingContext2D, state: GameState): void {
    const hoverY = -28 + Math.sin(this.timeSec * 6) * 4;
    ctx.save();
    ctx.translate(0, hoverY);
    ctx.rotate(Math.min(0.18, state.speedMs * 0.004));
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;

    // Skids
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.lineTo(44, -6);
    ctx.moveTo(-12, -20);
    ctx.lineTo(-16, -6);
    ctx.moveTo(26, -20);
    ctx.lineTo(30, -6);
    ctx.stroke();

    // Tail boom
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.lineTo(-92, -46);
    ctx.lineTo(-92, -36);
    ctx.lineTo(-26, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tail rotor (spinning)
    ctx.save();
    ctx.translate(-92, -42);
    ctx.rotate(this.timeSec * 28 + state.wheelAngleRad * 0.4);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();

    // Main cabin
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(12, -36, 48, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cockpit glass
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(34, -38, 18, -Math.PI * 0.45, Math.PI * 0.25);
    ctx.lineTo(22, -32);
    ctx.closePath();
    ctx.fill();

    // Main top rotor blur
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, -70, 8, 12);
    const span = 78 + Math.sin(this.timeSec * 40) * 10;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.fillRect(10 - span, -72, span * 2, 5);
    ctx.restore();
  }

  private drawFighterJet(ctx: CanvasRenderingContext2D, state: GameState): void {
    const hoverY = -30 + Math.sin(this.timeSec * 7) * 3;
    ctx.save();
    ctx.translate(0, hoverY);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;

    // Afterburner flame
    if (state.speedMs > 1 || state.isBoostActive || state.isNosActive) {
      const fLen = 28 + Math.min(70, state.speedMs * 1.1) + Math.random() * 14;
      ctx.fillStyle = state.isNosActive ? '#38bdf8' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(-78, -32);
      ctx.lineTo(-78 - fLen, -26);
      ctx.lineTo(-78, -20);
      ctx.closePath();
      ctx.fill();
    }

    // Tail fin
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-48, -32);
    ctx.lineTo(-74, -68);
    ctx.lineTo(-82, -68);
    ctx.lineTo(-72, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek supersonic fuselage
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(-80, -20);
    ctx.lineTo(-78, -36);
    ctx.lineTo(18, -38);
    ctx.lineTo(98, -24);
    ctx.lineTo(24, -14);
    ctx.lineTo(-80, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delta wing
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-36, -24);
    ctx.lineTo(18, -24);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-64, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden-tinted fighter canopy
    ctx.fillStyle = state.isNosActive ? '#38bdf8' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(4, -38);
    ctx.quadraticCurveTo(32, -52, 56, -34);
    ctx.lineTo(4, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawRunner(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    who: 'memei' | 'gya'
  ): void {
    const isMemei = who === 'memei';
    const hairColor = isMemei ? '#4c1d95' : '#0f172a';
    const speedNorm = Math.min(1, state.speedMs / 35);
    const lean = 0.08 + speedNorm * 0.34;
    const stridePhase = state.wheelAngleRad * 0.65 + (state.phase === 'RACING' ? 0 : this.timeSec * 0);
    const bounce =
      state.phase === 'RACING'
        ? Math.abs(Math.sin(stridePhase)) * (2.5 + speedNorm * 2.5)
        : 0;

    ctx.save();
    ctx.translate(0, -bounce);
    ctx.rotate(lean);

    // Sonic-style spinning blur-wheel legs when moving fast
    if (speedNorm > 0.35 && state.phase === 'RACING') {
      ctx.save();
      ctx.translate(-4, -12);
      ctx.strokeStyle = isMemei ? 'rgba(22,163,74,0.85)' : 'rgba(148,163,184,0.9)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const a = state.wheelAngleRad * 1.8 + (i * Math.PI) / 2;
        const fx = Math.cos(a) * 24;
        const fy = Math.sin(a) * 16;
        ctx.fillStyle = isMemei ? '#16a34a' : '#0f172a';
        ctx.beginPath();
        ctx.ellipse(fx, fy, 11, 6, a + Math.PI / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 4, fy - 2, 8, 3);
      }
      ctx.restore();
    } else {
      // Animated slow jogging legs at start / low speed (and natural pose on preview)
      const swing = state.phase === 'RACING' ? Math.sin(stridePhase) * 16 : 12;
      const liftA = state.phase === 'RACING' ? Math.max(0, Math.cos(stridePhase)) * 8 : 0;
      const liftB = state.phase === 'RACING' ? Math.max(0, -Math.cos(stridePhase)) * 8 : 2;

      ctx.strokeStyle = isMemei ? '#15803d' : '#0f172a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -26);
      ctx.lineTo(-4 - swing, -4 - liftA);
      ctx.moveTo(2, -26);
      ctx.lineTo(2 + swing, -4 - liftB);
      ctx.stroke();

      // Shoes
      const shoeColor = isMemei ? '#1e293b' : '#0f172a';
      for (const [fx, fy] of [
        [-4 - swing, -2 - liftA],
        [2 + swing, -2 - liftB]
      ]) {
        ctx.fillStyle = shoeColor;
        ctx.beginPath();
        ctx.ellipse(fx + 5, fy, 10, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 1, fy - 2, 10, 2.5);
      }
    }

    // Back arm swinging
    const armSwing = state.phase === 'RACING' ? Math.sin(stridePhase) * 12 : 0;
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -48);
    ctx.lineTo(-22 + armSwing, -38);
    ctx.stroke();

    // === OUTFIT ===
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    if (isMemei) {
      // Seragam MI (Putih - Hijau): white shirt + green pleated skirt + green tie
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-13, -56, 24, 20, 6);
      ctx.fill();
      ctx.stroke();
      // Green tie
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(2, -52);
      ctx.lineTo(6, -52);
      ctx.lineTo(5, -39);
      ctx.lineTo(3, -39);
      ctx.closePath();
      ctx.fill();
      // Green MI skirt
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(-14, -36);
      ctx.lineTo(12, -36);
      ctx.lineTo(16, -21);
      ctx.lineTo(-18, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Seragam Polisi (Hitam - Putih): white shirt + black vest/shoulders/tie + black trousers
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-14, -56, 26, 26, 6);
      ctx.fill();
      ctx.stroke();
      // Black police belt & tie
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-14, -36, 26, 6);
      ctx.fillRect(2, -54, 5, 16);
      // Black shoulder epaulette & gold badge
      ctx.fillRect(-14, -56, 10, 6);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-5, -45, 3, 0, Math.PI * 2);
      ctx.fill();
      // Black pants waist
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-14, -30, 26, 8);
    }

    // Front arm swinging opposite
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(6, -48);
    ctx.lineTo(24 - armSwing, -52);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(2, -74, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair / headwear
    ctx.fillStyle = hairColor;
    if (isMemei) {
      // Flowing ponytail + white-green headband/hijab accent
      ctx.beginPath();
      ctx.moveTo(-14, -80);
      ctx.quadraticCurveTo(-40, -90, -56, -72);
      ctx.quadraticCurveTo(-36, -66, -12, -68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(0, -78, 20, Math.PI * 0.9, Math.PI * 2.02);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-14, -82, 24, 5);
    } else {
      // Black hair + crisp police cap (black-white)
      ctx.beginPath();
      ctx.arc(0, -76, 19, Math.PI * 0.85, Math.PI * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-17, -96, 36, 14, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-15, -88, 32, 4);
      // Cap visor
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(6, -84, 18, 4);
      // Tiny gold badge on cap
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(2, -91, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Determined eyes & smile
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(12, -74, 3.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, -77, 2, 2.5);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(11, -66, 5, 0.2, Math.PI * 0.7);
    ctx.stroke();

    // Runner aura during BOOST / NOS
    if (state.isNosActive || state.isBoostActive) {
      ctx.strokeStyle = state.isNosActive
        ? isMemei
          ? 'rgba(34,197,94,0.9)'
          : 'rgba(56,189,248,0.95)'
        : 'rgba(250,204,21,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-6, -44, 48, 56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawMuscleCar(ctx: CanvasRenderingContext2D, state: GameState): void {
    // Exhaust pipe
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-92, -16, 12, 8);
    ctx.strokeRect(-92, -16, 12, 8);

    // Classic muscle body (bold orange with matte black hood)
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-88, -6);
    ctx.lineTo(-86, -34);
    ctx.lineTo(-42, -38);
    ctx.lineTo(-16, -60);
    ctx.lineTo(28, -58);
    ctx.lineTo(54, -36);
    ctx.lineTo(94, -30);
    ctx.lineTo(96, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Matte black racing stripe along flank
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-82, -24, 174, 8);

    // Cabin windows
    ctx.fillStyle = state.isNosActive ? '#0284c7' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-36, -38);
    ctx.lineTo(-14, -54);
    ctx.lineTo(24, -52);
    ctx.lineTo(44, -36);
    ctx.closePath();
    ctx.fill();

    // Exposed V8 Blower Supercharger on hood
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(54, -46, 20, 14);
    ctx.strokeRect(54, -46, 20, 14);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(72, -45, 5, 11);

    // Rear drag lip spoiler
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-94, -44, 14, 10);

    // Headlight
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(90, -24, 8, 7);

    // BOOST aura outline
    if (state.isBoostActive) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-90, -34);
      ctx.lineTo(-16, -60);
      ctx.lineTo(94, -30);
      ctx.stroke();
    }

    // Extra chunky rear drag slick + smaller front wheel
    this.drawWheel(ctx, -56, -4, 26, state.wheelAngleRad);
    this.drawWheel(ctx, 56, 0, 18, state.wheelAngleRad);
  }

  private drawCyberCar(ctx: CanvasRenderingContext2D, state: GameState): void {
    // Low wedge futuristic chassis (slate + glowing cyan trim)
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = state.isBoostActive ? '#facc15' : '#06b6d4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-92, -6);
    ctx.lineTo(-82, -32);
    ctx.lineTo(-32, -42);
    ctx.lineTo(14, -50);
    ctx.lineTo(96, -16);
    ctx.lineTo(98, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyan cockpit canopy
    ctx.fillStyle = state.isNosActive ? '#38bdf8' : '#0e7490';
    ctx.beginPath();
    ctx.moveTo(-36, -34);
    ctx.lineTo(-6, -44);
    ctx.lineTo(42, -32);
    ctx.lineTo(54, -22);
    ctx.lineTo(-36, -24);
    ctx.closePath();
    ctx.fill();

    // Full-width neon lightbar tail & nose
    ctx.fillStyle = state.isBoostActive ? '#fde047' : '#22d3ee';
    ctx.fillRect(-88, -28, 10, 5);
    ctx.fillRect(82, -16, 16, 4);

    // Side accent neon line
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-62, -18, 128, 3);

    // Twin aero fins
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-86, -44, 16, 14);
    ctx.strokeRect(-86, -44, 16, 14);

    // Low-profile cyber wheels
    this.drawWheel(ctx, -56, -2, 22, state.wheelAngleRad);
    this.drawWheel(ctx, 54, -2, 21, state.wheelAngleRad);
  }

  private drawF1Car(ctx: CanvasRenderingContext2D, state: GameState): void {

    // Subtle far-side front wheel hint (depth like cartoon F1 reference)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(62, -10, 14, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Exhaust tip
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-90, -18, 10, 8);
    ctx.strokeRect(-90, -18, 10, 8);

    // Rear wing endplate (red with white stripe like reference)
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-98, -56);
    ctx.lineTo(-68, -56);
    ctx.lineTo(-66, -24);
    ctx.lineTo(-92, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rear wing white stripe
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-95, -45, 27, 7);

    // Rear wing support strut
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-74, -26, 7, 16);

    // Airbox / overhead engine cover (bold red with white wedge + black base)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-58, -16);
    ctx.lineTo(-34, -52);
    ctx.lineTo(-4, -56);
    ctx.lineTo(14, -36);
    ctx.lineTo(6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White aero fin stripe on engine cover
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-42, -32);
    ctx.lineTo(-12, -46);
    ctx.lineTo(-6, -34);
    ctx.lineTo(-36, -24);
    ctx.closePath();
    ctx.fill();

    // Top T-cam / air intake
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-14, -62, 16, 7);
    ctx.strokeRect(-14, -62, 16, 7);

    // Driver (cartoon style with helmet & visor)
    ctx.save();
    ctx.translate(6, -36);
    // Shoulders / suit
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, 6, 12, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    // Helmet base
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(2, -4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red racing stripe on helmet
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(2, -4, 13.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.lineTo(2, -4);
    ctx.closePath();
    ctx.fill();
    // Visor & determined eyes
    ctx.fillStyle = state.isNosActive ? '#0284c7' : '#0f172a';
    ctx.beginPath();
    ctx.roundRect(1, -10, 15, 11, 4);
    ctx.fill();
    // Skin slit inside visor
    ctx.fillStyle = '#fdba74';
    ctx.fillRect(5, -7, 9, 5);
    // Eye dot
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, -6, 2.5, 2.5);
    ctx.restore();

    // Main F1 sidepod & low sloping nose
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-64, -8);
    ctx.lineTo(-56, -30);
    ctx.lineTo(28, -28);
    ctx.lineTo(66, -24);
    ctx.lineTo(96, -12);
    ctx.lineTo(98, -4);
    ctx.lineTo(-64, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark floor / diffuser skirt
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-66, -6);
    ctx.lineTo(54, -6);
    ctx.lineTo(56, 0);
    ctx.lineTo(-66, 0);
    ctx.closePath();
    ctx.fill();

    // Sidepod emblem (gold shell-like accent inspired by reference)
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-18, -14, 7, Math.PI, 0);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-22, -7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // White accent on lower sidepod
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, -14, 22, 6);

    // Front wing (white & red aero plate)
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.fillRect(72, -11, 30, 8);
    ctx.strokeRect(72, -11, 30, 8);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(92, -15, 12, 12);
    ctx.strokeRect(92, -15, 12, 12);

    // BOOST aura outline glow around chassis
    if (state.isBoostActive) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-98, -56);
      ctx.lineTo(-34, -56);
      ctx.lineTo(96, -14);
      ctx.stroke();
    }

    // Open-wheel chunky slick tires (rear bigger than front)
    this.drawWheel(ctx, -60, -4, 24, state.wheelAngleRad);
    this.drawWheel(ctx, 50, -2, 20, state.wheelAngleRad);
  }

  private drawWheel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    angleRad: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);

    // Tire
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Rim
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Spokes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.6, Math.sin(a) * radius * 0.6);
      ctx.lineTo(-Math.cos(a) * radius * 0.6, -Math.sin(a) * radius * 0.6);
      ctx.stroke();
    }

    // Center cap
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
