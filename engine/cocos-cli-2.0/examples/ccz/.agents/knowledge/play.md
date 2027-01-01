# 三国志曹操传的场景与状态

[场景声明](../../src/view.tsx)在 Canvas 下创建 Theatre，设计尺寸为 [960 × 640](../../src/layout.ts)。Welcome 有 Start 和 Load。运行中的剧情、军议和地图挂在 Stage/Content，弹窗挂在 Overlay/Modal。切换场景后重新按名称定位节点。

[入口](../../src/main.tsx)持有 Campaign、FieldView、Council。Campaign 依次处理 R 剧情、军议、出兵、S 战斗和战后事件。R58 结束全剧。Save.at 是从 0 开始的原剧本号，不能用经历的战数代替它。Save.history 只在胜利后追加。战役演练创建独立队伍，禁止写入主线存档。

[剧本和地形](../../public/campaign.json)、[图集矩形和偏移](../../public/artwork.json)、[资源路径](../../public/catalog.json)由[转换程序](../../tools/import_ccz.py)生成。读取[清单](../../inventory.json)即可查关卡名、地图尺寸和触发器数量。

[点击与等待](../../tests/player.mjs)由各浏览器用例复用。[路线](../../tests/route.cjs)只存玩家可执行的选择、买卖、换装和阵容操作。脚本和数值模拟只在测试进程运行。
