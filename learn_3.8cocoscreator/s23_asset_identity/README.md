# 第 23 课｜图片还在原路径，为什么按钮绑好的精灵帧丢了？

> Creator 3.8.7 · Web ｜ UUID、.meta 与依赖回填 ｜ 进阶

整理公会悬赏榜的美术资源时，有两次看似相反的结果：按钮底图移到了新目录，绑定还在；另一次把同名图片放回原位置，绑定却没恢复。两次都能在资源管理器里看到图片。假设没有脚本在运行时换图，应该先比文件名、图片内容，还是引用所指的资源身份？

做个能被推翻的预测：**如果这个字段保存的是路径，移动后就该找不到；如果保存的是另一种键，同名文件也可能接不上。** 先去模板里找证据，再追运行时如何按键写回。

## 顺着一个真实键找两头

打开内置的 [Button.prefab](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L245)。Sprite 的 `_spriteFrame` 写着 `__uuid__`，值末尾是 `@f9941`。继续看 [Button 的三处绑定](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L309)：`_normalSprite`、`_hoverSprite` 与前面同键，`_pressedSprite` 不同。再往下，`_target` 用的是 `__id__: 1`，回到本文件的按钮节点。两套标记出现在同一个组件中，不能混用。

拿整个键去对照 [default_btn_normal.png.meta](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L3)。把共同的 UUID 主体暂记为 A：

- 顶层 `importer` 是 `image`，UUID 是 A。
- `subMetas` 里的 [texture](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L11) 是 `A@6c48a`。
- 同一文件里的 [sprite-frame](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L36) 是 `A@f9941`，它的导入数据又指向上面的纹理。

于是“这张 PNG 已经导入了”仍不足以证明绑定正确。Sprite 需要的是精灵帧，既不是原图条目，也不是纹理条目。这里的后缀来自这份元数据，**不要在业务里拼接或截掉后缀**。资源源文件和配套 `.meta` 应一起纳入版本管理，优先通过编辑器移动。以上是快照文件能证明的对应关系，并不声称运行时会打开 `.meta`，也不推断编辑器每一种冲突处理规则。

## 一个资源，为什么要记好几个字段？

假设加载器只记下“缺 A 的精灵帧”。等资源到了，怎么知道该填哪个组件的哪个属性？沿 Web 的普通导入依赖路径看三步：

1. [动态字段分支](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L703)遇到 `__uuid__`，把对象、字段名、UUID 和可选期望类型交给 `Details`。它没有把 UUID 字符串当成精灵帧塞进去。
2. [资源反序列化包装层](../../engine/3.8.7engine/cocos/asset/asset-manager/deserialize.ts#L80)按相同下标取出几列，解码 UUID，组装 `owner`、`prop`、`type` 等信息，按正在还原的资源存进 `dependMap`。同一个键可以对应多个写入位置。
3. [loadDepends](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L176) 在子任务成功后[汇总依赖结果](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L207)，再调用 [setProperties](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L129)。它按 `依赖UUID + "@import"` 取已加载的对象，命中时执行 `depend.owner[depend.prop] = dependAsset.addRef()`。这里的 `@import` 是加载结果的分类标记，不是另一个美术子资源。

如果进入缺失分支，非编辑器路径会报错，并通知资源缺失；有明确的具体类型时还可能创建占位对象。例如[默认场景里的环境贴图](../../engine/3.8.7engine/editor/assets/default_file_content/scene/default.scene#L281)就记录了期望类型 `cc.TextureCube`，对应的[天空盒元数据](../../engine/3.8.7engine/editor/assets/default_skybox/default_skybox.hdr.meta#L13)也能查到完整子资源键。因此“字段不为 null”不等于“拿到了原图”。反过来，命中也不是一次对所有消费场景的类型检查。

## 实验：保持键不变，再保持路径不变

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
原始 旧/领取.png 缺项 0 同对象 true 可用 true
移动 新/领取.png 缺项 0 同对象 true 可用 true
同路径替换 - 缺项 2 同对象 false 可用 false
错选纹理 新/领取.png 缺项 0 同对象 true 可用 false
```

以第二行作基准，第三行换了可供查找的帧键，两个字段仍请求旧键，所以缺两项，并非下载失败两次。第四行只把请求换成纹理键，查找成功，消费方仍不能当精灵帧用。模型用短字符串代替真实键，显式做消费方检查，不模拟导入器、网络、引用计数或占位资源。注意两个字段都是 `undefined` 时，单用 `===` 会误判为“共享成功”。

定位这类事故时，可以从症状倒着问。只有按下态变成空白？先对照按下态独有的键。默认和悬停同时异常？它们在这份模板里共用一个键，先检查共同的依赖。只有一个字段错而其他同键字段正常？再查写入的对象、字段名以及加载后的业务赋值。这样能区分“同一条资源根本没到”和“到达之后写错了位置”。

## Web 复验与练习

在独立测试工程用编辑器绑定同一个 SpriteFrame 给两个字段，保存。记录资源键和子资源类型，通过资源管理器移动图片后再保存、预览。比较两个字段的对象身份，在回填处核对 `depend.uuid`、`owner` 和 `prop`。若断点没进，先排查是否命中缓存，不要通过删 `.meta` 制造故障。

**面试题：移动后静态绑定没坏，为什么动态加载还会报错？** 静态绑定可以沿保留下来的 UUID 解析；按路径加载还要在相应资源包的路径索引里找到条目。旧路径失效和 UUID 失效是两种故障。

**练习：** 三处字段共用一个帧，就能推出整个加载过程最终净增三次引用吗？不能。这里只证明每个命中的回填位置执行一次 `addRef`，还得追临时引用、后续释放和其他持有者，不能拿字段数当最终计数。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：22 场景还原](../s22_scene_deserialization/README.md) · [下一课：24 实例化](../s24_prefab_clone/README.md)
