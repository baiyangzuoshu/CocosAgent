export {};
type Mode = "重复注册" | "只修注册" | "再修时间源";
function simulate(mode: Mode) {
  const deadline = 4000;
  let now = 0;
  let shown = deadline;
  let active = false;
  const timers = new Map<() => void, number>();
  const sync = () => {
    shown = Math.max(0, deadline - now);
  };
  const decrement = () => {
    shown -= 500;
  };
  const refresh = mode === "再修时间源" ? sync : decrement;
  function open() {
    active = true;
    if (mode === "再修时间源") sync();
    const callback = mode === "重复注册" ? () => decrement() : refresh;
    timers.set(callback, -1);
  }
  function close() {
    active = false;
    if (mode !== "重复注册") timers.delete(refresh);
  }
  const counts: number[] = [];
  open();
  for (let frame = 1; frame <= 8; frame++) {
    now += 500;
    let count = 0;
    if (active) {
      for (const [callback, age] of timers) {
        let next = age < 0 ? 0 : age + 500;
        if (next >= 500) {
          callback();
          ++count;
          next = 0;
        }
        timers.set(callback, next);
      }
    }
    counts.push(count);
    if (frame === 2) close();
    if (frame === 5) open();
  }
  const selected = [2, 6, 7, 8].map((f) => counts[f - 1]);
  console.log(`${mode}:`, selected.join(" "), `| ${shown} ms`);
  return `${counts.join("")}:${shown}`;
}
const reports = [
  simulate("重复注册"),
  simulate("只修注册"),
  simulate("再修时间源"),
];
if (reports.join() !== "01000122:1000,01000011:2500,01000011:0") {
  throw new Error("请分别核对回调身份、有效帧和截止时刻");
}
