export {};
function world(x: number, scale = 1) {
  const parent = { m00: scale, m12: x };
  return parent.m00 * 30 + parent.m12;
}
const points = [world(100), world(200), world(100, 2)];
console.log("Panel=100:", points[0]);
console.log("Panel=200:", points[1]);
console.log("Panel=100 scale=2:", points[2]);
function activityButton(action: "hide" | "lock" | "destroy") {
  const node = { active: true, pending: false };
  const button = { interactable: true };
  if (action === "hide") node.active = false;
  if (action === "lock") button.interactable = false;
  if (action === "destroy") {
    node.pending = true;
    node.active = false;
  }
  const redPoint = node.active;
  const click = node.active && button.interactable;
  return [redPoint, click, !node.pending].map(Number).join("");
}
const activity = [
  activityButton("hide"),
  activityButton("lock"),
  activityButton("destroy"),
];
console.log("ActivityButton 收起 / 禁交互 / 申请销毁:", activity.join(" / "));
const panel = { active: false };
const start = { active: true, script: true, enabled: true, interactable: true };
const time = { active: true, enabled: true };
function check(label: string) {
  const startLive = panel.active && start.active;
  const tick = panel.active && time.active && time.enabled;
  const canClick = startLive && start.enabled && start.interactable;
  const bits = [
    start.active,
    startLive,
    canClick,
    startLive && start.script,
    tick,
  ].map(Number).join("");
  console.log(`${label}:`, bits);
  return bits;
}
const log = [check("父级关闭")];
panel.active = true;
log.push(check("父级打开"));
time.enabled = false;
log.push(check("只停倒计时"));
time.enabled = true;
start.interactable = false;
log.push(check("只禁按钮交互"));
panel.active = false;
log.push(check("再次关闭"));
if (
  activity.join() !== "001,101,000" ||
  points.join() !== "130,230,160" ||
  log.join() !== "10000,11111,11110,11011,10000"
) throw new Error("检查父级变换、组件启用和按钮交互");
