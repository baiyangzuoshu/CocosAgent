export {};

type Mode = "RAW" | "TRIMMED" | "CUSTOM";
type Frame = {
  texture: object;
  raw: number;
  rect: number;
  offset: number;
  u: number;
};
const atlas = {};
const bronze: Frame = { texture: atlas, raw: 64, rect: 48, offset: 0, u: 0 };
const gold: Frame = { texture: atlas, raw: 80, rect: 60, offset: 4, u: 0.25 };

function swap(previous: Frame, next: Frame) {
  if (previous === next) {
    return { frameChanged: false, textureChanged: false, u: previous.u };
  }
  return {
    frameChanged: true,
    textureChanged: previous.texture !== next.texture,
    u: next.u,
  };
}
function size(mode: Mode, frame: Frame, current: number) {
  if (mode === "RAW") return frame.raw;
  if (mode === "TRIMMED") return frame.rect;
  return current;
}
function edges(width: number, frame: Frame, trim: boolean) {
  const half = width / 2;
  if (trim) return [-half, half];
  const inset = (frame.raw - frame.rect) / 2;
  const scale = width / frame.raw;
  return [
    -half + (frame.offset + inset) * scale,
    half + (frame.offset - inset) * scale,
  ];
}

for (
  const [mode, expected] of [["RAW", 80], ["TRIMMED", 60], [
    "CUSTOM",
    64,
  ]] as const
) {
  const before = size(mode, bronze, 64);
  const after = size(mode, gold, before);
  console.log(`${mode}=${after} (before=${before})`);
  if (after !== expected) throw new Error(`${mode} 宽度不符`);
}
for (
  const [trim, left, right] of [[true, -32, 32], [false, -20.8, 27.2]] as const
) {
  const [l, r] = edges(64, gold, trim);
  console.log(`trim=${trim} edges=${+l.toFixed(2)},${+r.toFixed(2)}`);
  if (Math.abs(l - left) > 1e-6 || Math.abs(r - right) > 1e-6) {
    throw new Error("裁边计算错误");
  }
}
const differentTexture = { ...gold, texture: {} };
for (
  const [name, next, frame, texture] of [
    ["sameFrame", bronze, false, false],
    ["sameTexture", gold, true, false],
    ["newTexture", differentTexture, true, true],
  ] as const
) {
  const state = swap(bronze, next);
  console.log(name, state);
  if (
    state.frameChanged !== frame || state.textureChanged !== texture ||
    state.u !== next.u
  ) {
    throw new Error(`${name} 帧与纹理判断不符`);
  }
}
