# 怪物塔防 · 本机验收

[离线试玩](dist/web/standalone.html) · [运行与复测方法](README.md) · [构建清单](dist/web/manifest.json)

Windows 本机，Node.js 24.15.0，cocos-cli-2.0 本地版 0.12.0，Cocos 2.4.15 Web，Playwright 1.65.2，Chromium 159.0.8154.6。浏览器验收使用 475 × 844 视口。下列截图和报告保存在本机的 `.cocos` 目录，重新执行验收会生成新目录。

## 浏览器试玩

| 范围 | 实测结果 | 证据 |
| --- | --- | --- |
| Canvas、WebGL、断网单文件 | 三种模式都从新档通过引导、购买、拖动合成、攻击、两波战斗和首次结算，领取 75 红包币后进入 2-1。每种模式均验证独立页面和 68 个动态预制件，共 1,730 个节点。三次运行均未记录页面错误 | [迁移验收](.cocos/accept-XcXPrW/acceptance.json) · [三模式报告](.cocos/test-qDgznE/report.json) |
| WebGL 连续五关 | 同一新档从 1-1 到 6-1，前五关共 20 波。第 1 关结算后购买炮塔并刷新，核对格子、炮塔等级、库存、余额与关卡。测试包含鼠标点击和拖动，未改写浏览器存档或战斗时钟 | [连续试玩](.cocos/rounds-TEQ6JO/report.md) · [CLI 验收](.cocos/accept-JerovF/acceptance.json) |
| 断网菜单与读档 | 12 项检查通过，含钱包、音频开关、炮塔和怪兽图鉴、每日与成就任务、新人福利、炮王、手机活动、签到及再次打开、转盘领取、暂停恢复和刷新。未发生 HTTP 请求 | [菜单报告](.cocos/menus-3Iy2F4/report.json) |

| 关卡 | 波数 | 结算时最高炮塔 | 实收普通通关奖励 | 继续游戏 |
| --- | ---: | ---: | ---: | --- |
| 1 | 2 | 4 | 75 | [2-1 读档](.cocos/rounds-TEQ6JO/01-extra-resume.png) |
| 2 | 3 | 7 | 75 | [3-1](.cocos/rounds-TEQ6JO/02-extra-next.png) |
| 3 | 4 | 12 | 75 | [4-1](.cocos/rounds-TEQ6JO/03-extra-next.png) |
| 4 | 5 | 14 | 75 | [5-1](.cocos/rounds-TEQ6JO/04-extra-next.png) |
| 5 | 6 | 16 | 75 | [6-1](.cocos/rounds-TEQ6JO/05-extra-next.png) |

以上是本次试玩结果。购买等级、暴击、宝箱和合成过程包含随机性。连续测试把引导记录为一次 `tutorial` 操作，合成在引导内单独断言。

[初始引导](.cocos/test-qDgznE/offline-start.png) · [拖动合成](.cocos/test-qDgznE/webgl-merge.png) · [第三关实战](.cocos/rounds-TEQ6JO/03-extra-wave-3-3.png) · [第五关结算](.cocos/rounds-TEQ6JO/05-extra-victory.png) · [图鉴](.cocos/menus-3Iy2F4/monsters.png) · [成就](.cocos/menus-3Iy2F4/achievements.png) · [签到](.cocos/menus-3Iy2F4/signed.png) · [转盘](.cocos/menus-3Iy2F4/wheel-reward.png)

## 源码和资源核对

- [文件对照测试](tests/content.mjs) 将源目录中的 858 个 PNG、JSON、MP3 和 TTF 文件逐字节比对，并核对 144 份 Spine 图集文本。资源分析显示 858 个文件均被引用，含 641 个精灵帧、16 段音频、2 个 TTF 字体、3 套位图字体、3 个动画剪辑和 20 组龙骨关联。
- 原工程有 1 个场景、81 个预制件、1,806 个普通节点、2,338 个组件和 179 个点击事件。TSX 额外包含一个场景挂载容器。迁移时去掉了 131 个由富文本排版重建的临时字形节点。4 个粒子系统都保存了自定义参数和精灵帧，未单独导入旧的 plist。
- [关卡逻辑测试](tests/levels.cjs) 在 Node 内存中加载迁入的寻路、配置读取与结算函数，检查 18 个路径点、16 个炮塔位置、38 级炮塔和子弹、45 关 300 波的 3,359 次出怪及关卡切换。末波结算保留第 45 关，波次回到 1。测试没有模拟战斗伤害或通关难度。

## 验证范围

第 6 至 45 关未逐关实战通关。未验证原版与迁移版逐帧一致性、实际扬声器输出、Creator 编辑器、移动真机和原生 SDK。原客户端附带的活动数据用于本地预览，未联调线上账号、广告、提现或实物兑换。
