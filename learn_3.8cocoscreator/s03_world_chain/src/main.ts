export {};

const computed: string[] = [];
class Piece {
  children: Piece[] = [];
  private fresh = false;
  private value = 0;
  constructor(
    readonly name: string,
    private x: number,
    private parent?: Piece,
  ) {
    parent?.children.push(this);
  }
  get invalid() {
    return !this.fresh;
  }
  move(x: number) {
    this.x = x;
    const pending: Piece[] = [this];
    while (pending.length) {
      const child = pending.pop()!;
      if (!child.fresh) continue;
      child.fresh = false;
      pending.push(...child.children);
    }
  }
  read(): number {
    if (!this.fresh) {
      this.value = (this.parent?.read() ?? 0) + this.x;
      this.fresh = true;
      computed.push(this.name);
    }
    return this.value;
  }
}

const root = new Piece("Root", 0);
const panel = new Piece("Panel", 100, root);
const button = new Piece("Button", 30, panel);
const title = new Piece("Title", 0, panel);
const before = button.read();
title.read();
console.log("初始世界 x:", before);
computed.length = 0;
panel.move(200);
const state = [root, panel, button, title].map((item) => Number(item.invalid))
  .join("");
console.log("移动后待更新:", state);
function inspect(item: Piece) {
  const result = `${item.read()} / ${computed.splice(0).join(",") || "-"}`;
  console.log(`${item.name}:`, result);
  return result;
}
const reads = [inspect(button), inspect(button), inspect(title)];
if (
  before !== 130 || state !== "0111" ||
  reads.join("|") !== "230 / Panel,Button|230 / -|200 / Title"
) throw new Error("检查本地平移是否重复叠加，以及首次读取的父链");
