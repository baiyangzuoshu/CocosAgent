export {};

class Probe {
  log: string[] = [];
  active = false;
  dead = false;
  enable() {
    if (this.active || this.dead) return;
    this.active = true;
    this.log.push("onEnable");
  }
  disable() {
    if (!this.active) return;
    this.active = false;
    this.log.push("onDisable");
  }
  destroy() {
    if (this.dead) return;
    this.disable();
    this.log.push("onDestroy");
    this.dead = true;
  }
}
const panel = new Probe();
panel.enable();
panel.disable();
panel.enable();
const normal = new Probe();
normal.enable();
console.log("Panel", panel.log.join("/"));
const gameRoot = { id: 1, home: "PersistLabA", label: "GameRoot" };
function migrate(scene: string, children: typeof gameRoot[], old: Probe) {
  const duplicate = scene === gameRoot.home
    ? children.findIndex((child) => child.id === gameRoot.id)
    : -1;
  if (duplicate >= 0) children[duplicate] = gameRoot;
  else children.push(gameRoot);
  old.disable();
  const activeAtRelease = old.active;
  old.destroy();
  const candidates = children.filter((child) => child !== gameRoot);
  const kept = children.filter((child) => child === gameRoot);
  console.log(
    scene,
    "释放检查时活动",
    activeAtRelease,
    "保留旧根",
    kept.length,
    "拒绝候选",
    candidates.length,
  );
  if (activeAtRelease !== false || kept.length !== 1) {
    throw new Error("服务丢失");
  }
  return candidates.length;
}
const denied = migrate("PersistLabB", [{
  ...gameRoot,
  id: 2,
  label: "GameRootCandidate",
}], normal);
console.log("SceneOnlyA", normal.log.join("/"));
const next = new Probe();
next.enable();
const duplicate = migrate("PersistLabA", [{ ...gameRoot }], next);
if (
  denied !== 1 || duplicate !== 0 ||
  panel.log.join() !== "onEnable,onDisable,onEnable" ||
  normal.log.join() !== "onEnable,onDisable,onDestroy"
) throw new Error("退出、隐藏和重接的语义不符");
function reenter(remove: boolean) {
  const subscriptions = new Set<() => void>();
  const counts: number[] = [];
  for (let i = 0; i < 3; i++) {
    counts.push(0);
    const listener = () => counts[counts.length - 1]++;
    subscriptions.add(listener);
    for (const fn of subscriptions) fn();
    if (remove) subscriptions.delete(listener);
  }
  console.log(remove ? "成对退订" : "保留闭包", counts.join("/"));
  return counts.join();
}
if (reenter(false) !== "1,2,3" || reenter(true) !== "1,1,1") {
  throw new Error("消息次数不符");
}
