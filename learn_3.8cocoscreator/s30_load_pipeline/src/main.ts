export {};

type Prefab = { id: string; serial: number };
const assets = new Map<string, Prefab>();
const files = new Set<string>();
const pending: (() => void)[] = [];
let downloads = 0;
let parses = 0;

function load(id: string, cache: boolean, complete: (asset: Prefab) => void) {
  let value = assets.get(id);
  const from = value ? "对象" : files.has(id) ? "文件" : "冷启动";
  if (!value) {
    if (!files.has(id)) {
      downloads++;
      files.add(id);
    }
    value = { id, serial: ++parses };
    files.delete(id);
    if (cache) assets.set(id, value);
  }
  const result = value;
  pending.push(() => complete(result));
  return from;
}

function run(id: string, cache = true): Prefab {
  const delivered: Prefab[] = [];
  const from = load(id, cache, (asset) => delivered.push(asset));
  if (delivered.length) throw new Error("回调不应内联执行");
  pending.shift()?.();
  const received = delivered[0];
  if (!received) throw new Error("未交付结果");
  console.log(
    from,
    received.id,
    `#${received.serial}`,
    `下载=${downloads}`,
    `解析=${parses}`,
  );
  return received;
}

const card = run("卡片");
const again = run("卡片");
if (card !== again) throw new Error("热加载应复用同一对象");
files.add("弹窗");
const popup = run("弹窗", false);
const next = run("弹窗", false);
if (popup === next || downloads !== 2 || parses !== 3) {
  throw new Error("文件命中不等于对象命中");
}
