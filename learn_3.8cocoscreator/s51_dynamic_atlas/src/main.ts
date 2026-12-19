export {};

type Texture = {
  id: string;
  w: number;
  h: number;
  compressed: boolean;
  min: string;
  mag: string;
  mip: string;
};
function texture(id: string): Texture {
  return {
    id,
    w: 5,
    h: 5,
    compressed: false,
    min: "linear",
    mag: "linear",
    mip: "none",
  };
}
const side = 16;
const space = 2;
const maxSize = 6;
let x = space, y = space, nextY = space;
const placed = new Map<string, { x: number; y: number }>();
function pack(t: Texture, rectX = 0) {
  if (t.compressed || t.w > maxSize || t.h > maxSize) return "不可打包";
  if (t.min !== "linear" || t.mag !== "linear" || t.mip !== "none") {
    return "采样不符";
  }
  let point = placed.get(t.id);
  if (!point) {
    if (x + t.w + space > side) {
      x = space;
      y = nextY;
    }
    nextY = Math.max(nextY, y + t.h + space);
    if (nextY > side) return "页满";
    point = { x, y };
    placed.set(t.id, point);
    x += t.w + space;
  }
  const left = point.x + rectX;
  return `${left},${point.y} u=${left / side}`;
}

const a = texture("A");
const cases: [Texture, number, string][] = [
  [a, 0, "2,2 u=0.125"],
  [a, 3, "5,2 u=0.3125"],
  [{ ...texture("点采样"), mag: "nearest" }, 0, "采样不符"],
  [{ ...texture("压缩图"), compressed: true }, 0, "不可打包"],
  [{ ...texture("大图切片"), w: 8 }, 1, "不可打包"],
  [texture("B"), 0, "9,2 u=0.5625"],
  [texture("C"), 0, "2,9 u=0.125"],
  [texture("D"), 0, "9,9 u=0.5625"],
  [texture("E"), 0, "页满"],
];
for (const [t, rectX, expected] of cases) {
  const result = pack(t, rectX);
  console.log(`${t.id}：${result}`);
  if (result !== expected) throw new Error(`检查 ${t.id} 的资格或放置位置`);
}
const bytes = side * side * 4;
console.log(`整张源图占位 ${placed.size} 次，图集基础级 ${bytes} B`);
if (placed.size !== 4 || bytes !== 1024) throw new Error("复用或预算异常");
