export {};
const frameMs = 1000 / 50;
const toStep = (gap: number) => gap > 1000 ? frameMs : Math.max(0, gap);
function observe(label: string, pauseAt: number) {
  let wall = 0;
  let component = 0;
  let scheduler = 0;
  let draws = 0;
  for (const [i, gap] of [20, 2000, 80].entries()) {
    wall += gap;
    const dt = toStep(gap);
    if (i !== pauseAt) {
      component += dt;
      scheduler += dt * 0.5;
    }
    ++draws;
  }
  console.log(
    `${label}: 现实${wall} 组件${component} 调度${scheduler} 绘制${draws}`,
  );
  return [wall, component, scheduler, draws].join();
}
const normal = observe("正常", -1);
const paused = observe("中间暂停", 1);
const boundary = [toStep(1000), toStep(1001)];
console.log("阈值两侧:", ...boundary);
if (
  normal !== "2100,120,60,3" || paused !== "2100,100,50,3" ||
  boundary.join() !== "1000,20"
) throw new Error("不要混用三个时间来源");
