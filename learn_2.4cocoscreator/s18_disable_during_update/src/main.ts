export {};

let panel = true, button = true, enabled = true;
const node = { valid: true };
const samples: string[] = [];
function record(label: string) {
  const inScene = panel && button;
  const flags = [
    button,
    inScene,
    enabled,
    node.valid,
    inScene && enabled && node.valid,
  ].map(Number).join("");
  samples.push(flags);
  console.log(`${label}:`, flags);
}
record("全开");
panel = false;
record("关父");
panel = true;
record("开父");
button = false;
record("关子");
enabled = false;
record("停脚本");
enabled = true;
record("启脚本");
button = true;
enabled = false;
record("仅停脚本");
function inside(reenable: boolean) {
  let running = true;
  const late = new Set(["ButtonScript"]);
  const pending = new Array<string>();
  const trace = ["update"];
  function setRunning(value: boolean) {
    if (running === value) return;
    running = value;
    if (running) {
      trace.push("onEnable");
      pending.push("ButtonScript");
    } else {
      trace.push("onDisable");
      late.delete("ButtonScript");
    }
  }
  setRunning(false);
  if (reenable) setRunning(true);
  const x = 100;
  trace.push(`x${x}`);
  if (late.size) trace.push("late");
  for (const target of pending) late.add(target);
  trace.push(`下一帧${running ? late.size : 0}`);
  console.log(reenable ? "同帧重开:" : "自停:", trace.join(" "));
  return trace.join();
}
const stopped = inside(false), reopened = inside(true);
if (
  samples.join() !== "11111,10110,11111,00110,00010,00110,11010" ||
  stopped !== "update,onDisable,x100,下一帧0" ||
  reopened !== "update,onDisable,onEnable,x100,下一帧1"
) throw new Error("层级开关与同帧撤销不符");
