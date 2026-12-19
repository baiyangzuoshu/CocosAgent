export {};
class Page {
  refs = 0;
  cached = true;
  retain() {
    this.refs++;
  }
  drop() {
    if (!this.refs) throw new Error("重复归还");
    this.refs--;
  }
  collect() {
    if (!this.refs) this.cached = false;
  }
}
const textures = Array.from({ length: 6 }, () => new Page());
const prefab = { key: "release-lab/card", refs: 1, dependencies: textures };
for (const tex of prefab.dependencies) tex.retain();
const other = textures[0];
other.retain();
class Panel {
  pending = false;
  dead = false;
  nodes = Array.from(
    { length: 300 },
    (_, i) => ({ texture: textures[i % textures.length] }),
  );
  destroy() {
    if (this.pending || this.dead) return false;
    this.pending = true;
    return true;
  }
  valid(strict = false) {
    return !this.dead && !(strict && this.pending);
  }
  flush() {
    if (this.pending) {
      this.nodes.length = 0;
      this.dead = true;
    }
  }
}
const panel = new Panel();
const count = () => textures.filter((t) => t.cached).length;
const readings: string[] = [];
function sample(label: string) {
  const value = [panel.nodes.length, prefab.refs, count()].join("/");
  readings.push(value);
  console.log(label, value);
}
sample("打开");
const accepted = panel.destroy();
console.log(`申请=${accepted} 普通=${panel.valid()} 严格=${panel.valid(true)}`);
if (!panel.valid() || panel.valid(true)) throw new Error("节点有效性判断错误");
panel.flush();
if (panel.valid()) throw new Error("节点未清理");
sample("只清节点");
let held = true;
function releaseOwner() {
  if (held) {
    held = false;
    prefab.refs--;
  }
}
releaseOwner();
releaseOwner();
sample("归还模板");
if (!prefab.refs) {
  for (const dep of prefab.dependencies) {
    dep.drop();
    dep.collect();
  }
}
sample("检查依赖");
other.drop();
other.collect();
sample("共享方退出");
const keys = new Set<string>();
const stable = new Set<string>();
for (let game = 1; game <= 10; game++) {
  keys.add(`skin?time=${game}`);
  stable.add("skin");
}
console.log(
  `十局后 假定每项20 MB 新键=${keys.size * 20} MB 稳定键=${
    stable.size * 20
  } MB`,
);
if (
  readings.join() !== "300/1/6,0/1/6,0/0/6,0/0/1,0/0/0" ||
  String(accepted) !== "true" || keys.size !== 10 || stable.size !== 1
) throw new Error("检查实例、模板和共享依赖的独立退出点");
