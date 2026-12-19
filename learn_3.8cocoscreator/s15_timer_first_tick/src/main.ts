export {};

type Timer = {
  owner: "probe" | "service";
  delay: number;
  repeat: boolean;
  fired: number[];
  elapsed: number;
};
function schedule(heartbeat: Timer["owner"]) {
  const timers: Timer[] = [];
  function add(owner: Timer["owner"], delay: number, repeat: boolean) {
    const timer = { owner, delay, repeat, elapsed: -1, fired: [] as number[] };
    timers.push(timer);
    return timer;
  }
  const half = add("probe", 500, true);
  const once = add("probe", 1200, false);
  const beat = add(heartbeat, 1000, true);
  let updates = 0;
  function advance(time: number, active: boolean) {
    for (const timer of timers) {
      if (!active && timer.owner === "probe") continue;
      if (!timer.repeat && timer.fired.length) continue;
      if (timer.elapsed < 0) {
        timer.elapsed = 0;
        continue;
      }
      timer.elapsed += 100;
      if (timer.elapsed >= timer.delay) {
        timer.fired.push(time);
        timer.elapsed = 0;
      }
    }
  }
  const systems = [{ priority: 200, update: advance }];
  advance(0, true);
  for (let time = 100; time <= 4000; time += 100) {
    const enabled = time <= 3000;
    if (enabled) updates++;
    for (const system of systems) system.update(time, enabled);
  }
  return [updates, half.fired.length, once.fired.join(), beat.fired.join()]
    .join(" ");
}
const local = schedule("probe"), independent = schedule("service");
console.log("同一组件:", local);
console.log("独立服务:", independent);
let itemUpdates = 0, managerUpdates = 0, visibleRefreshes = 0;
for (let frame = 1; frame <= 60; frame++) {
  itemUpdates += 100;
  managerUpdates++;
  if (frame % 60 === 0) visibleRefreshes += 12;
}
console.log(
  "列表: 逐项/管理器/可见行",
  itemUpdates,
  managerUpdates,
  visibleRefreshes,
);
if (
  local !== "30 6 1200 1000,2000,3000" || independent !== local + ",4000" ||
  itemUpdates !== 6000 || managerUpdates !== 60 || visibleRefreshes !== 12
) throw new Error("时间阈值、目标身份或列表工作量不符");
