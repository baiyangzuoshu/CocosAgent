export {};

class Frame {
  refs = 0;
  constructor(readonly name: string) {}
  addRef() {
    this.refs++;
    return this;
  }
  decRef() {
    if (!this.refs) throw new Error("重复归还");
    this.refs--;
  }
}

class Board {
  epoch = 0;
  status = "关闭";
  open() {
    const epoch = ++this.epoch;
    this.status = "加载中";
    return (ok: boolean) => {
      if (epoch === this.epoch) this.status = ok ? "就绪" : "重试";
    };
  }
  close() {
    ++this.epoch;
    this.status = "关闭";
  }
}

class Slot {
  private ticket = 0;
  private held: Frame | null = null;
  display = "占位";
  constructor(readonly board: Board) {}
  reset() {
    ++this.ticket;
    const previous = this.held;
    this.display = "占位";
    this.held = null;
    previous?.decRef();
  }
  bind() {
    this.reset();
    const ticket = this.ticket;
    const epoch = this.board.epoch;
    return (frame: Frame | null) => {
      if (this.board.epoch !== epoch || this.ticket !== ticket) return;
      if (!frame) {
        this.display = "重试";
        return;
      }
      this.held = frame.addRef();
      this.display = frame.name;
    };
  }
}

function replay(order: number[]) {
  const board = new Board();
  const gold = new Frame("金币");
  const chest = new Frame("宝箱");
  const popup = chest.addRef();
  const card = new Slot(board);
  const stalePage = board.open();
  board.close();
  const currentPage = board.open();
  currentPage(true);
  stalePage(false);
  if (board.status !== "就绪") throw new Error("旧页面覆盖当前页面");

  const first = card.bind();
  const second = card.bind();
  const latest = card.bind();
  const deliveries = [
    () => first(gold),
    () => second(null),
    () => latest(chest),
  ];
  for (const index of order) deliveries[index]();
  const shown = `${card.display}:${gold.refs}/${chest.refs}`;
  card.reset();
  const late = card.bind();
  board.close();
  card.reset();
  card.reset();
  late(gold);
  const closed = `${card.display}:${gold.refs}/${chest.refs}`;
  popup.decRef();
  if (
    shown !== "宝箱:0/2" || closed !== "占位:0/1" || gold.refs || chest.refs
  ) {
    throw new Error(`顺序=${order} 显示=${shown} 退出=${closed}`);
  }
  return [shown, closed, `${gold.refs}/${chest.refs}`];
}

const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [
  2,
  1,
  0,
]];
const results = orders.map(replay);
console.log("完成顺序", results.length, "种");
console.log(
  "上屏",
  results[0][0],
  "关榜",
  results[0][1],
  "关弹窗",
  results[0][2],
);
