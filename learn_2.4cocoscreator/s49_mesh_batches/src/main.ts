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
  const hash = (x: Item) =>
    [x.page, x.material.program, x.material.blend].join(":");
  return hash(a) === hash(b) && a.layer === b.layer && a.stage === b.stage &&
    a.buffer === b.buffer;
}
function indices(count: number) {
  const result: number[] = [];
  let vertices = 0;
  for (let i = 0; i < count; ++i) {
    for (const index of [0, 1, 2, 1, 3, 2]) result.push(vertices + index);
    vertices += 4;
  }
  return result;
}
const pair = indices(2);
const perBuffer = Math.floor(65535 / 4);
console.log(`同缓冲两图：${pair.join()}；满缓冲可放 ${perBuffer} 个`);
if (perBuffer !== 16383 || pair.join() !== "0,1,2,1,3,2,4,5,6,5,7,6") {
  throw new Error("检查顶点基址与容量");
}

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
  checks.join() !== "1,1,3,3,3,3,1" || between !== 3 || grouped !== 2 ||
  interleaved !== 600 || byLayer !== 3
) throw new Error("检查同页、材质身份、缓冲与相邻顺序");
