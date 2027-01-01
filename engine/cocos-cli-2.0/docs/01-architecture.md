# cocos-cli-2.0 总体架构设计

| 项目 | 约定 |
| --- | --- |
| 文档状态 | 设计基线 v0.4 · CLI 0.11.0 · M0–M10 与竖屏模板的桌面 Web 本地实验，小游戏与 Native 仅做策略模拟 |
| 第一目标 | 在从未安装 Creator 的环境中，从游戏源文件生成可交互的 Web 游戏 |
| 引擎基线 | [Cocos Creator JS Engine 2.4.15](../../2.4.15engine/package.json)，研究快照只读，构建采用独立核验的同版完整源码 |
| 工具参考 | [cocos-cli-4.0](../../cocos-cli-4.0/package.json)，本地包版本 `0.2.0-beta.4` |
| 配套研究 | [M0 独立引擎运行技术研究](02-m0-standalone-engine.md) · [M0 构建与验收记录](03-m0-acceptance.md) · [M1 使用与验收](04-m1-typescript-cli.md) |
| GameBox 专题 | [十项架构决策](13-gamebox-architecture.md) · [共享引擎和动态 Bundle 验证](14-gamebox-m0.md) · [M1 双目标构建](15-gamebox-m1.md) · [M2–M9 游戏大厅与接入](16-gamebox-runtime.md)。多游戏宿主独立编号，不改变本文的 CLI 里程碑 |

**产品目标**　开发者用 TypeScript 和 TSX 创作游戏，AI 通过 CLI 或 MCP 读写项目、启动游戏、操作界面和验证结果。开发机、测试机、构建机都能脱离 Creator 工作。交付给玩家的游戏可以独立运行，无需 AI 服务、CLI 进程或调试连接。

**如何使用本文**　第一节记录已选方向。后文给出建议的接口、目录和实施顺序。已实现的能力以 [CLI 帮助](../tools/cli.cjs)、[M1 验收](04-m1-typescript-cli.md)、[M2 验收](05-m2-tsx-runtime.md)、[M3–M6](06-m3-m6-runtime-gameplay.md)、[M7–M8](07-m7-m8-playtest.md)、[M9–M10](08-m9-m10-agent-release.md) 和 [Web 运行时](09-web-starter.md) 为准。

**M2 实测边界**　[App.tsx](../templates/star-tide/src/App.tsx) 已通过自有 JSX Runtime 创建场景、节点与函数组件，支持 ref、原生事件、生命周期回调和开发态实例定位。M3 已把钱包迁至 Signal，合成棋盘也使用 computed 绑定。

**M1 实测边界**　[五个本地命令](../tools/core.cjs) 可操作 [TypeScript 游戏工程](../templates/star-tide/README.md)，加载开发者提供的 2.4.15 Web 引擎。CLI 包不内置引擎，构建时生成含引擎的本地产物。当前只完成本地实验，工具用途和分发授权尚未取得。

**M0 实测边界**　[星潮灯塔](../m0/README.md) 用原生 JS 和代码场景验证了无编辑器运行路径。本机曾安装 Creator，首次准备时读取了同版发行源码。构建与游戏运行阶段无需启动或访问 Creator。全新无安装环境的复现、通用工具用途的授权仍待确认。

## 1. 决策与边界

| 已选方向 | 直接影响 |
| --- | --- |
| 完全无编辑器 | 新项目直接从源文件构建。放弃旧 Creator 工程导入、回写和双向兼容。无需 `.fire`、`.prefab`、手工维护的 `.meta`、Editor IPC 或 AssetDB 服务 |
| TSX 声明场景与界面 | 函数组件复用节点树，TypeScript 描述行为。TSX 源码是创作依据，编译产物与运行时快照可重新生成 |
| 分层适配 | 框架公共接口以引擎无关类型为主。允许通过显式适配器访问原生对象，首个适配器面向 2.4.15 |
| 静态导入与动态资源并存 | 资源支持本地、分包和远程交付，统一解析依赖、缓存与释放 |
| 分层热更新 | 引擎和框架随主包发布。资源、配置、业务模块按版本组合发布，脚本更新服从目标平台限制 |
| Module + Store + Service + TSX | 作为默认业务模板，模块可单独预览、测试和发布。其他架构可实现同一模块契约 |
| 混合玩法架构 | 纯 TypeScript 规则、引擎组件和可选 ECS 共存。核心规则能在 Node.js 独立执行 |
| 双通道调试 | Playwright 执行浏览器操作，Runtime Bridge 观察引擎状态。Simulation 独立验证玩法规则 |
| AI 工程化 | AGENTS.md 路由，Knowledge、Rule、Skill、Hook 分工，Tools 暴露可执行能力。CLI 和 MCP 共享核心服务 |
| 渐进式引擎演进 | 保留原始快照，先在外部完成启动和适配。再依据兼容测试、性能数据和授权范围决定维护分支及引擎改造 |

第一版以桌面 Web 为验证平台。小游戏和 Native 需要各自的启动器、资源交付、输入与发布验证。首版不承诺多引擎通用、在线替换正在运行的代码或还原旧项目。AI 可以生成和修改源文件，构建与测试也应能在没有模型参与时重复执行。

## 2. 系统划分

```mermaid
flowchart TB
    Dev["开发者 / AI / CI"] --> CLI["CLI"]
    Dev --> MCP["MCP"]
    CLI --> Core["Node.js 核心服务"]
    MCP --> Core
    Source["TS / TSX / 资源 / 配置"] --> Core
    Core --> Build["脚本编译 · 资源管线 · 构建发布"]
    Core --> Sim["Simulation · 纯规则测试"]
    Build --> App["游戏模块 · TSX · 状态与玩法"]
    App --> RT["Runtime · 生命周期 · 资源管理"]
    RT --> Adapter["2.4.15 Adapter · Bootstrap · 内置资源"]
    Adapter --> Engine["Cocos Engine 2.4.15"]
    Core --> Test["开发服务器与测试会话"]
    Test --> Browser["Playwright · 浏览器输入与截图"]
    Test --> Bridge["开发态 Runtime Bridge"]
    Browser --> App
    Bridge -.-> RT
    Bridge -.-> Engine
```

### 2.1 三种运行环境

| 所在位置 | 持有的对象 | 对外能力 |
| --- | --- | --- |
| 开发机 / CI 的 Node.js 进程 | 项目路径、配置、构建图、缓存、浏览器会话 | 创建、导入、检查、编译、预览、模拟、测试、发布 |
| 浏览器中的游戏 | 场景树、组件、业务模块、状态和资源实例 | 启动、输入、更新、渲染。开发构建额外提供有范围的检查接口 |
| 纯逻辑进程 | 规则、初始状态、时钟、随机源、指令记录 | 在相同输入下复现玩法结果。禁止依赖 DOM、渲染器和全局 `cc` |

项目服务持有项目级写入权。CLI 与 MCP 调用同一套操作，按依赖启动必需服务。构建无需调试器，规则模拟无需创建 WebGL 上下文。相同项目的并发写操作应排队或明确报冲突，失败时释放占用并返回诊断。

### 2.2 两条关键流程

**开发**　加载项目配置 → 解析模块和资源 → 编译 TSX → 启动静态服务 → 浏览器加载引擎与必要资源 → 挂载首场景 → 回传首帧和错误信息。源码变化优先重建受影响模块，无法安全替换时重新加载页面。

**发布**　锁定引擎和工具版本 → 从源文件重建 → 校验资源、模块依赖和目标平台能力 → 移除调试入口 → 生成独立产物和清单 → 用静态服务器复验。构建与上传是两个操作，上传须显式指定目标和版本。

## 3. 工具仓库与游戏工程

以下目录是职责规划。当前适配器实现放在 [runtime](../packages/runtime/cocos.ts)，核心服务在 [tools](../tools/)，AI 路由随 [游戏模板](../templates/star-tide/AGENTS.md) 创建。研究快照保留在同级的 [2.4.15engine](../../2.4.15engine/)。

```text
cocos-cli-2.0/
├── engine/       adapter · bootstrap · builtin
├── packages/     runtime · jsx-runtime · reactivity · components
│                 module · store · gameplay · ecs（可选）
├── tools/        core · cli · compiler · asset-pipeline · builder
│                 dev-server · inspector · simulator · testing
├── agent/        mcp · skills · knowledge · rules · hooks
├── templates/    创建游戏和业务模块的模板
├── examples/     可端到端验收的示例
├── tests/        契约、集成与发布测试
└── docs/         架构、阶段研究与验收记录
```

新游戏的建议布局如下。项目根和复杂模块可分别提供简短的 `AGENTS.md`，模块默认继承公共规范。

```text
my-game/
├── AGENTS.md
├── .agents/                    skills · knowledge · rules · hooks
├── assets/                     跨模块资源
├── src/
│   ├── main.ts                 启动与服务注册
│   ├── App.tsx                 根场景与模块容器
│   ├── shared/                 公共组件、服务和状态
│   └── modules/merge/
│       ├── module.ts           声明、依赖与生命周期
│       ├── public.ts           对外接口
│       ├── store.ts            可观察业务状态
│       ├── service.ts          网络、持久化与业务协调
│       ├── gameplay/           可脱离引擎执行的规则
│       ├── views/              TSX 页面
│       ├── components/         可复用组件
│       ├── presentation/       玩法表现与动画
│       ├── assets/             模块资源
│       └── tests/              规则与交互场景
├── game.config.ts
├── assets.config.ts
├── tsconfig.json
└── package.json
```

源文件、构建配置、锁文件和测试用例进版本控制。导入缓存、生成索引、开发会话、截图和发布产物单独存放。删除生成内容后，应可重建同一组资源引用和游戏行为。

## 4. 场景、组件与状态

### 4.1 TSX 的执行语义

建议采用 TypeScript JSX 转换和自有 JSX Runtime。函数组件在挂载时创建实例作用域，返回节点描述。渲染适配器将描述映射成 `cc.Scene`、`cc.Node` 与 `cc.Component`。首版可直接创建引擎对象，无需将 TSX 转存成 Creator 场景或引入 React。

```tsx
import { Node, Sprite, Label, Button, signal } from "@cocos/runtime"
import coin from "./assets/coin.png"

export function CoinPanel() {
    const gold = signal(100)
    return (
        <Node id="wallet">
            <Sprite src={coin} x={-70} />
            <Label id="balance" text={gold} />
            <Button id="claim" size={[180, 64]} y={-90}
                    onClick={() => { gold.value += 10 }}>
                <Label text="领取金币" />
            </Button>
        </Node>
    )
}
```

此例只验证本地交互。正式业务中，奖励由业务服务确认，界面读取钱包 Store。独立组件可以替代传统 Prefab，每次挂载拥有各自的引用、状态和清理函数。

1. **创建**　在未激活的层级构建节点和组件，写入初始属性，准备必需资源，绑定事件与 ref。
2. **激活**　将完整子树挂入活动场景，交由引擎调度生命周期。框架明确约定 ref 何时可读，挂载回调每实例执行一次。
3. **更新**　使用 Signal、computed 和显式绑定。例中的 `text={gold}` 订阅值变化，写入 `cc.Label.string`。普通表达式取值默认只得到当次结果。动态列表通过 Keyed 按稳定 key 复用实例。
4. **退出与销毁**　暂时失活可恢复。销毁时移除订阅、事件、调度、动画和资源持有记录，异步结果不得写回已销毁实例。

引擎激活时机见 [base-node.js](../../2.4.15engine/cocos2d/core/utils/base-node.js#L937) 和 [node-activator.js](../../2.4.15engine/cocos2d/core/node-activator.js#L219)。在活动节点上添加组件可能立即触发生命周期，因此不能依赖添加之后才补齐的字段。

### 4.2 框架与原生能力

| 框架入口 | 适配器职责 |
| --- | --- |
| Scene、Node、Canvas | 场景切换、层级挂载、视口与坐标 |
| Sprite、Label、Button | 资源引用到 SpriteFrame、文字属性、输入监听与清理 |
| ref、onMount、onUpdate、onDestroy | 映射实例和引擎调度，维护清理顺序 |
| 原生访问入口 | 显式获取 `cc.Node` 等原生引用，供 Tween、物理、特效和性能敏感代码使用 |

同一属性在同一时刻只有一个写入方。例如，金币图标的位置由 Tween 控制时，应暂停该属性的响应式写入。直接引用引擎对象的代码放在表现层，适配器更换时单独回归。

### 4.3 查询与修改

开发构建为实例保存模块名、逻辑 ID、列表 key、当前实例标识和 TSX 源位置。相同组件的两个实例必须可区分。静态检查可分析类型、声明和字面量资源。条件分支、循环和服务端数据决定的真实节点树需要查询运行时。AI 修改应回到源码并重新验证，调试会话中的临时状态不得自动覆盖源文件。

## 5. 资源与更新

### 5.1 资源从源文件到运行时

| 维度 | 选择 | 对开发者的含义 |
| --- | --- | --- |
| 引用方式 | 静态 import、动态目录或索引 | `import coin from "./coin.png"` 可静态追踪。按物品 ID 查询的图片需要声明可用目录或提供配置清单 |
| 交付位置 | 主包、本地分包、远程包 | 同一份资源引用可随构建目标改变位置 |
| 持有期限 | 组件、模块 / 场景、全局 | 卸载活动释放本活动的持有记录，保留公共界面仍在用的贴图 |

**构建流程**　扫描源文件和动态目录 → 解析类型与依赖 → 导入和转换 → 按策略压缩、合图和分包 → 生成类型声明、资源清单和内容文件。导入规则由 `assets.config.ts` 集中声明，支持按目录覆盖。无法证明未使用的动态资源应报告为待确认。

**资源身份**　逻辑键用于业务引用，内容哈希用于缓存和增量发布，运行时标识由适配器生成。保留资源类型和子资源信息，同一图片的 Texture 与 SpriteFrame 可以共享底层贴图。图集记录帧区域、原尺寸、裁剪偏移及旋转。路径改名时更新静态引用，并验证动态键是否需要别名或迁移。

**资源所有权**　先将不同引用解析到同一清单记录，再按内容版本、类型和子资源合并在途请求。引用者退出时只释放自己持有的份额。加载完成时检查调用方是否仍有效。适配层管理底层纹理和关联帧的引用，避免一份资源被两个缓存重复释放。

2.4.15 的 [removeBundle](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L424) 只移除包配置，[releaseAll](../../2.4.15engine/cocos2d/core/asset-manager/bundle.js#L270) 会强制释放符合条件的包内资源。两者均不能直接替代模块级引用管理。可对照 [CCAsset.addRef / decRef](../../2.4.15engine/cocos2d/core/assets/CCAsset.js#L293) 验证共享资源行为。

### 5.2 热更新的发布单位

| 内容 | 构建和生效策略建议 |
| --- | --- |
| Engine、Framework、启动器 | 随基础版本发布，提供运行时 API 兼容范围 |
| 业务脚本 | 支持独立构建。目标平台允许时才选择远程脚本，首版在下一次启动生效 |
| 资源和配置 | 允许独立增量下载，经兼容检查后在下次进入模块时生效 |

生成的版本清单至少记录模块版本、运行时兼容范围、依赖版本、配置模式版本、内容位置与校验信息。每次模块进入固定一组已经验证的代码、资源和配置版本。下载至暂存区，校验完整性和来源，检查依赖及存储空间，再切换活动版本指针。中断时继续使用上一组完整版本。涉及持久化数据迁移时，先验证旧版本仍能读取，或提供恢复方案。

同名 Bundle 可能直接命中 [loadBundle 的名称缓存](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L694)。原生 Web 下载器还会同时请求 [配置与脚本](../../2.4.15engine/cocos2d/core/asset-manager/downloader.js#L79)。因此，资源包和可执行脚本要有独立交付路径。旧实例未释放前保持其版本映射，禁止只改 URL 参数就宣告切换成功。

## 6. 业务与玩法

### 6.1 模块契约

```text
登记依赖 → onLoad → onEnter → onExit → onUnload
                     ↑          │
                     └─再次进入─┘
```

| 时机 | 模块行为 | 异常处理 |
| --- | --- | --- |
| onLoad | 校验依赖，实例化 Store 和 Service，准备必要资源 | 逆序撤销已完成的初始化 |
| onEnter | 创建视图、订阅数据、请求本次进入所需的业务状态 | 展示可重试的失败态，防止重复进入 |
| onExit | 关闭视图，取消局部订阅与临时任务，保留可复用状态 | 忽略过期视图回调，已确认的业务结果交给对应 Store |
| onUnload | 释放服务、调度和资源，撤销模块注册的回调 | 清理允许重复调用，报告仍存活的引用 |

模块通过 `public.ts` 暴露能力。以活动领奖为例，活动 Service 提交请求，钱包通过公开接口接收已确认的余额，常驻 HUD 订阅钱包 Store。活动面板提前关闭时，钱包仍能更新。运行 `cocos dev --module christmas` 时可注入模拟钱包、时间和网络响应，报告要注明模拟范围。

### 6.2 可重复执行的玩法

纯 TypeScript 模型拥有棋盘状态。Store 提供界面所需的派生视图，表现层消费结果事件，避免多个系统各自改写棋盘。

| 步骤 | 以两枚同级物品合成为例 |
| --- | --- |
| 输入 | 玩家拖拽和命令行回放都转为 `{ type: "merge", from: 0, to: 1 }` |
| 规则 | 检查位置、物品和限制。成功时更新一份权威状态并产生 `ItemMerged`，失败时返回原因且保持原状态 |
| 表现 | 组件移动图标、播放音效与动画。界面销毁不会撤销已确认的玩法结果 |
| 回放 | 记录初始快照、规则与配置版本、时钟、随机种子、外部响应和指令序列。比较最终棋盘和事件顺序 |

只有依赖数量、更新方式和性能测量支持时才引入 ECS。引擎物理、实际帧时序、网络延迟和触摸命中需要单独的运行验证。

## 7. AI 工具与开发工作流

| 入口 | 负责的问题 | 最小示例 |
| --- | --- | --- |
| AGENTS.md | 当前任务需要读哪些资料 | 根目录指向项目规则与模块入口 |
| Knowledge | 引擎和业务如何工作 | 记录材质加载条件、奖励归属与已知故障 |
| Rule | 哪些限制必须遵守 | 玩法层不能依赖浏览器。正式构建禁止调试入口 |
| Skill | 一个任务怎样分步完成 | 创建活动、接入钱包、生成独立验收场景 |
| Hook | 何时自动检查 | 开发开始、调用工具前后、交付前执行对应检查 |
| Tools | 实际可执行的动作 | CLI 与 MCP 调用同一套项目、场景、构建和测试能力 |

AI 根据项目与模块索引按需加载资料。Hook 通过宿主适配器接入，可参考 [4.0 的启动与交付配置](../../cocos-cli-4.0/static/game-tools/cocos-game-development/hooks/pink-command-hooks.json)。对产物安全和依赖隔离有强制要求的规则由核心服务或 CI 再次执行，宿主不支持 Hook 时仍可验证。

### 7.1 命令族与接口

| 命令族 | 核心产出 |
| --- | --- |
| `cocos create`、`doctor`、`dev` | 游戏骨架、版本与依赖诊断、开发会话 |
| `cocos scene tree`、`scene validate` | 静态声明、无法静态推断的分支和诊断位置 |
| `cocos asset inspect`、`deps`、`unused`、`duplicate`、`atlas`、`analyze` | 资源依赖与归属、重复项、合图和包体积报告 |
| `cocos module create`、`build`、`diff`、`publish`、`rollback` | 模块骨架、产物、版本差异和发布记录 |
| `cocos runtime tree`、`inspect`、`click`、`screenshot`、`logs`、`profile` | 实例、事件、画面、源码、资源和性能证据 |
| `cocos simulate`、`replay`、`test`、`build web` | 可重放的规则执行、交互测试、独立 Web 产物 |

建议每个操作声明输入模式、读写范围、超时与错误码。CLI 提供可读输出和 `--json`，MCP 复用结果结构，含状态、诊断、证据路径与会话标识。调试目标由项目、会话和场景实例共同确定，防止重载后误操作旧节点。耗时操作支持取消，发布和回滚不由普通构建隐式触发。

### 7.2 调试和验收

| 手段 | 直接证据 | 证据边界 |
| --- | --- | --- |
| Simulation | 状态转移、事件、失败原因与确定性回放 | 不能证明画面、物理或按钮可点击 |
| Runtime Bridge | 实例、组件、输入事件、Store、模块、资源引用、帧统计和 TSX 源位置 | 仅在开发与测试构建启用。直接发事件只适合组件诊断 |
| Playwright | 浏览器鼠标或触摸输入、Canvas 截图、控制台与请求 | 截图无法单独证明业务状态已经改变 |

**示例验收**　从相同初始状态启动两页，确认余额均为 100。通过 Bridge 定位领取按钮并换算浏览器坐标，在一页使用 Playwright 点击。检查该页只产生一次点击、余额变为 110、界面同步显示 110，对照页保持 100。遮挡按钮后重新执行，确认输入不会穿透。失败时保留输入位置、前后截图、事件轨迹、实例路径和源位置。证据不足标为未验证。

Web 首版可在同一浏览器会话中通过受限接口读取状态。若需要跨进程长连接，再引入按会话授权的本地通道。发布检查需确认调试代码、调试路由和测试数据均未进入玩家产物。

## 8. 交付顺序与验收

| 阶段 | 交付物 | 阶段出口 |
| --- | --- | --- |
| M0 | 独立 Web 引擎运行样例 | 脱离 Creator 构建并显示图片和文字，真实点击、动画和场景切换有记录，明确 Canvas 与 WebGL 结果 |
| M1 | [TypeScript 编译与 CLI](04-m1-typescript-cli.md) | 新建、诊断、开发预览、最小 Web 构建和项目测试可重复执行 |
| M2 | [TSX Runtime](05-m2-tsx-runtime.md) | 函数组件可实例化、定位、挂载、销毁，行为与 M0 基线一致 |
| M3 | [Signal 与生命周期](06-m3-m6-runtime-gameplay.md) | 修改一个值只更新相关属性，重复挂载没有额外订阅或点击 |
| M4 | [资源管线](06-m3-m6-runtime-gameplay.md) | 静态、动态、远程资源共用索引，能重建、合图、去重并验证释放 |
| M5 | [业务模块](06-m3-m6-runtime-gameplay.md) | 单模块可独立预览，反复进出与卸载后共享资源仍然正确 |
| M6 | [Gameplay 与模拟](06-m3-m6-runtime-gameplay.md) | 合成样例在 Node.js 与浏览器对相同输入产生一致规则结果 |
| M7 | [Runtime Bridge](07-m7-m8-playtest.md) | 能定位实例、属性、事件与源码，正式包中无调试接口 |
| M8 | [Playwright 验收工具](07-m7-m8-playtest.md) | 可执行输入、对照、断言、截图和失败重放，检测被遮挡按钮 |
| M9 | [AI 工程化与 MCP](08-m9-m10-agent-release.md) | 同一任务可由 CLI 和 MCP 操作，按需加载知识、规则与技能并输出验收证据 |
| M10 | [发布与分层更新](08-m9-m10-agent-release.md) | 模拟下载中断、版本不兼容、回滚以及不同平台的交付限制 |

M0 的 [浏览器验证脚本](../m0/playtest.cjs) 直接查询样例节点，对照浏览器输入和画面。M4、M7、M8 已把资源、运行时查询和自动验收接入 CLI。每次变更引擎时至少回归构建、首帧、材质、输入和释放。只有外部适配无法满足需求，且已有失败用例或测量数据时，才考虑进入独立维护分支。

## 9. 来源、限制与待定项

| 原始依据 | 对设计的影响 |
| --- | --- |
| [4.0 Launcher](../../cocos-cli-4.0/src/core/launcher.ts#L69)、[资源与服务包](../../cocos-cli-4.0/src/core/packs/packs.json)、[MCP 注册](../../cocos-cli-4.0/src/mcp/mcp.middleware.ts#L58) | 借鉴按需启动、项目占用管理和工具注册。2.0 自行定义项目格式与运行契约 |
| [4.0 浏览器操作](../../cocos-cli-4.0/static/game-tools/cocos-game-development/scripts/playtest-control.cjs#L26)、[对照回放](../../cocos-cli-4.0/static/game-tools/cocos-game-development/web-playtest/replay.cjs#L228) | 借鉴真实输入、前后状态和无操作对照。2.4.15 的坐标换算和节点访问另行验证 |
| [2.4.15 README](../../2.4.15engine/README.md#L40)、[包元数据](../../2.4.15engine/package.json#L6)、[许可正文](../../2.4.15engine/licenses/LICENSE#L7) | 上游标签和发行版已核对。MIT 标注与许可正文对开发工具和再分发的限制存在冲突。将引擎用于通用工具或再分发前需另行确认授权 |

[M0](03-m0-acceptance.md) 已记录开发构建工具版本和 2D Sprite、系统字体 Label 专用材质。仍需验证独立干净环境复现、其他 WebGL 材质、真实 CDN、各平台真机脚本更新与性能预算。将基线测量和决策原因写入对应阶段记录。
