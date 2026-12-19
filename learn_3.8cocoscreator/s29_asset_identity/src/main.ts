export {};

class Asset {}
class ImageAsset extends Asset {}
class Texture2D extends Asset {}
class SpriteFrame extends Asset {}
class Prefab extends Asset {}

type Row = { uuid: string; path: string; ctor: typeof Asset; sub: boolean };

function index(rows: Row[]) {
  const paths = new Map<string, Row[]>();
  for (const row of rows) {
    const group = paths.get(row.path) ?? [];
    if (row.sub) group.push(row);
    else group.unshift(row);
    paths.set(row.path, group);
  }
  return (path: string, type?: typeof Asset) => {
    const candidates = paths.get(path.replace(/^(\.\/|\/)/, "")) ?? [];
    return candidates.find((row) =>
      !type || row.ctor === type || row.ctor.prototype instanceof type
    )?.uuid ?? null;
  };
}

const icon = "icons/gold";
const framePath = `${icon}/spriteFrame`;
const rows: Row[] = [
  { uuid: "G", path: icon, ctor: ImageAsset, sub: false },
  { uuid: "G@T", path: `${icon}/texture`, ctor: Texture2D, sub: true },
  { uuid: "G@F", path: framePath, ctor: SpriteFrame, sub: true },
  { uuid: "P", path: "cards/BountyCard", ctor: Prefab, sub: false },
];
const lookup = index(rows);
const cases: [string, typeof Asset, string | null][] = [
  ["icons/gold.png", SpriteFrame, null],
  [icon, SpriteFrame, null],
  [framePath, SpriteFrame, "G@F"],
  [`./${framePath}`, Asset, "G@F"],
  ["cards/BountyCard", Prefab, "P"],
];
for (const [path, type, expected] of cases) {
  const result = lookup(path, type);
  console.log(path, type.name, result);
  if (result !== expected) throw new Error(`查询异常: ${path}`);
}

const samePath = index([
  { uuid: "S", path: "test", ctor: SpriteFrame, sub: true },
  { uuid: "M", path: "test", ctor: ImageAsset, sub: false },
]);
console.log("同路径", samePath("test"), samePath("test", SpriteFrame));
if (samePath("test") !== "M" || samePath("test", SpriteFrame) !== "S") {
  throw new Error("主项优先与按类型查找应独立");
}
