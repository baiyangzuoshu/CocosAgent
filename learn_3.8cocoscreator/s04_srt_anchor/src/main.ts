export {};
type XY = [number, number];
const scale = ([x, y]: XY): XY => [2 * x, y];
const rotate = ([x, y]: XY): XY => [-y, x];
const shift = ([x, y]: XY): XY => [x + 100, y + 50];
const transform = (point: XY) => shift(rotate(scale(point)));
const side = ([ax, ay]: XY) => [(1 - ax) * 40, (0.5 - ay) * 20];
const origin: XY = [20, 5];
const cases = [
  transform(origin),
  shift(scale(rotate(origin))),
  transform([origin[0] + 10, origin[1]]),
];
const offsets = [side([0.5, 0.5]), side([0, 0])];
const labels = ["缩放后旋转", "旋转后缩放", "局部右移 10"];
cases.forEach((v, i) => console.log(`${labels[i]}:`, v.join()));
console.log("右边中点的局部偏移:", offsets.join(" / "));
if (
  cases.join("|") !== "95,90|90,70|95,110" || offsets.join("|") !== "20,0|40,10"
) throw new Error("请核对每一步所在的空间");
