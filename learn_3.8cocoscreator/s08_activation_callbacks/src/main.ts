export {};
let loaded = false;
let running = false;
let started = false;
const calls: string[] = [];
function sync(hierarchy: boolean, enabled: boolean) {
  if (hierarchy && !loaded) {
    loaded = true;
    calls.push("load");
  }
  const next = hierarchy && enabled;
  if (next !== running) {
    running = next;
    calls.push(running ? "enable" : "disable");
  }
}
function frame() {
  if (!running) return;
  if (!started) {
    started = true;
    calls.push("start");
  }
  calls.push("update");
}
function expect(label: string, want: string) {
  const got = calls.splice(0).join(" ");
  console.log(`${label}:`, got);
  if (got !== want) throw new Error(`${label} 预期 ${want}`);
}
sync(true, false);
frame();
expect("开榜但禁用", "load");
sync(true, true);
sync(true, false);
frame();
expect("短暂启用", "enable disable");
sync(true, true);
frame();
expect("重新启用并过一帧", "enable start update");
sync(false, true);
sync(true, true);
frame();
expect("关榜再开", "disable enable update");
