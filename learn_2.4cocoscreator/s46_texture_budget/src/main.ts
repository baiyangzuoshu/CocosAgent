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

const texture = { data: [0, 200], linear: false, repeat: false };
const first = { texture }, second = { texture };
function read(frame: typeof first, u: number) {
  const { data, repeat, linear } = frame.texture;
  const at = (i: number) =>
    data[
      repeat
        ? (i % data.length + data.length) % data.length
        : Math.max(0, Math.min(data.length - 1, i))
    ];
  const x = u * data.length - 0.5, left = Math.floor(x), f = x - left;
  return linear
    ? at(left) * (1 - f) + at(left + 1) * f
    : at(Math.floor(x + 0.5));
}
const probes = [read(second, 0.375)];
first.texture.linear = true;
probes.push(read(second, 0.375), read(second, 1.25));
first.texture.repeat = true;
probes.push(read(second, 1.25));
console.log(`共享纹理的另一帧：${probes.join(" / ")}`);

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
