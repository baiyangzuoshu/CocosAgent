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
const board = new Piece("Board", 40);
const card = new Piece("Card", 12, board);
const medal = new Piece("Medal", 3, card);
const title = new Piece("Title", -6, board);
medal.read();
title.read();
computed.length = 0;
board.move(50);
board.move(80);
function inspect(label: string, node: Piece, expected: string) {
  const x = node.read();
  const result = `${x} ${computed.splice(0).join("/") || "-"}`;
  console.log(`${label}:`, result);
  if (result !== expected) throw new Error(`意外的求值路径: ${result}`);
}
inspect("首次读奖章", medal, "95 Board/Card/Medal");
inspect("再次读奖章", medal, "95 -");
inspect("随后读标题", title, "74 Title");
