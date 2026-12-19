export {};
type Mode = "静态" | "逐帧小数" | "逐帧写整数" | "按秒写整数";
function simulate(mode: Mode) {
  const labels = new Array<string>(100).fill("");
  const glyphs = new Set<string>();
  const history: string[] = [];
  let writes = 0, checks = 0, changes = 0, second = -1;
  for (let tick = 0; tick < 120; tick++) {
    const elapsed = tick / 60;
    const next = Math.floor(elapsed);
    if (mode !== "静态" && (mode !== "按秒写整数" || second !== next)) {
      second = next;
      const base = mode === "逐帧小数" ? elapsed.toFixed(2) : String(next);
      for (let i = 0; i < labels.length; i++) {
        const value = `${base}-${i}`;
        writes++;
        if (value.length > 0) checks++;
        if (labels[i] === value) continue;
        labels[i] = value;
        changes++;
        for (const char of value) glyphs.add(char);
      }
    }
    history.push(labels.join(","));
  }
  console.log(
    `${mode}: 写${writes} 申请${checks} 变化${changes} 新字形键${glyphs.size}`,
  );
  return { writes, checks, changes, history: history.join("|") };
}
const idle = simulate("静态"),
  precise = simulate("逐帧小数"),
  frequent = simulate("逐帧写整数"),
  gated = simulate("按秒写整数");
if (
  idle.writes !== 0 || precise.changes !== 12000 ||
  frequent.history !== gated.history || frequent.checks !== 12000 ||
  gated.writes !== 200 || frequent.changes !== 200
) throw new Error("核对显示频率、申请与变化");
const widths = ["1111", "8888"].map((s) =>
  Array.from(s).reduce((width, c) => width + (c === "1" ? 5 : 8), 0)
);
const fixed = widths.map(() => Math.max(...widths));
console.log(`内容宽${widths.join("→")} 固定占位${fixed.join("→")}`);
if (widths.join() !== "20,32" || fixed.join() !== "32,32") {
  throw new Error("等长度不一定等宽");
}
