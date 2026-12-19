export {};

type RGB = [number, number, number];
function over(src: RGB, dst: RGB, alpha: number): RGB {
  return [
    src[0] * alpha + dst[0] * (1 - alpha),
    src[1] * alpha + dst[1] * (1 - alpha),
    src[2] * alpha + dst[2] * (1 - alpha),
  ];
}
const black: RGB = [0, 0, 0];
const red: RGB = [1, 0, 0];
const blue: RGB = [0, 0, 1];
let white: RGB = [1, 1, 1];
for (let i = 0; i < 3; i++) white = over(black, white, 0.5);
console.log("三层黑幕：" + white.join());

function compose(frontFirst: boolean, write: boolean) {
  const front = { color: blue, z: 0.2 };
  const back = { color: red, z: 0.8 };
  let depth = 1;
  let result = black;
  for (const fragment of (frontFirst ? [front, back] : [back, front])) {
    if (fragment.z >= depth) continue;
    result = over(fragment.color, result, 0.5);
    if (write) depth = fragment.z;
  }
  return result.join();
}
const colors = [
  compose(false, false),
  compose(true, false),
  compose(true, true),
];
console.log("红蓝 / 蓝红 / 蓝红且写深度：" + colors.join(" / "));

const stencil = [0, 0, 0, 0];
let depth = 0;
function enter(inside: boolean[]) {
  const bit = 1 << depth++;
  for (let i = 0; i < stencil.length; i++) {
    stencil[i] &= ~bit;
    if (inside[i]) stencil[i] |= bit;
  }
}
function visible() {
  const ref = (1 << depth) - 1;
  return stencil.map((s) => Number((s & ref) === ref)).join("");
}
enter([true, true, false, false]);
enter([false, true, true, false]);
const nested = visible();
depth--;
const outer = visible();
console.log(`模板值：${stencil.join()}；内层：${nested}；退出内层：${outer}`);
if (
  white.some((c) => c !== 0.125) ||
  colors.join("|") !== "0.25,0,0.5|0.5,0,0.25|0,0,0.5"
) {
  throw new Error("检查覆盖顺序或深度写入");
}
if (stencil.join() !== "1,3,2,0" || nested !== "0100" || outer !== "1100") {
  throw new Error("检查模板位");
}
enter([true, false, false, false]);
if (visible() !== "1000") throw new Error("复用内层位之前没有清除旧内容");
