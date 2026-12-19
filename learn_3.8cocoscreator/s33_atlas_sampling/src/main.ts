export {};

type Texture = { width: number; height: number };
type Frame = {
  texture: Texture;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
};

function uv(frame: Frame) {
  const { x, y, width, height, rotated, texture: tex } = frame;
  const left = x / tex.width;
  const top = y / tex.height;
  const right = (x + (rotated ? height : width)) / tex.width;
  const bottom = (y + (rotated ? width : height)) / tex.height;
  if (left < 0 || top < 0 || right > 1 || bottom > 1) {
    throw new Error("取样区域越界");
  }
  return rotated
    ? [left, top, left, bottom, right, top, right, bottom]
    : [left, bottom, right, bottom, left, top, right, top];
}

const sheet = { width: 256, height: 128 };
const gold = {
  texture: sheet,
  x: 64,
  y: 32,
  width: 64,
  height: 32,
  rotated: false,
};
const chest = { ...gold, x: 128, rotated: true };
const atlas = new Map<string, Frame>([["gold", gold], ["chest", chest]]);
const textures = new Set<Texture>();
for (const [key, frame] of atlas) {
  textures.add(frame.texture);
  console.log(key, uv(frame).join(","));
}
const bytes = [...textures].reduce(
  (sum, tex) => sum + tex.width * tex.height * 4,
  0,
);
console.log("帧", atlas.size, "纹理", textures.size, "RGBA8 字节", bytes);
if (
  uv(gold).join() !== "0.25,0.5,0.5,0.5,0.25,0.25,0.5,0.25" ||
  uv(chest).join() !== "0.5,0.25,0.5,0.75,0.625,0.25,0.625,0.75"
) {
  throw new Error("核对旋转标记、宽高和顶点次序");
}
if (
  atlas.get("gold") !== gold || atlas.has("gold.png") || textures.size !== 1 ||
  bytes !== 131072
) {
  throw new Error("检查帧键和共享纹理身份");
}
