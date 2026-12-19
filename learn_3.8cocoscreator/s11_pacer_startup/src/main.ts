export {};

class Boot {
  ready = false;
  running = false;
  launchPending = true;
  ticks = 0;
  constructor(private splashLeft: number) {}
  run() {
    if (this.ready) this.running = true;
  }
  pulse() {
    if (!this.running) return "未启动";
    if (this.splashLeft > 0) {
      this.splashLeft--;
      return "启动画面";
    }
    if (this.launchPending) {
      this.launchPending = false;
      return "请求首场景";
    }
    this.ticks++;
    return "tick";
  }
}
function play(splash: number) {
  const boot = new Boot(splash);
  boot.run();
  const early = boot.pulse();
  boot.ready = true;
  boot.run();
  const events = Array.from({ length: 4 }, () => boot.pulse());
  console.log(early, "|", events.join(" → "));
  if (
    early !== "未启动" ||
    events.filter((x) => x === "请求首场景").length !== 1 ||
    boot.ticks !== 3 - splash
  ) throw new Error("启动分支错误");
}
play(2);
play(0);
