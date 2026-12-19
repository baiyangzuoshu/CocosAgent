export {};
const stamps = {
  update: 100,
  afterUpdate: 105,
  draw: 107,
  afterRender: 113,
  afterDraw: 115,
};
const logic = stamps.afterUpdate - stamps.update;
const render = stamps.afterRender - stamps.draw;
const present = stamps.afterDraw - stamps.afterRender;
const whole = stamps.afterDraw - stamps.update;
const other = whole - logic - render - present;
console.log(
  `同帧计时: 逻辑${logic} 渲染${render} 呈现${present} 未覆盖${other} 合计${whole} ms`,
);
const gaps = [...Array<number>(18).fill(12), 60, 24];
const sorted = [...gaps].sort((a, b) => a - b);
const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
const worst = Math.max(...gaps);
const missed = gaps.filter((gap) => gap > 1000 / 60).length;
console.log(
  `帧间隔: 均值${mean} P95=${p95} 最大${worst} 超预算${missed}/${gaps.length}`,
);
const area = (width: number, height: number, layers: number) =>
  width * height * layers;
const full = area(1280, 720, 4);
const small = area(640, 360, 4);
console.log("候选覆盖:", full, "→", small);
const mib = 1024 * 1024;
const growth = (bytes: number[]) => (bytes[bytes.length - 1] - bytes[0]) / mib;
const flat = growth([32, 32, 32, 32].map((n) => n * mib));
const growing = growth([32, 36, 40, 44].map((n) => n * mib));
console.log(`关榜纹理增量: 平台${flat} MiB 持续增长${growing} MiB`);
function ready(transfer: number) {
  const responseEnd = 20 + transfer;
  const bound = responseEnd + 120;
  return bound + 60;
}
const cold = ready(600), hot = ready(20);
console.log(`点击到可用: 冷${cold} 热${hot} 差${cold - hot} ms`);
if (
  [logic, render, present, other, whole].join() !== "5,6,2,2,15" ||
  [mean, p95, worst, missed].join() !== "15,24,60,2" || full !== 4 * small ||
  flat !== 0 || growing !== 12 || cold !== 800 || hot !== 220
) throw new Error("检查计时范围、样本排序和单位");
