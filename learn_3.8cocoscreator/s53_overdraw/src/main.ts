export {};
const targets = [[1280, 720], [1920, 1080], [2560, 1440]];
const budgets = targets.map(([w, h]) => w * h * 6);
console.log(`六层 720p / 1080p / 1440p：${budgets.join(" / ")}`);

function layers(
  count: number,
  scale = 1,
  opacity = 150,
  width = 1920,
  height = 1080,
  taps = 1,
) {
  const items = Array.from(
    { length: 8 },
    (_, i) => ({
      active: i < count,
      alpha: opacity / 255,
      parentAlpha: 1,
      scale,
      page: "A",
    }),
  );
  const visible = items.filter((n) =>
    n.active && n.parentAlpha * n.alpha > 1e-6
  );

  const area = visible.reduce(
    (total, n) => total + width * n.scale * height * n.scale,
    0,
  );
  const runs =
    visible.filter((item, i) => !i || item.page !== visible[i - 1].page).length;
  return { runs, area, samples: area * taps };
}
const groups = [1, 4, 8].map((n) => layers(n));
console.log(
  `1080p 段/覆盖：${groups.map((g) => `${g.runs}/${g.area}`).join(" ")}`,
);
const small = layers(8, 0.5), half = layers(8, 1, 150, 960, 540);
console.log(`八层半边长 / 半宽高目标：${small.area} / ${half.area}`);
const opacity = [150, 50, 0].map((alpha) => layers(1, 1, alpha).area);
console.log(`整层 150 / 50 / 0：${opacity.join(" / ")}`);
const large = 1024 ** 2, center = 100 ** 2;
const shade = [1, 4].map((taps) => layers(4, 1, 150, 1920, 1080, taps).samples);
console.log(
  `透明留边：${large} → ${center}；四层一次 / 四次采样：${shade.join(" / ")}`,
);
if (
  budgets.join() !== "5529600,12441600,22118400" ||
  groups.some((g) => g.runs !== 1) ||
  groups.map((g) => g.area).join() !== "2073600,8294400,16588800" ||
  small.area !== 4147200 || half.area !== small.area ||
  opacity.join() !== "2073600,2073600,0" ||
  shade.join() !== "8294400,33177600" || large - center !== 1038576
) throw new Error("检查目标尺寸、可见层数、采样数与覆盖范围");
