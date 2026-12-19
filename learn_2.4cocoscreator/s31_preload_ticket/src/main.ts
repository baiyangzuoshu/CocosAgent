export {};
const root = "preload-lab/panel";
const children = ["small", "middle", "large"];
const kib = new Map([[root, 8], ["small", 16], ["middle", 64], [
  "large",
  2048,
]]);
const progress: string[] = [];
const files = new Set<string>();
const queue = [root];
for (const id of queue) {
  files.add(id);
  if (id === root) queue.push(...children);
  progress.push(`${files.size}/${queue.length}`);
}
const sizes = Array.from(files, (id) => kib.get(id)!);
const beforeLast = sizes.slice(0, -1).reduce((a, b) => a + b, 0);
const total = sizes.reduce((a, b) => a + b, 0);
console.log("预加载", ...progress, `前三项=${beforeLast}/${total} KiB`);
const cached = { name: root, asyncLoadAssets: true };
const extra = cached.asyncLoadAssets ? children.length : 0;
console.log(`缓存对照 ${cached.name} 新发现依赖=${extra}`);
const marks = [0, 650, 1250, 2000];
const stages = ["预取完成", "取得模板", "实例挂载", "完整画面"];
const elapsed = marks.map((t, i) => `${stages[i]}+${t - marks[0]}`);
console.log("相对毫秒", ...elapsed);
class Page {
  generation = 0;
  state = "空";
  select(id: number, guard: boolean) {
    const token = ++this.generation;
    this.state = "加载中";
    return (ok = true) => {
      if (guard && this.generation !== token) return;
      this.state = ok ? `赛季${id}` : "重试";
    };
  }
  cancel() {
    ++this.generation;
    this.state = "已取消";
  }
}
function replay(guard: boolean) {
  const page = new Page();
  const older = page.select(12, guard);
  const latest = page.select(13, guard);
  latest();
  older();
  return page.state;
}
const stale = replay(false), current = replay(true);
const cancelled = new Page();
const late = cancelled.select(12, true);
cancelled.cancel();
late();
console.log(
  `13先12后 无保护=${stale} 有保护=${current} 关页后=${cancelled.state}`,
);
function aggregate(failed: string) {
  const ready = children.filter((name) => name !== failed);
  if (!ready.includes("large")) return "重试";
  return ready.length === children.length ? "正常" : "占位";
}
const outcomes = [aggregate(""), aggregate("small"), aggregate("large")];
console.log("三项独立任务", ...outcomes);
if (
  progress.join() !== "1/4,2/4,3/4,4/4" || beforeLast !== 88 ||
  total !== 2136 || extra !== 3 || marks[3] - marks[0] !== 2000 ||
  stale !== "赛季12" || current !== "赛季13" || cancelled.state !== "已取消" ||
  outcomes.join() !== "正常,占位,重试"
) throw new Error("检查计数、提交资格和失败策略");
