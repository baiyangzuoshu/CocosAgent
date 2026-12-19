export {};
type Mode = "双入口" | "只用节点" | "中途重置" | "业务去重";
function click(mode: Mode) {
  let pressed = true;
  let available = true;
  const visitors: string[] = [];
  let accepted = 0;
  const setOpen = (open: boolean) => {
    available = open;
    if (!open) pressed = false;
  };
  function submit(source: string) {
    visitors.push(source);
    if (mode === "业务去重" && accepted > 0) return;
    accepted++;
    setOpen(false);
  }
  if (mode === "中途重置") {
    setOpen(false);
    setOpen(true);
  }
  if (available && pressed) {
    if (mode !== "只用节点") submit("配置");
    submit("节点");
  }
  console.log(`${mode}:`, visitors.join() || "-", accepted);
  return `${visitors.length}/${accepted}`;
}
const results = [
  click("双入口"),
  click("只用节点"),
  click("中途重置"),
  click("业务去重"),
];
if (results.join() !== "2/2,1/1,0/0,2/1") {
  throw new Error("请分别核对入口次数与接受次数");
}
