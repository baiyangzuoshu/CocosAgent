export {};

const opportunities = [12, 24, 36, 48, 109, 124];
function trace(hz: number) {
  let firstAllowed = 0;
  const accepted: string[] = [];
  for (const at of opportunities) {
    const windowId = Math.floor(at / (1000 / hz));
    if (windowId < firstAllowed) continue;
    accepted.push(`${at}@${windowId}`);
    firstAllowed = windowId + 1;
  }
  console.log(`${hz} Hz:`, accepted.join(" "));
  return accepted.join(" ");
}
const targets = [60, 60, 30, 30, 45];
const calls = targets.filter((value, i) => i > 0 && targets[i - 1] !== value);
const slow = trace(30);
const fast = trace(60);
console.log("原生目标变化:", calls.join(" "));
if (
  slow !== "12@0 36@1 109@3" || fast !== "12@0 24@1 36@2 109@6 124@7" ||
  calls.join() !== "30,45"
) {
  throw new Error("检查区间下限及目标是否变化");
}
