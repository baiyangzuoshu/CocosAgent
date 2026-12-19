export {};

class Probe {
  current: string | null = "DirectorLab";
  private pending: string | null = null;
  private frame = 0;
  request(name: string) {
    if (this.pending || name !== "DirectorLabB") return false;
    this.pending = name;
    return true;
  }
  inspect() {
    return `${this.current}/${this.pending ?? "-"}`;
  }
  complete(ok: boolean) {
    if (!this.pending) throw new Error("没有在途场景");
    const next = this.pending;
    this.pending = null;
    if (!ok) return `failed:${this.current}`;
    this.current = null;
    const log = [`before-launch:${this.current}`];
    this.current = next;
    log.push(
      `onLoad:${this.current}`,
      `onEnable:${this.current}`,
      `callback:${this.current}`,
    );
    return log.join(" ");
  }
  mainLoop() {
    return `帧${this.frame++} start:${this.current} update:${this.current}`;
  }
}
const probe = new Probe();
const before = probe.inspect();
const accepted = probe.request("DirectorLabB");
const during = probe.inspect();
const duplicate = probe.request("DirectorLabB");
const failure = probe.complete(false);
const retry = probe.request("DirectorLabB");
const success = probe.complete(true);
const first = probe.mainLoop();
console.log("before 当前/在途:", before);
console.log("after-request:", accepted, during, "连点:", duplicate);
console.log(failure, "重试:", retry);
console.log(success);
console.log("mainLoop:", first);
if (
  before !== "DirectorLab/-" || !accepted ||
  during !== "DirectorLab/DirectorLabB" || duplicate ||
  failure !== "failed:DirectorLab" || !retry ||
  success !==
    "before-launch:null onLoad:DirectorLabB onEnable:DirectorLabB callback:DirectorLabB" ||
  first !== "帧0 start:DirectorLabB update:DirectorLabB"
) throw new Error("在途状态不等于当前树");
