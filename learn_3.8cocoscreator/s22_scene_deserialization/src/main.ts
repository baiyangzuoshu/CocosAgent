export {};

type Row = { name: string; links: Record<string, number> };
class Part {
  links: Record<string, Part> = {};
  constructor(readonly name: string) {}
}

function restore(rows: Row[]) {
  const objects = new Map<number, Part>();
  function read(index: number): Part {
    const previous = objects.get(index);
    if (previous) return previous;
    const row = rows[index];
    if (!row) throw new Error(`无效记录 ${index}`);
    const part = new Part(row.name);
    objects.set(index, part);
    for (const [key, id] of Object.entries(row.links)) {
      part.links[key] = read(id);
    }
    return part;
  }
  const root = read(0);
  return { root, count: objects.size };
}

function trial(target: number) {
  const rows: Row[] = [
    { name: "榜单资源", links: { scene: 1 } },
    { name: "榜单", links: { card: 2 } },
    { name: "悬赏卡", links: { parent: 1, claim: 3, focus: target } },
    { name: "领取", links: { owner: 2 } },
    { name: "领取", links: { owner: 2 } },
  ];
  const { root, count } = restore(rows);
  const scene = root.links.scene;
  const card = scene.links.card;
  const { claim, focus } = card.links;
  const loop = card.links.parent === scene && claim.links.owner === card;
  const names = claim.name === focus.name;
  const alias = claim === focus;
  console.log(
    `指向 ${target}：构造 ${count}，回指 ${loop}，同名 ${names}，同对象 ${alias}`,
  );
  return { count, loop, names, alias };
}

const shared = trial(3);
const separate = trial(4);
if (
  !shared.loop || !separate.loop || !shared.names || !separate.names ||
  !shared.alias || separate.alias ||
  shared.count !== 4 || separate.count !== 5
) {
  throw new Error("回指和别名必须按记录索引而不是名字还原");
}
