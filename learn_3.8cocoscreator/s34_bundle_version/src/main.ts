export {};

type Version = {
  name: string;
  entry: string;
  uuid: string;
  imported: string;
  native: string;
};
const old: Version = {
  name: "festival",
  entry: "v1",
  uuid: "ab12",
  imported: "i1",
  native: "n1",
};
const next: Version = { ...old, entry: "v2", imported: "i2", native: "n2" };
const cdn = new Set<string>();
const bundles = new Map<string, Version>();
function files(v: Version) {
  const prefix = `${v.name}/`;
  const key = `${v.uuid.slice(0, 2)}/${v.uuid}`;
  return [
    `${prefix}config.${v.entry}.json`,
    `${prefix}index.${v.entry}.js`,
    `${prefix}import/${key}.${v.imported}.json`,
    `${prefix}native/${key}.${v.native}.png`,
  ];
}
function publish(v: Version, count = 4) {
  for (const path of files(v).slice(0, count)) cdn.add(path);
}
function open(v: Version) {
  const hit = bundles.get(v.name);
  const current = hit ?? v;
  const [config, script, ...payload] = files(current);
  if (!hit) {
    for (const path of [config, script]) {
      if (!cdn.has(path)) throw new Error(`入口未就绪 ${path}`);
    }
    bundles.set(current.name, current);
  }
  const missing = payload.find((path) => !cdn.has(path));
  console.log(
    `请求=${v.entry}`,
    hit ? "命中" : "冷启",
    `实际=${current.entry}`,
    missing ?? "完整",
  );
  return { current, missing };
}

publish(old);
const first = open(old);
publish(next, 3);
const warm = open(next);
bundles.clear();
const broken = open(next);
publish(next);
bundles.clear();
const fixed = open(next);
if (
  first.missing || warm.current !== old || broken.missing !== files(next)[3] ||
  fixed.current !== next || fixed.missing
) {
  throw new Error("对照同名命中与发布缺件");
}
