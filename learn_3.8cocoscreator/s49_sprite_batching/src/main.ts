export {};

const shared = { effect: "sprite" };
type Icon = {
  frame: string;
  texture: string;
  material: typeof shared;
  vertexOffset: number;
  buffer: number;
  layer: number;
  stage: string;
};
function icon(frame: string, texture: string, vertexOffset: number): Icon {
  return {
    frame,
    texture,
    material: shared,
    vertexOffset,
    buffer: 0,
    layer: 1,
    stage: "disabled",
  };
}
function key(icon: Icon) {
  return `${icon.buffer}:${icon.layer}:${icon.texture}`;
}
function collect(icons: Icon[]) {
  const indices = new Map<number, number[]>();
  const ranges: string[] = [];
  let current: Icon | undefined;
  let firstIndex = 0;
  function flush() {
    if (!current) return;
    const count = indices.get(current.buffer)!.length - firstIndex;
    if (count > 0) ranges.push(`${current.texture}@${firstIndex}+${count}`);
  }
  for (const item of icons) {
    if (!indices.has(item.buffer)) indices.set(item.buffer, []);
    const ib = indices.get(item.buffer)!;
    if (
      !current || key(current) !== key(item) ||
      current.material !== item.material ||
      current.stage !== item.stage
    ) {
      flush();
      current = item;
      firstIndex = ib.length;
    }
    const v = item.vertexOffset;
    ib.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  flush();
  const summary = ranges.join(" | ");
  console.log(`${icons.map((i) => i.frame).join(" ")}：${summary}`);
  return { summary, indices };
}
const gold = icon("金", "A", 8);
const silver = icon("银", "A", 0);
const bronze = icon("铜", "A", 12);
const glow = icon("光", "B", 4);
const one = collect([gold, silver, bronze]);
const split = collect([gold, silver, glow, bronze]);
const ordered = collect([gold, silver, bronze, glow]);
if (
  one.summary !== "A@0+18" || split.summary !== "A@0+12 | B@12+6 | A@18+6" ||
  ordered.summary !== "A@0+18 | B@18+6"
) {
  throw new Error("检查收尾和索引起点");
}
if (one.indices.get(0)?.slice(0, 12).join() !== "8,9,10,9,11,10,0,1,2,1,3,2") {
  throw new Error("索引必须使用各自的顶点偏移");
}
