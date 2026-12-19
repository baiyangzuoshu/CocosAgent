export {};

class Icon {
  refs = 0;
  cached = true;
  willDestroy = false;
  destroyed = false;
  pending = false;
  valid(strict = false) {
    return !this.destroyed && !(strict && this.willDestroy);
  }
  addRef() {
    if (!this.valid(true)) throw new Error("不能复活已待销毁的资源");
    this.refs++;
  }
  decRef(auto = true) {
    if (this.refs > 0) this.refs--;
    if (auto) this.pending = true;
  }
  release(force = false) {
    if (!force && !this.pending) return;
    this.pending = false;
    if (!this.valid(true) || (!force && this.refs > 0)) return;
    this.cached = false;
    this.willDestroy = true;
  }
  flushDestroy() {
    if (this.willDestroy) this.destroyed = true;
  }
  state() {
    return [this.refs, this.cached, this.valid(), this.valid(true)].join("/");
  }
}

function check(icon: Icon, label: string, expected: string) {
  console.log(label, icon.state());
  if (icon.state() !== expected) throw new Error(`时序异常: ${label}`);
}

const icon = new Icon();
icon.addRef();
icon.decRef();
check(icon, "排队", "0/true/true/true");
icon.addRef();
icon.release();
check(icon, "接手后检查", "1/true/true/true");
icon.decRef();
icon.release();
check(icon, "移出缓存", "0/false/true/false");
icon.flushDestroy();
check(icon, "销毁队列执行", "0/false/false/false");

const shared = new Icon();
shared.addRef();
shared.addRef();
shared.decRef(false);
shared.release(true);
check(shared, "强制释放", "1/false/true/false");
