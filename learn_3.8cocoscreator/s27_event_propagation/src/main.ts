export {};

class Part {
  constructor(readonly name: string, readonly parent?: Part) {}
}
const board = new Part("榜");
const card = new Part("卡", board);
const claim = new Part("领", card);

type Visit = {
  target: Part;
  current: Part;
  phase: 1 | 2 | 3;
  stopped: boolean;
};

type Handler = (visit?: Visit) => void;
function trial(mode: "emit" | "不冒泡" | "冒泡" | "卡捕获截停") {
  const trace: string[] = [];
  const capture = new Map<Part, Handler>();
  const regular = new Map<Part, Handler>();
  for (const part of [board, card, claim]) {
    capture.set(part, (event) => {
      if (!event) throw new Error("捕获需要事件上下文");
      trace.push(`${event.current.name}捕${event.phase}`);
      if (part === card && mode === "卡捕获截停") event.stopped = true;
    });
    regular.set(
      part,
      (event) => trace.push(`${part.name}普${event?.phase ?? ""}`),
    );
  }

  function dispatch(target: Part, bubbles: boolean) {
    const ancestors: Part[] = [];
    for (let node = target.parent; node; node = node.parent) {
      ancestors.push(node);
    }
    const event: Visit = { target, current: target, phase: 1, stopped: false };
    for (const node of [...ancestors].reverse()) {
      event.current = node;
      capture.get(node)?.(event);
      if (event.stopped) return;
    }
    event.phase = 2;
    event.current = target;
    capture.get(target)?.(event);
    regular.get(target)?.(event);
    if (!bubbles || event.stopped) return;
    event.phase = 3;
    for (const node of ancestors) {
      event.current = node;
      regular.get(node)?.(event);
      if (event.stopped) return;
    }
  }
  if (mode === "emit") regular.get(claim)?.();
  else dispatch(claim, mode !== "不冒泡");
  console.log(mode, trace.join(" "));
  return trace.join(" ");
}

const local = trial("emit");
const direct = trial("不冒泡");
const bubble = trial("冒泡");
const stopped = trial("卡捕获截停");
if (
  local !== "领普" || direct !== "榜捕1 卡捕1 领捕2 领普2" ||
  bubble !== `${direct} 卡普3 榜普3` ||
  stopped !== "榜捕1 卡捕1"
) {
  throw new Error("检查投递入口、捕获顺序、目标阶段和冒泡条件");
}
