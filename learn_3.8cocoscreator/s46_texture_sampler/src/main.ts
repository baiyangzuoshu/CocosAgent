export {};
const MiB = 1024 ** 2;
type Picture = { file: string; side: number; fileKiB: number };
const images: Picture[] = [
  { file: "solid-1024.png", side: 1024, fileKiB: 12 },
  { file: "noise-1024.png", side: 1024, fileKiB: 120 },
  { file: "photo-2048.png", side: 2048, fileKiB: 800 },
];
function levels(side: number, bytesPerTexel: number) {
  const result: number[] = [];
  for (let n = side; n > 0; n = Math.floor(n / 2)) {
    result.push(n * n * bytesPerTexel);
  }
  return result;
}
const basic = images.map(({ file, side, fileKiB }) => {
  const bytes = levels(side, 4)[0];
  console.log(`${file}：${fileKiB} KiB → ${bytes / MiB} MiB`);
  return bytes;
});
const sizes = [4, 3, 2, 1].map((b) => levels(2048, b)[0] / MiB);
const mip = levels(2048, 4);
const full = mip.reduce((a, b) => a + b, 0);
console.log(
  `2048 各格式：${
    sizes.join(" / ")
  } MiB；RGBA 完整链：${mip.length} 级 ${full} B`,
);
if (
  basic.join() !== "4194304,4194304,16777216" || sizes.join() !== "16,12,8,4" ||
  mip.length !== 12 || full !== 22369620
) throw new Error("格式或级数算错");

const texture = [0, 200];
type Sampler = { linear: boolean; repeat: boolean };
function read(data: number[], sampler: Sampler, u: number) {
  const at = (i: number) =>
    data[
      sampler.repeat
        ? (i % data.length + data.length) % data.length
        : Math.max(0, Math.min(i, data.length - 1))
    ];
  const x = u * data.length - 0.5, i = Math.floor(x), f = x - i;
  return sampler.linear
    ? at(i) * (1 - f) + at(i + 1) * f
    : at(Math.floor(x + 0.5));
}
const nearest = { linear: false, repeat: false };
const linear = { ...nearest, linear: true };
const probes = [
  read(texture, nearest, 0.375),
  read(texture, linear, 0.375),
  read(texture, linear, 1.25),
  read(texture, { ...linear, repeat: true }, 1.25),
];
console.log(`同一数据换采样描述：${probes.join(" / ")}`);
const astc = (w: number, h: number) => Math.ceil(w / 4) * Math.ceil(h / 4) * 16;
console.log(
  `ASTC 4×4：2048² 用 ${astc(2048, 2048) / MiB} MiB，5×7 用 ${astc(5, 7)} B`,
);
if (astc(2048, 2048) !== 4 * MiB || astc(5, 7) !== 64) {
  throw new Error("块压缩按两个轴各自进位");
}

if (probes.join() !== "0,50,200,0") throw new Error("检查像素中心、插值和边界");
const portrait = levels(4096, 4)[0] / MiB;
function transition(parallel: number) {
  let resident = portrait, peak = resident;
  for (let left = 3; left > 0; left -= parallel) {
    const incoming = Math.min(parallel, left) * portrait;
    resident += incoming;
    peak = Math.max(peak, resident + incoming);
  }
  return peak;
}
const peaks = [transition(3), transition(1)];
console.log(
  `立绘每张 ${portrait} MiB；三张并行 / 逐张峰值：${peaks.join(" / ")} MiB`,
);
if (portrait !== 64 || peaks.join() !== "448,320") {
  throw new Error("检查新旧页和解码副本是否同时存在");
}
