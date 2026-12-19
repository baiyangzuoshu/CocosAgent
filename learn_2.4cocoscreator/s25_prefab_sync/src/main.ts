export {};

type Style = { color: string; width: number; height: number };
const template: Style = { color: "蓝", width: 240, height: 80 };
function make(name: string, title: string, sync: boolean) {
  const label = { text: title };
  return {
    name,
    sync,
    x: 100,
    style: { ...template },
    title: label,
    view: { titleLabel: label },
  };
}
const buy = make("BuyButton", "购买", true),
  sell = make("SellButton", "出售", false),
  close = make("CloseButton", "关闭", false);
close.style.height = 64;
const buttons = [buy, sell, close];
function rebuild(b: typeof buy) {
  const keep = { name: b.name, x: b.x };
  const fresh = make("CommonButton", "Button", b.sync);
  Object.assign(b, fresh, keep);
}
function open() {
  for (const b of buttons) if (b.sync) rebuild(b);
}
function observe(step: string) {
  if (buttons.some((b) => b.title !== b.view.titleLabel || b.x !== 100)) {
    throw new Error("组件连线或根位置错误");
  }
  const states = buttons.map((b) =>
    `${b.title.text}/${b.style.color}/${b.style.height}`
  ).join(" ");
  console.log(step, states);
  return states;
}
const before = buy.title;
template.color = "绿";
open();
const green = observe("改模板");
rebuild(sell);
const reverted = observe("还原出售");
buy.style.height = 100;
template.height = buy.style.height;
open();
const applied = observe("应用高度");
buy.view.titleLabel.text = "运行时文字";
const runtime = observe("预览");
open();
const reopened = observe("重开");
if (
  green !== "Button/绿/80 出售/蓝/80 关闭/蓝/64" ||
  reverted !== "Button/绿/80 Button/绿/80 关闭/蓝/64" ||
  applied !== "Button/绿/100 Button/绿/80 关闭/蓝/64" || runtime === applied ||
  reopened !== applied || before === buy.title
) throw new Error("核对同步条件与根保留范围");
