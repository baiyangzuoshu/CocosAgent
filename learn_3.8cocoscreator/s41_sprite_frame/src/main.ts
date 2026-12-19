export {};
const atlas = { width: 256 };
const placeholder = { texture: atlas, raw: [100, 100], rect: [100, 100], x: 0 };
const icon = { texture: atlas, raw: [100, 100], rect: [60, 80], x: 64 };
function size(frame: typeof icon, mode: "RAW" | "TRIMMED" | "CUSTOM") {
  return mode === "CUSTOM"
    ? [100, 100]
    : mode === "RAW"
    ? frame.raw
    : frame.rect;
}
for (const mode of ["RAW", "TRIMMED", "CUSTOM"] as const) {
  const before = size(placeholder, mode), after = size(icon, mode);
  console.log(
    `${mode}: ${after.join("×")} 按钮左缘${before[0] + 8}→${after[0] + 8}`,
  );
  if (after.join() !== (mode === "TRIMMED" ? "60,80" : "100,100")) {
    throw new Error("占位尺寸不符");
  }
}
const u = [icon.x, icon.x + icon.rect[0]].map((x) => x / icon.texture.width);
console.log(`同页${placeholder.texture === icon.texture} U=${u.join("..")}`);
if (u.join() !== "0.25,0.484375") throw new Error("采样范围不符");
function geometry(w: number, h: number, inset: number) {
  const [frameW, frameH] = icon.rect;
  const repeats = [
    (w - 2 * inset) / (frameW - 2 * inset),
    (h - 2 * inset) / (frameH - 2 * inset),
  ];
  const extra = inset > 0 ? 2 : 0;
  const [cols, rows] = repeats.map((n) => Math.ceil(n + extra));
  const grid = cols * rows;
  const pairs = [[4, 6], [4 * 4, 9 * 6], [grid * 4, grid * 6], [4, 6]].map(
    (pair) => pair.join("/"),
  );
  return { pairs, visible: w * 0.5 };
}
for (
  const [w, h, tiled] of [[200, 100, "112/168"], [320, 160, "200/300"]] as const
) {
  const { pairs, visible } = geometry(w, h, 10);
  console.log(
    `${w}×${h}: Simple/Sliced/Tiled/Filled ${pairs.join(" ")} 半条宽${visible}`,
  );
  if (pairs.join() !== `4/6,16/54,${tiled},4/6` || visible !== w / 2) {
    throw new Error("几何数量不符");
  }
}
if (geometry(120, 80, 0).pairs[2] !== "8/12") throw new Error("核对无边框分支");
