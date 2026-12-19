export {};

type Format = "RGBA8" | "ASTC4x4";
function footprint(
  width: number,
  height: number,
  format: Format,
  full: boolean,
) {
  const levels: number[] = [];
  while (true) {
    levels.push(
      format === "RGBA8"
        ? width * height * 4
        : Math.ceil(width / 4) * Math.ceil(height / 4) * 16,
    );
    if (!full || (width === 1 && height === 1)) break;
    width = Math.max(1, Math.floor(width / 2));
    height = Math.max(1, Math.floor(height / 2));
  }
  const bytes = levels.reduce((sum, size) => sum + size, 0);
  console.log(
    `${format} ${levels.length} 级：${bytes} B，${
      (bytes / 2 ** 20).toFixed(2)
    } MiB`,
  );
  return { levels, bytes };
}

function sample(
  u: number,
  filter: "nearest" | "linear",
  wrap: "clamp" | "repeat",
) {
  const texels = [0, 1];
  const n = texels.length;
  const at = (i: number) =>
    texels[
      wrap === "repeat" ? ((i % n) + n) % n : Math.max(0, Math.min(i, n - 1))
    ];
  const x = u * n - 0.5;
  if (filter === "nearest") return at(Math.floor(x + 0.5));
  const lo = Math.floor(x);
  const t = x - lo;
  return at(lo) * (1 - t) + at(lo + 1) * t;
}

const base = footprint(2048, 2048, "RGBA8", false);
const full = footprint(2048, 2048, "RGBA8", true);
const blocks = footprint(2048, 2048, "ASTC4x4", false);
const tiny = footprint(5, 7, "ASTC4x4", true);
const shades = [
  sample(0.375, "nearest", "clamp"),
  sample(0.375, "linear", "clamp"),
  sample(1.25, "nearest", "repeat"),
  sample(1.25, "nearest", "clamp"),
];
console.log("灰度：" + shades.join(" / "));
if (
  base.bytes !== 16777216 || full.bytes !== 22369620 ||
  full.levels.length !== 12 ||
  blocks.bytes !== 4194304
) {
  throw new Error("检查字节单位与最后一级");
}
if (tiny.levels.join() !== "64,16,16") throw new Error("每个 mip 都应独立取整");
if (shades.join() !== "0,0.25,0,1") throw new Error("检查纹素中心和越界寻址");
