export {};
const groups = ["MaskGroup", "GraphicsGroup", "SpineGroup", "ParticleGroup"];
function select(index: number) {
  const enabled = groups.map((_, i) => i === index);
  if (enabled.filter(Boolean).length !== 1) throw new Error("每轮只开一组");
  return groups[index];
}
function masks(visible: number) {
  let entries = 0, depth = 0, peak = 0;
  for (const ch of "+" + "+-".repeat(visible) + "-") {
    if (ch === "+") {
      entries++;
      peak = Math.max(peak, ++depth);
    } else depth--;
  }
  if (depth !== 0) throw new Error("遮罩未退出");
  return `${entries}/${peak}`;
}
const clip = [masks(100), masks(12)];
console.log(`${select(0)} 进入/深度：${clip.join(" → ")}`);
function lineCount(dynamic: boolean) {
  let commands = 0, endpoint = 0;
  for (let frame = 0; frame < 60; frame++) {
    if (!dynamic && frame > 0) continue;
    for (let i = 0; i < 100; i++) {
      endpoint = 80 * Math.sin(frame / 60 * 3 + 0.2 * i);
      commands++;
    }
  }
  return { commands, endpoint };
}
const once = lineCount(false), redraw = lineCount(true);
console.log(
  `${select(1)} 静态/逐帧 lineTo：${once.commands}/${redraw.commands}`,
);

function skeleton(additive: boolean) {
  const segments = [0, 1, 2].map((i) => ({
    hash: i === 1 && additive ? 2 : 1,
    start: i * 6,
    count: 6,
  }));
  return segments.filter((s, i) =>
    !i || s.hash !== segments[i - 1].hash ||
    s.start !== segments[i - 1].start + segments[i - 1].count
  ).length;
}
const counts = [false, true].map((add) =>
  Array.from({ length: 2 }, () => skeleton(add)).reduce((a, b) => a + b, 0)
);

console.log(`${select(2)} 两套角色换装前后状态段：${counts.join(" → ")}`);
const live = 100;
const cover = [16, 512].map((edge) => live * edge * edge);
console.log(
  `${select(3)} ${live * 4} 顶点 ${live * 6} 索引，覆盖 ${
    cover.join(" → ")
  }，倍率 ${cover[1] / cover[0]}`,
);
if (
  clip.join() !== "101/2,13/2" || once.commands !== 100 ||
  redraw.commands !== 6000 || once.endpoint === redraw.endpoint ||
  counts.join() !== "2,6" || cover.join() !== "25600,26214400"
) throw new Error("不能用同一个单位代表四组成本");
