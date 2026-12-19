export {};

type Mode = "seconds" | "gated" | "milliseconds";
function count(mode: Mode, recolor = false) {
  const glyphs = new Set<string>();
  const history: string[] = [];
  let formats = 0;
  let lastSecond = -1;
  let current = "";
  for (let tick = 0; tick < 120; tick++) {
    const remaining = (120 - tick) / 60;
    const second = Math.ceil(remaining);
    if (mode !== "gated" || second !== lastSecond) {
      lastSecond = second;
      formats++;
      const text = mode === "milliseconds"
        ? remaining.toFixed(3)
        : `00:${String(second).padStart(2, "0")}`;
      if (text !== current) {
        current = text;
        const color = recolor && tick >= 60 ? "red" : "white";
        for (const ch of current) glyphs.add(`${ch}:${color}`);
      }
    }
    history.push(current);
  }
  const changes = history.filter((text, i) => text !== history[i - 1]).length;
  console.log(
    `${
      recolor ? "recolor" : mode
    }: formats=${formats} changes=${changes} glyphs=${glyphs.size}`,
  );
  return { formats, changes, glyphs: glyphs.size, display: history.join("|") };
}

const seconds = count("seconds");
const gated = count("gated");
const precise = count("milliseconds");
const recolored = count("seconds", true);
if (
  seconds.formats !== 120 || seconds.changes !== 2 || gated.formats !== 2 ||
  seconds.display !== gated.display
) {
  throw new Error("整秒优化改变了显示，或没有减少格式化");
}
if (precise.changes !== 120 || seconds.glyphs !== 4 || recolored.glyphs !== 6) {
  throw new Error("精度或样式的对照不符");
}
