export {};

type Frame = { readonly name: string };
class Part {
  children: Part[] = [];
  parent?: Part;
  focus?: Part;
  constructor(public name: string, public frame?: Frame) {}
}

function copyTree(template: Part): Part {
  const copies = new Map<Part, Part>();
  function copy(source: Part): Part {
    const known = copies.get(source);
    if (known) return known;
    const part = new Part(source.name, source.frame);
    copies.set(source, part);
    part.children = source.children.map(copy);
    if (source.parent) part.parent = copy(source.parent);
    if (source.focus) part.focus = copy(source.focus);
    return part;
  }
  return copy(template);
}

const frame = { name: "金章" };
const template = new Part("悬赏卡");
const claim = new Part("领取", frame);
claim.parent = template;
template.children.push(claim);
template.focus = claim;

const shallow = { ...template };
const a = copyTree(template);
const b = copyTree(template);
const rebound = a.focus === a.children[0] && a.focus?.parent === a;
const independent = a.focus !== b.focus && a.focus !== claim &&
  b.focus !== claim;
const shared = a.focus?.frame === frame && b.focus?.frame === frame;
console.log("浅拷贝的按钮回指新根", shallow.focus?.parent === shallow);
console.log("卡内重定向", rebound, "卡间独立", independent, "帧共享", shared);
a.focus!.name = "已领取";
console.log("甲/乙/模板", a.children[0].name, b.children[0].name, claim.name);
if (
  shallow.focus?.parent === shallow || !rebound || !independent || !shared ||
  a.children[0].name !== "已领取" || b.children[0].name !== "领取" ||
  claim.name !== "领取"
) {
  throw new Error("检查复制范围、内部映射与资源引用");
}
