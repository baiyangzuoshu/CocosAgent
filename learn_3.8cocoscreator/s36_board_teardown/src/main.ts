export {};
const root = "assets/resources/";
const lab = "stage03-lab/";
const prefabKey = lab + "SeasonPanel";
const rewardKey = lab + "reward-icon/spriteFrame";
type Kind = "Prefab" | "SpriteFrame";
class Resource {
  refs = 0;
  constructor(
    readonly id: string,
    readonly kind: Kind,
    readonly texture: string | null = null,
    readonly background: Resource | null = null,
  ) {}
  addRef() {
    this.refs++;
    return this;
  }
  decRef() {
    if (!this.refs) throw new Error(`重复归还 ${this.id}`);
    this.refs--;
  }
}
function build(rewardFile = "reward-icon.png") {
  const source = [
    { file: root + lab + "season-bg.png", id: "BG" },
    { file: root + lab + rewardFile, id: "Icon" },
  ];
  const panel = {
    file: root + lab + "SeasonPanel.prefab",
    id: "P",
    background: "BG@F",
  };
  const imported = new Map<string, string>();
  const paths = new Map<string, string>();
  for (const image of source) {
    const frame = image.id + "@F";
    imported.set(frame, image.id + "@T");
    paths.set(image.file.slice(root.length, -4) + "/spriteFrame", frame);
  }
  paths.set(panel.file.slice(root.length, -7), panel.id);
  return { panel, imported, paths };
}
class Bundle {
  readonly cached = new Map<string, Resource>();
  constructor(readonly config = build()) {}
  private frame(id: string) {
    const texture = this.config.imported.get(id);
    if (!texture) throw new Error(`缺少帧 ${id}`);
    if (!this.cached.has(id)) {
      this.cached.set(id, new Resource(id, "SpriteFrame", texture));
    }
    return this.cached.get(id)!;
  }
  load(path: string, kind: Kind) {
    const id = this.config.paths.get(path);
    if (!id) return null;
    const isPrefab = id === this.config.panel.id;
    if (isPrefab !== (kind === "Prefab")) return null;
    if (!isPrefab) return this.frame(id);
    if (!this.cached.has(id)) {
      const bg = this.frame(this.config.panel.background);
      this.cached.set(id, new Resource(id, "Prefab", null, bg.addRef()));
    }
    return this.cached.get(id)!;
  }
  collect() {
    for (const [id, item] of this.cached) {
      if (item.kind === "Prefab" && !item.refs) {
        item.background?.decRef();
        this.cached.delete(id);
      }
    }
    for (const [id, item] of this.cached) {
      if (!item.refs) this.cached.delete(id);
    }
  }
}
class SeasonPanel {
  readonly titleLabel = { string: "" };
  readonly rewardIcon: { frame: Resource | null } = { frame: null };
  readonly events = new Set<() => void>();
  private bindVersion = 0;
  private active = false;
  refreshes = 0;
  private refresh = () => {
    this.refreshes++;
  };
  constructor(readonly background: Resource) {}
  onEnable() {
    this.active = true;
    this.events.add(this.refresh);
  }
  emit(name: string) {
    if (name === "season-refresh") {
      for (const handler of this.events) handler();
    }
  }
  configure(season: number, bundle: Bundle) {
    const ticket = ++this.bindVersion;
    this.clearIcon();
    this.titleLabel.string = `Season ${season}`;
    return () => {
      const frame = bundle.load(rewardKey, "SpriteFrame");
      if (!this.active || ticket !== this.bindVersion) return "过期";
      if (!frame) return "占位";
      this.rewardIcon.frame = frame.addRef();
      return "已交付";
    };
  }
  private clearIcon() {
    const last = this.rewardIcon.frame;
    this.rewardIcon.frame = null;
    last?.decRef();
  }
  onDisable() {
    this.active = false;
    this.events.delete(this.refresh);
    ++this.bindVersion;
    this.clearIcon();
  }
}
class Stage03Lab {
  private openVersion = 0;
  held: Resource | null = null;
  current: SeasonPanel | null = null;
  constructor(readonly bundle: Bundle) {}
  private destroyCurrentPanel() {
    this.current?.onDisable();
    this.current = null;
  }
  openSeason(id: number) {
    const ticket = ++this.openVersion;
    return () => {
      const prefab = this.bundle.load(prefabKey, "Prefab");
      if (ticket !== this.openVersion) return null;
      if (!prefab?.background) throw new Error("模板或背景缺失");
      this.held ??= prefab.addRef();
      this.destroyCurrentPanel();
      if (ticket !== this.openVersion) {
        throw new Error("内部替换取消了当前请求");
      }
      const view = new SeasonPanel(prefab.background);
      this.current = view;
      view.onEnable();
      return { view, deliver: view.configure(id, this.bundle) };
    };
  }
  closePanel() {
    ++this.openVersion;
    this.destroyCurrentPanel();
  }
  releaseLab() {
    this.closePanel();
    const prefab = this.held;
    this.held = null;
    prefab?.decRef();
    this.bundle.collect();
  }
}
const bundle = new Bundle();
const labOwner = new Stage03Lab(bundle);
const first = labOwner.openSeason(1)()!;
console.log(
  `静态 ${first.view.titleLabel.string} 背景=${first.view.background.id} 纹理=${first.view.background.texture} 动态帧=${
    first.view.rewardIcon.frame?.id ?? "等待"
  }`,
);
const before = first.deliver();
const late = first.view.configure(1, bundle);
labOwner.closePanel();
const ignored = late();
if (
  before !== "已交付" || ignored !== "过期" || first.view.events.size ||
  first.view.rewardIcon.frame
) throw new Error("关闭后不该提交旧图标");
console.log(`首开=${before} 关闭后迟到=${ignored}`);
const second = labOwner.openSeason(2);
const third = labOwner.openSeason(3);
const latest = third()!;
latest.deliver();
const stale = second();
if (
  stale || latest.view.titleLabel.string !== "Season 3" ||
  latest.view.titleLabel === first.view.titleLabel ||
  first.view.background !== latest.view.background ||
  latest.view.rewardIcon.frame?.refs !== 1
) throw new Error("代次或实例共享关系错误");
console.log(
  `3先2后 当前=${latest.view.titleLabel.string} 旧实例提交=${!!stale}`,
);
const oldIcon = latest.view.configure(3, bundle);
const newIcon = latest.view.configure(4, bundle);
if (newIcon() !== "已交付" || oldIcon() !== "过期") {
  throw new Error("同面板旧绑定覆盖新绑定");
}
labOwner.closePanel();
let notifications = 0;
for (let n = 1; n <= 5; n++) {
  const opened = labOwner.openSeason(n)()!;
  opened.deliver();
  opened.view.emit("season-refresh");
  labOwner.closePanel();
  opened.view.emit("season-refresh");
  if (opened.view.events.size || opened.view.refreshes !== 1) {
    throw new Error("残留订阅");
  }
  notifications += opened.view.refreshes;
}
const held = labOwner.held!;
const reward = bundle.load(rewardKey, "SpriteFrame")!;
console.log(
  `开关5次 刷新=${notifications} 模板持有=${held.refs} 图标持有=${reward.refs}`,
);
if (notifications !== 5 || held.refs !== 1 || reward.refs !== 0) {
  throw new Error("模板持有与图标持有应独立");
}
labOwner.releaseLab();
labOwner.releaseLab();
console.log(`模块退出 模板持有=${held.refs} 缓存=${bundle.cached.size}`);
const renamed = new Bundle(build("reward-icon-v2.png"));
const oldPath = renamed.load(rewardKey, "SpriteFrame");
const newPath = renamed.load(lab + "reward-icon-v2/spriteFrame", "SpriteFrame");
const wrong = renamed.load(prefabKey, "SpriteFrame");
console.log(`改名 旧键=${oldPath} 新键=${newPath?.id} 模板错类型=${wrong}`);
if (
  held.refs || bundle.cached.size || oldPath || newPath?.id !== reward.id ||
  wrong
) throw new Error("检查资源身份、路径与类型");
