export {};
type Host = {
  isBrowser: boolean;
  isNative: boolean;
  getPath?: () => string;
  writeOk: boolean;
};
function diagnose(host: Host) {
  let fileCalls = 0;
  if (host.isBrowser) {
    const storage = new Map<string, string>();
    if (host.writeOk) storage.set("save", "42");
    return [
      storage.get("save") === "42" ? "Web 读回成功" : "Web 读回失败",
      fileCalls,
    ];
  }
  if (!host.isNative || !host.getPath) return ["未接入文件绑定", fileCalls];
  ++fileCalls;
  const dir = host.getPath();
  if (!dir) return ["目录为空", fileCalls];
  return [host.writeOk ? "模拟写入成功" : "模拟写入失败", fileCalls];
}
const browser = { isBrowser: true, isNative: false, writeOk: true };
const native = { isBrowser: false, isNative: true, writeOk: false };
const samples = [
  browser,
  { ...browser, writeOk: false },
  native,
  { ...native, getPath: () => "" },
  { ...native, getPath: () => "sandbox/" },
  { ...native, getPath: () => "sandbox/", writeOk: true },
];
const results = samples.map((sample) => diagnose(sample).join(" / "));
for (const line of results) console.log(line);
if (
  results.join() !==
    "Web 读回成功 / 0,Web 读回失败 / 0,未接入文件绑定 / 0,目录为空 / 1,模拟写入失败 / 1,模拟写入成功 / 1"
) throw new Error("先定位失败阶段，再判断保存是否成功");
