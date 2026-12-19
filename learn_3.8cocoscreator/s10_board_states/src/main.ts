export {};

type Board = {
  active: boolean;
  opacity: number;
  clock: boolean;
  button: boolean;
  interactable: boolean;
  claimed: boolean;
};
const initial: Board = {
  active: true,
  opacity: 255,
  clock: true,
  button: true,
  interactable: true,
  claimed: false,
};
function probe(label: string, change: Partial<Board>) {
  const board = { ...initial, ...change };
  const badgeActive = true;
  const inHierarchy = board.active && badgeActive;
  const visible = inHierarchy && board.opacity > 0;
  const ticking = inHierarchy && board.clock;
  const click = inHierarchy && board.button && board.interactable;
  const request = click && !board.claimed;
  const result = [visible, ticking, click, request].map(Number).join("");
  console.log(label, result);
  return result;
}
const observed = [
  probe("初始", {}),
  probe("淡出", { opacity: 0 }),
  probe("停表", { clock: false }),
  probe("禁领", { interactable: false }),
  probe("已领", { claimed: true }),
  probe("关闭", { active: false }),
];
if (observed.join() !== "1111,0111,1011,1100,1110,0000") {
  throw new Error("请逐列检查显示、更新、点击和业务提交");
}
