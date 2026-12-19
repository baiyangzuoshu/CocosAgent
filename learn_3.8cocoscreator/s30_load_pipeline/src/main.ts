export {};
type Frame = { id: string; texture: object };
type Done = (result: Frame | null) => void;
const icon = "load-lab/icon-a/spriteFrame";
const catalog = new Map([[icon, "A"], ["load-lab/icon-b/spriteFrame", "B"], [
  "load-lab/v1.2",
  "V",
]]);
function loadResKey(key: string) {
  return catalog.has(key) ? key : key.replace(/\.[^./]+$/, "");
}
const assets = new Map<string, Frame>();
const inflight = new Map<string, Done[]>();
const callbacks: (() => void)[] = [];
let fetches = 0;
function load(path: string, done: Done) {
  const id = catalog.get(path);
  if (!id) {
    callbacks.push(() => done(null));
    return;
  }
  const cached = assets.get(id);
  if (cached) {
    callbacks.push(() => done(cached));
    return;
  }
  const waiting = inflight.get(id);
  if (waiting) {
    waiting.push(done);
    return;
  }
  inflight.set(id, [done]);
  fetches++;
}
function finish(id: string) {
  const waiting = inflight.get(id);
  if (!waiting) throw new Error("没有在途请求");
  inflight.delete(id);
  const frame = { id, texture: {} };
  assets.set(id, frame);
  for (const fn of waiting) callbacks.push(() => fn(frame));
}
function flush() {
  for (const cb of callbacks.splice(0)) cb();
}
const trace = ["提交"];
const first: Frame[] = [];
const path = loadResKey(icon + ".png");
for (let n = 0; n < 30; n++) {
  load(n === 0 ? path : icon, (f) => {
    if (!f) throw new Error("缺少图标");
    if (!first.length) trace.push("回调");
    first.push(f);
  });
}
trace.push("返回");
if (first.length) throw new Error("提交时还不能读取结果");
finish("A");
flush();
console.log(
  "冷开",
  trace.join(" → "),
  `交付=${first.length} 取件=${fetches} 帧=${new Set(first).size}`,
);
let hits = 0;
for (let n = 0; n < 30; n++) {
  load(icon, (f) => {
    if (f === first[n]) hits++;
  });
}
if (hits) throw new Error("热命中也不能内联交付");
flush();
console.log(`热开 同对象=${hits} 累计取件=${fetches}`);
class Item {
  ticket = 0;
  label = "占位";
  bind(key: string) {
    const mine = ++this.ticket;
    this.label = "加载中";
    load(key, (f) => {
      if (mine === this.ticket) this.label = f?.id ?? "重试";
    });
  }
  unuse() {
    ++this.ticket;
    this.label = "占位";
  }
}
const item7 = new Item();
item7.bind("load-lab/not-exists/spriteFrame");
flush();
const error = item7.label;
item7.bind(icon);
item7.unuse();
flush();
const cancelled = item7.label;
assets.delete("A");
item7.bind(icon);
item7.unuse();
item7.bind("load-lab/icon-b/spriteFrame");
finish("B");
flush();
finish("A");
flush();
console.log(`Item#7 错键=${error} 取消=${cancelled} B先A后=${item7.label}`);
const dotted = loadResKey("load-lab/v1.2");
console.log("旧入口点号键", dotted);
if (
  trace.join() !== "提交,返回,回调" || first.length !== 30 ||
  new Set(first).size !== 1 || hits !== 30 || fetches !== 3 ||
  error !== "重试" || cancelled !== "占位" || item7.label !== "B" ||
  dotted !== "load-lab/v1.2"
) throw new Error("检查任务合并、兼容键和槽位代次");
