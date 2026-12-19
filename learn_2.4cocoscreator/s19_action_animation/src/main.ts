export {};

function drives(scale: number, pauseSecond: boolean) {
  let timer = 0, motion = 0, fade = 0, clip = 0, fired = 0;
  for (const frame of [1, 2]) {
    if (pauseSecond && frame === 2) continue;
    const dt = 500;
    const scheduled = dt * scale;
    timer += scheduled;
    if (timer >= 1000 && !fired) fired++;
    motion += scheduled;
    fade += scheduled;
    clip += scheduled;
  }
  return [
    fired,
    100 * Math.min(1, motion / 1000),
    255 * (1 - Math.min(1, fade / 1000)),
    clip,
  ].join("/");
}
function reveal(closeAt: number) {
  let registered = true, elapsed = 0, shown = false;
  for (let ms = 500; ms <= 3000; ms += 500) {
    if (ms === closeAt) registered = false;
    if (!registered) continue;
    elapsed += 500;
    if (elapsed >= 3000) {
      shown = true;
      registered = false;
    }
  }
  if (!shown) return "取消";
  return [0, 300, 500].map((t) => {
    const factor = t <= 300 ? 1 + 0.2 * t / 300 : 1.2 - 0.2 * (t - 300) / 200;
    return factor.toFixed(1);
  }).join(" ");
}
const normal = drives(1, false),
  inactive = drives(1, true),
  half = drives(0.5, false);
const finished = reveal(Infinity), cancelled = reveal(2000);
console.log("一秒:", normal);
console.log("中途停用:", inactive);
console.log("Scheduler 半速:", half);
console.log("三秒后缩放:", finished);
console.log("两秒时关闭:", cancelled);
if (
  normal !== "1/100/0/1000" || inactive !== "0/50/127.5/500" ||
  half !== "0/50/127.5/500" || finished !== "1.0 1.2 1.0" ||
  cancelled !== "取消"
) throw new Error("核对时间来源和取消时机");
