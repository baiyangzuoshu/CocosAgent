export {};
type Field = "x" | "y" | "angle" | "scale";
function frame(readEarly: boolean) {
  const icon = { x: 0, y: 0, angle: 0, scale: 1 };
  let dirty = false, requests = 0, rebuilds = 0, world = 0;
  function set(field: Field, value: number) {
    if (icon[field] === value) return;
    icon[field] = value;
    dirty = true;
    ++requests;
  }
  function read(panel: number) {
    if (dirty) {
      ++rebuilds;
      world = panel + icon.x;
      dirty = false;
    }
    return world;
  }
  set("x", 100);
  if (readEarly) read(40);
  set("y", 200);
  const legacyRotation = 45;
  set("angle", -legacyRotation);
  set("scale", 2);
  const at40 = read(40);
  const count = rebuilds;
  dirty = true;
  const at80 = read(80);
  const sameStart = requests;
  set("x", 100);
  const result = [
    icon.x,
    icon.y,
    icon.angle,
    icon.scale,
    at40,
    at80,
    count,
    requests - sameStart,
  ].join();
  console.log(readEarly ? "中间读取:" : "只读末态:", result);
  return result;
}
const a = frame(false), b = frame(true);
const drawCount = (sprite: boolean, views: number, passes: number) =>
  sprite ? views * passes : 0;
const calls = [
  drawCount(false, 1, 1),
  drawCount(true, 1, 1),
  drawCount(true, 2, 1),
  drawCount(true, 1, 2),
];
console.log("空节点 / 单相机 / 双相机 / 双 Pass:", calls.join());
if (
  a !== "100,200,-45,2,140,180,1,0" || b !== "100,200,-45,2,140,180,2,0" ||
  calls.join() !== "0,1,2,2"
) throw new Error("核对本地写入、失效与提交条件");
