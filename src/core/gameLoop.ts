import { FIXED_DT, MAX_FRAME_DT } from './config';

export interface GameLoopCallbacks {
  onFixedUpdate: (dt: number) => void;
  onRender: (alpha: number) => void;
}

export class GameLoop {
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private accumulator = 0;
  private running = false;
  private readonly callbacks: GameLoopCallbacks;

  constructor(callbacks: GameLoopCallbacks) {
    this.callbacks = callbacks;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.accumulator = 0;
  }

  public resetAccumulator(): void {
    this.accumulator = 0;
    this.lastTimeMs = performance.now();
  }

  private tick = (nowMs: number): void => {
    if (!this.running) return;

    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const frameDt = Math.max(0, Math.min(MAX_FRAME_DT, rawDt));

    this.accumulator += frameDt;
    while (this.accumulator >= FIXED_DT) {
      this.callbacks.onFixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    const alpha = this.accumulator / FIXED_DT;
    this.callbacks.onRender(alpha);

    this.rafId = requestAnimationFrame(this.tick);
  };
}
