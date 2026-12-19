export {};
function iterate(
  label: string,
  swap: boolean,
  adjust: boolean,
  earlyReturn: boolean,
) {
  const queue = ["A", "B", "C"];
  const trace: string[] = [];
  let i = 0;
  function update(name: string) {
    trace.push(name);
    if (name !== "A") return;
    trace.push("disable");
    const pos = queue.indexOf(name);
    if (swap) {
      queue[pos] = queue[queue.length - 1];
      queue.pop();
    } else queue.splice(pos, 1);
    if (adjust && pos <= i) --i;
    if (earlyReturn) return;
    trace.push("A尾");
  }
  for (; i < queue.length; ++i) update(queue[i]);
  console.log(`${label}:`, trace.join(" "));
  return trace.join();
}
const traces = [
  iterate("尾项补位", true, true, false),
  iterate("有序移除", false, true, false),
  iterate("遗漏游标修正", true, false, false),
  iterate("显式返回", true, true, true),
];
if (
  traces.join("|") !==
    "A,disable,A尾,C,B|A,disable,A尾,B,C|A,disable,A尾,B|A,disable,C,B"
) throw new Error("检查当前函数的返回与外部游标");
