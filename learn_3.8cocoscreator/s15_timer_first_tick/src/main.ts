export {};
const steps = [40, 40, 70, 350, 100];
function simulate(label: string, interval: number, repeat: number, delay = 0) {
  let elapsed = -1;
  const callbacks: string[] = [];
  for (const [i, dt] of steps.entries()) {
    if (elapsed < 0) {
      elapsed = 0;
      continue;
    }
    elapsed += dt;
    const threshold = delay > 0 ? delay : interval;
    if (elapsed < threshold) continue;
    callbacks.push(`${i + 1}@${elapsed}`);
    elapsed = delay > 0 ? elapsed - delay : 0;
    delay = 0;
    if (callbacks.length > repeat) break;
  }
  const report = callbacks.join(" ");
  console.log(`${label}:`, report);
  return report;
}
const results = [
  simulate("一次，延迟 0", 0, 0),
  simulate("一次，延迟 100", 0, 0, 100),
  simulate("周期 100，repeat 1", 100, 1),
  simulate("周期 100，持续", 100, Infinity),
];
if (results.join("|") !== "2@40|3@110|3@110 4@350|3@110 4@350 5@100") {
  throw new Error("核对首次计时和触发后的累计量");
}
