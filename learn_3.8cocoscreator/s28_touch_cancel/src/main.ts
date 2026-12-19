export {};

type Point = { x: number; y: number };
const start = { x: 240, y: 120 };
const center = { x: 100, y: 60 };
function toUI(p: Point): Point {
  return { x: (p.x - 40) / 2, y: p.y / 2 };
}

function hit(p: Point) {
  const world = toUI(p);
  const x = world.x - center.x + 64 * 0.5;
  const y = world.y - center.y + 40 * 0.5;
  return x >= 0 && x <= 64 && y >= 0 && y <= 40;
}

function gesture(
  name: string,
  offsets: number[],
  cancelInner = true,
  cover = false,
) {
  const trace: string[] = [];
  const origin = toUI(start);
  const claimed = !cover && hit(start);
  let pressed = claimed;
  let moved = false;
  if (claimed) trace.push("START");
  let screen = start;
  for (const dy of offsets) {
    if (!claimed) break;
    screen = { x: start.x, y: start.y + dy };
    const current = toUI(screen);
    const distance = Math.hypot(current.x - origin.x, current.y - origin.y);
    if (cancelInner && distance > 7 && !moved) {
      trace.push("CANCEL*");
      pressed = false;
      moved = true;
    }
  }
  if (claimed) {
    if (!hit(screen)) trace.push("CANCEL");
    else if (!moved) {
      trace.push("END");
      if (pressed) trace.push("CLICK");
    }
  }
  const result = trace.join(" ") || "未命中按钮";
  console.log(name, result);
  return result;
}

const edge = gesture("移动14", [14]);
const over = gesture("移动16", [16]);
const back = gesture("越界再回起点", [16, 18, 0]);
const off = gesture("关闭内层取消", [16], false);
const outside = gesture("松手在框外", [42], false);
const blocked = gesture("透明层拦截", [14], true, true);
if (
  edge !== "START END CLICK" || over !== "START CANCEL*" || back !== over ||
  off !== edge ||
  outside !== "START CANCEL" || blocked !== "未命中按钮" || hit(toUI(start))
) {
  throw new Error("检查坐标空间、起点距离、按压状态与松手命中");
}
