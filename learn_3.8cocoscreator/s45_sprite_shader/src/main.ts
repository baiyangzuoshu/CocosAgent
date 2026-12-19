export {};

type RGBA = [number, number, number, number];
const weights = [0.5, 0.25, 0.25];
const uvs = [[0, 1], [1, 1], [0, 0]];
const uv = [0, 1].map((axis) =>
  weights.reduce((sum, w, i) => sum + w * uvs[i][axis], 0)
);
console.log(`uv=${uv}`);
if (uv[0] !== 0.25 || uv[1] !== 0.75) throw new Error("UV 插值错误");

const texel: RGBA = [0.8, 0.4, 0.2, 0.8];
const tint: RGBA = [1, 0.5, 0.25, 0.5];
const neutral: RGBA = [1, 1, 1, 0.5];
function shade(gray: boolean, color: RGBA, threshold?: number): RGBA | null {
  let [r, g, b, a] = texel;
  if (gray) {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = g = b = y;
  }
  const out: RGBA = [r * color[0], g * color[1], b * color[2], a * color[3]];
  if (threshold !== undefined && out[3] < threshold) return null;
  return out;
}
function check(name: string, got: RGBA | null, expected: RGBA | null) {
  console.log(
    `${name}: ${got ? got.map((n) => +n.toFixed(5)).join() : "discard"}`,
  );
  if (
    got && expected && got.every((v, i) => Math.abs(v - expected[i]) < 1e-6)
  ) return;
  if (got !== null || expected !== null) {
    throw new Error(`${name} 颜色或丢弃状态不符`);
  }
}
const orange: RGBA = [0.4706, 0.2353, 0.11765, 0.4];
const tinted = shade(false, tint)!;
check("normal+tint", tinted, [0.8, 0.2, 0.05, 0.4]);
const reversed = 0.2126 * tinted[0] + 0.7152 * tinted[1] + 0.0722 * tinted[2];
check("tint+gray", [reversed, reversed, reversed, tinted[3]], [
  0.31673,
  0.31673,
  0.31673,
  0.4,
]);
check("gray+tint", shade(true, tint), orange);
check("gray+neutral", shade(true, neutral), [0.4706, 0.4706, 0.4706, 0.4]);
check("threshold=0.5", shade(true, tint, 0.5), null);
check("threshold=0.4", shade(true, tint, 0.4), orange);
