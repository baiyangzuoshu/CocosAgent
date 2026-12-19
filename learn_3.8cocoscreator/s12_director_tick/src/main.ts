export {};
let frame = 0;
let updates = 0;
let cleanups = 0;
let refreshes = 0;
let pending = 1;
let amount = 0;
const dirty = new Set<string>();
function change(value: number) {
  amount = value;
  dirty.add("Amount");
}
function tick(invalid: boolean, paused: boolean) {
  if (invalid) return "无帧";
  if (!paused) {
    ++updates;
    cleanups += pending;
    pending = 0;
  }
  refreshes += dirty.size;
  dirty.clear();
  const report =
    `帧${frame} 金额${amount} 更新${updates} 清理${cleanups} 刷新${refreshes}`;
  ++frame;
  return report;
}
change(70);
change(90);
const logs = [tick(false, true), tick(true, false), tick(false, false)];
logs.forEach((line, i) => console.log(["暂停:", "停止:", "恢复:"][i], line));
if (
  logs[0] !== "帧0 金额90 更新0 清理0 刷新1" || logs[1] !== "无帧" ||
  logs[2] !== "帧1 金额90 更新1 清理1 刷新1" || frame !== 2
) throw new Error("暂停和停止的条件范围发生变化");
