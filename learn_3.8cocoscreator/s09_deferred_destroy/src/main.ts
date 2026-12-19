export {};
const panel = { active: true, dead: false, pending: false };
const close = { active: true, dead: false, interactable: true };
const redPoint = { active: false };
let clock = true;
function observe(label: string) {
  const inTree = panel.active && close.active;
  const bits = [
    close.active,
    inTree,
    inTree && close.interactable,
    panel.active && clock,
    panel.active && redPoint.active,
  ].map(Number).join();
  console.log(`${label}:`, bits);
  return bits;
}
clock = false;
const states = [observe("只停倒计时")];
clock = true;
close.interactable = false;
states.push(observe("只禁止点击"));
close.interactable = true;
panel.active = false;
states.push(observe("关闭面板"));
panel.active = true;
states.push(observe("重新打开"));
function request() {
  if (panel.pending || panel.dead) return false;
  panel.pending = true;
  return true;
}
function destroy() {
  if (!request()) return false;
  panel.active = false;
  return true;
}
function valid(target: { dead: boolean; pending?: boolean }) {
  return [!target.dead, !target.dead && !target.pending].map(Number).join("");
}
function log(label: string) {
  const test = `${valid(panel)} ${valid(close)}`;
  console.log(`${label}:`, test);
  return test;
}
const result = destroy();
console.log("销毁返回:", String(result));
const before = log("申请后");
if (panel.pending) {
  close.dead = true;
  panel.dead = true;
}
const after = log("清理后");
if (
  result !== true || before !== "10 11" || after !== "00 00" ||
  states.join("|") !== "1,1,1,0,0|1,1,0,1,0|1,0,0,0,0|1,1,1,1,0"
) throw new Error("开关、销毁请求与最终清理必须分开");
