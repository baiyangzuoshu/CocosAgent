export {};

type RGB = [number, number, number];
const normal = { gray: false };
const grayscale = { gray: true };
const gold: RGB = [200, 100, 20];
const stride = 9;

class Medal {
  material = normal;
  sample = gold;
  tint = 255;
  writes = 0;
  vb = new Float32Array(4 * stride);
  constructor() {
    for (let i = 0; i < 4; i++) this.vb.set([1, 1, 1, 1], i * stride + 5);
  }
  setTint(value: number) {
    if (this.tint === value) return;
    this.tint = value;
    const t = value / 255;
    for (let i = 0; i < 4; ++i) {
      this.vb.set([t, t, t, 1], i * stride + 5);
      this.writes++;
    }
  }
  shade() {
    const [r, g, b] = this.sample;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const src = this.material.gray ? [y, y, y] : this.sample;
    return src.map((v, c) => Math.round(v * this.vb[5 + c])).join();
  }
}

type Case = {
  tint?: number[];
  material?: typeof normal;
  sample?: RGB;
  glow?: [number, number];
};
function claim(label: string, options: Case, expected: string) {
  const medals = [new Medal(), new Medal(), new Medal()];
  const middle = medals[1];
  for (const value of options.tint ?? []) middle.setTint(value);
  middle.material = options.material ?? normal;
  middle.sample = options.sample ?? gold;
  const materials = medals.map((m) => m.material);
  let coverage = medals.length * 64 * 64;
  if (options.glow) {
    materials.push(normal);
    coverage += options.glow[0] * options.glow[1];
  }
  const batches = materials.filter((m, i) => m !== materials[i - 1]).length;
  const report = [middle.shade(), middle.writes, batches, coverage].join(" / ");
  console.log(`${label}：${report}`);
  if (report !== expected) throw new Error(`领取对照失败：${label}`);
}
claim("初始", {}, "200,100,20 / 0 / 1 / 12288");
claim("重复同值", { tint: [128, 128] }, "100,50,10 / 4 / 1 / 12288");
claim(
  "反复改色",
  { tint: [127, 128, 127, 128, 127, 128] },
  "100,50,10 / 24 / 1 / 12288",
);
claim(
  "额外实例",
  { tint: [128], material: { ...normal } },
  "100,50,10 / 4 / 3 / 12288",
);
claim("灰度材质", { material: grayscale }, "115,115,115 / 0 / 3 / 12288");
const grayTile: RGB = [115, 115, 115];
claim("同页灰图", { sample: grayTile }, "115,115,115 / 0 / 1 / 12288");
claim(
  "全屏光晕",
  { sample: grayTile, glow: [1280, 720] },
  "115,115,115 / 0 / 1 / 933888",
);
claim(
  "收紧光晕",
  { sample: grayTile, glow: [128, 128] },
  "115,115,115 / 0 / 1 / 28672",
);
