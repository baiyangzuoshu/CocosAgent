export {};
function play(
  label: string,
  writeOrder: number,
  systemDelta: number,
  late: boolean,
) {
  let x = 0;
  let display = 0;
  const frames: string[] = [];
  const follow = () => {
    display = x;
  };
  const actions = [{
    order: writeOrder,
    run: () => {
      x += 10;
    },
  }];
  if (!late) actions.push({ order: 0, run: follow });
  actions.sort((a, b) => a.order - b.order);
  for (let frame = 0; frame < 3; frame++) {
    for (const action of actions) action.run();
    x += systemDelta;
    if (late) follow();
    frames.push(`${display}/${x}`);
  }
  const trace = frames.join(" ");
  console.log(`${label}:`, trace);
  return trace;
}
const traces = [
  play("先读", 20, 0, false),
  play("先写", -20, 0, false),
  play("系统再写", -20, 2, false),
  play("晚读", -20, 2, true),
];
if (
  traces.join("|") !==
    "0/10 10/20 20/30|10/10 20/20 30/30|10/12 22/24 34/36|12/12 24/24 36/36"
) throw new Error("检查最终写入发生在哪个阶段");
