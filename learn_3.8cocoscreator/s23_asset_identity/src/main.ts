export {};

type Asset = { key: string; kind: "纹理" | "精灵帧"; path: string };
type Button = { normal?: Asset; hover?: Asset };

function fill(assets: Asset[], request: string) {
  const owner: Button = {};
  const dependencies = (["normal", "hover"] as const).map((prop) => ({
    owner,
    prop,
    key: request,
  }));
  const imported = new Map(assets.map((asset) => [asset.key, asset]));
  let missing = 0;
  for (const dep of dependencies) {
    const asset = imported.get(dep.key);
    if (asset) dep.owner[dep.prop] = asset;
    else missing++;
  }
  const shared = !!owner.normal && owner.normal === owner.hover;
  const usable = owner.normal?.kind === "精灵帧" &&
    owner.hover?.kind === "精灵帧";
  return { missing, shared, usable, path: owner.normal?.path };
}

const frame: Asset = { key: "甲:帧", kind: "精灵帧", path: "旧/领取.png" };
const moved = { ...frame, path: "新/领取.png" };
const texture: Asset = { key: "甲:纹理", kind: "纹理", path: moved.path };
const replacement = { ...moved, key: "乙:帧" };
const initial = fill([frame], frame.key);
const kept = fill([moved, texture], frame.key);
const lost = fill([replacement, texture], frame.key);
const wrong = fill([moved, texture], texture.key);
for (
  const [name, result] of Object.entries({
    原始: initial,
    移动: kept,
    同路径替换: lost,
    错选纹理: wrong,
  })
) {
  console.log(
    `${name} ${
      result.path ?? "-"
    } 缺项 ${result.missing} 同对象 ${result.shared} 可用 ${result.usable}`,
  );
}
if (
  !initial.usable || !kept.shared || !kept.usable || kept.path !== moved.path ||
  lost.missing !== 2 ||
  lost.shared || wrong.missing !== 0 || !wrong.shared || wrong.usable
) {
  throw new Error("检查资源键、回填位置和消费方要求的类型");
}
