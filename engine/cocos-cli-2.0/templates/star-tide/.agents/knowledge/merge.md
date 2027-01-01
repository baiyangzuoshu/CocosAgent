# 合成知识

[规则](../../src/modules/merge/gameplay/rules.ts) 是棋盘的唯一写入依据。相同等级合成后目标升一级，随机源只在成功时推进。拒绝事件保留在记录中，棋盘、时钟和分数保持原值。

2.4.15 在拖出按钮范围后松手会触发 touchcancel。[棋盘](../../src/modules/merge/views/Board.tsx) 在父节点坐标系判定落点。模块退出保留棋盘并清除选中态，卸载后重建初始棋盘。
