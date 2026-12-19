export {};

type Stop = "完整" | "Inner截停" | "Outer截停";
function emitTouch(policy: Stop) {
  const path = ["Outer", "Middle", "Inner"];
  const target = path[path.length - 1];
  const event = {
    target,
    currentTarget: target,
    phase: 0,
    propagationStopped: false,
  };
  function stopHere() {
    event.propagationStopped = true;
  }
  const log: string[] = [];
  function invoke(name: string, table: "捕" | "普", phase: number) {
    event.currentTarget = name;
    event.phase = phase;
    if (event.target !== "Inner") throw new Error("传播中改变了目标");
    log.push(`${event.currentTarget}${table}${event.phase}`);
    if (
      (policy === "Outer截停" && table === "捕" && name === "Outer") ||
      (policy === "Inner截停" && table === "普" && name === "Inner")
    ) stopHere();
  }
  const parents = path.slice(0, -1);
  for (const node of parents) {
    invoke(node, "捕", 1);
    if (event.propagationStopped) break;
  }
  if (!event.propagationStopped) {
    invoke(target, "捕", 2);
    invoke(target, "普", 2);
  }
  if (!event.propagationStopped) {
    for (const node of parents.reverse()) {
      invoke(node, "普", 3);
      if (event.propagationStopped) break;
    }
  }
  console.log(policy, log.join(" "));
  return log;
}
const full = emitTouch("完整"),
  inner = emitTouch("Inner截停"),
  outer = emitTouch("Outer截停");
if (
  full.join() !== "Outer捕1,Middle捕1,Inner捕2,Inner普2,Middle普3,Outer普3" ||
  inner.length !== 4 || outer.join() !== "Outer捕1"
) throw new Error("阶段或停止位置错误");
function registrations(fresh: boolean, cleanup: boolean) {
  const table = new Set<() => void>();
  let calls = 0;
  const once = () => {
    calls++;
  };
  for (let round = 0; round < 3; round++) {
    const fn = fresh ? () => once() : once;
    table.add(fn);
    if (cleanup && round < 2) table.delete(fn);
  }
  for (const fn of table) fn();
  return calls;
}
const counts = [
  registrations(false, false),
  registrations(true, false),
  registrations(true, true),
];
console.log("固定函数/新闭包/成对退订", counts.join("/"));
if (counts.join() !== "1,3,1") throw new Error("监听身份错误");
const customCapture = true;
const list = [{ name: "ShopList", capture: true }, {
  name: "BuyButton",
  capture: false,
}];
const captures = list.filter((node) => customCapture && node.capture);
const regular = list.filter((node) => !captures.includes(node)).reverse();
console.log(
  "自定义冒泡事件",
  captures.concat(regular).map((node) => node.name).join("/"),
);
if (
  captures.length !== Number(customCapture) || regular[0].name !== "BuyButton"
) throw new Error("监听表选择错误");
