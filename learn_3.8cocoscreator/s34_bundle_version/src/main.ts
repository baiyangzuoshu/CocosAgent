export {};
type Release = { entry: string; meta: string; image: string };
const v1: Release = { entry: "v1", meta: "f1", image: "t1" };
const v2: Release = { entry: "v2", meta: "f2", image: "t2" };
const cdn = new Set<string>();
const server = "https://cdn.example.invalid/";
const remote = new Set(["summer"]);
const root = remote.has("summer") ? `${server}remote/summer` : "assets/summer";
function files(version: Release) {
  return [
    `${root}/config.${version.entry}.json`,
    `${root}/index.${version.entry}.js`,
    `${root}/import/ab/ab12.${version.meta}.json`,
    `${root}/native/cd/cd34.${version.image}.png`,
  ];
}
function publish(version: Release, n = 4) {
  for (const path of files(version).slice(0, n)) cdn.add(path);
}
function session() {
  const loaded = new Map<string, Release>();
  return (
    release: Release,
    name = "summer",
    path = "panel",
    cancelled = false,
  ) => {
    const hit = loaded.get(name);
    const current = hit ?? release;
    const [config, script, ...deps] = files(current);
    if (!hit) {
      if (name !== "summer" || !cdn.has(config) || !cdn.has(script)) {
        return "入口失败";
      }
      loaded.set(name, current);
    }
    if (cancelled) return "页面已取消";
    if (path !== "panel") return "内部路径失败";
    const missed = deps.find((key) => !cdn.has(key));
    if (missed) return `404 ${missed}`;
    return `${hit ? "复用" : "取得"} ${current.entry}`;
  };
}
publish(v1);
const live = session();
const initial = live(v1);
publish(v2, 3);
const stale = live(v2), broken = session()(v2);
publish(v2);
const refreshed = session()(v2);
const rollback = session()(v1);
const probe = session();
const controls = [
  probe(v2, "other"),
  probe(v2, "summer", "missing"),
  probe(v2, "summer", "panel", true),
];
console.log(`初始=${initial} 老会话=${stale}`);
console.log("入口先切", broken);
console.log(`完整发布=${refreshed} 回滚=${rollback}`);
console.log("区分错误", ...controls);
const edge = new Map<string, string>();
function request(key: string, body: string) {
  if (!edge.has(key)) edge.set(key, body);
  return edge.get(key);
}
request("summer/latest", v1.entry);
const fixed = request("summer/latest", v2.entry),
  versioned = request(files(v2)[0], v2.entry);
console.log(`CDN 固定键=${fixed} 版本键=${versioned}`);
if (
  initial !== "取得 v1" || stale !== "复用 v1" ||
  broken !== `404 ${files(v2)[3]}` || refreshed !== "取得 v2" ||
  rollback !== "取得 v1" ||
  controls.join() !== "入口失败,内部路径失败,页面已取消" || fixed !== "v1" ||
  versioned !== "v2"
) throw new Error("检查入口、版本、缓存键和依赖发布顺序");
