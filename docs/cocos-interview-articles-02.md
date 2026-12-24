# Cocos 面试题第二辑 · 10 篇

每个标题链接到原文。自测题根据文章主题另拟，适合先口述再对照阅读。[第一辑](cocos-interview-articles.md)另收录 10 篇。

## 资源与渲染

1. [一张图片如何从硬盘到屏幕？](https://forum.cocos.org/t/topic/157765)（Creator 2.x 社区）
   - 给 Sprite 换一张本地图片，从读取文件到屏幕出现像素，加载、渲染数据生成和绘制各做了什么？
2. [什么是异步加载资源？](https://developer.aliyun.com/article/1398044)
   - 玩家快速切换两次头像，第一次请求最后才返回。怎么保证界面显示最新选择？
3. [材质和 Shader 分别是什么？](https://developer.aliyun.com/article/1398886)
   - 两个精灵使用同一个着色器，为什么还能显示不同颜色？颜色参数由谁提供、在哪里参与计算？
4. [如何实现置灰 Shader？](https://developer.aliyun.com/article/1398889)
   - 禁用按钮时怎样把图标变灰，同时保留半透明边缘？如果边缘出现黑框，你会检查什么？

## 适配与发布

5. [固定宽度与固定高度的原理](https://developer.aliyun.com/article/1398862)
   - 设计分辨率为 720 × 1280，设备为 1080 × 2400。固定宽度时，可见区域有多少个设计单位高？改为固定高度后左右各少了多少？
6. [如何优化 Creator 包体体积？](https://developer.aliyun.com/article/1346519)
   - 首包超出预算时，如何从构建产物找出大文件？把音频移到远端和压缩音频，对首包和总下载量分别有什么影响？
7. [真实面试题，关于版本管理](https://forum.cocos.org/t/topic/159005)（Creator 3.x 社区）
   - 体验服先上线新玩法，正式服还在跑旧版。玩家切服时，怎样保证客户端资源、功能开关和协议匹配？

## 网络通信与引擎设计

8. [WebSocket 和 Socket.IO 分别是什么？](https://developer.aliyun.com/article/1398050)
   - 后端使用 Socket.IO，客户端能直接用原生 WebSocket 收发业务事件吗？联调前要确认哪些协议细节？
9. [如何在 Creator 中接入 JavaScript 版 Protobuf？](https://developer.aliyun.com/article/1398853)
   - 从定义一条聊天消息到接收端展示文字，协议文件、生成代码、序列化和网络传输各负责哪一步？
10. [腾讯游戏实习生面试体验](https://www.cnblogs.com/neverdie/p/3804211.html)（Cocos2d-x，重点看二面）
    - 从主菜单切换到战斗场景时，Director、Scene、Layer 和 Sprite 各承担什么职责？能从中举出一种设计模式吗？

第 7 篇依据搜索收录的主帖和回复整理，原帖未能直接打开。其余 9 篇已查看正文。文章示例未运行，未注明版本的代码需按项目版本核对。
