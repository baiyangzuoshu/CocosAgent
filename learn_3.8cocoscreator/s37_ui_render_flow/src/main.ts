export {};

class Card {
  queuedVersion = -1;
  content = "可领取";
  prepared = "";
  canRender = false;
  constructor(readonly name: string) {}
}

const a = new Card("A");
const b = new Card("B");
const registered = new Set([a, b]);
const dirty: Card[] = [];
let version = 0;

function change(card: Card, text: string) {
  card.content = text;
  if (registered.has(card) && card.queuedVersion !== version) {
    dirty.push(card);
    card.queuedVersion = version;
  }
}

function frame(
  cameras: number,
  expectedUpdate: string,
  expectedSubmit: string,
) {
  const updated: string[] = [];
  for (const card of dirty) {
    card.prepared = card.content;
    card.canRender = card.prepared.length > 0;
    updated.push(card.name);
  }
  dirty.length = 0;
  version++;

  const submitted: string[] = [];
  if (cameras > 0) {
    for (const card of [a, b]) {
      if (card.canRender) submitted.push(card.name);
    }
  }
  const changes = updated.join() || "-";
  const draws = submitted.join() || "-";
  console.log(
    `${version}: update=${changes} submit=${draws} A=${a.prepared} B=${b.prepared}`,
  );
  if (
    updated.join() !== expectedUpdate || submitted.join() !== expectedSubmit
  ) {
    throw new Error(`第 ${version} 轮更新或提交列表不符`);
  }
}

change(a, a.content);
change(b, b.content);
frame(1, "A,B", "A,B");
change(a, "结算中");
change(a, "已领取");
frame(1, "A", "A,B");
if (a.prepared !== "已领取") throw new Error("没有读到最后一次写入");
frame(1, "", "A,B");
change(b, "已过期");
frame(0, "B", "");
if (b.prepared !== "已过期") throw new Error("相机数量不应阻止准备数据");
frame(1, "", "A,B");
change(a, "");
frame(1, "A", "B");
