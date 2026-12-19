export {};
const rebuilt: string[] = [];
class Part {
  private children: Part[] = [];
  private cached = 0;
  dirty = true;
  constructor(
    readonly name: string,
    private local: number,
    private parent?: Part,
  ) {
    parent?.children.push(this);
  }
  move(x: number) {
    if (x === this.local) return;
    this.local = x;
    this.dirty = true;
  }
  read(): number {
    const base = this.parent?.read() ?? 0;
    if (this.dirty) {
      this.cached = base + this.local;
      rebuilt.push(this.name);
      this.dirty = false;
      for (const child of this.children) child.dirty = true;
    }
    return this.cached;
  }
}

const root = new Part("Root", 0);
const panel = new Part("Panel", 100, root);
const button = new Part("Button", 30, panel);
const title = new Part("Title", 0, panel);
const before = button.read();
title.read();
console.log("初始世界 x:", before);
rebuilt.length = 0;
panel.move(200);
const state = [root, panel, button, title].map((item) => Number(item.dirty))
  .join("");
console.log("移动后待更新:", state);
function inspect(item: Part) {
  const result = `${item.read()} / ${rebuilt.splice(0).join(",") || "-"}`;
  console.log(`${item.name}:`, result);
  return result;
}
const reads = [inspect(button), inspect(button), inspect(title)];
if (
  before !== 130 || state !== "0100" ||
  reads.join("|") !== "230 / Panel,Button|230 / -|200 / Title"
) throw new Error("检查本地平移是否重复叠加，以及首次读取的父链");
