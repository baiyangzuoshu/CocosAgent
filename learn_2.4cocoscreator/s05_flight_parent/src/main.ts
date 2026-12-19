export {};
type NodeState = { active: boolean; children: NodeState[]; name: string };
const child = (name: string, active = true): NodeState => ({
  name,
  active,
  children: [],
});
const dot = child("RedPoint", false);
const start = child("StartButton");
start.children.push(child("Text"), dot, child("Icon"));
const panel = child("MainPanel", false);
panel.children.push(start);
function probe(label: string) {
  const live = panel.active && start.active;
  const state = [start.active, live, live && dot.active].map(Number).join();
  console.log(`${label}:`, state);
  return state;
}
const hidden = probe("MainPanel 关闭");
panel.active = true;
const visible = probe("MainPanel 恢复");
let comparisons = 0;
function getChildByName(name: string) {
  for (const item of start.children) {
    ++comparisons;
    if (item.name === name) return item;
  }
  return null;
}
const icon = getChildByName("Icon");
const once = comparisons;
const again = getChildByName("Icon");
console.log("两次查找 / 缓存一次:", comparisons, "/", once);
if (
  !icon || icon !== again || hidden !== "1,0,0" || visible !== "1,1,0" ||
  comparisons !== 6 || once !== 3
) throw new Error("活动状态和查询范围不符");
