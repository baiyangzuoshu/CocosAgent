export class GameLoop {
  private frame: number | null = null;
  private previous: number | null = null;
  private running = false;

  constructor(private readonly update: (dt: number) => void) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.previous = null;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.previous = null;
  }

  resetClock(): void {
    this.previous = null;
  }

  private tick = (timestamp: number): void => {
    this.frame = null;
    if (!this.running) return;
    const dt = this.previous === null ? 0 : Math.min((timestamp - this.previous) / 1000, 0.1);
    this.previous = timestamp;
    this.update(dt);
    if (this.running && this.frame === null) this.frame = requestAnimationFrame(this.tick);
  };
}
