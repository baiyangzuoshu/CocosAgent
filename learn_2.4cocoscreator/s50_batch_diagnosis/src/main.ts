export {};
const ordinary = { program: "ui", blend: "alpha" };
const normal = {
  texture: "atlas",
  mat: ordinary,
  tint: 255,
  layer: 1,
  stencil: 0,
  buffer: 0,
};
type Sprite = typeof normal;
const highlight = { ...normal, mat: { program: "flash", blend: "alpha" } };

function same(a: Sprite, b: Sprite) {
  const material = (s: Sprite) =>
    [s.texture, s.mat.program, s.mat.blend].join(":");
  return material(a) === material(b) && a.layer === b.layer &&
    a.buffer === b.buffer && a.stencil === b.stencil;
}

function lengths(row: Sprite[]) {
  const counts: number[] = [];
  row.forEach((item, i) => {
    if (!i || !same(row[i - 1], item)) counts.push(1);
    else counts[counts.length - 1]++;
  });
  return counts;
}
function probe(index: number, item = highlight) {
  const row = Array<Sprite>(30).fill(normal);
  row.splice(Math.max(0, Math.min(row.length, index)), 0, item);
  return row;
}
function firstBoundary(row: Sprite[]) {
  let lo = 1, hi = row.length + 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (lengths(row.slice(0, mid)).length > 1) hi = mid;
    else lo = mid + 1;
  }
  return lo <= row.length ? lo : 0;
}
const list = Array<Sprite>(40).fill(normal).with(19, highlight);
const first = firstBoundary(list);
console.log(
  `第 20 个按钮：${lengths(list).join("+")}，首个边界 ${first - 1}→${first}`,
);
const tests = [
  probe(0),
  probe(15),
  probe(30),
  probe(15, normal),
  probe(15, { ...normal, stencil: 1 }),
];
const result = tests.map((r) => lengths(r).length);
console.log(`队首/居中/队尾/恢复/模板：${result.join("/")}`);
const reset = [
  { tint: 100 },
  { texture: "loose" },
  { mat: { ...ordinary } },
  { mat: { ...ordinary, blend: "add" } },
  { layer: 2 },
  { buffer: 1 },
];
const groups = reset.map((change) =>
  lengths(probe(15, { ...normal, ...change })).length
);
console.log(`颜色/纹理/同值新材质/加法/分组/缓冲：${groups.join("/")}`);
if (
  lengths(list).join() !== "19,1,20" || first !== 20 ||
  firstBoundary(tests[3]) !== 0 || result.join() !== "2,3,2,1,3" ||
  groups.join() !== "1,3,1,3,3,3"
) throw new Error("检查特殊项两侧的条件");
