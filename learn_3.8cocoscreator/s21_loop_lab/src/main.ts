export {};

class PanelController {
  active = false;
  private remaining = 0;
  private elapsed: number | null = null;
  private text = "";
  open() {
    this.active = true;
    this.remaining = 10;
    this.text = String(this.remaining);
    this.elapsed = -1;
  }
  close() {
    this.active = false;
    this.elapsed = null;
  }
  updateTimer(ms: number) {
    if (this.elapsed === null) return;
    if (this.elapsed < 0) {
      this.elapsed = 0;
      return;
    }
    this.elapsed += ms;
    if (this.elapsed >= 1000) {
      this.remaining = Math.max(0, this.remaining - 1);
      this.text = String(this.remaining);
      this.elapsed = this.remaining ? 0 : null;
    }
  }
  draw() {
    return this.active ? this.text : "-";
  }
}
const panel = new PanelController();
panel.open();
const labels: string[] = [];
for (let pulse = 0; pulse <= 7; pulse++) {
  if (pulse === 3) panel.close();
  if (pulse === 5) panel.open();
  panel.updateTimer(pulse === 0 ? 0 : 500);
  labels.push(panel.draw());
}
console.log("Panel:", labels.join(" "));
if (labels.join() !== "10,10,9,-,-,10,10,9") {
  throw new Error("检查首轮初始化、停用与重新登记");
}

class EngineLoopLab {
  private scene: string | null = null;
  private started = false;
  private x = 0;
  private running = false;
  private frame = 0;
  private movingActive = true;
  private probeEnabled = true;
  private pendingCleanup = true;
  private log: string[] = [];
  private request: string | null = null;
  boot() {
    this.log.push("init", "run", "Pacer", "请求Main");
    this.running = true;
    this.request = "Main";
    this.load();
    return this.log.join(" ");
  }
  private load() {
    if (!this.request) throw new Error("无加载请求");
    if (this.scene) {
      this.log.push(`${this.scene}.onDisable`, `${this.scene}.onDestroy`);
    }
    this.scene = this.request;
    this.request = null;
    this.started = false;
    this.x = 0;
    this.log.push(`${this.scene}.onLoad`, `${this.scene}.onEnable`);
  }
  switchScene() {
    this.log = [];
    this.request = "MainB";
    this.log.push(`请求后:${this.scene}`);
    this.load();
    return this.log.join(" ");
  }
  toggleTarget(value: boolean) {
    this.movingActive = value;
  }
  toggleProbe(value: boolean) {
    this.probeEnabled = value;
  }
  pauseGame(value: boolean) {
    this.running = !value;
  }
  pulse(paused = false, tweenX?: number) {
    if (!this.running) return "无帧";
    if (!this.scene) throw new Error("实验假定首帧前已完成接管");
    const dt = 0.1;
    const result = [`帧${++this.frame}`, "begin"];
    if (!paused) {
      if (this.probeEnabled && !this.started) {
        result.push("start");
        this.started = true;
      }
      if (this.probeEnabled) {
        this.x += 30 * dt;
        result.push(`探针写${this.x}`);
      }
      if (this.movingActive) result.push("Mover");
      result.push("Systems");
      if (tweenX !== undefined && this.movingActive) {
        this.x = tweenX;
        result.push(`Tween写${this.x}`);
      }
      result.push(`相机读${this.x}`);
      if (this.pendingCleanup) {
        result.push("清理");
        this.pendingCleanup = false;
      }
      result.push("post");
    }
    result.push(this.movingActive ? `画${this.x}` : "隐藏", "end");
    return result.join(" ");
  }
}
const lab = new EngineLoopLab();
const startup = lab.boot();
const normal = lab.pulse();
lab.toggleTarget(false);
const hidden = lab.pulse();
lab.toggleTarget(true);
lab.toggleProbe(false);
const disabled = lab.pulse();
lab.toggleProbe(true);
const frozen = lab.pulse(true);
lab.pauseGame(true);
const stopped = lab.pulse();
lab.pauseGame(false);
const overlap = lab.pulse(false, 100);
const transfer = lab.switchScene();
const next = lab.pulse();
for (
  const line of [
    startup,
    normal,
    hidden,
    disabled,
    frozen,
    stopped,
    overlap,
    transfer,
    next,
  ]
) console.log(line);
if (
  !startup.includes("Main.onLoad Main.onEnable") ||
  !normal.includes("start 探针写3 Mover") || !normal.includes("相机读3 清理") ||
  !hidden.includes("探针写6 Systems 相机读6") || !hidden.includes("隐藏") ||
  disabled.includes("探针写") || !disabled.includes("Mover") ||
  frozen.includes("相机读") || !frozen.includes("画6") || stopped !== "无帧" ||
  !overlap.includes("探针写9") || !overlap.includes("Tween写100 相机读100") ||
  transfer !==
    "请求后:Main Main.onDisable Main.onDestroy MainB.onLoad MainB.onEnable" ||
  !next.includes("start 探针写3")
) throw new Error("检查目标与探针的归属、后写者和场景身份");
