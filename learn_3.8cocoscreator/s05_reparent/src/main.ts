export {};
type Axis = { zero: number; unit: number };
const project = (axis: Axis, x: number) => axis.zero + axis.unit * x;
function unproject(axis: Axis, world: number) {
  return axis.unit === 0 ? undefined : (world - axis.zero) / axis.unit;
}
const card = { zero: 120, unit: 2 };
const overlay = { zero: -20, unit: 0.5 };
const start = 15;
const world = project(card, start);
const direct = project(overlay, start);
const solved = unproject(overlay, world);
if (solved === undefined) throw new Error("正常坐标轴必须可逆");
const restored = project(overlay, solved);
const singular = unproject({ ...overlay, unit: 0 }, world);
console.log("出发:", world);
console.log("沿用局部:", start, direct);
console.log("保持世界:", solved, restored);
console.log("零缩放:", singular ?? "无法反解");
if (
  direct !== -12.5 || solved !== 340 || restored !== world ||
  singular !== undefined
) throw new Error("逆变换复核失败");
