export {};
const world = 1 << 1, skill = 1 << 2;
type Camera = { priority: number; visibility: number; clear: boolean };
const worldCamera: Camera = { priority: 0, visibility: world, clear: true };
const skillCamera: Camera = { priority: 1, visibility: skill, clear: false };
function check(
  name: string,
  cameras: Camera[],
  expected: string,
  active = true,
  inView = true,
) {
  let hits = 0;
  const output: string[] = [];
  for (const cam of cameras.sort((a, b) => a.priority - b.priority)) {
    if (cam.clear) output.length = 0;
    if (cam.visibility & world) output.push("W");
    if (active && (cam.visibility & skill)) {
      hits++;
      if (inView) output.push("S");
    }
  }
  const answer = [Number(active), hits, output.join("")].join("/");
  console.log(`${name} 更新/命中/留色: ${answer}`);
  if (answer !== expected) {
    throw new Error(name + " 应分开检查调度、掩码与清除");
  }
}
check("各看一组", [skillCamera, worldCamera], "1/1/WS");
check("漏选技能", [worldCamera, { ...skillCamera, visibility: 0 }], "1/0/W");
check("移出视口", [worldCamera, skillCamera], "1/1/W", true, false);
check("停用技能", [worldCamera, skillCamera], "0/0/W", false);
check("两机都看技能", [
  { ...worldCamera, visibility: world | skill },
  skillCamera,
], "1/2/WSS");
check(
  "世界后画并清屏",
  [{ ...worldCamera, priority: 2 }, skillCamera],
  "1/1/W",
);
