export {};
type ImageInfo = {
  id: number;
  width: number;
  height: number;
  compressed: boolean;
  linear: boolean;
};
function images(count: number, width = 64): ImageInfo[] {
  return Array.from(
    { length: count },
    (_, id) => ({ id, width, height: 64, compressed: false, linear: true }),
  );
}

function eligible(img: ImageInfo) {
  const packable = !img.compressed && img.width <= 512 && img.height <= 512;
  const sampler = {
    min: img.linear ? "linear" : "nearest",
    mag: "linear",
    mip: "none",
  };
  return packable && sampler.min === "linear" && sampler.mag === "linear" &&
    sampler.mip === "none";
}

function collect(
  input: ImageInfo[],
  enabled: boolean,
  interrupted = false,
  side = 2048,
) {
  let x = 2, y = 2, nextY = 2, pages = 0, places = 0;
  const states: string[] = [], starts: number[] = [];
  const slots = new Map<number, number>();
  for (const img of input) {
    let tex = `source${img.id}`;
    if (enabled && eligible(img)) {
      if (!pages) pages++;
      if (!slots.has(img.id)) {
        if (x + img.width + 2 > side) {
          x = 2;
          y = nextY;
        }
        if (y + img.height + 2 > side) {
          x = 2;
          y = 2;
          nextY = 2;
          pages++;
          slots.clear();
        }
        slots.set(img.id, x);
        nextY = Math.max(nextY, y + img.height + 2);
        x += img.width + 2;
        places++;
      }
      starts.push(slots.get(img.id)! / side);
      tex = `atlas${pages}`;
    }
    states.push(tex);
    if (interrupted) states.push("font");
  }
  const runs = states.filter((s, i) => s !== states[i - 1]).length;
  return { pages, places, starts, runs };
}
const shop = images(50), experiment = images(30);
const sample = collect(shop, true);
console.log(
  `商城 50 张：${collect(shop, false).runs}→${sample.runs} 段，前两张 u=${
    sample.starts.slice(0, 2).join()
  }`,
);
const pairs = [false, true].map((interrupted) =>
  [false, true].map((on) => collect(experiment, on, interrupted).runs).join("→")
);
console.log(`30 张关闭→开启：连续 ${pairs[0]}，交错 ${pairs[1]}`);
const large = collect(images(30, 1024), true);
const nearest = collect(
  experiment.with(14, { ...experiment[14], linear: false }),
  true,
);
const small = collect(experiment, true, false, 200);
console.log(
  `超宽/中间点采样/缩小页：${large.runs}/${nearest.runs}/${small.runs} 段`,
);
const repeat = collect([...experiment, ...experiment], true);
const bytes = repeat.pages * 2048 ** 2 * 4;
console.log(`两轮共 ${repeat.places} 次占位，页净载荷 ${bytes / 2 ** 20} MiB`);
if (
  sample.runs !== 1 || sample.starts[1] !== 68 / 2048 ||
  pairs.join() !== "30→1,60→60" || large.runs !== 30 || nearest.runs !== 3 ||
  small.pages !== 4 || small.runs !== 4 || repeat.places !== 30 ||
  bytes !== 16777216
) throw new Error("请分别检查资格、页位置、状态连续性和复用");
