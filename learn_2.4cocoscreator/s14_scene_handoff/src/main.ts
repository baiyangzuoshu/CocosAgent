export {};

const service = { parent: "SceneA" };
const events: string[] = [];
let current: string | null = "SceneA";
function launch(next: string) {
  const old = current;
  service.parent = next;
  events.push(`迁移:${service.parent}`);
  events.push("释放检查", `${old}.onDisable`);
  current = null;
  events.push(`${old}.onDestroy`, `当前:${current}`);
  current = next;
  events.push(`${current}.onLoad`, `${current}.onEnable`, `回调:${current}`);
}
launch("SceneB");
events.push(`${current}.start`, `${current}.update`);
console.log(events.join(" "));
const samples = [15, 85, 101, 114];
const costs = samples.slice(1).map((stamp, i) => stamp - samples[i]);
console.log("加载/接管/到首帧:", costs.join("/"));
function cycles(unsubscribe: boolean) {
  const retained = new Set<string>();
  const result: number[] = [];
  for (let round = 0; round < 3; round++) {
    for (const name of ["SceneA", "SceneB"]) {
      const owner = `${round}:${name}`;
      retained.add(owner);
      if (unsubscribe) retained.delete(owner);
    }
    result.push(retained.size);
  }
  return result.join();
}
const balanced = cycles(true), leaked = cycles(false);
console.log("成对注销:", balanced);
console.log("漏掉注销:", leaked);
if (
  service.parent !== "SceneB" ||
  events.join() !==
    "迁移:SceneB,释放检查,SceneA.onDisable,SceneA.onDestroy,当前:null,SceneB.onLoad,SceneB.onEnable,回调:SceneB,SceneB.start,SceneB.update" ||
  costs.join() !== "70,16,13" || balanced !== "0,0,0" || leaked !== "2,4,6"
) throw new Error("核对退出、接管与旧订阅");
