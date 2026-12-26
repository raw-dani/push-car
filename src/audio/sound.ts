import type { CarId } from '../core/types';

/**
 * Lightweight procedural sound effects using Web Audio API.
 * Each car has its own distinct engine / boost / NOS signature.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopEngine();
    }
  }

  public updateEngine(
    active: boolean,
    rpmNorm: number,
    speedMs: number,
    carId: CarId,
    isBoost: boolean,
    isNos: boolean
  ): void {
    if (!this.enabled || !this.ctx || !active || speedMs < 0.3) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.engineOsc || !this.engineGain || !this.engineFilter) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const isRunner = carId === 'runner_memei' || carId === 'runner_gya';
    const boostMult = isNos ? 1.32 : isBoost ? 1.15 : 1;

    if (carId === 'police_car') {
      // Police wee-woo alternating siren
      const siren = Math.sin(now * 9.5) * 260;
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.setTargetAtTime((720 + siren) * (isNos ? 1.15 : 1), now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(1800, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.055, now, 0.06);
    } else if (carId === 'ambulance') {
      // Ambulance hi-lo two-tone siren
      const hi = Math.floor(now * 2.2) % 2 === 0;
      this.engineOsc.type = 'sine';
      this.engineOsc.frequency.setTargetAtTime(hi ? 780 : 580, now, 0.03);
      this.engineFilter.frequency.setTargetAtTime(1500, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.06, now, 0.06);
    } else if (carId === 'fire_truck') {
      // Fire truck deep roaring horn/siren
      const sweep = Math.sin(now * 3.5) * 140;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime(240 + sweep, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(620, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.06, now, 0.06);
    } else if (carId === 'helicopter') {
      // Helicopter rhythmic rotor thump (tuned for phone speakers)
      const rate = 11 + Math.min(8, speedMs * 0.14);
      const chop = Math.sin(now * Math.PI * 2 * rate) > 0 ? 1 : 0.18;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime((135 + speedMs * 1.4) * boostMult, now, 0.03);
      this.engineFilter.frequency.setTargetAtTime(isNos ? 950 : 620, now, 0.04);
      this.engineGain.gain.setTargetAtTime((isNos ? 0.14 : 0.11) * chop, now, 0.015);
    } else if (carId === 'fighter_jet') {
      // Fighter jet screaming turbine whine
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime((380 + rpmNorm * 820) * boostMult, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(2200 + rpmNorm * 2400, now, 0.05);
      this.engineGain.gain.setTargetAtTime(isNos ? 0.085 : 0.05, now, 0.06);
    } else if (isRunner) {
      this.engineOsc.type = 'sine';
      this.engineOsc.frequency.setTargetAtTime((160 + speedMs * 4.5) * boostMult, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(420, now, 0.06);
      this.engineGain.gain.setTargetAtTime(Math.min(0.035, 0.01 + speedMs * 0.0006), now, 0.08);
    } else if (carId === 'muscle_orange') {
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime((42 + rpmNorm * 88) * boostMult, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(260 + rpmNorm * 520, now, 0.06);
      this.engineGain.gain.setTargetAtTime(isNos ? 0.095 : isBoost ? 0.075 : 0.055, now, 0.07);
    } else if (carId === 'cyber_cyan') {
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.setTargetAtTime((180 + rpmNorm * 460) * boostMult, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(900 + rpmNorm * 1600, now, 0.06);
      this.engineGain.gain.setTargetAtTime(isNos ? 0.08 : isBoost ? 0.062 : 0.042, now, 0.07);
    } else {
      // Apex F1 continuous screaming engine note
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime((135 + rpmNorm * 340) * boostMult, now, 0.045);
      this.engineFilter.frequency.setTargetAtTime(650 + rpmNorm * 1800, now, 0.05);
      this.engineGain.gain.setTargetAtTime(isNos ? 0.085 : isBoost ? 0.065 : 0.045, now, 0.07);
    }
  }

  public stopEngine(): void {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public suspend(): void {
    this.stopEngine();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public playGasTap(rpmNorm: number, carId: CarId = 'f1_red'): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (carId === 'muscle_orange') {
      // V8 Muscle: deep sub-bass rumble + punch
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = 44 + rpmNorm * 42;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (carId === 'cyber_cyan') {
      // Neon Cyber: crisp futuristic high-tech laser chirp
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f = 520 + rpmNorm * 480;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.85, now + 0.05);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      // Apex F1: screaming twin-harmonic V10 whine
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      o1.type = 'square';
      o2.type = 'sawtooth';
      const f = 290 + rpmNorm * 420;
      o1.frequency.setValueAtTime(f, now);
      o1.frequency.exponentialRampToValueAtTime(f * 1.32, now + 0.05);
      o2.frequency.setValueAtTime(f * 1.5, now);
      o2.frequency.exponentialRampToValueAtTime(f * 1.98, now + 0.05);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      o1.connect(gain);
      o2.connect(gain);
      gain.connect(this.ctx.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 0.08);
      o2.stop(now + 0.08);
    }
  }

  public playBoostPress(carId: CarId = 'f1_red'): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = carId === 'cyber_cyan' ? 'sine' : 'triangle';
    const startF = carId === 'muscle_orange' ? 110 : carId === 'cyber_cyan' ? 280 : 180;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.65, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBoostEngage(carId: CarId = 'f1_red'): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = carId === 'muscle_orange' ? 'sawtooth' : carId === 'cyber_cyan' ? 'sine' : 'triangle';
    const startF = carId === 'muscle_orange' ? 95 : carId === 'cyber_cyan' ? 320 : 210;
    const endF = carId === 'muscle_orange' ? 210 : carId === 'cyber_cyan' ? 680 : 420;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.24);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playNosChargeReady(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(780, now + 0.07);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playNosRoar(carId: CarId = 'f1_red'): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = carId === 'cyber_cyan' ? 'triangle' : 'sawtooth';
    const startF = carId === 'muscle_orange' ? 85 : carId === 'cyber_cyan' ? 240 : 160;
    const peakF = carId === 'muscle_orange' ? 320 : carId === 'cyber_cyan' ? 880 : 620;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(peakF, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.15, now + 0.68);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.74);
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.35 : 0.16));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isGo ? 0.36 : 0.17));
  }

  public playFinish(success: boolean): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = success ? [523, 659, 784] : [330, 260, 196];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}
