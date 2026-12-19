export {};
function redPoint() {
  let lit = false;
  return {
    refresh(value: boolean) {
      lit = value;
    },
    get shown() {
      return lit;
    },
  };
}
function shopItem(interactive: boolean) {
  const dot = redPoint();
  const priceLabel = { string: "" };
  let purchases = 0;
  const buy = () => {
    ++purchases;
  };
  const clickEvents = interactive ? [buy] : [];
  return {
    refresh(price: number, unread: boolean) {
      priceLabel.string = String(price);
      dot.refresh(unread);
    },
    click() {
      for (const fire of clickEvents) fire();
    },
    inspect(label: string) {
      const record = `${priceLabel.string} 红点${
        Number(dot.shown)
      } 点击${purchases}`;
      console.log(`${label}:`, record);
      return record;
    },
  };
}
const item = shopItem(true), preview = shopItem(false);
for (const view of [item, preview]) {
  view.refresh(30, true);
  view.click();
}
const log = [item.inspect("商品"), preview.inspect("预览")];
item.refresh(30, false);
log.push(item.inspect("读过商品"), preview.inspect("预览未变"));
if (
  log.join() !== "30 红点1 点击1,30 红点1 点击0,30 红点0 点击1,30 红点1 点击0"
) throw new Error("核对两份组件实例的独立状态和命令绑定");
