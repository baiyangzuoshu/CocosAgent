export {};

class Material {
  constructor(public highlight = 0) {}
}
class Card {
  private instance?: Material;
  constructor(private shared: Material) {}
  getSharedMaterial() {
    return this.shared;
  }
  getRenderMaterial() {
    return this.instance ?? this.shared;
  }
  getMaterialInstance() {
    return this.instance ??= new Material(this.shared.highlight);
  }
  get material() {
    return this.getMaterialInstance();
  }
}
function test(mode: "shared" | "privateA" | "readB", expected: string) {
  const shared = new Material();
  const a = new Card(shared);
  const b = new Card(shared);
  if (mode === "readB") void b.material;
  if (mode === "privateA") {
    a.getMaterialInstance().highlight = 1;
    if (a.getRenderMaterial() !== a.getMaterialInstance()) {
      throw new Error("未复用实例");
    }
  } else {
    a.getSharedMaterial().highlight = 1;
  }
  const row = [a, b].map((c) => c.getRenderMaterial());
  const owners = row.map((m) => m === shared ? "shared" : "instance");
  const actual = `A=${row[0].highlight} B=${
    row[1].highlight
  } owner=${owners.join()}`;
  console.log(`${mode}: ${actual}`);
  if (actual !== expected) throw new Error(`${mode} 材质归属错误`);
}
test("shared", "A=1 B=1 owner=shared,shared");
test("privateA", "A=1 B=0 owner=instance,shared");
test("readB", "A=1 B=0 owner=shared,instance");
