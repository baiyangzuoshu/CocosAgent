# GameBox 与 Cocos 2.4.15

`game.json` 管理游戏 ID、版本、方向和设计分辨率，`cocos.json` 锁定引擎摘要。`build web` 和 `build bundle` 使用同一入口，分别交付 `dist/web` 和 `dist/bundle`。分包通过工厂提供挂载请求。宿主只启动一次，重新进场会获得新会话。

目录末段与包名必须相同。引擎会缓存已执行脚本，离场后仍需保留工厂。改动已启用的包时提升 `game.json` 的版本。运行中的本机预览固定一份已校验索引，更新版本后重新开启预览。`box scan` 只检查工程描述，`box list` 才反映已安装的版本。

盒子以 640 × 1334 为竖屏设备基准，横屏交换长短边。游戏保留自己的设计分辨率。让背景覆盖扩展的可见区域，用 `@cocos/runtime/web` 的 `screenInsets()` 获取 Cocos 设计单位的安全边距，避开平台悬浮按钮。独立 Web 下该函数返回 `undefined`。进场、旋转和切场景后都要核对边缘按钮与拖动坐标。

排查分包问题时，先比较 Web 和 Bundle 清单中的引擎摘要，再看宿主报告的 `failed`、`errors`、`runs` 和截图。卡片可见却点不到时检查返回后画布的实际尺寸。离场后仍有计时器或资产时检查 `gameContext.defer`、`signal` 与未完成的加载。
