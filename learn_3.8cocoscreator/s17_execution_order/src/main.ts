export {};

type Step = { order: number; run: () => void };
function test(
  label: string,
  playerOrder: number,
  late: boolean,
  extra: number,
  hudOrder = 10,
) {
  let player = 0, camera = 0;
  const logs: string[] = [];
  const updates: Step[] = [{
    order: playerOrder,
    run: () => {
      player += 10;
    },
  }];
  const follow: Step = {
    order: 0,
    run: () => {
      camera = player;
    },
  };
  let hudPlayer = 0, hudCamera = 0;
  const lateUpdates: Step[] = [{
    order: hudOrder,
    run: () => {
      hudPlayer = player;
      hudCamera = camera;
    },
  }];
  (late ? lateUpdates : updates).push(follow);
  for (const queue of [updates, lateUpdates]) {
    queue.sort((a, b) => a.order - b.order);
  }
  const systems = [{
    update: () => {
      player += extra;
    },
  }];
  for (let frame = 0; frame < 2; frame++) {
    for (const script of updates) script.run();
    for (const system of systems) system.update();
    for (const script of lateUpdates) script.run();
    logs.push(`${camera}/${hudPlayer}/${hudCamera}`);
  }
  console.log(`${label}:`, logs.join(" "));
  return logs.join();
}
const result = [
  test("相机先读", 10, false, 0),
  test("玩家先写", -10, false, 0),
  test("中途再写", -10, false, 2),
  test("相机晚读", -10, true, 2),
  test("HUD 抢先", -10, true, 2, -20),
];
if (
  result.join("|") !==
    "0/10/0,10/20/10|10/10/10,20/20/20|10/12/10,22/24/22|12/12/12,24/24/24|12/12/0,24/24/12"
) throw new Error("核对读取的阶段与写入者");
