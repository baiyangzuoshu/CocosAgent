export {};

let x = 0, started = false, paused = false, cleanup = false;
let previous = 1000;
function frame(index: number, input: number) {
  const log: string[] = [];
  const dt = (input - previous) / 1000;
  previous = input;
  const gameRoot = index !== 5;
  const move = index !== 4;
  if (index === 4) paused = false;
  if (!paused) {
    if (gameRoot && move) {
      if (!started) {
        log.push("start");
        started = true;
      }
      x += 100 * dt;
      log.push(`update${x}`);
      if (index === 2) {
        paused = true;
        cleanup = true;
      }
    }
    log.push("scheduler");
    if (gameRoot) log.push(`late:x${x}`);
    if (cleanup) {
      log.push("清理");
      cleanup = false;
    }
  }
  log.push(gameRoot ? `draw${x}` : "隐藏", "afterDraw");
  console.log(`${index}:`, log.join(" "));
  return log.join();
}
const frames = [1, 2, 3, 4, 5].map((i) => frame(i, 1000 + i * 20));
if (
  !frames[0].includes("start,update2") || !frames[1].includes("late:x4,清理") ||
  frames[2].includes("late") || !frames[2].includes("draw4") ||
  !frames[3].includes("late:x4") || frames[4].includes("late") ||
  !frames[4].includes("隐藏")
) throw new Error("检查逻辑、层级与绘制范围");
const motion = [30, 60].map((fps) => {
  let fixed = 0, timed = 0;
  for (let i = 0; i < fps; ++i) {
    fixed += 5;
    timed += 300 / fps;
  }
  return `${fixed}/${timed}`;
});
console.log("30、60 次更新，按帧/按秒:", motion.join(" "));
if (motion.join() !== "150/300,300/300") throw new Error("速度单位");
