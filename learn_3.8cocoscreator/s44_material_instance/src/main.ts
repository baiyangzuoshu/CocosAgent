export {};

type Material = { flashStrength: number };
class Sprite {
  private instance?: Material;
  constructor(readonly shared: Material) {}
  get current() {
    return this.instance ?? this.shared;
  }
  local() {
    return this.instance ??= { ...this.shared };
  }
}
function scene(count: number) {
  const shared = { flashStrength: 0 };
  return Array.from({ length: count }, () => new Sprite(shared));
}
function flash(shared: boolean) {
  const sprites = scene(20);
  const material = shared ? sprites[2].shared : sprites[2].local();
  return [0, 99, 100].map((ms) => {
    material.flashStrength = ms < 100 ? 1 : 0;
    return sprites.filter((s) => s.current.flashStrength > 0).length;
  });
}
function batches(size: number, index: number, amount: number) {
  const list = scene(size);
  if (index >= 0) list[index].local().flashStrength = amount;
  return list.filter((s, i) => i === 0 || s.current !== list[i - 1].current)
    .length;
}
const all = flash(true), hit = flash(false);
console.log(`共享写入 0/99/100ms: ${all}`);
console.log(`单独覆盖 0/99/100ms: ${hit}`);
const runs = [
  batches(30, -1, 0),
  batches(30, 14, 1),
  batches(30, 29, 1),
  batches(30, 14, 0),
];
console.log(`30个对象 基线/中间/末尾/中间恢复: ${runs}`);
const four = [batches(4, 2, 1), batches(4, 3, 1)];
console.log(`ABCD / ABDC: ${four.join(" / ")}`);
const effect = { techniques: [["主体"], ["轮廓", "主体"]] };
const programs = effect.techniques.map((passes) => passes.join("+"));
console.log(`方案: ${programs.join(" / ")}`);
if (
  all.join() !== "20,20,0" || hit.join() !== "1,1,0" ||
  runs.join() !== "1,3,2,3" || four.join() !== "3,2" ||
  programs.join() !== "主体,轮廓+主体"
) throw new Error("核对参数归属、提交状态与所选方案");
