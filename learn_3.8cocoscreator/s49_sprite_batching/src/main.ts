export {};
const defaults = { program: "sprite", blend: "alpha" };
const icon = {
  frame: "iconA",
  page: "atlas",
  material: defaults,
  layer: 1,
  stage: 0,
  buffer: 0,
};
type Item = typeof icon;
const label = {
  ...icon,
  page: "font",
  material: { program: "font", blend: "alpha" },
};
const ring = { ...icon, material: { program: "ring", blend: "alpha" } };

function compatible(a: Item, b: Item) {
  const key = (x: Item) => [x.buffer, x.layer, x.page].join(":");
  return key(a) === key(b) && a.material === b.material && a.stage === b.stage;
}
function indices(offsets: number[]) {
  return offsets.flatMap((offset) => [0, 1, 2, 1, 3, 2].map((i) => offset + i));
}
const pair = indices([0, 4]);
const recycled = indices([8, 0]);
console.log(`同缓冲两图：${pair.join()}；复用块：${recycled.join()}`);
if (
  pair.join() !== "0,1,2,1,3,2,4,5,6,5,7,6" ||
  recycled.join() !== "8,9,10,9,11,10,0,1,2,1,3,2"
) throw new Error("索引必须相对各自顶点块");

function runs(items: Item[]) {
  return items.filter((item, i) => !i || !compatible(items[i - 1], item))
    .length;
}
const baseline = Array.from({ length: 100 }, () => icon);
const middle = (item: Item) => runs(baseline.with(49, item));
const checks = [
  runs(baseline),
  middle({ ...icon, frame: "iconB" }),
  middle({ ...icon, page: "other" }),
  middle(ring),
  middle({ ...icon, stage: 1 }),
  middle({ ...icon, buffer: 1 }),
  middle({ ...icon, material: { ...defaults } }),
];
console.log(`100 个 Sprite：${checks.join(" / ")}`);
const between = runs([...baseline.slice(0, 50), label, ...baseline.slice(50)]);
const grouped = runs([...baseline, label]);
console.log(`Label 居中 / 移到末尾：${between} / ${grouped}`);
const wall = Array.from({ length: 200 }, () => [icon, label, ring]);
const interleaved = runs(wall.flat());
const byLayer = runs([0, 1, 2].flatMap((i) => wall.map((entry) => entry[i])));
console.log(`200 项：逐项 ${interleaved} 段，按层 ${byLayer} 段`);
if (
  checks.join() !== "1,1,3,3,3,3,3" || between !== 3 || grouped !== 2 ||
  interleaved !== 600 || byLayer !== 3
) throw new Error("检查同页、材质身份、缓冲与相邻顺序");
