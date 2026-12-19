export {};

type Part = {
  kind: string;
  refs: Record<string, Part>;
  frame?: { name: string };
};
const bullet: Part = { kind: "Bullet", refs: {} };
const body: Part = { kind: "Sprite", refs: {}, frame: { name: "BulletFrame" } };
const targetPoint: Part = { kind: "TargetPoint", refs: {} };
const controller: Part = {
  kind: "BulletController",
  refs: { owner: bullet, body, targetPoint },
};
bullet.refs = { body, targetPoint, controller };
function instantiate(template: Part) {
  const registry = new Map<Part, Part>();
  function clone(src: Part): Part {
    const hit = registry.get(src);
    if (hit) return hit;
    const part: Part = { kind: src.kind, refs: {}, frame: src.frame };
    registry.set(src, part);
    for (const [k, v] of Object.entries(src.refs)) part.refs[k] = clone(v);
    return part;
  }
  const root = clone(template);
  const internal = root.refs.controller.refs;
  if (
    internal.owner !== root || internal.body !== root.refs.body ||
    internal.targetPoint !== root.refs.targetPoint
  ) throw new Error("子弹内部引用未重连");
  return root;
}
const a = instantiate(bullet), b = instantiate(bullet);
const separate = [
  a !== b,
  a.refs.controller !== b.refs.controller,
  a.refs.targetPoint !== b.refs.targetPoint,
];
const shared = !!a.refs.body.frame && a.refs.body.frame === b.refs.body.frame;
console.log("独立根/控制器/目标点", separate.join("/"), "共享帧", shared);
if (
  !shared || !separate.every(Boolean) || a.refs.body === b.refs.body ||
  a.refs.controller === controller
) throw new Error("错误的克隆范围");
function wave(limit: number) {
  const active: Part[] = [];
  const batches: number[] = [];
  while (active.length < 300) {
    const batch = Array.from(
      { length: Math.min(limit, 300 - active.length) },
      () => instantiate(bullet),
    );
    active.push(...batch);
    batches.push(batch.length);
  }
  const unique = new Set(active.map((item) => item.refs.controller)).size;
  console.log(
    "单帧上限",
    limit,
    "帧数",
    batches.length,
    "峰值",
    Math.max(...batches),
    "控制器",
    unique,
  );
  if (unique !== 300 || Math.max(...batches) > limit) {
    throw new Error("批量创建丢失或复用了实例");
  }
  return batches.length;
}
if (wave(300) !== 1 || wave(20) !== 15) throw new Error("批次计划错误");
function reuse(args: IArguments) {
  return { target: String(args[0]), sequence: Number(args[1]) };
}
function get(..._args: [string, number]) {
  return reuse(arguments);
}
const delivery = "单个 arguments";
const state = { ...get("EnemyA", 1), exploded: false };
const ticket = state.sequence;
const oldExplosion = () => {
  if (ticket === state.sequence) state.exploded = true;
};
Object.assign(state, get("EnemyB", 2));
oldExplosion();
console.log("reuse", delivery, state.target, "上次引爆", state.exploded);
if (state.target !== "EnemyB" || state.exploded) {
  throw new Error("复用接收了过期回调");
}
