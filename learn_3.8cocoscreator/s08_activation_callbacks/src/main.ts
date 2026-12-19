export {};
const flow: string[] = [];
let loaded = false, running = false, started = false;
function activate(active: boolean, enabled: boolean) {
  if (active && !loaded) {
    loaded = true;
    flow.push("load");
  }
  const enabledInHierarchy = active && enabled;
  if (enabledInHierarchy !== running) {
    running = enabledInHierarchy;
    flow.push(running ? "enable" : "disable");
  }
}
function update(dt: number) {
  if (!running) return 0;
  if (!started) {
    started = true;
    flow.push("start");
  }
  flow.push("update");
  return 100 * dt;
}
activate(true, false);
if (update(0.01) !== 0 || flow.join() !== "load") {
  throw new Error("首次加载和启用是两个阶段");
}
activate(true, true);
activate(true, false);
if (update(0.012) !== 0 || started) throw new Error("首次启动前停用，不应抢跑");
activate(true, true);
const short = update(0.016);
activate(false, true);
activate(true, true);
const long = update(0.032);
activate(false, true);
if (loaded) flow.push("destroy");
function clickAfterReopen(mode: "new" | "paired" | "same" | "start") {
  let calls = 0;
  const handlers = new Set<() => void>();
  const click = () => {
    ++calls;
  };
  const listener = () => mode === "new" ? () => click() : click;
  for (let round = 1; round <= 3; ++round) {
    if (mode !== "start" || round === 1) handlers.add(listener());
    if (round < 3 && mode !== "same") handlers.delete(listener());
  }
  for (const fn of handlers) fn();
  return calls;
}
const results = [
  clickAfterReopen("new"),
  clickAfterReopen("paired"),
  clickAfterReopen("same"),
  clickAfterReopen("start"),
];
console.log("生命周期:", flow.join(" "));
console.log("移动距离: 16ms", short, "/ 32ms", long);
console.log("第三次打开后点击:", results.join(" / "));
if (
  flow.join() !==
    "load,enable,disable,enable,start,update,disable,enable,update,disable,destroy" ||
  short !== 1.6 || long !== 3.2 || results.join() !== "3,1,1,0"
) throw new Error("检查启动次数、步长或监听身份");
