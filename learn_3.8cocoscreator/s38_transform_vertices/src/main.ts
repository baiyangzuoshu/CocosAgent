export {};
function icon(x: number, scale: number) {
  return [x + 20 * scale, 50 + 10 * scale].join();
}
const positions = [icon(100, 1), icon(200, 1), icon(200, 2)];
for (const [i, name] of ["初始", "移动父级", "再缩放"].entries()) {
  console.log(`${name}: ${positions[i]}`);
}
if (positions.join("/") !== "120,60/220,60/240,70") {
  throw new Error("父级平移不能再乘自身缩放");
}
function writes(eager: boolean) {
  let x = 0, parentWorld = 0, childWorld = 20, rebuilds = 0;
  let parentDirty = false, childDirty = false;
  const cachedVersion = 3;
  let nodeVersion = cachedVersion;
  function read() {
    if (!childDirty) return;
    if (parentDirty) {
      parentWorld = x;
      parentDirty = false;
      rebuilds++;
    }
    childWorld = parentWorld + 20;
    childDirty = false;
    rebuilds++;
  }
  for (const next of [100, 120, 150]) {
    x = next;
    parentDirty = childDirty = true;
    nodeVersion = 4;
    if (eager) read();
  }
  if (!eager) read();
  const needsVertices = nodeVersion !== cachedVersion;
  console.log(
    `${
      eager ? "边写边读" : "合并读取"
    }: x=${childWorld} 重算${rebuilds} 顶点待更新${needsVertices}`,
  );
  if (
    childWorld !== 170 || !needsVertices || childDirty ||
    rebuilds !== (eager ? 6 : 2)
  ) throw new Error("求值与刷新顶点不能混为一谈");
}
writes(false);
writes(true);
function path(deep: boolean, changed: number) {
  let node = 300, visits = 1;
  while (node !== changed && node > 0) {
    node = deep ? node - 1 : 0;
    visits++;
  }
  return visits;
}
const work = [path(false, 0), path(true, 0), path(true, 300)];
console.log(
  `失效路径: 平铺改根${work[0]} 深链改根${work[1]} 深链改叶${work[2]}`,
);
if (work.join() !== "2,301,1") throw new Error("按失效路径计数");
