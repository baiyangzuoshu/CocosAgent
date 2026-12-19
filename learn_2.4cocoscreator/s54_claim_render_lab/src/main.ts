export {};
type RGB = [number, number, number];
const red: RGB = [1, 0, 0], green: RGB = [0, 1, 0], blue: RGB = [0, 0, 1];
function button(colors: RGB[], visibility = 2) {
  let current: RGB = [1, 1, 1], writes = 0;
  const vb = Array.from({ length: 4 }, () => current);
  function paint() {
    vb.fill(current);
    writes += vb.length;
  }

  let dirty = false;
  for (const value of colors) {
    if (value.every((v, i) => v === current[i])) continue;
    current = value;
    dirty = true;
  }
  if (dirty) paint();

  const indices = [0, 1, 2, 1, 3, 2];
  const draws = (visibility & 2) && indices.length ? 1 : 0;
  const target = [20, 20, 20];
  if (draws) {
    const texel = [200, 100, 80];
    for (let k = 0; k < 3; k++) {
      const tint = (vb[indices[0]][k] + vb[indices[1]][k] + vb[indices[2]][k]) /
        3;
      target[k] = texel[k] * tint * 0.5 + target[k] * 0.5;
    }
  }
  return `${writes}/${draws}/${target.join()}`;
}
const points = [button([red]), button([red, green, blue]), button([red], 1)];
console.log(`按钮写顶点/画/像素：${points.join(" | ")}`);
if (points.join("|") !== "4/1/110,10,10|4/1/10,10,50|4/0/20,20,20") {
  throw new Error("检查调色、相机和混合");
}

const mesh = Array.from(
  { length: 100 },
  (_, i) => ({ x: i * 4, texture: "ui" }),
);
function batches(items: typeof mesh) {
  return items.filter((s, i) => !i || s.texture !== items[i - 1].texture)
    .length;
}
const base = batches(mesh);
console.log(
  `StaticLayer：${mesh.length} 图 / ${mesh.length * 6} 索引 / ${base} 段`,
);
function move(parent: boolean) {
  let writes = 0, offset = 0;
  const local = mesh.map((m) => m.x);
  if (parent) {
    offset += 10;
    writes++;
  } else {
    for (let i = 0; i < local.length; i++) {
      local[i] += 10;
      writes++;
    }
  }
  const world = local.map((x) => x + offset);
  return {
    writes,
    world,
    dirty: world.filter((x, i) => x !== mesh[i].x).length,
  };
}
const one = move(true), many = move(false);
console.log(
  `Transform 写入/世界位置变化：${one.writes}/${one.dirty} 对 ${many.writes}/${many.dirty}`,
);
if (
  base !== 1 || mesh.length !== 100 || one.world.join() !== many.world.join() ||
  one.writes !== 1 || many.writes !== 100 || one.dirty !== 100 ||
  many.dirty !== 100
) throw new Error("父子结果不一致");
function animate(mode: "stop" | "fill" | "seconds" | "frames") {
  const filled = Array<number>(100).fill(0),
    labels = Array<string>(50).fill("");
  let geometry = 0, text = 0;
  for (let frame = 0; frame < 120; frame++) {
    if (mode === "stop") continue;
    const time = frame / 60;
    for (let i = 0; i < filled.length; i++) {
      filled[i] = (1 + Math.sin(time)) / 2;
      geometry++;
    }
    if (mode === "fill") continue;
    const word = String(mode === "frames" ? frame : Math.floor(time));
    for (let i = 0; i < labels.length; i++) {
      if (labels[i] !== word) {
        labels[i] = word;
        text++;
      }
    }
  }
  return `${geometry}/${text}`;
}
const dynamic = (["stop", "fill", "seconds", "frames"] as const).map(animate);
console.log(`DynamicLayer 填充写入/改字：${dynamic.join(" ")}`);
const ranges = [0, 49, 99].map((index) => {
  const row = mesh.slice();
  const [special] = row.splice(49, 1);
  row.splice(index, 0, { ...special, texture: "solo" });
  return batches(row);
});
console.log(`第 50 张独立图首/中/尾：${ranges.join("/")}`);
if (
  dynamic.join() !== "0/0,12000/0,12000/100,12000/6000" ||
  ranges.join() !== "2,3,2"
) throw new Error("检查刷新频率和特殊项两侧");
function special(mode: "mask" | "line" | "particles") {
  let enter = 0, exit = 0, lines = 0, area = 0;
  if (mode === "mask") {
    enter++;
    exit++;
  }
  if (mode === "line") { for (let i = 0; i < 100; i++) lines++; }
  if (mode === "particles") { for (let i = 0; i < 100; i++) area += 16 * 16; }
  return [enter + exit, lines, area];
}
const work = [special("mask")[0], special("line")[1], special("particles")[2]];
console.log(`SpecialLayer 进出/线段命令/粒子覆盖：${work.join("/")}`);
function overdraw(count: number, scale = 1) {
  const active = Array.from({ length: 6 }, (_, i) => i < count).filter(Boolean);
  return active.length * 1920 * 1080 * scale * scale;
}
const covers = [overdraw(1), overdraw(3), overdraw(6), overdraw(6, 0.5)];
console.log(`OverdrawLayer 一/三/六层/六层半边长：${covers.join("/")}`);
if (
  work.join() !== "2,100,25600" ||
  covers.join() !== "2073600,6220800,12441600,3110400"
) throw new Error("区分状态、几何和覆盖");
