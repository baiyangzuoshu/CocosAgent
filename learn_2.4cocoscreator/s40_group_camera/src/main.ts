export {};
const groupMask = (chain: number[]) =>
  chain.reduce((parent, id) => id === 0 ? parent : 1 << id, 1);
const world = groupMask([1]), skill = groupMask([2, 0]);
type Camera = { depth: number; cullingMask: number; clear: boolean };
const worldCamera: Camera = { depth: 0, cullingMask: world, clear: true };
const skillCamera: Camera = { depth: 1, cullingMask: skill, clear: false };
function check(
  name: string,
  cameras: Camera[],
  expected: string,
  active = true,
  inView = true,
) {
  let hits = 0;
  const output: string[] = [];
  for (const cam of cameras.sort((a, b) => a.depth - b.depth)) {
    if (cam.clear) output.length = 0;
    if (cam.cullingMask & world) output.push("W");
    if (active && (cam.cullingMask & skill)) {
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
check("漏选技能", [worldCamera, { ...skillCamera, cullingMask: 0 }], "1/0/W");
check("移出视口", [worldCamera, skillCamera], "1/1/W", true, false);
check("停用技能", [worldCamera, skillCamera], "0/0/W", false);
check("两机都看技能", [
  { ...worldCamera, cullingMask: world | skill },
  skillCamera,
], "1/2/WSS");
check("世界后画并清屏", [{ ...worldCamera, depth: 2 }, skillCamera], "1/1/W");
