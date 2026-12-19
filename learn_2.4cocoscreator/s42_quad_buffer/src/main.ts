export {};
function quad(ax: number, ay: number) {
  return Array.from({ length: 4 }, (_, i) => {
    const right = i % 2, top = Math.floor(i / 2);
    return [(right - ax) * 100, (top - ay) * 50, right, 1 - top];
  });
}
const centered = quad(0.5, 0.5), bottomLeft = quad(0, 0);
console.log("居中位置:", centered.map(([x, y]) => `${x},${y}`).join(" | "));
console.log(
  "左下锚点范围:",
  bottomLeft[0].slice(0, 2).join() + " → " + bottomLeft[3].slice(0, 2).join(),
);
const indices = new Uint16Array([0, 1, 2, 1, 3, 2]);
const second = indices.map((i) => i + 4);
const buffer = new Float32Array(4 * 5), bytes = new Uint8Array(buffer.buffer);
for (const [index, point] of centered.entries()) {
  buffer.set(point, index * 5);
  bytes.set([128, 255, 255, 255], index * 20 + 16);
}
const red = bytes[16] / 255, uv = buffer.slice(2, 4);
console.log(`首点UV=${uv} 红=${red.toFixed(3)} 四顶点${buffer.byteLength}字节`);
console.log(`索引: ${indices} / 下一组${second}`);
if (
  buffer.byteLength !== 80 || red.toFixed(3) !== "0.502" ||
  uv.join() !== "0,1" || second.join() !== "4,5,6,5,7,6" ||
  centered[3].join() !== "50,25,1,0" || bottomLeft[3].join() !== "100,50,1,0"
) throw new Error("位置、UV 或步长不符");
function writes(count: number, hz: number) {
  let events = 0;
  const values = new Array<number>(count).fill(-1);
  for (let frame = 0; frame < 60; frame++) {
    if (frame % (60 / hz) !== 0) continue;
    const fraction = (Math.sin((frame + 1) / 60) + 1) / 2;
    for (let i = 0; i < count; i++) {
      if (values[i] !== fraction) {
        events++;
        values[i] = fraction;
      }
    }
  }
  return events;
}
const roots = new Set(
  Array.from({ length: 60 }, (_, i) => Math.sin((i + 1) / 60) * 50),
);
console.log(`平移父级写入: ${roots.size}`);
for (const n of [100, 200]) {
  const samples = [60, 20, 10].map((hz) => writes(n, hz));
  console.log(`${n}个冷却 60/20/10Hz: ${samples.join("/")}`);
  if (
    roots.size !== 60 ||
    samples.some((value, i) => value !== n * [60, 20, 10][i])
  ) throw new Error("显示频率不符");
}
