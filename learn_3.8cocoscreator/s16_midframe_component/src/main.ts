export {};
function createDuring(phase: "start" | "update") {
  const events: string[] = [];
  let deferred = false;
  let subscribed = false;
  for (let frame = 1; frame <= 2; frame++) {
    const log = (what: string) => events.push(`${frame}.${what}`);
    const add = () => {
      log("load");
      log("enable");
      deferred = true;
      log("return");
    };
    const startNew = () => {
      if (!deferred) return;
      deferred = false;
      subscribed = true;
      log("start");
    };
    if (frame === 1 && phase === "start") add();
    startNew();
    if (frame === 1 && phase === "update") add();
    if (subscribed) log("update");
    if (subscribed) log("late");
    startNew();
  }
  const trace = events.join(" ");
  console.log(`从 ${phase} 加:`, trace);
  return trace;
}
const early = createDuring("start");
const late = createDuring("update");
if (
  early !==
    "1.load 1.enable 1.return 1.start 1.update 1.late 2.update 2.late" ||
  late !== "1.load 1.enable 1.return 1.start 2.update 2.late"
) throw new Error("首次 start 与首次 update 的阶段不同");
