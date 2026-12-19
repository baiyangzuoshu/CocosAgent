export {};
const profiles = [{ cpu: [12, 7], gpu: [5, 5] }, {
  cpu: [4, 3],
  gpu: [18, 18],
}];
const limits = profiles.map(({ cpu, gpu }) =>
  cpu.map((c, i) => Math.max(c, gpu[i])).join("→")
);
console.log(`80→20 次提交，两组慢端：${limits.join(" / ")} ms`);
if (limits.join() !== "12→7,18→18") throw new Error("流水线不是简单相加");

type Model = { hash: string; mask: number; first: number; count: number };
function prepare(states: string[]) {
  const models: Model[] = [];
  for (const [i, hash] of states.entries()) {
    const current = models.at(-1);
    if (current?.hash === hash) current.count += 6;
    else models.push({ hash, mask: 2, first: i * 6, count: 6 });
  }
  return models;
}
function draw(models: Model[], camera = 2, passes = ["transparent"]) {
  const gl: number[] = [];
  let entered = 0;
  for (const model of models) {
    if (!(model.mask & camera)) continue;
    for (const stage of passes) {
      if (stage !== "transparent") continue;
      entered++;
      if (model.count) gl.push(model.first * 2);
    }
  }
  return { entered, gl };
}

function compare(count: number) {
  const ids = Array.from({ length: count }, (_, i) => i);
  const cases = [
    ids.map(() => "A"),
    ids.map((i) => i % 2 ? "B" : "A"),
    ids.map((i) => i % 2 ? "A:custom" : "A"),
  ];
  const calls = cases.map((states) => {
    const groups = prepare(states);
    if (groups.reduce((total, g) => total + g.count, 0) !== count * 6) {
      throw new Error("索引有漏算");
    }
    return draw(groups).gl.length;
  });
  console.log(
    `${count} 个 Sprite：${count * 6} 索引，A/B/C ${calls.join("/")}`,
  );
  if (calls.join() !== [1, count, count].join()) {
    throw new Error("检查相邻状态");
  }
}
compare(100);
compare(200);
const command = { hash: "A", mask: 2, first: 6, count: 12 };
const twice = draw([command], 2, ["transparent", "transparent"]);
const empty = draw([{ ...command, count: 0 }]);
if (empty.entered !== 1 || draw([command], 1).entered !== 0) {
  throw new Error("检查空 IA 和掩码");
}
console.log(
  `双 Pass 偏移：${twice.gl.join()} B；空范围入口/绘制：${empty.entered}/${empty.gl.length}`,
);
if (twice.gl.join() !== "12,12" || empty.gl.length) {
  throw new Error("偏移和计数点不能混淆");
}
function budget(count: number, w: number, h: number) {
  const packets = prepare(Array.from({ length: count }, (_, i) => String(i)));
  return [draw(packets).gl.length, count * 2, count * w * h].join("/");
}
const test = [budget(1000, 8, 8), budget(1, 1920, 1080)];
console.log(`提交/三角形/候选点次：${test.join(" 对 ")}`);
if (test.join() !== "1000/2000/64000,1/2/2073600") {
  throw new Error("非同一维度");
}
