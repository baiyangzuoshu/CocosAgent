export {};

const rates = [30, 60, 120];
const budget = rates.map((fps) => (1000 / fps).toFixed(2));
const movement = rates.slice(0, 2).map((fps) => {
  let fixed = 0, seconds = 0;
  for (let i = 0; i < fps; i++) {
    fixed += 5;
    seconds += 300 / fps;
  }
  return `${fixed}/${seconds}`;
});
function clock(gap: number, debug: boolean) {
  return debug && gap > 1000 ? 1000 / 60 : Math.max(0, gap);
}
const five = [true, false].map((debug) => clock(5000, debug).toFixed(2));
const dt = 100;
const scale = 0.5;
const longInput = 2.5;
let stored = 0;
const fixedSteps = [12, 35, 13].map((gap) => {
  stored += gap;
  const count = Math.floor(stored / 20);
  stored -= count * 20;
  return `${count}+${stored}`;
});
console.log("预算 ms:", budget.join(" "));
console.log("按帧/按秒:", movement.join(" "));
console.log("五秒差 调试/非调试 ms:", five.join(" "));
console.log("半速 组件/调度 ms:", dt, dt * scale);
console.log("直接移动/限幅:", 300 * longInput, 300 * Math.min(longInput, 0.1));
console.log("固定步:", fixedSteps.join(" "));
if (
  budget.join() !== "33.33,16.67,8.33" ||
  movement.join() !== "150/300,300/300" || five.join() !== "16.67,5000.00" ||
  clock(1000, true) !== 1000 || dt * scale !== 50 ||
  fixedSteps.join() !== "0+12,2+7,1+0"
) throw new Error("预算、步长或时间修正错误");
