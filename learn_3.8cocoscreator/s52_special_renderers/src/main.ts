export {};

function maskDepth(events: string) {
  let depth = 0, peak = 0, entries = 0;
  for (const action of events) {
    if (action === "+") {
      entries++;
      peak = Math.max(peak, ++depth);
    } else if (--depth < 0) throw new Error("模板栈下溢");
  }
  if (depth !== 0) throw new Error("遮罩未退出");
  return `${entries}/${peak}`;
}
function fan(points: number) {
  const indices: number[] = [];
  for (let i = 2; i < points; i++) indices.push(0, i - 1, i);
  return indices.length / 3;
}

type Segment = { tex: string; hash: number; start: number; count: number };
function runs(parts: Segment[], enabled: boolean) {
  let previous: Segment | undefined;
  let groups = 0;
  for (const part of parts) {
    if (
      !enabled || !previous || previous.tex !== part.tex ||
      previous.hash !== part.hash ||
      previous.start + previous.count !== part.start
    ) {
      groups++;
    }
    previous = part;
  }
  return groups;
}
const parts = [0, 6, 12, 18].map((start) => ({
  tex: "guild",
  hash: 1,
  start,
  count: 6,
}));
parts[2].hash = 2;
const masks = [maskDepth("+-+-"), maskDepth("++--")];
const triangles = [fan(8), fan(32)];
const segments = [runs(parts, false), runs(parts, true)];
console.log(`Mask 进入数/最大深度：${masks.join("，")}`);
console.log(`Graphics 三角形：${triangles.join("，")}`);
console.log(`Spine 关闭/开启合并后的段数：${segments.join("，")}`);

let lives = [5, 15, 25];
const frames: string[] = [];
while (lives.length > 0) {
  const before = lives.length;
  lives = lives.map((ms) => ms - 10).filter((ms) => ms > 0);
  frames.push(`${before}/${lives.length * 4}/${lives.length * 6}`);
}
console.log(`停发后检查数/剩余顶点/剩余索引：${frames.join("，")}`);
if (masks.join() !== "2/1,2/2" || triangles.join() !== "6,30") {
  throw new Error("检查遮罩或扇形三角化");
}
if (
  segments.join() !== "4,3" ||
  runs([{ ...parts[0] }, { ...parts[1], start: 9 }], true) !== 2
) {
  throw new Error("检查材质哈希和索引连续性");
}
if (frames.join() !== "3/8/12,2/4/6,1/0/0") throw new Error("检查存活粒子");
