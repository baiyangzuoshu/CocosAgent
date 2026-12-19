export {};
class Asset {
  refs = 0;
  constructor(readonly name: string, readonly deps: Asset[] = []) {
    for (const dep of deps) dep.hold();
  }
  hold() {
    ++this.refs;
    return this;
  }
  drop() {
    if (this.refs === 0) throw new Error(`多还一次 ${this.name}`);
    --this.refs;
  }
}
function graph(force: boolean) {
  const texture = new Asset("ui-common.png");
  const button = new Asset("button", [texture]);
  const border = new Asset("border", [texture]);
  const atlas = new Asset("ui-common.plist", [button, border]);
  const bag = new Asset("Backpack", [atlas]);
  const shop = new Asset("ShopPanel", [atlas]);
  const cached = new Set([texture, button, border, atlas, bag, shop]);
  function free(asset: Asset, forced = false) {
    if ((!forced && asset.refs > 0) || !cached.delete(asset)) return;
    for (const dep of asset.deps) {
      dep.drop();
      free(dep);
    }
  }
  const before = atlas.refs;
  free(bag);
  if (force) free(button, true);
  const valid = cached.has(button) && cached.has(texture);
  console.log(
    force ? "强制移除按钮" : "只关背包",
    `图集=${before}→${atlas.refs} 纹理=${texture.refs} 商城按钮可用=${valid}`,
  );
  if (!force) {
    free(shop);
    if (cached.size !== 0) throw new Error("遗漏依赖");
  }
  return valid;
}
if (!graph(false) || graph(true)) throw new Error("释放目标不应由单页决定");
const key = "dependency-lab/shared-icon/spriteFrame";
const cache = new Map([[key, new Asset("shared-icon")]]);
const owned = cache.get(key)!.hold();
const a: { frame: Asset | null } = { frame: owned };
const b: { frame: Asset | null } = { frame: owned };
const same = a.frame === b.frame;
a.frame = null;
const still = b.frame === owned;
console.log(`两处同帧=${same} 清A后B可用=${still} 业务持有=${owned.refs}`);
if (!same || !still || owned.refs !== 1) {
  throw new Error("组件字段数不是持有数");
}
b.frame = null;
owned.drop();
const users = new Set<string>();
const history: string[] = [];
function use(id: string, add: boolean) {
  if (add) {
    if (!users.size) owned.hold();
    users.add(id);
  } else if (users.delete(id) && !users.size) owned.drop();
  history.push(`${users.size}:${owned.refs}`);
}
use("背包", true);
use("商城", true);
use("背包", false);
use("商城", false);
console.log("UICommonCache 使用者:持有", history.join(" → "));
console.log(`对象仍在表=${cache.has(key)} 业务持有=${owned.refs}`);
if (history.join() !== "1:1,2:1,1:1,0:0" || !cache.has(key)) {
  throw new Error("查共享服务归还时刻");
}
