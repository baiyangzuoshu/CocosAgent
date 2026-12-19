export {};

const local = { x: 8, y: 4, z: 3 };
const borrowed: Readonly<typeof local> = local;
const snapshot = { ...local };
let worldCache: number | undefined;
let notices = 0;
let rebuilds = 0;
function worldX() {
  if (worldCache === undefined) {
    worldCache = 100 + local.x;
    ++rebuilds;
  }
  return worldCache;
}
function write(x: number, y: number, z = local.z) {
  local.x = x;
  local.y = y;
  local.z = z;
  worldCache = undefined;
  ++notices;
}
const before = worldX();
local.x = 28;
const bad = [borrowed.x, snapshot.x, before, worldX()];
write(28, 4);
write(28, 4);
const good = [worldX(), local.z, notices, rebuilds];
console.log("绕过入口:", ...bad);
console.log("合法写入:", ...good);
if (bad.join() !== "28,8,108,108" || good.join() !== "128,3,2,2") {
  throw new Error("引用、通知和重算必须分开检查");
}
