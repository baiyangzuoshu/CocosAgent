export {};

class Badge {
  style = { caption: "普通" };
}
class Targets extends Map<string, Targets | Badge> {}

function resolve(root: Targets, localID: string[]): Badge | undefined {
  let current: Targets | Badge | undefined = root;
  for (const key of localID) {
    if (!(current instanceof Targets)) return undefined;
    current = current.get(key);
  }
  return current instanceof Badge ? current : undefined;
}

function trial(instance: string) {
  const left = new Badge();
  const right = new Badge();
  const targets = new Targets([
    ["左", new Targets([["章", left]])],
    ["右", new Targets([["章", right]])],
  ]);
  const board: { featured?: Badge } = {};
  const override = {
    localID: [instance, "章"],
    propertyPath: ["style", "caption"] as const,
    value: "双倍",
  };
  const badge = resolve(targets, override.localID);
  if (badge) {
    const [owner, prop] = override.propertyPath;
    badge[owner][prop] = override.value;
  }
  const target = resolve(targets, ["右", "章"]);
  if (target) board.featured = target;
  const linked = board.featured === right;
  console.log(
    `${instance}：命中 ${!!badge} 左=${left.style.caption} 右=${right.style.caption} 推荐指向右=${linked}`,
  );
  return { left, right, linked, applied: !!badge };
}

const expected = trial("右");
const wrong = trial("左");
const stale = trial("旧");
if (
  !expected.linked || expected.left.style.caption !== "普通" ||
  expected.right.style.caption !== "双倍" ||
  !wrong.linked || wrong.left.style.caption !== "双倍" ||
  wrong.right.style.caption !== "普通" ||
  stale.applied || !stale.linked || stale.right.style.caption !== "普通"
) {
  throw new Error("对象地址、字段路径与引用覆盖必须分别解析");
}
