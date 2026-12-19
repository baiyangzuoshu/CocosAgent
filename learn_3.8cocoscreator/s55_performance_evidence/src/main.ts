export {};

class PerformanceDimensionLab {
  cpuEnabled = false;
  overdrawLayer = false;
  retained: number[][] = [];
  private cached = new Set<string>();
  checksum = 0;

  toggleCpu() {
    this.cpuEnabled = !this.cpuEnabled;
  }
  update(dt: number) {
    if (!this.cpuEnabled) return 0;
    let i = 0, total = 0;
    for (; i < 200000; ++i) total += Math.sqrt(i + dt);
    this.checksum = total;
    return i;
  }

  toggleGpu() {
    this.overdrawLayer = !this.overdrawLayer;
  }
  pixels(width: number, height: number) {
    return this.overdrawLayer ? width * height * 4 : 0;
  }

  allocateMemory() {
    if (this.retained.length) return;
    for (let i = 0; i < 2000; ++i) {
      this.retained.push(new Array<number>(100).fill(i));
    }
  }
  clearMemory() {
    this.retained.length = 0;
  }
  get elements() {
    return this.retained.reduce((n, row) => n + row.length, 0);
  }

  loadResource(key: string, wait = 600, decode = 120) {
    const timeToRequest = 20, build = 60;
    const delay = this.cached.has(key) ? 20 : wait;
    this.cached.add(key);
    return timeToRequest + delay + decode + build;
  }
}

const lab = new PerformanceDimensionLab();
const turns = [lab.update(0.016)];
lab.toggleCpu();
turns.push(lab.update(0.016));
lab.toggleCpu();
turns.push(lab.update(0.016));
console.log("CPU 计算次数:", turns.join(" / "));
lab.toggleGpu();
const full = lab.pixels(1280, 720), small = lab.pixels(640, 360);
lab.toggleGpu();
console.log(`GPU 候选覆盖: ${full} / ${small}`);
const retained = [lab.elements];
lab.allocateMemory();
retained.push(lab.elements);
lab.allocateMemory();
retained.push(lab.elements);
lab.clearMemory();
retained.push(lab.elements);
console.log("Memory 保留元素:", retained.join(" / "));
const key = "perf-lab/large-image/spriteFrame";
const cold = lab.loadResource(key), hot = lab.loadResource(key);
console.log(`IO 查询: ${key} 冷 ${cold} 热 ${hot} ms`);
const compressed = new PerformanceDimensionLab().loadResource(
  key,
  600 - 90,
  120 + 120,
);
const textureMiB = 1024 * 1024 * 4 / 1024 ** 2;
console.log(`压图后: 首开 ${compressed} ms 基础纹理 ${textureMiB} MiB`);
if (
  turns.join() !== "0,200000,0" || !(lab.checksum > 0) || full !== 3686400 ||
  full !== 4 * small || lab.pixels(1280, 720) !== 0 ||
  retained.join() !== "0,200000,200000,0" || cold !== 800 || hot !== 220 ||
  compressed !== cold + 30 || textureMiB !== 4
) throw new Error("检查实验开关、热态与压图代价");

const marks = { start: 100, updated: 105, draw: 107, rendered: 113, end: 115 };
const logic = marks.updated - marks.start;
const render = marks.rendered - marks.draw;
const present = marks.end - marks.rendered;
const gap = marks.end - marks.start - logic - render - present;
console.log(
  `面板: Logic ${logic} Renderer ${render} Present ${present} 未覆盖 ${gap} ms`,
);
if ([logic, render, present, gap].join() !== "5,6,2,2") {
  throw new Error("检查 BEFORE_DRAW 起表和 AFTER_RENDER 分界");
}
