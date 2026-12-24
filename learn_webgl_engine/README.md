# WebGL 游戏引擎第一周

本阶段实现浏览器画布、帧循环和 WebGL 2 基础绘制。运行后可看到旋转的彩色三角形与绘制次数。

## 运行

需要 Node.js 和 TypeScript 4.9.5。依赖已安装时，在本目录执行

```sh
npm run build
npm run serve
```

打开终端显示的本地地址。首次使用且没有 TypeScript 时，需要先在本目录执行 `npm install` 安装项目依赖。编译产物写入 `public/modules/`，修改源码后重新编译并刷新页面。

本仓库已有编译器时也可从仓库根目录直接编译，无需下载安装

```sh
node engine/3.8.7engine/node_modules/typescript/bin/tsc -p learn_webgl_engine/tsconfig.json
node learn_webgl_engine/serve.mjs
```

## 源码阅读

| 文件 | 职责 |
| --- | --- |
| `src/core/GameLoop.ts` | 管理帧请求、停止和秒单位的 `dt`，限制单帧间隔 |
| `src/webgl/Device.ts` | 创建上下文、适配画布尺寸、清屏与绘制计数 |
| `src/webgl/Program.ts` | 编译 Shader、链接 Program、查找 uniform |
| `src/webgl/VertexBuffer.ts` | 创建顶点缓冲和 VAO，配置顶点属性 |
| `src/webgl/IndexBuffer.ts` | 创建索引缓冲，支持 16 位和 32 位索引 |
| `src/demo/Triangle.ts` | 组合 GPU 资源并提交旋转三角形 |
| `src/main.ts` | 启动示例，处理上下文丢失与恢复 |

绘制顺序为 `GameLoop → Device.beginFrame → Triangle.draw → drawElements`。上下文恢复后重新创建 GPU 资源。当前只绘制一个三角形，尚未实现场景树、组件和精灵合批。

## 对照 Creator 2.4.15

参考 [CCGame.js](../engine/2.4.15engine/cocos2d/core/CCGame.js) 的帧驱动与 [gfx](../engine/2.4.15engine/cocos2d/renderer/gfx) 的图形对象分工。当前示例使用独立的 WebGL 2 封装。下一阶段可在此基础上增加矩阵、Node 和正交相机。

架构路线见[架构设计](../docs/2.x/00-webgl-engine-architecture.md)。
