export {};

function boot(prepared: boolean) {
  const log: string[] = [];
  if (prepared) log.push("init");
  log.push("run");
  if (!prepared) return log.join(" ");
  log.push("Pacer", "请求Main");
  log.push("接管", "onLoad", "onEnable");
  return log.join(" ");
}
const early = boot(false);
const ready = boot(true);
console.log("提前观察:", early);
console.log("首次接管:", ready);
if (early !== "run" || !ready.endsWith("请求Main 接管 onLoad onEnable")) {
  throw new Error("启动与激活边界");
}
function sample(test: string) {
  let x = 0, frames = 0, observed = 0;
  let parent = test !== "首次关父";
  const child = true;
  let script = true, running = true;
  function pulse() {
    if (!running) return;
    ++frames;
    if (!parent || !child) return;
    ++observed;
    if (script) x += 10;
  }
  pulse();
  if (test === "停脚本") script = false;
  if (test === "关父") parent = false;
  if (test === "停游戏") running = false;
  pulse();
  const summary = [Number(child), Number(parent && child), frames, observed, x]
    .join(" ");
  console.log(test + ":", summary);
  return summary;
}
const results = ["正常", "停脚本", "关父", "停游戏", "首次关父"].map(sample);
if (
  results.join() !== "1 1 2 2 20,1 1 2 2 10,1 0 2 1 10,1 1 1 1 10,1 0 2 0 0"
) throw new Error("检查开关作用域");
