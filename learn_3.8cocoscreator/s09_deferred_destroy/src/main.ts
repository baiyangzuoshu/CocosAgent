export {};
type Entry = { state: "live" | "pending" | "dead"; before?: () => void };
const queue: Entry[] = [];
function request(entry: Entry) {
  if (entry.state !== "live") return false;
  entry.state = "pending";
  queue.push(entry);
  return true;
}
function clearBatch() {
  const size = queue.length;
  for (let i = 0; i < size; i++) {
    const item = queue[i];
    item.before?.();
    item.state = "dead";
  }
  queue.splice(0, size);
}
const popup: Entry = { state: "live" };
const card: Entry = { state: "live", before: () => request(popup) };
function inspect(label: string) {
  const bits = [card, popup].map(({ state }) =>
    `${Number(state !== "dead")}${Number(state === "live")}`
  ).join(" ");
  console.log(`${label}:`, bits);
  return bits;
}
const result = [request(card), request(card)];
console.log("请求结果:", ...result);
const log = [inspect("清理前")];
clearBatch();
log.push(inspect("第一轮后"));
clearBatch();
log.push(inspect("第二轮后"));
if (
  result.join() !== "true,false" || log.join() !== "10 11,00 10,00 00" ||
  queue.length !== 0
) throw new Error("检查本轮边界");
