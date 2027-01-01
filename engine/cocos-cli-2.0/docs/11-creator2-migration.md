# 从 Creator 2.4 迁移到 TSX 工程

`migrate creator2` 在本地读取已有 Creator 2.4.x 的 TypeScript 工程，输出由 CLI 直接构建的 Web 工程。基线引擎为 2.4.15，已验证样本见[王大爷的幸福生活](../examples/happy-life/README.md)。其他小版本和项目插件需要单独核对。

## 使用

从 CLI 根目录执行。将 `F:\Games\Farm` 换为游戏根目录，目标目录必须尚不存在，且位于原工程外。

```powershell
.\cocos.cmd agent context --task migrate
.\cocos.cmd migrate creator2 --source 'F:\Games\Farm' --output .local/farm --json
.\cocos.cmd doctor --project .local/farm
.\cocos.cmd scene validate --project .local/farm
.\cocos.cmd asset analyze --project .local/farm
.\cocos.cmd build web --project .local/farm
.\cocos.cmd agent verify --project .local/farm --task migrate --json
.\cocos.cmd dev --project .local/farm --port 0
```

源目录需要 `project.json`、`settings/`、`assets/`、资源对应的 `.meta` 和 `creator.d.ts`。启动场景优先读取 `settings/builder.json` 的 `startScene`，其次为 `settings/project.json` 的 `start-scene`，没有配置时取扫描到的首个场景。检查输出的 `inventory.json`，确认启动场景、重名脚本、忽略文件及资源数量。

迁移只读源文件，跳过项目缓存和编辑器插件，不运行源工程脚本。命令只在本机 CLI 注册。生成后运行或预览会执行游戏代码，`test` 还会执行工程的测试脚本，先确认工程可信。工具和引擎准备见 [CLI 说明](../README.md)。

## 生成物

| 文件 | 作用 |
| --- | --- |
| `AGENTS.md`、`.agents/` | 项目入口、按任务读取的知识与操作说明、边界和声明式工作流 |
| `inventory.json` | 来源版本、启动场景、逐视图节点数、点击事件数、TSX 摘要、组件计数、忽略项与警告 |
| `src/main.ts`、`src/launch.ts` | 组件注册、场景切换、资源别名及启动逻辑 |
| `src/game/` | 迁入的 TypeScript，保留目录与导入关系 |
| `src/views/` | 每个场景或预制件生成一棵 Piece TSX 树，先创建节点与组件，再还原属性、引用和点击事件 |
| `public/catalog.json` | 精灵帧裁剪、九宫格、Spine 图集及纹理映射、动画、表格、音频和字体 |
| `assets/`、`public/`、`materials/` | 本地资源与原始自定义材质文件 |
| `tests/play.mjs` | 验证两个独立页面可进入已注册场景，并按名称与节点数核对 resources 下的预制件 |

迁移后直接编辑 TSX 和 TypeScript。每个场景的顶层 Piece 是临时挂载容器，因此静态节点数会比原始 cc.Node 数量多一个。场景切换使用 cc.director.runScene，保留原游戏常驻节点。原脚本的装饰器显式命名后以压缩 UUID 注册。同名副本优先让文件名与类名一致的脚本持有字符串查找入口，其余副本追加脚本 ID，详见迁移警告。

## 第一次验收

`agent verify --task migrate` 先对照清单执行[静态核对](../tools/agent-kit.cjs)。逐棵检查目标 TSX 是否存在、Piece 数和场景容器数，按清单中的 `clicks` 对照序列化的 `cc.ClickEvent`，按 `sha256` 对比统一换行后的 TSX 内容。另核对静态树、节点和组件总数、动态树数量与启动场景记录。旧清单只有节点数时，缺少的摘要及事件数不能作为校验依据。

随后构建 Web 包，运行 Canvas、WebGL 和离线单文件，检查项目的 `tests/play.mjs` 断言、截图、浏览器报告和产物摘要。查看 `.cocos/accept-*/acceptance.json` 的 `migration`、`views`、`browser` 和 `events`。迁移后主动修改 TSX 会偏离这份初始清单。保留原始基线，日常开发切换至 `agent verify --task web` 及[项目业务任务](12-game-agent.md)。

## 范围与诊断

- 当前针对 2D UI、常用内置组件、单图单帧、TTF、JSON、WAV、MP3、动画以及 Spine JSON 与同名 atlas。多帧子图、缺失的 UUID 或未知的序列化对象需要先处理。缺失资源可从 `MIGRATE_ASSET`、`MIGRATE_META` 或 `MIGRATE_COMPONENT` 定位。
- WebGL 优先。相机补上透明渲染阶段。自定义 Sprite 片元只适配默认顶点布局、单通道及单纹理的有限写法，其他着色器需复核。Canvas 按实时骨骼绘制矩形与网格附件，自定义着色器、双颜色、裁剪和混合效果未保证一致。部分内置控件使用运行时绘制的替代图。
- 纹理和骨骼首屏预载，JSON 表格按需加载。资源在页面会话内共享，release 保留仍属于此目录的对象。大工程应实测启动开销和内存。兼容层覆盖此次用到的 load、loadDir 和 loadScene 调用，未覆盖完整 AssetManager、任意插件或原生热更新。
- 通用测试只验证启动和预制件结构。按游戏业务补充点击与存档断言，再用[连续测试](10-rounds.md)编写引导与结算验收。迁移器自身的独立用例可用 `node tests/creator2.cjs` 执行。
