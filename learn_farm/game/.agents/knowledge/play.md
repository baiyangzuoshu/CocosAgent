# 从一块地追到两个相机

[入口](../../src/main.tsx) 把 [Field](../../src/farm/field.ts)、[三维场景](../../src/world/scene.ts) 和 [TSX 界面](../../src/view.tsx) 接起来。D4 对应 27，起初是草地。选格只移动选择框，点锄头会添加或移除耕地编号，撤销按最近一次变化的编号回退。相机复位不清空地块。

[指针和键盘](../../src/input/controls.ts) 根据按下位置区分世界与 [HUD](../../src/ui/hud.ts)。拾取从 CSS 坐标换到设计坐标，用 [FarmCamera](../../src/world/camera.ts) 求射线与地面交点。测量按钮位置时则用 MainCamera。对照 [布局](../../src/layout.ts) 验证缩放与横竖屏切换。

[目录](../../public/catalog.json) 指向双叶苗 PNG 和[提示文案](../../public/messages.json)。其余 UI 由[绘制函数](../../src/ui/art.ts) 缓存。地块、农舍和溪岸的几何在 `src/world/`，通过 cc.MeshRenderer 绘制。

开发验收点 Edit、Undo、TurnRight、Home 和 Help。发布验收用实际输入反查已知投影点，覆盖 Canvas 提示、WebGL 与离线页。连续验收在同一页轮换 A1、H8、D4，每轮从同一份背包取种、采收、卖菜、补种，检查余额 3、6、9。经营状态由 [Game](../../src/app/game.ts) 管理。发布包还要检查[试玩档与渡口](../../tests/journey.mjs)。
