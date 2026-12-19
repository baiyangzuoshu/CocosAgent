export {};

class LifecycleProbe {
  private enabled = true;
  private active = false;
  private loaded = false;
  private started = false;
  private registered = false;
  private listeners = new Set<() => void>();
  private events: string[] = [];
  private refresh = () => this.events.push("refresh");
  private sync() {
    if (this.active && !this.loaded) {
      this.events.push("onLoad");
      this.loaded = true;
    }
    if (this.active && this.enabled && !this.registered) {
      this.events.push("onEnable");
      this.refresh();
      this.listeners.add(this.refresh);
      this.registered = true;
    } else if ((!this.active || !this.enabled) && this.registered) {
      this.events.push("onDisable");
      this.listeners.delete(this.refresh);
      this.registered = false;
    }
  }
  open(value: boolean) {
    this.active = value;
    this.sync();
  }
  enable() {
    this.enabled = true;
    this.sync();
  }
  mainLoop() {
    if (!this.registered) return;
    if (!this.started) {
      this.events.push("start");
      this.started = true;
    }
    this.events.push("update");
    this.enabled = false;
    this.sync();
    this.events.push("update尾");
  }
  clear() {
    this.open(false);
    if (this.loaded) this.events.push("onDestroy");
  }
  report(label: string) {
    const row = `${
      this.events.splice(0).join(" ") || "-"
    } | ${this.listeners.size}`;
    console.log(`${label}:`, row);
    return row;
  }
}
const probe = new LifecycleProbe();
const rows = [probe.report("已挂载")];
probe.open(true);
rows.push(probe.report("打开"));
probe.mainLoop();
rows.push(probe.report("首次更新"));
probe.open(false);
probe.open(true);
probe.mainLoop();
rows.push(probe.report("只重开节点"));
probe.enable();
probe.mainLoop();
rows.push(probe.report("启用再更新"));
probe.clear();
rows.push(probe.report("延迟清理"));
if (
  rows.join() !==
    "- | 0,onLoad onEnable refresh | 1,start update onDisable update尾 | 0,- | 0,onEnable refresh update onDisable update尾 | 0,onDestroy | 0"
) throw new Error("同一实例的启动、登记与退出不匹配");
