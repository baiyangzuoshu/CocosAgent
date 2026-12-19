export {};
const over = (s: number, d: number, a: number) => s * a + d * (1 - a);
function darken(alpha: number) {
  let light = 1;
  return Array.from({ length: 3 }, () => light = over(0, light, alpha));
}
const half = darken(0.5);
console.log(`白底三层半黑：${half.join(" → ")}`);
const size = 800;
const origins = [0, 200, 400];
const points = [100, 300, 500];
const samples = points.map((x) => {
  let value = 1;
  for (const left of origins) {
    if (left <= x && x < left + size) value = over(0, value, 100 / 255);
  }
  return value.toFixed(3);
});
console.log(`800×800 交叠亮度：${samples.join(" / ")}`);
if (
  half.join() !== "0.5,0.25,0.125" || samples.join() !== "0.608,0.369,0.225"
) throw new Error("分开计算半透明与 100/255");
const red = { color: [1, 0, 0], depth: 0.2 },
  green = { color: [0, 1, 0], depth: 0.8 };
function paint(layers: typeof red[], write = false) {
  let depth = 1, rgb = [0, 0, 0];
  for (const layer of layers) {
    if (layer.depth >= depth) continue;
    rgb = rgb.map((d, i) => over(layer.color[i], d, 0.5));
    if (write) depth = layer.depth;
  }
  return rgb.join();
}
const colors = [
  paint([red, green]),
  paint([green, red]),
  paint([red, green], true),
];
console.log(`红绿 / 绿红 / 红先写深度：${colors.join(" / ")}`);
if (colors.join("|") !== "0.25,0.5,0|0.5,0.25,0|0.5,0,0") {
  throw new Error("混合次序和深度写入是两个变量");
}

const marks = [0, 0, 0, 0];
let depth = 0;
function enter(area: boolean[]) {
  const write = 1 << depth++;
  for (let i = 0; i < marks.length; ++i) {
    marks[i] = (marks[i] & ~write) | (area[i] ? write : 0);
  }
}
function compare() {
  const ref = (1 << depth) - 1;
  return marks.map((v) => Number((v & ref) === ref)).join("");
}
enter([true, true, false, false]);
enter([false, true, true, false]);
const nested = compare();
depth--;
const outer = compare();
console.log(`Stencil 阶段：${marks.join()} → ${nested} → ${outer}`);

if (marks.join() !== "1,3,2,0" || nested !== "0100" || outer !== "1100") {
  throw new Error("退出内层后仍要保留外层条件");
}
const blendRuns = (states: string[]) =>
  states.filter((s, i) => s !== states[i - 1]).length;
const split = [blendRuns(["alpha", "alpha"]), blendRuns(["alpha", "add"])];
console.log(`同纹理的混合状态段：${split.join(" → ")}`);
if (split.join() !== "1,2") throw new Error("固定混合因子不能跨段共享");
