export {};

type Point = { x: number; y: number };
const size = { x: 300, y: 200 };
function toScreen(p: Point) {
  return { x: (p.x * 3 + 20) / 2 + 10, y: (p.y * 3 + 40) / 2 + 5 };
}
function toWorld(p: Point) {
  return { x: ((p.x - 10) * 2 - 20) / 3, y: ((p.y - 5) * 2 - 40) / 3 };
}
function probe(name: string, anchor: number, rotated: boolean) {
  const origin = { x: size.x * anchor, y: size.y * anchor };
  const source = { x: 75, y: 100 };
  const world = rotated
    ? { x: 400 - 2 * source.y, y: 50 + 2 * source.x }
    : source;
  const screen = toScreen(world);
  const point = toWorld(screen);
  const parent = rotated
    ? { x: (point.y - 50) / 2, y: (400 - point.x) / 2 }
    : point;
  const local = { x: parent.x - origin.x, y: parent.y - origin.y };
  const x = local.x + size.x * anchor, y = local.y + size.y * anchor;
  const inside = x >= 0 && y >= 0 && x <= size.x && y <= size.y;
  const side = x < size.x / 2 ? "自己" : "敌人";
  console.log(
    name,
    `输入${screen.x},${screen.y} 世界${point.x},${point.y} 局部${local.x},${local.y}`,
    inside,
    side,
  );
  if (!inside || x !== source.x || y !== source.y || side !== "自己") {
    throw new Error("空间或锚点换算错误");
  }
  return local.x;
}
const xs = [
  probe("中心", 0.5, false),
  probe("左下", 0, false),
  probe("父级旋转", 0.5, true),
];
if (xs.join() !== "-75,75,-75") throw new Error("比较点应跟随同一图案");
function target(opacity: number, enabled: boolean) {
  const candidates = [{
    id: "TransparentCover",
    enabled,
    width: 300,
    height: 100,
  }, { id: "BottomButton", enabled: true, width: 300, height: 100 }];
  const down = { x: 120, y: 40 };
  const selected = candidates.find((c) =>
    c.enabled && Math.abs(down.x) <= c.width / 2 &&
    Math.abs(down.y) <= c.height / 2
  );
  console.log("遮板", opacity, enabled, "目标", selected?.id);
  return selected?.id;
}
const targets = [target(80, true), target(0, true), target(0, false)];
if (targets.join() !== "TransparentCover,TransparentCover,BottomButton") {
  throw new Error("透明度不应代替输入开关");
}
