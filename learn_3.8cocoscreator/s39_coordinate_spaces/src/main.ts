export {};
type Point = [number, number];
const monster: Point = [100, 200];
const height = 80, anchorY = 0.5;
const top: Point = [monster[0], monster[1] + height * (1 - anchorY)];
const hpLocal = ([x, y]: Point): Point => [(x - 480) / 2, y - 320];
const hpWorld = ([x, y]: Point): Point => [480 + x * 2, 320 + y];
function screenOf([x, y]: Point, [cx, cy]: Point, scale: number): Point {
  const ndc = [(x - cx) * scale / 480, (y - cy) * scale / 320];
  return [(ndc[0] + 1) * 480, (ndc[1] + 1) * 320];
}
function toUI([x, y]: Point): Point {
  const ndc = [x / 480 - 1, y / 320 - 1];
  return [400 + ndc[0] * 960, 300 + ndc[1] * 640];
}
const toScreen = (p: Point) => screenOf(p, [400, 300], 0.5);
const screen = screenOf(top, [60, 160], 2), pan = screenOf(top, [80, 160], 2);
const ui = toUI(screen), p = hpLocal(ui), wrong = hpLocal(screen);
function verify(name: string, point: Point, expected: Point) {
  if (point.some((v, i) => Math.abs(v - expected[i]) > 1e-6)) {
    throw new Error(name + " 空间不相符");
  }
  console.log(`${name}: ${point.map((v) => +v.toFixed(4))}`);
}
verify("Monster头顶 World", top, [100, 240]);
verify("MainCamera Screen", screen, [560, 480]);
verify("UI World", ui, [560, 620]);
verify("HpLayer Local", p, [40, 300]);
verify("跳过UI反投影", wrong, [40, 160]);
verify("投回屏幕", toScreen(hpWorld(p)), screen);
verify("镜头右移20", pan, [520, 480]);
if (toScreen(hpWorld(wrong)).every((a, i) => Math.abs(a - screen[i]) < 1e-6)) {
  throw new Error("反例失效");
}
