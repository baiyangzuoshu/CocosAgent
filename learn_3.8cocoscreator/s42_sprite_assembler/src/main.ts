export {};

const stride = 9;
const vertices = new Float32Array(8 * stride);
const order = [0, 1, 2, 1, 3, 2];

function writeQuad(base: number, left: number, u: number) {
  const offsetBytes = base * stride * Float32Array.BYTES_PER_ELEMENT;
  const chunk = new Float32Array(vertices.buffer, offsetBytes, 4 * stride);
  for (let i = 0; i < 4; i++) {
    const x = i % 2;
    const y = Math.floor(i / 2);
    chunk.set(
      [left + 20 * x, 20 * y, 0, u + x / 2, 1 - y, 1, 128 / 255, 0, 1],
      i * stride,
    );
  }
  return chunk;
}
function assemble(secondBase: number) {
  const indices = new Uint16Array(12);
  let indexOffset = 0;
  for (const base of [0, secondBase]) {
    for (const id of order) indices[indexOffset++] = id + base;
  }
  return indices;
}
function bounds(indices: Uint16Array) {
  const xs = Array.from(indices, (id) => vertices[id * stride]);
  return `${Math.min(...xs)}..${Math.max(...xs)}`;
}

const first = writeQuad(0, 0, 0);
const second = writeQuad(4, 40, 0.5);
const good = assemble(4).subarray(6);
const bad = assemble(0).subarray(6);
console.log(
  `second: byte=${second.byteOffset} x=${second[0]} u=${second[3]} green=${
    second[6].toFixed(3)
  }`,
);
console.log(`correct: ${good} x=${bounds(good)}`);
console.log(`missingBase: ${bad} x=${bounds(bad)}`);
if (
  first.buffer !== second.buffer || first[0] !== 0 ||
  second.byteOffset !== 144 || second[0] !== 40 || second[3] !== 0.5 ||
  Math.abs(second[6] - 128 / 255) > 1e-6
) {
  throw new Error("顶点视图或属性偏移错误");
}
if (
  good.join() !== "4,5,6,5,7,6" || bounds(good) !== "40..60" ||
  bounds(bad) !== "0..20"
) {
  throw new Error("索引没有指向预期矩形");
}
