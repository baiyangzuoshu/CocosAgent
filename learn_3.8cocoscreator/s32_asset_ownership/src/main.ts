export {};

class Asset {
  refs = 0;
  deps: Asset[] = [];
  constructor(readonly name: string) {}
  retain() {
    this.refs++;
    return this;
  }
  drop() {
    if (this.refs === 0) throw new Error(`多归还了一次 ${this.name}`);
    this.refs--;
  }
}

function replay(hold: boolean) {
  const frame = new Asset("金币帧");
  const texture = new Asset("奖励贴图");
  const card = new Asset("卡片");
  const badge = new Asset("徽章帧");
  card.deps.push(frame.retain());
  frame.deps.push(texture.retain());
  badge.deps.push(texture.retain());
  const cached = new Set([card, frame, badge, texture]);
  const history: string[] = [];
  function record() {
    history.push(`${frame.refs}:${texture.refs}`);
  }
  function free(asset: Asset) {
    if (asset.refs || !cached.delete(asset)) return;
    for (const dep of asset.deps) {
      dep.drop();
      free(dep);
    }
  }
  record();
  const popup = hold ? frame.retain() : frame;
  record();
  free(card);
  const popupUsable = cached.has(popup);
  record();
  if (hold) {
    popup.drop();
    free(popup);
  }
  record();
  free(badge);
  record();
  console.log(
    hold ? "持有" : "仅赋值",
    history.join(" → "),
    "关榜后帧仍在",
    popupUsable,
  );
  if (cached.size !== 0 || texture.refs !== 0) throw new Error("最终未平账");
  return { popupUsable, history };
}

const borrowed = replay(false);
const owned = replay(true);
if (
  borrowed.popupUsable || !owned.popupUsable || owned.history[2] !== "1:2" ||
  borrowed.history[2] !== "0:1"
) {
  throw new Error("动态所有权或共享依赖推演错误");
}
