# 第 41 课｜同一张图集换一枚奖章，为什么整行按钮都挪了？

> Creator 3.8.7 · Web ｜ SpriteFrame、尺寸模式、裁边、RenderData ｜ 换图排错

悬赏完成后，卡片左侧的铜章换成金章。两帧明明来自同一张图集，运行时却看见「领取」按钮被挤向右边。有人怀疑异步加载造成闪动，有人打算把所有图片重新打包。先关掉布局，记录换图前后奖章的 `UITransform.contentSize`。如果宽度真的变了，布局很可能只是把尺寸变化传了下去。

先限定普通 `SIMPLE` Sprite、两个非默认的有效帧，没有动态重打包。铜章原图宽 64、裁后宽 48；金章原图宽 80、裁后宽 60。它们共享 Texture，但在纹理上占不同区域。预测：给 `spriteFrame` 连续赋两次同一枚金章，发生几次帧切换？会不会换纹理？节点最终多宽？

## 第一处比较：帧对象相等吗？

[Sprite.spriteFrame](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L207) 用对象身份比较。引用相同直接返回，不比较名字、图片内容或 UUID。不同则保存旧帧、写入新帧，先调用 [标记更新](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L433)，再调用 `_applySpriteFrame`。这一步把已有渲染数据的 `vertDirty` 置为真，并请求进入脏队列。不能把重新赋相同对象当成强制刷新接口。

第二处比较藏在 [_applySpriteFrame](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L691)。有效新帧存在时，没有旧帧或底层纹理对象不同，才进入这里的 `textureChanged` 分支，标记已有数据的 `textureDirty`，处理纹理相关材质变化。**尺寸应用在这个分支外面**。因此本例只切帧一次，没有因为这次换帧切换 Texture，却依然可能改尺寸。

## 宽度由谁决定，矩形又由谁决定？

[_applySpriteSize](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L629) 对构建环境或非默认帧执行尺寸策略。`RAW` 取 `originalSize`，本例宽度从 64 变成 80；`TRIMMED` 取 `rect`，从 48 变成 60；`CUSTOM` 不在这两条写尺寸的分支里。若产品要求每个奖励槽固定宽 64，可固定容器尺寸，让图片在槽内适配；若图片本身就该固定占位，可用 `CUSTOM` 并显式设好大小。还要检查 Widget、Layout 等是否另有写入。

容易混掉的是 `trim`。它与 `sizeMode` 不是同一个开关。读 [Simple.updateVertexData](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L141)：`trim=true` 时用当前 UI 尺寸和锚点构造矩形；关闭时按原图尺寸等比例映射各轴的 [裁边偏移](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L911)，保留图案在原图里的相对位置。

拿金章验算：固定宽 64、中心锚点，原图宽 80，裁后宽 60，横向偏移 `+4`。左右边界修正分别为 `4+10=14`、`4-10=-6`。打开 `trim`，左右是 `[-32,32]`；关闭后是 `[-32+14×0.8,32-6×0.8]`，即 `[-20.8,27.2]`。节点没变宽，图案却向右偏了。修复前先分清是占位框变了还是框里的图案变了。

有个容易漏测的时序：先在 `RAW` 下换成金章，再把模式设为 `CUSTOM`，宽度会自动恢复成旧值 64 吗？不会。[sizeMode setter](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L427) 切到自定义时不会替你回滚已经发生的尺寸写入。想保持原来的槽宽，先切到自定义再换帧，或明确把宽度设回去。对照 [trim setter](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L379)，它针对这里的简单图元请求更新渲染数据，并不负责给节点指定新的占位宽度。

## 数据最终去了哪里？

[Simple.updateRenderData](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L52) 尝试动态合图后更新 UV，按需重建局部点，再交给 [RenderData.updateRenderData](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L462) 按脏位处理材质、层和纹理等信息。UV 指明在纹理上取哪块图。两个帧就算 [纹理哈希相同](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L796)，UV 也可以不同；「没换纹理」不等于「没有顶点数据要改」。

## 实验：一次只换一个条件

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
RAW=80 (before=64)
TRIMMED=60 (before=48)
CUSTOM=64 (before=64)
trim=true edges=-32,32
trim=false edges=-20.8,27.2
sameFrame { frameChanged: false, textureChanged: false, u: 0 }
sameTexture { frameChanged: true, textureChanged: false, u: 0.25 }
newTexture { frameChanged: true, textureChanged: true, u: 0.25 }
```

看 `RAW=80`、`TRIMMED=60`、`CUSTOM=64`，以及 `trim=false` 的左右边界。最后三次操作对照同引用、同纹理不同帧、不同纹理；预期只有最后一次触发纹理变化。模型只算横轴，用一个 U 值代表区域，不含旋转图块、图集迁移或真实布局。

**Web 复验与面试追问。** 先移除布局影响，依次只改 `sizeMode`、`trim`，记录节点宽度和左右局部点，再打开布局。若宽度从未变化却仍显得偏移，下一步查什么？先查原图、裁剪矩形、偏移和锚点；不要通过反复重设 `node.position` 抵消图案自身的留白。

**练习：** 保持宽 64、居中锚点和 `trim=false`，只把金章横向偏移由 +4 改成 0，两个边界变成多少？按钮还会因为这个改动被挤开吗？

**答案：** 两侧修正变为 +10 和 -10，乘 0.8 后得到 `[-24, 24]`。图案回到槽位中心，占位宽度仍是 64。若布局只依赖该宽度，这个改动本身不会挤开按钮。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：40 可见性](../s40_canvas_camera/README.md) · [下一课：42 四边形组装](../s42_sprite_assembler/README.md)
