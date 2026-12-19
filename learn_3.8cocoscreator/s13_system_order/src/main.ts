export {};
function compare(priority: number) {
  let total = 100;
  const log: string[] = [];
  const record = (who: string) => log.push(who + total);
  const systems = [
    {
      priority,
      update: () => {
        total += 25;
      },
      post: () => {},
    },
    {
      priority: 100,
      update: () => record("系统"),
      post: () => record("后处理"),
    },
  ].sort((a, b) => b.priority - a.priority);
  record("组件");
  for (const system of systems) system.update();
  record("晚读");
  for (const system of systems) system.post();
  console.log(`汇总优先级 ${priority}:`, log.join(" "));
  return log.join();
}
const low = compare(0);
const high = compare(300);
if (
  low !== "组件100,系统100,晚读125,后处理125" ||
  high !== "组件100,系统125,晚读125,后处理125"
) throw new Error("系统优先级不能跨越组件阶段");
