export {};

const attributes = [{ u: 0, v: 1 }, { u: 1, v: 1 }, { u: 0, v: 0 }];
const weights = [0.5, 0.25, 0.25];
function interpolate(channel: "u" | "v") {
  return attributes.reduce(
    (sum, item, i) => sum + weights[i] * item[channel],
    0,
  );
}
const samplePoint = [interpolate("u"), interpolate("v")];
console.log(`插值UV: ${samplePoint}`);
function budget(width: number, height: number, passes: number, taps: number) {
  const covered = width * height * passes;
  return { covered, samples: covered * taps };
}
const full = budget(1920, 1080, 1, 9),
  two = budget(1920, 1080, 2, 9),
  half = budget(960, 540, 2, 9);
const fourLayers = budget(1920, 1080, 4, 1);
console.log(`全屏位置${full.covered} 四层${fourLayers.covered}`);
console.log(
  `九采样 单次${full.samples} 双Pass${two.samples} 半宽半高双Pass${half.samples}`,
);
const small = { count: 100, side: 32 };
const large = { count: 10, side: 1000 };
function probe(name: string, groups: typeof small[], expected: number) {
  const points = groups.reduce((sum, g) => sum + g.count * 4, 0);
  const covered = groups.reduce((sum, g) => sum + g.side * g.side * g.count, 0);
  console.log(`${name}: 顶点${points} 覆盖${covered}`);
  if (covered !== expected) throw new Error("覆盖与顶点数量不能混用");
}
probe("SmallSprites", [small], 102400);
probe("LargeSprites", [large], 10000000);
probe("同时启用", [small, large], 10102400);
if (
  samplePoint.join() !== "0.25,0.75" || two.samples !== 37324800 ||
  full.samples * 2 !== two.samples || half.samples * 4 !== two.samples ||
  fourLayers.covered !== 8294400
) throw new Error("核对插值、覆盖、Pass 与采样数");
