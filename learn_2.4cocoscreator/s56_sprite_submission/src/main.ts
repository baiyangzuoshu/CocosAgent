export {};

type SceneNode = {
  name: string;
  zIndex?: number;
  active?: boolean;
  opacity?: number;
  groupIndex?: number;
  hash?: string;
  children?: SceneNode[];
};

type Batch = { hash: string; mask: number; start: number };
const quad = [0, 1, 2, 1, 3, 2];

function collect(root: SceneNode, cameraMask = 1) {
  const order: string[] = [];
  const indices: number[] = [];
  const models: (Batch & { count: number })[] = [];
  let batch: Batch | undefined;

  function flush() {
    if (batch && indices.length > batch.start) {
      models.push({ ...batch, count: indices.length - batch.start });
    }
  }

  function visit(node: SceneNode, parentMask: number) {
    if (node.active === false || node.opacity === 0) return;
    const mask = node.groupIndex ? 1 << node.groupIndex : parentMask;
    if (node.hash) {
      if (batch?.hash !== node.hash || batch.mask !== mask) {
        flush();
        batch = { hash: node.hash, mask, start: indices.length };
      }
      const vertexBase = order.length * 4;
      order.push(node.name);
      for (const local of quad) indices.push(vertexBase + local);
    }

    // 稳定排序只模拟 AFTER_UPDATE 完成后的兄弟顺序。
    const children = (node.children ?? []).toSorted((a, b) =>
      (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    for (const child of children) visit(child, mask);
  }

  visit(root, 1);
  flush();
  const draws = models.filter((m) => (m.mask & cameraMask) !== 0).map((m) => ({
    count: m.count,
    byteOffset: m.start * Uint16Array.BYTES_PER_ELEMENT,
  }));
  return { order, indices, models, draws };
}

function check(label: string, actual: string, expected: string) {
  console.log(`${label}：${actual}`);
  if (actual !== expected) {
    throw new Error(`${label} 应为 ${expected}，实际为 ${actual}`);
  }
}

const same = collect({
  name: "Canvas",
  children: ["A", "B", "C"].map((name) => ({ name, hash: "H1" })),
});
check(
  "同批索引",
  same.indices.join(),
  "0,1,2,1,3,2,4,5,6,5,7,6,8,9,10,9,11,10",
);
check(
  "同批绘制数/索引数",
  `${same.draws.length}/${same.indices.length}`,
  "1/18",
);

const a: SceneNode = {
  name: "A",
  hash: "H1",
  children: [
    { name: "A2", zIndex: 100, hash: "H2" },
    { name: "A1", zIndex: -100, hash: "H1" },
  ],
};
const b: SceneNode = {
  name: "B",
  zIndex: 1,
  hash: "H2",
  children: [{ name: "B1", hash: "H1" }],
};
const canvas = { name: "Canvas", children: [b, a] };
const frame = collect(canvas);
check("先序", frame.order.join(), "A,A1,A2,B,B1");
check(
  "批次 hash/start/count",
  frame.models.map((m) => `${m.hash}/${m.start}/${m.count}`).join(" | "),
  "H1/0/12 | H2/12/12 | H1/24/6",
);
check(
  "绘制 count/字节偏移",
  frame.draws.map((d) => `${d.count}/${d.byteOffset}`).join(" | "),
  "12/0 | 12/24 | 6/48",
);

function changeA(change: Partial<SceneNode>) {
  return collect({ ...canvas, children: [b, { ...a, ...change }] });
}
check("同级同 zIndex", changeA({ zIndex: 1 }).order.join(), "B,B1,A,A1,A2");
check("A 透明度为零", changeA({ opacity: 0 }).order.join(), "B,B1");
check("A 未激活", changeA({ active: false }).order.join(), "B,B1");
check(
  "只去掉 A 的 Sprite",
  changeA({ hash: undefined }).order.join(),
  "A1,A2,B,B1",
);

const grouped = collect({ ...canvas, children: [{ ...b, groupIndex: 1 }, a] });
check(
  "B 换组后模型数/可见绘制数",
  `${grouped.models.length}/${grouped.draws.length}`,
  "4/2",
);
