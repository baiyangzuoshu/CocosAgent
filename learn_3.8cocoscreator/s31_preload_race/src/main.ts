export {};

function preload(roots: string[], graph: Map<string, string[]>) {
  const todo = [...roots];
  const seen = new Set(roots);
  const progress: string[] = [];
  for (const [i, id] of todo.entries()) {
    for (const dep of graph.get(id) ?? []) {
      if (seen.has(dep)) continue;
      seen.add(dep);
      todo.push(dep);
    }
    progress.push(`${i + 1}/${todo.length}`);
  }
  return progress;
}

const graph = new Map([["卡片", ["金币", "宝箱", "徽章"]]]);
const curve = preload(["标题", "卡片"], graph);
console.log("预加载", curve.join(" "));
if (curve.join() !== "1/2,2/5,3/5,4/5,5/5") {
  throw new Error("发现依赖后需要更新分母");
}

function replay(guard: boolean, order: number[]) {
  let revision = 0;
  let picture = "占位";
  let valid = true;
  const history: string[] = [];
  function bind(icon: string) {
    const mine = ++revision;
    picture = "占位";
    return () => {
      if (!valid || (guard && mine !== revision)) return;
      picture = icon;
      history.push(icon);
    };
  }
  const deliveries = [bind("金币"), bind("宝箱")];
  for (const i of order) deliveries[i]();
  const visible = picture;
  const late = bind("徽章");
  ++revision;
  late();
  const afterRecycle = picture;
  const afterDestroy = bind("不应显示");
  valid = false;
  afterDestroy();
  if (picture !== "占位") throw new Error("无效对象不应接收结果");
  return { visible, afterRecycle, history };
}

const order = [1, 0];
const unsafe = replay(false, order);
const safe = replay(true, order);
for (const result of [unsafe, safe]) {
  console.log(
    "上屏",
    result.visible,
    "回收后",
    result.afterRecycle,
    "写入",
    result.history.join("/"),
  );
}
if (
  unsafe.visible !== "金币" || safe.visible !== "宝箱" ||
  safe.afterRecycle !== "占位" || safe.history.length !== 1
) {
  throw new Error("旧请求应被隔离");
}
