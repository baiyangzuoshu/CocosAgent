export {};

type RecordRow = { kind: string; edges: Record<string, number> };
class Part {
  refs: Record<string, Part> = {};
  text = "";
  frame?: { name: string };
  constructor(readonly kind: string) {}
}
const records: RecordRow[] = [
  { kind: "Prefab", edges: { data: 1 } },
  {
    kind: "ShopItem",
    edges: { view: 2, Icon: 3, Name: 4, Price: 5, BuyButton: 6 },
  },
  {
    kind: "ShopItemView",
    edges: { node: 1, icon: 3, nameLabel: 4, priceLabel: 5 },
  },
  { kind: "Sprite", edges: {} },
  { kind: "Label", edges: {} },
  { kind: "Label", edges: {} },
  { kind: "Button", edges: {} },
];
function deserialize(rows: RecordRow[]) {
  const table: Part[] = [];
  const pending: { owner: Part; key: string; index: number }[] = [];
  for (const row of rows) {
    const part = new Part(row.kind);
    for (const [key, index] of Object.entries(row.edges)) {
      if (table[index]) part.refs[key] = table[index];
      else pending.push({ owner: part, key, index });
    }
    table.push(part);
  }
  for (const { owner, key, index } of pending) {
    if (!table[index]) throw new Error("找不到引用目标");
    owner.refs[key] = table[index];
  }
  console.log("顺序构造", table.length, "回填", pending.length);
  if (pending.length !== 9) throw new Error("前向引用计数错误");
  return table[0];
}
const template = deserialize(records).refs.data;
template.refs.Icon.frame = { name: "coin" };
function instantiate(name: string, x: number, product: string) {
  const copies = new Map<Part, Part>();
  function copy(src: Part): Part {
    const known = copies.get(src);
    if (known) return known;
    const dst = new Part(src.kind);
    copies.set(src, dst);
    dst.frame = src.frame;
    dst.text = src.text;
    for (const [key, value] of Object.entries(src.refs)) {
      dst.refs[key] = copy(value);
    }
    return dst;
  }
  const root = copy(template);
  const view = root.refs.view;
  const fields = view.refs;
  const bindings = [
    fields.icon === root.refs.Icon,
    fields.nameLabel === root.refs.Name,
    fields.priceLabel === root.refs.Price,
  ];
  if (fields.node !== root || !bindings.every(Boolean)) {
    throw new Error("引用不属于当前商品");
  }
  fields.nameLabel.text = product;
  console.log(name, x, root.refs.Name.text, "内部绑定", bindings.join("/"));
  return { root, view, active: false };
}
const a = instantiate("ShopItem-A", -180, "Potion");
const b = instantiate("ShopItem-B", 180, "Sword");
const shared = !!a.view.refs.icon.frame &&
  a.view.refs.icon.frame === b.view.refs.icon.frame;
console.log(
  "独立节点",
  a.root !== b.root,
  "独立脚本",
  a.view !== b.view,
  "共享帧",
  shared,
);
const calls: string[] = [];
function attach(item: typeof a, parentActive: boolean) {
  if (!item.active && parentActive) {
    item.active = true;
    calls.push(item.root.refs.Name.text);
  }
}
attach(a, true);
attach(b, false);
console.log("已激活", calls.join(","));
if (calls.join() !== "Potion") throw new Error("未激活父级不应触发加载");
attach(b, true);
console.log("父级启用后", calls.join(","));
if (
  a.root === b.root || a.view === b.view ||
  a.view.refs.icon === b.view.refs.icon || !shared ||
  template.refs.Name.text !== "" || calls.join() !== "Potion,Sword"
) throw new Error("实例身份或激活次序错误");
