export {};

const shared = { effect: "reward", brightness: 1 };
const base = {
  texture: "icons",
  layer: 1,
  buffer: 0,
  stage: "disabled",
  material: shared,
  tint: "white",
  zero: false,
};
type Item = typeof base;

function key(item: Item) {
  return item.zero ? 0 : `${item.buffer}:${item.layer}:${item.texture}`;
}

function diagnose(items: Item[]) {
  let batches = items.length ? 1 : 0;
  const breaks: string[] = [];
  for (let i = 1; i < items.length; ++i) {
    const a = items[i - 1];
    const b = items[i];
    const reasons: string[] = [];
    if (key(a) !== key(b)) {
      for (const field of ["texture", "layer", "buffer"] as const) {
        if (a[field] !== b[field]) reasons.push(field);
      }
      if (a.zero !== b.zero) reasons.push("hash");
    }
    if (key(b) === 0) reasons.push("zero");
    if (a.material !== b.material) reasons.push("material");
    if (a.stage !== b.stage) reasons.push("stage");
    if (reasons.length) {
      batches++;
      breaks.push(`${i}→${i + 1}:${reasons.join("+")}`);
    }
  }
  return `${batches} 批；${breaks.join(" ") || "无断点"}`;
}

const tests: [string, Partial<Item>, string][] = [
  ["只调色", { tint: "gray" }, ""],
  ["同名实例", { material: { ...shared } }, "material"],
  ["另一纹理", { texture: "gift" }, "texture"],
  ["另一层", { layer: 2 }, "layer"],
  ["另一缓冲", { buffer: 1 }, "buffer"],
  ["切换模板", { stage: "enabled" }, "stage"],
  [
    "两个差异",
    { texture: "gift", material: { ...shared } },
    "texture+material",
  ],
];
for (const [label, change, reason] of tests) {
  const result = diagnose([base, { ...base, ...change }, base]);
  console.log(`${label}：${result}`);
  const expected = reason
    ? `3 批；1→2:${reason} 2→3:${reason}`
    : "1 批；无断点";
  if (result !== expected) throw new Error(label);
}
const zero = { ...base, zero: true };
const forced = diagnose([zero, zero]);
console.log(`两个零哈希：${forced}`);
if (forced !== "2 批；1→2:zero") throw new Error("零哈希不能当作可复用状态");
