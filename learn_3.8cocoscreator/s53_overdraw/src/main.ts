export {};

type Mode = "full" | "discard" | "tight" | "hidden";
function draw(mode: Mode, scale = 1) {
  const w = 8 * scale, h = 4 * scale;
  const pixels = new Float64Array(w * h);
  let quads = 0, samples = 0, kept = 0;
  for (let layer = 0; layer < 4; layer++) {
    const base = layer === 0;
    const opacity = base ? 1 : mode === "hidden" ? 0 : 0.5;
    if (opacity === 0) continue;
    quads++;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const inside = x >= w / 4 && x < w * 3 / 4 && y >= h / 4 &&
          y < h * 3 / 4;
        if (!base && mode === "tight" && !inside) continue;
        samples++;
        const textureAlpha = base || inside ? 1 : 0;
        const a = textureAlpha * opacity;
        if (mode === "discard" && a < 0.5) continue;
        kept++;
        const index = y * w + x;
        const src = base ? 1 : 0;
        pixels[index] = src * a + pixels[index] * (1 - a);
      }
    }
  }
  const report = [quads, samples, kept, samples / pixels.length].join(" / ");
  console.log(`${mode} ${w}×${h}：${report}`);
  return { report, pixels };
}
const full = draw("full");
const discard = draw("discard");
const tight = draw("tight");
const hidden = draw("hidden");
const large = draw("full", 2);
if (
  full.report !== "4 / 128 / 128 / 4" ||
  discard.report !== "4 / 128 / 56 / 4" ||
  tight.report !== "4 / 56 / 56 / 1.75"
) {
  throw new Error("区分几何覆盖与采样后丢弃");
}
if (
  hidden.report !== "1 / 32 / 32 / 1" || large.report !== "4 / 512 / 512 / 4"
) {
  throw new Error("检查透明度或分辨率");
}
if (
  full.pixels.some((v, i) =>
    v !== discard.pixels[i] || v !== tight.pixels[i]
  ) ||
  full.pixels[10] !== 0.125 || hidden.pixels[10] !== 1
) {
  throw new Error("优化改变了可见区域或对照组失效");
}
