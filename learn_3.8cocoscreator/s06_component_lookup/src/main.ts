export {};
type Mode = "正常" | "停用节点" | "停用脚本" | "空方法" | "没有方法";
function run(mode: Mode) {
  const active = mode !== "停用节点";
  const sprite = { enabled: true },
    button = { enabled: true, interactable: true };
  let angle = 0, calls = 0;
  const rotate = (dt: number) => {
    angle += 100 * dt;
  };
  const script = {
    enabled: mode !== "停用脚本",
    update: mode === "没有方法"
      ? undefined
      : mode === "空方法"
      ? () => undefined
      : rotate,
    get internalUpdate() {
      return this.update;
    },
  };
  const queue: ((dt: number) => void)[] = [];
  if (active && script.enabled && typeof script.internalUpdate === "function") {
    queue.push(script.internalUpdate);
  }
  for (let i = 0; i < 3; i++) {
    for (const task of queue) {
      ++calls;
      task(0.1);
    }
  }
  const visible = Number(active && sprite.enabled),
    clickable = Number(active && button.enabled && button.interactable);
  console.log(
    `${mode}: 显示${visible} 点击${clickable} 调用${calls} 转角${angle}`,
  );
  return [visible, clickable, calls, angle].join();
}
const modes: Mode[] = ["正常", "停用节点", "停用脚本", "空方法", "没有方法"];
if (modes.map(run).join("|") !== "1,1,3,30|0,0,0,0|1,1,0,0|1,1,3,0|1,1,0,0") {
  throw new Error("检查节点活动、脚本启用和回调是否存在");
}
