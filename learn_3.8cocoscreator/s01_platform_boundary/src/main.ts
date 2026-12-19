export {};

type FileAPI = { getWritablePath: () => string };
let calls = 0;
function android(override: string, javaPath: string): FileAPI {
  return {
    getWritablePath() {
      if (override) return override;
      ++calls;
      return javaPath ? `${javaPath}/` : "";
    },
  };
}
function check(
  name: string,
  isNative: boolean,
  api?: FileAPI,
  canWrite = false,
) {
  const start = calls;
  const path = isNative ? api?.getWritablePath() : undefined;
  const result = !isNative
    ? "浏览器存储"
    : !api
    ? "缺少绑定"
    : !path
    ? "目录为空"
    : canWrite
    ? "模拟写入成功"
    : "模拟写入失败";
  const line = `${name}: ${result} / Java ${calls - start}`;
  console.log(line);
  return line;
}
const files = android("", "files");
const got = [
  check("Web", false, files),
  check("无实例", true),
  check("空路径", true, android("", "")),
  check("有路径", true, files),
  check("已指定目录", true, android("override/", ""), true),
];
if (
  got.join() !==
    "Web: 浏览器存储 / Java 0,无实例: 缺少绑定 / Java 0,空路径: 目录为空 / Java 1,有路径: 模拟写入失败 / Java 1,已指定目录: 模拟写入成功 / Java 0" ||
  calls !== 2
) throw new Error("请检查环境分流和路径优先级");
