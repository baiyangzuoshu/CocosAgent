export {};

type Point = [number, number];
let parentX = 100;
let matrixX = 0;
let matrixDirty = true;
let version = 1;
let nodeVersion = version;
let cachedVersion = -1;
let vertDirty = true;
let local: Point[] = [];
let world: Point[] = [];

function geometry(anchor: number) {
  local = [[0, 0], [40, 0], [0, 20], [40, 20]].map((
    [x, y],
  ) => [x - 40 * anchor, y - 20 * anchor]);
  vertDirty = true;
}
function readMatrix() {
  if (matrixDirty) {
    matrixX = parentX;
    matrixDirty = false;
  }
  return matrixX;
}
function move(dx: number) {
  parentX += dx;
  matrixDirty = true;
  nodeVersion = version;
}
function submit(name: string, expected: Point, shouldRewrite: boolean) {
  const before = matrixDirty;
  const rewrite = nodeVersion !== cachedVersion || vertDirty;
  if (rewrite) {
    const x0 = readMatrix();
    world = local.map(([x, y]) => [x0 + x, 50 + y]);
    cachedVersion = nodeVersion;
    vertDirty = false;
  }
  const indices = [0, 1, 2, 1, 3, 2];
  console.log(
    `${name}: matrixDirty=${before} rewrite=${rewrite} corner=${
      world[0]
    } indices=${indices.length}`,
  );
  if (world[0].join() !== expected.join() || rewrite !== shouldRewrite) {
    throw new Error(`${name} 世界顶点缓存不符`);
  }
  version++;
}
geometry(0.5);
submit("initial", [80, 40], true);
move(10);
readMatrix();
submit("move+read", [90, 40], true);
submit("still", [90, 40], false);
geometry(0);
submit("anchor", [110, 50], true);
move(5);
version++;
if (nodeVersion === version) throw new Error("跳过收集后应已进入下一轮");
submit("returnAfterSkip", [115, 50], true);
