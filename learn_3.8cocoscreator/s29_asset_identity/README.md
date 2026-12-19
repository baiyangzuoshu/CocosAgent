# 第 29 课｜金币图片明明在项目里，为什么加载不到奖励图标？

> Creator 3.8.7 · Web ｜ 导入、子资源、Bundle 索引与类型

公会悬赏榜的卡片能创建，金币位置却是空白。美术同事截了一张资源管理器的图：`assets/resources/icons/gold.png` 就在那里。脚本也写得很像那么回事：`resources.load('icons/gold.png', SpriteFrame, cb)`。打开网络面板，连一条失败的图片请求都没有。

先猜：把后缀去掉就一定能用吗？如果传了 `SpriteFrame`，引擎会不会帮你把整张图裁成一帧？这节课只做一件事：在发出下载请求之前，判断调用方选中的到底是哪份资源。

## 同一个金币，有几种名字？

**制作时**，图片是一个源文件。按 [3.8 资源工作流与手册索引](../../docs/3.x/04-assets-and-loading.md)，编辑器导入时维护 `.meta` 中的资源身份和导入设置。一个源文件可能产生多个对象，主资源与子资源各有标识。假设主 UUID 简写为 `G`，纹理和精灵帧可分别记作 `G@T` 和 `G@F`。这是帮助推理的代号，不能把字母当成真实后缀填回工程。若导入设置根本没有产生帧，脚本指定类型也不能凭空造出它。

**构建时**，还要决定哪些资源进入哪个 Bundle，哪些能用相对路径寻址。场景里拖进去的引用可以按 UUID 跟随依赖加载；“能跟着场景出现”并不能推出“可以从 `resources` 按这个名字加载”。运行时消费的是打包后的配置，不是去开发者磁盘搜索 `.png` 或遍历 `.meta`。

**运行时**，`resources` 是一个 [Bundle 实例](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L655)。如果金币按精灵帧方式导入，且该包提供了常见的子路径，就能像下面这样先查身份。代码用于 Creator 脚本，需在包初始化之后执行：

```ts
import { resources, SpriteFrame } from 'cc';

const key = 'icons/gold/spriteFrame';
const info = resources.getInfoWithPath(key, SpriteFrame);
console.log('候选帧', info?.uuid);
```

`info` 是配置信息，不是已经下载好的帧。查到了它，才有理由用同一对参数调用 `resources.load`。若资源在活动包里，接收调用的也要换成加载好的活动包。

## 把查表过程倒着走一遍

从 [Bundle.getInfoWithPath](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L108) 跟进去，[Config.getInfoWithPath](../../engine/3.8.7engine/cocos/asset/asset-manager/config.ts#L272) 先按规范化后的路径拿到候选数组，**再**在这个数组内按类型查找。同类或继承自指定类型的项可以命中；没有传类型就取第一项。查不到返回 `null`。这里没有“拿不到就去相邻子路径再找一次”。

[normalize](../../engine/3.8.7engine/cocos/asset/asset-manager/helper.ts#L116) 只处理开头的 `./` 或 `/`，不替你剥掉 `assets/resources/`，也不负责删文件扩展名。那为什么同一路径会有数组？回到建表的 [Config._initPath](../../engine/3.8.7engine/cocos/asset/asset-manager/config.ts#L347)：由 UUID 找到记录，写入路径与构造函数；已有同名候选时，配置标为子资源的项追加，其他项插到前面。所以即使某组数据不传类型也能跑，那也只是首项恰好符合预期。

## 反向排查：从画得出来的那张卡片借证据

如果榜单上恰好还有一张用编辑器拖拽绑定的正常卡片，就有了很好的对照。把预制体序列化内容中对应字段的 `__uuid__` 记下来，去图片的导入信息里分辨它指向主图还是某个子项。再把上面查表得到的 `info.uuid` 与它比较。若两者不同，即使两个文件都叫金币，脚本也未必加载了同一件东西。若两者相同却仍不显示，先停止修改路径，接着检查加载错误和最终赋值对象。全程只读，别手改 UUID 碰运气。

## 实验：路径筛一次，类型再筛一次

在本课目录运行[独立实验](src/main.ts)。先遮住最后一行，猜猜如果先登记子项再登记主项，不传类型会返回谁。

```powershell
deno run src/main.ts
```

```text
icons/gold.png SpriteFrame null
icons/gold SpriteFrame null
icons/gold/spriteFrame SpriteFrame G@F
./icons/gold/spriteFrame Asset G@F
cards/BountyCard Prefab P
同路径 M S
```

第一组手写的表把主图、纹理、帧放在不同路径。第二组刻意构造同路径冲突，不是在声称每张图片都按这种方式打包。把 `G@F` 行的 `path` 从 `framePath` 改成 `icon`，保留断言：第二个用例先报错，因为原来查不到的地方现在能查到了。不要为了通过测试硬改调用，先确认实际构建表属于哪一种。模型只演示候选选择，不实现导入器、UUID 解码、重定向或网络。

## 复验与反问

在 3.8.7 Web 调试构建里，取自己的测试图，通过编辑器检查它是否真的有帧子资源。在 `Config.getInfoWithPath` 断住，对比不带后缀、帧子路径两次查询的 `items` 和 `type`。若有候选但无匹配，检查导入类型；若根本无候选，先核对包名、路径大小写和构建内容。若已选中 UUID，再沿 [PATH 请求分支](../../engine/3.8.7engine/cocos/asset/asset-manager/url-transformer.ts#L93) 看是否重定向到尚未加载的包。这里给出的是复验方法，不是编辑器实测记录。

**面试追问：** 把 `SpriteFrame` 换成基类 `Asset`，能查到了，算修好吗？不算。候选范围变宽，主图也可能通过，赋给 `Sprite.spriteFrame` 的契约却没变。

**练习：** 场景中旧金币仍能显示，改了目录名后，动态新建的卡片全空。为什么先比较两份标识而不是重装编辑器？

**推导：** 如果移动时保留了 `.meta`，场景保存的 UUID 仍可能有效；字符串路径却已过期。先比旧引用与新配置中的子资源 UUID，再用新相对路径和精确类型查表。**文件存在、身份延续和路径可寻址是三个分开验证的条件。**

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：28 触摸取消](../s28_touch_cancel/README.md) · [下一课：30 加载管线](../s30_load_pipeline/README.md)
