export {};
const button = { x: 30, y: 0 };
function project(label: string, scale: number, angle: number) {
  const theta = angle * Math.PI / 180;
  const u = button.x * scale, v = button.y * scale;
  const world = [
    100 + u * Math.cos(theta) - v * Math.sin(theta),
    u * Math.sin(theta) + v * Math.cos(theta),
  ].map(Math.round).join();
  console.log(`${label}:`, world);
  return world;
}
const legacyRotation = 90;
const clockwise = -legacyRotation;
const result = [
  project("原尺度", 1, 0),
  project("放大两倍", 2, 0),
  project("顺时针 90 度", 2, clockwise),
  project("逆时针 90 度", 2, 90),
];
console.log("子节点本地 x:", button.x);
if (result.join("|") !== "130,0|160,0|100,-60|100,60" || button.x !== 30) {
  throw new Error("检查缩放作用范围和角度方向");
}
