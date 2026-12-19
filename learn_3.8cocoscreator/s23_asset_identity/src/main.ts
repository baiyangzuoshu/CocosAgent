export {};

type Frame = { pixels: string; texture: string };
type Sprite = { spriteFrame?: Frame };
type Meta = { image: string; textureKey: string; frameKey: string };
const original = { image: "A", textureKey: "A@T", frameKey: "A@F" };
const clone = { image: "B", textureKey: "B@T", frameKey: "B@F" };
function frameOf(m: Meta) {
  return m.frameKey;
}
function textureOf(m: Meta) {
  return m.textureKey;
}
function install(owner: Sprite, imports: Map<string, Frame>) {
  const dependMap = new Map([[owner, [{
    owner,
    prop: "spriteFrame" as const,
    uuid: binding,
  }]]]);
  for (const dep of dependMap.get(owner) ?? []) {
    dep.owner[dep.prop] = imports.get(dep.uuid + "@import");
  }
}
const old = "assets/resources/ui/shop/coin.png";
const moved = "assets/resources/common/icons/coin.png";
const copy = "assets/resources/common/icons/coin-copy.png";
const binding = frameOf(original);
const files = new Map<string, { meta: Meta; pixels: string }>([[old, {
  meta: original,
  pixels: "金",
}]]);
function inspect(label: string) {
  const imports = new Map<string, Frame>();
  for (const { pixels, meta } of files.values()) {
    const key = frameOf(meta) + "@import";
    if (imports.has(key)) throw new Error("重复帧身份");
    imports.set(key, { pixels, texture: textureOf(meta) });
  }
  const sprite: Sprite = {};
  install(sprite, imports);
  const color = sprite.spriteFrame?.pixels ?? "缺失";
  const independent = files.has(copy) &&
    frameOf(files.get(copy)!.meta) !== binding;
  console.log(
    label,
    "旧路径",
    files.has(old),
    "绑定",
    binding,
    color,
    "独立副本",
    independent,
  );
  return [files.has(old), color, independent].join("/");
}
const states = [inspect("原图")];
files.set(moved, files.get(old)!);
files.delete(old);
states.push(inspect("移动"));
files.set(copy, { meta: clone, pixels: "金" });
states.push(inspect("复制"));
files.get(moved)!.pixels = "银";
states.push(inspect("替换内容"));
files.set(moved, {
  meta: { ...original, image: "C", textureKey: "C@T", frameKey: "C@F" },
  pixels: "银",
});
states.push(inspect("同名重建"));
if (
  states.join("|") !==
    "true/金/false|false/金/false|false/金/true|false/银/true|false/缺失/true" ||
  files.get(copy)!.pixels !== "金"
) throw new Error("路径、帧身份和图片内容必须分开验证");
