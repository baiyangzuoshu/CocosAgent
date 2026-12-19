export {};
const count = 100;
function probe(mode: number) {
  let writes = 0, moved = 0, tinted = 0, changed = 0, draws = 0;
  let previousSecond = -1, x = 0;
  const group = Array.from(
    { length: count },
    () => ({ channel: 255, text: "", worldX: 0 }),
  );
  for (let tick = 0; tick < 120; tick++) {
    const t = tick / 60;
    if (mode === 1) {
      writes++;
      x = 100 * Math.sin(t);
      for (const item of group) {
        if (item.worldX !== x) {
          item.worldX = x;
          moved++;
        }
      }
    } else if (mode === 2) {
      const g = Math.floor(127 * (1 + Math.sin(t)));
      for (const item of group) {
        writes++;
        if (g !== item.channel) {
          tinted++;
          item.channel = g;
        }
      }
    } else if (mode === 3 || (mode === 4 && Math.floor(t) !== previousSecond)) {
      previousSecond = Math.floor(t);
      const text = String(mode === 3 ? t : previousSecond);
      for (const item of group) {
        writes++;
        if (item.text !== text) {
          changed++;
          item.text = text;
        }
      }
    }
    const batches = group.length ? [{ visFlags: 2, phase: "ui" }] : [];
    draws += batches.filter((batch) =>
      (batch.visFlags & 2) && batch.phase === "ui"
    ).length;
  }
  const row = [writes, moved, tinted, changed, draws];
  console.log(`${mode}: ${row.join(" / ")}`);
  return row;
}
const [idle, move, color, frequent, seconds] = [0, 1, 2, 3, 4].map(probe);
if (
  idle[0] !== 0 || move[0] !== 120 || move[1] !== 11900 || color[0] !== 12000 ||
  color[2] <= 0 || color[2] >= 12000 || frequent[3] !== 12000 ||
  seconds[3] !== 200 ||
  [idle, move, color, frequent, seconds].some((v) => v[4] !== 120)
) throw new Error("核对输入频率、父级影响与提交条件");
