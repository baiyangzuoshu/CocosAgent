export {};
const catalog = new Set(["Lobby", "Board"]);
let current: string | null = "Lobby";
let pending: string | undefined;
function request(name: string) {
  if (pending || !catalog.has(name)) return false;
  pending = name;
  return true;
}
function finish(success: boolean) {
  const next = pending;
  if (!next) throw new Error("没有在途请求");
  pending = undefined;
  if (!success) return `error:${current}`;
  const trace = [`prepare:${current}`];
  current = null;
  trace.push(`before:${current}`);
  current = next;
  trace.push(`activate:${current}`, `callback:${current}`, `after:${current}`);
  return trace.join(" ");
}
const first = [request("Board"), request("Board"), current].join(" ");
console.log("受理/连点:", first);
const failure = finish(false);
console.log("失败:", failure);
const retry = request("Board");
console.log("重试:", retry);
const success = finish(true);
console.log("成功:", success);
const missing = request("Elsewhere");
console.log("未知场景:", missing);
if (
  first !== "true false Lobby" || failure !== "error:Lobby" || !retry ||
  success !==
    "prepare:Lobby before:null activate:Board callback:Board after:Board" ||
  missing
) throw new Error("场景接管顺序错误");
