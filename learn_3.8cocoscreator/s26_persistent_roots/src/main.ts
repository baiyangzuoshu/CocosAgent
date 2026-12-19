export {};

type Service = { id: string; origin: string; listeners: Set<() => void> };
type Scene = { id: string; roots: Service[] };
function createService(): Service {
  return { id: "公会服务", origin: "大厅", listeners: new Set() };
}

function transfer(service: Service, next: Scene) {
  const index = next.roots.findIndex((item) => item.id === service.id);
  if (service.origin === next.id && index !== -1) next.roots[index] = service;
  else next.roots.push(service);
}

function visit(cleanup: boolean) {
  const service = createService();
  const events: string[] = [];
  for (let round = 1; round <= 3; round++) {
    const board: Scene = { id: "悬赏榜", roots: [] };
    transfer(service, board);
    const current = board.roots[0];
    const panel = { number: round, active: true };
    const refresh = () =>
      events.push(`${panel.number}${panel.active ? "新" : "旧"}`);
    current.listeners.add(refresh);
    for (const listener of current.listeners) listener();
    panel.active = false;
    if (cleanup) current.listeners.delete(refresh);
    const lobby: Scene = { id: "大厅", roots: [createService()] };
    transfer(service, lobby);
    if (lobby.roots.length !== 1 || lobby.roots[0] !== service) {
      throw new Error("回到原场景时应保留旧服务对象");
    }
  }
  const trace = events.join(" ");
  console.log(
    cleanup ? "成对退订" : "只订不退",
    trace,
    "退出后剩余",
    service.listeners.size,
  );
  return { trace, remaining: service.listeners.size };
}

const leak = visit(false);
const clean = visit(true);
if (
  leak.trace !== "1新 1旧 2新 1旧 2旧 3新" || leak.remaining !== 3 ||
  clean.trace !== "1新 2新 3新" ||
  clean.remaining !== 0
) {
  throw new Error("检查订阅的函数身份和退订时机");
}
