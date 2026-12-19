export {};
type Part = { text?: string; children: Part[]; active?: boolean };
const amount: Part = { text: "金额", children: [] };
const decor: Part = {
  active: false,
  children: [{ text: "排名", children: [] }],
};
const claim: Part = { children: [] };
const card: Part = { text: "活动名", children: [decor, amount, claim] };
const installed: string[] = [];
function attach(type: string) {
  if (type === "Button" && !installed.includes("UITransform")) {
    attach("UITransform");
  }
  installed.push(type);
}
function* texts(root: Part, includeSelf = true): Generator<string> {
  if (includeSelf && root.text) yield root.text;
  for (const child of root.children) yield* texts(child);
}
function probe(label: string) {
  const first = texts(card, false).next().value;
  const result = [card.text, first, [...texts(card)].join(), amount.text].join(
    " ",
  );
  console.log(`${label}:`, result);
  return result;
}
attach("Button");
console.log("装配:", installed.join());
const original = probe("原顺序");
card.children = [amount, decor, claim];
const swapped = probe("交换后");
if (
  installed.join() !== "UITransform,Button" ||
  original !== "活动名 排名 活动名,排名,金额 金额" ||
  swapped !== "活动名 金额 活动名,金额,排名 金额"
) throw new Error("检查查询起点和顺序");
