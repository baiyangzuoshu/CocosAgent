export {};

type Props = { title: string; color: string; width: number; height: number };
const template: Props = {
  title: "Button",
  color: "蓝",
  width: 240,
  height: 80,
};
const overrides = new Map<string, Partial<Props>>([
  ["BuyButton", { title: "购买" }],
  ["SellButton", { title: "出售", color: "蓝" }],
  ["CloseButton", { title: "关闭", height: 64 }],
]);
function expand() {
  const targets = new Map<string, Props>();
  for (const [name, diff] of overrides) {
    const props = { ...template };
    Object.assign(props, diff);
    targets.set(name, props);
  }
  const instances = Array.from(
    targets,
    ([name, props]) => ({
      name,
      props,
      view: { titleLabel: targets.get(name)! },
    }),
  );
  if (
    instances.some((item) => item.props !== item.view.titleLabel) ||
    new Set(instances.map((i) => i.view.titleLabel)).size !== 3
  ) throw new Error("实例间错误共享内部引用");
  return instances;
}
function observe(step: string, buttons = expand()) {
  const states = buttons.map(({ props: p }) =>
    `${p.title}/${p.color}/${p.height}`
  ).join(" ");
  console.log(step, states);
  return states;
}
template.color = "绿";
const green = observe("改模板");
delete overrides.get("SellButton")!.color;
const reverted = observe("还原出售");
const buy = overrides.get("BuyButton")!;
buy.height = 100;
template.height = buy.height;
delete buy.height;
const applied = observe("应用高度");
const running = expand();
running[0].view.titleLabel.title = "运行时文字";
const runtime = observe("预览", running);
const reopened = observe("重开");
if (
  green !== "购买/绿/80 出售/蓝/80 关闭/绿/64" ||
  reverted !== "购买/绿/80 出售/绿/80 关闭/绿/64" ||
  applied !== "购买/绿/100 出售/绿/100 关闭/绿/64" || runtime === applied ||
  reopened !== applied || template.title !== "Button"
) throw new Error("核对覆盖、还原和应用方向");
