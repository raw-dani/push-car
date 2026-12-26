import { CONTROL_CONFIG } from '../core/config';
import type { InputSnapshot } from '../core/types';

/**
 * Multi-touch safe input arbitrator enforcing:
 * - Anti-ghost interval on GAS taps (0.05s)
 * - BOOST hold threshold (0.5s before constant 50% thrust engages)
 * - Absolute rule: while BOOST is held, GAS is locked (`inputLockedByBoost = true`)
 * - Fail-safe reset on pointerup, pointercancel, window blur, and visibilitychange
 */
export class InputArbitrator {
  private gasTapQueued = false;
  private nosTriggerQueued = false;
  private lastGasTapTimeSec = -1;

  private boostPointerId: number | null = null;
  private boostHoldDurationSec = 0;
  private boostCooldownRemainingSec = 0;
  private boostWasActiveDuringHold = false;

  private isGasPressed = false;
  private gasPointerId: number | null = null;

  private readonly onGlobalReset = () => {
    this.resetAll();
  };

  private readonly onVisibilityChange = () => {
    if (document.hidden) {
      this.resetAll();
    }
  };

  constructor() {
    window.addEventListener('blur', this.onGlobalReset);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public dispose(): void {
    window.removeEventListener('blur', this.onGlobalReset);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resetAll();
  }

  public resetAll(): void {
    this.gasTapQueued = false;
    this.nosTriggerQueued = false;
    this.boostPointerId = null;
    this.boostHoldDurationSec = 0;
    this.boostCooldownRemainingSec = 0;
    this.boostWasActiveDuringHold = false;
    this.gasPointerId = null;
    this.isGasPressed = false;
  }

  public get boostCooldownSec(): number {
    return this.boostCooldownRemainingSec;
  }

  public get isBoostHolding(): boolean {
    return this.boostPointerId !== null;
  }

  public get isBoostActive(): boolean {
    return this.isBoostHolding && this.boostHoldDurationSec >= CONTROL_CONFIG.boostHoldThresholdSec;
  }

  /**
   * GAS is locked immediately while BOOST is being held (and active).
   */
  public get inputLockedByBoost(): boolean {
    return this.isBoostHolding;
  }

  public get isGasButtonDown(): boolean {
    return this.isGasPressed && !this.inputLockedByBoost;
  }

  public get boostHoldProgress(): number {
    if (!this.isBoostHolding) return 0;
    return Math.min(1, this.boostHoldDurationSec / CONTROL_CONFIG.boostHoldThresholdSec);
  }

  public handleGasPointerDown(pointerId: number, nowSec: number): boolean {
    // Strictly reject GAS while BOOST is held
    if (this.inputLockedByBoost) {
      return false;
    }
    // Anti-ghost minimum interval between taps
    if (this.lastGasTapTimeSec >= 0 && nowSec - this.lastGasTapTimeSec < CONTROL_CONFIG.gasAntiGhostSec) {
      return false;
    }
    this.lastGasTapTimeSec = nowSec;
    this.gasPointerId = pointerId;
    this.isGasPressed = true;
    this.gasTapQueued = true;
    return true;
  }

  public handleGasPointerUp(pointerId: number): void {
    if (this.gasPointerId === pointerId || pointerId === -1) {
      this.gasPointerId = null;
      this.isGasPressed = false;
    }
  }

  public handleBoostPointerDown(pointerId: number): boolean {
    // Only track the first pointer holding BOOST, and respect cooldown
    if (this.boostPointerId !== null || this.boostCooldownRemainingSec > 0) return false;
    this.boostPointerId = pointerId;
    this.boostHoldDurationSec = 0;
    this.boostWasActiveDuringHold = false;
    // Immediately cancel/lock any active GAS press
    this.gasTapQueued = false;
    this.isGasPressed = false;
    this.gasPointerId = null;
    return true;
  }

  public handleBoostPointerUp(pointerId: number): void {
    if (this.boostPointerId === pointerId || pointerId === -1) {
      if (this.boostWasActiveDuringHold) {
        this.boostCooldownRemainingSec = CONTROL_CONFIG.boostCooldownSec;
      }
      this.boostPointerId = null;
      this.boostHoldDurationSec = 0;
      this.boostWasActiveDuringHold = false;
    }
  }

  public handleNosTrigger(): void {
    this.nosTriggerQueued = true;
  }

  /**
   * Called once per fixed physics tick (60Hz) to advance hold timer and consume queued triggers.
   */
  public step(dt: number): InputSnapshot {
    if (this.boostPointerId !== null) {
      this.boostHoldDurationSec += dt;
      if (this.boostHoldDurationSec >= CONTROL_CONFIG.boostHoldThresholdSec) {
        this.boostWasActiveDuringHold = true;
      }
      // Auto-stop BOOST after max active duration (15s) and enter cooldown
      const maxHoldSec = CONTROL_CONFIG.boostHoldThresholdSec + CONTROL_CONFIG.boostMaxDurationSec;
      if (this.boostHoldDurationSec >= maxHoldSec) {
        this.boostCooldownRemainingSec = CONTROL_CONFIG.boostCooldownSec;
        this.boostPointerId = null;
        this.boostHoldDurationSec = 0;
        this.boostWasActiveDuringHold = false;
      }
    } else {
      this.boostHoldDurationSec = 0;
      if (this.boostCooldownRemainingSec > 0) {
        this.boostCooldownRemainingSec = Math.max(0, this.boostCooldownRemainingSec - dt);
      }
    }

    const locked = this.inputLockedByBoost;
    const snapshot: InputSnapshot = {
      gasTapQueued: locked ? false : this.gasTapQueued,
      isBoostHolding: this.isBoostHolding,
      boostHoldDurationSec: this.boostHoldDurationSec,
      boostCooldownSec: this.boostCooldownRemainingSec,
      isBoostActive: this.isBoostActive,
      inputLockedByBoost: locked,
      nosTriggerQueued: this.nosTriggerQueued
    };

    // Consume edge-triggered actions
    this.gasTapQueued = false;
    this.nosTriggerQueued = false;

    return snapshot;
  }
}
