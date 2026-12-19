# 第 34 课｜活动包已经发了新版，为什么老玩家看旧图，新玩家却报错？

> Creator 3.8.7 · Web ｜ Bundle、版本入口、资源 URL 与发布一致性

公会悬赏榜切换到节庆活动。线上配置已经指向 `v2`，老玩家保持标签页不关，看到的仍是旧奖章；新玩家重新打开，能进活动，却有一张奖励图返回 404。运维核对了新版配置文件，确实存在。

先猜：这是一个缓存问题，还是两个独立问题？如果在开发者工具里禁用 HTTP 缓存，两组人一定能看到同一份资源吗？这节课从请求发出之前开始，追到浏览器实际要拿的文件名。

## 第一个断点放在网络之前

在 Creator 业务脚本里可能写成这样，假设项目已把 `festival` 配置为远程包，`version` 使用本次发布的真实入口版本串：

```ts
import { assetManager, Prefab } from 'cc';

assetManager.loadBundle('festival', { version }, (err, bundle) => {
    if (err) { console.error('活动包入口', err); return; }
    bundle.load('cards/BountyCard', Prefab, onCard);
});
```

读 [AssetManager.loadBundle](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L709)。它先用 `path.basename(nameOrUrl)` 得到包名，再查 `bundles`。若已有同名包，异步把现有对象交回并结束；在这个分支里，根本不需要拿 `version` 去和服务端比较。同样，换了地址前缀但末段仍相同，也要检查是否提前返回。没有新请求，浏览器的 HTTP 缓存策略还没有机会起作用。

未命中才设置 `ext = 'bundle'` 等选项发起加载。成功后进入 [createBundle](../../engine/3.8.7engine/cocos/asset/asset-manager/factory.ts#L81)，还会按配置中的 `data.name` 查找并按需初始化包。包名、入口地址和发布版本是三个字段，不要只在日志里打印一个活动 ID。

## 入口成功只说明走到了下一层

看默认 Web [downloadBundle](../../engine/3.8.7engine/cocos/asset/asset-manager/downloader.ts#L100)。传入普通名称时，是否在远程包名单中决定使用远程前缀还是本地 `assets/`；完整 URL 另走判断。这里用显式 `options.version` 或构建配置中的版本，形成 `config.v2.json` 与 `index.v2.js` 这样的入口文件名。两路完成后汇总错误。这个过程不等于把所有卡片、图标及其依赖全部加载完成。

再看包内资源。[Config._initVersion](../../engine/3.8.7engine/cocos/asset/asset-manager/config.ts#L412) 把导入文件和原生文件的版本分别写到 `ver` 和 `nativeVer`。在 [combine](../../engine/3.8.7engine/cocos/asset/asset-manager/url-transformer.ts#L190) 中，已有 URL 的项直接跳过；普通项按 `isNative` 选择基址与版本，取覆盖后的 UUID 或原 UUID，再拼分片目录、版本后缀与扩展名。这里的原生文件可以是 Web 上的一张图片，不是说游戏正在跑原生应用。

```text
festival/config.v2.json
festival/index.v2.js
festival/import/ab/ab12.i2.json
festival/native/ab/ab12.n2.png
```

这是简化的示意，`ab12` 是缩写，文件版本 `i2` 和 `n2` 不必等于入口的 `v2`。合并包、字体特例和 [跨包重定向](../../engine/3.8.7engine/cocos/asset/asset-manager/url-transformer.ts#L93) 还可能改变实际取件路径。排错应记录最终 URL，而不是在地址栏凭源文件名猜。

还有一种看似相同的“缺件”不值得立刻补传。假设活动包和常驻大厅都依赖金币，实际配置将它重定向到公共包。查路径时若目标包还没装入，路径分支就会报出需要先加载指定包；如果公共包已就绪，则会取那边的配置继续查同一 UUID。此时即使在活动目录上传一份同名金币，也不能修好错误的依赖顺序。区分这两种故障很便宜：检查失败发生时浏览器有没有发出资源请求、异常里是否出现目标包名、最终请求的基址到底属于谁。

## 实验：让同一个发布错误呈现两种症状

在本课目录运行[独立实验](src/main.ts)。先完整发布旧包，再只放新包前面三个文件。对比复用进程和模拟冷启动的结果：

```powershell
deno run src/main.ts
```

```text
请求=v1 冷启 实际=v1 完整
请求=v2 命中 实际=v1 完整
请求=v2 冷启 实际=v2 festival/native/ab/ab12.n2.png
请求=v2 冷启 实际=v2 完整
```

把 `publish(next, 3)` 改成 `publish(next, 4)`。第三行不再缺件，故障用例的断言会失败；第二行仍旧命中 `v1`。说明部署修复和进程内切换是两件事。模型用集合模拟远端文件，用清空局部 Map 表示另开干净进程，不实现脚本执行、HTTP 缓存、资源对象缓存和在途请求；不要在真实项目中照搬清表动作。

## 发布与复验

发布时先上传一套完整、不可变的版本文件，按新配置验证下游依赖可取，再切换对外版本入口。为仍使用旧配置的客户端保留旧件及回滚窗口。已运行标签页可在合适时机提示重新载入；若要求进程内热切换，需另行设计脚本、在途请求、旧对象与共享依赖的过渡。这是业务发布策略，不是 `loadBundle` 自动提供的事务。

在 3.8.7 Web 调试构建，先观察同名分支，再用新页面对比 Network 的入口与失败项，在 `combine` 检查 `item.config`、`nativeVer` 和最终 URL。若入口已错，先查版本选择；若只有图片失败，查配置指向的精确文件及响应。这里只给出复验步骤，未实际执行远程发布。

**面试练习：** 调 [removeBundle](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L497) 后重载，能证明旧版已完全退场吗？不能。这里销毁的是包的配置入口并移出包表，不是逐个销毁所有被引用的资源，更不会替你卸掉旧业务状态。**先定位命中了哪一层，再决定切换哪一层。**

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：33 图集采样](../s33_atlas_sampling/README.md) · [下一课：35 释放时机](../s35_release_timing/README.md)
