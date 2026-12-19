export {};
type Mode = "只飞行" | "共写位置" | "拆分层级";
function sample(mode: Mode) {
  let rootX = 0;
  let localX = 0;
  const positions: number[] = [];
  for (const time of [0, 0.5, 1, 1.5]) {
    const offset = 2 * time;
    if (mode === "共写位置") rootX = offset;
    if (mode === "拆分层级") localX = offset;
    if (time <= 1) rootX = 100 * time;
    positions.push(rootX + localX);
  }
  console.log(`${mode}:`, positions.join(" "));
  return positions.join();
}
const results = [sample("只飞行"), sample("共写位置"), sample("拆分层级")];
if (results.join("|") !== "0,50,100,100|0,50,100,3|0,51,102,103") {
  throw new Error("检查动作结束后的写入者");
}
