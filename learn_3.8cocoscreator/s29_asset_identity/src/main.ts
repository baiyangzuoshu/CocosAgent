export {};
type Kind = "SpriteFrame" | "Texture2D" | "ImageAsset";
type RecordOfAsset = { key: string; kind: Kind; sub: boolean; id: string };
const avatar = "assets/game-data/avatars/player-01.png";
const sample = "assets/resources/import-lab/sample-icon.png";
function imported(file: string, id: string) {
  const key = file.slice(0, -4);
  const records: RecordOfAsset[] = [
    {
      key: key + "/spriteFrame",
      kind: "SpriteFrame",
      sub: true,
      id: id + "@F",
    },
    { key: key + "/texture", kind: "Texture2D", sub: true, id: id + "@T" },
    { key, kind: "ImageAsset", sub: false, id },
  ];
  return records;
}
function build(file: string) {
  const all = [...imported(avatar, "A"), ...imported(file, "S")];
  const staticId = "A@F";
  const root = "assets/resources/";
  const paths = new Map<string, RecordOfAsset[]>();
  for (const record of all) {
    if (!record.key.startsWith(root)) continue;
    const key = record.key.slice(root.length);
    const items = paths.get(key) ?? [];
    if (record.sub) items.push(record);
    else items.unshift(record);
    paths.set(key, items);
  }
  return {
    bound: all.find((x) => x.id === staticId)?.id,
    query(key: string, kind: Kind) {
      const candidates = paths.get(key.replace(/^(?:\.\/|\/)/, ""));
      return candidates?.find((x) => x.kind === kind)?.id ?? null;
    },
  };
}
const before = build(sample);
const failed = before.query("game-data/avatars/player-01.png", "SpriteFrame");
const icon = "import-lab/sample-icon";
const path = icon + "/spriteFrame";
const frame = before.query(path, "SpriteFrame");
const texture = before.query(icon + "/texture", "Texture2D");
const errors = ["assets/resources/" + path, "resources/" + path, icon + ".png"]
  .map((p) => before.query(p, "SpriteFrame"));
const after = build(sample.replace("sample-icon", "sample-icon-v2"));
const prev = after.query(path, "SpriteFrame");
const next = after.query(icon + "-v2/spriteFrame", "SpriteFrame");
console.log(`头像 静态=${before.bound} 动态=${failed}`);
console.log(`正确键 帧=${frame} 纹理=${texture}`);
console.log("错误键", ...errors);
console.log(`改名后 旧键=${prev} 新键=${next} 身份不变=${frame === next}`);
if (
  before.bound !== "A@F" || failed !== null || frame !== "S@F" ||
  texture !== "S@T" || errors.some((x) => x !== null) || prev || next !== frame
) throw new Error("导入身份、构建路径和请求类型需要分别核对");
