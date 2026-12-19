# 第 01 课｜为什么 Cocos Creator 开发者必须理解 C++

> Creator 3.8.7 · Web 主线，Native 静态对照 · Stage01 ｜ [LevelUp L001 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L001-为什么CocosCreator开发者必须理解C++.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s01_frame_boundary/README.md)

**本课目标：** 一份 TypeScript 写的存档功能，在浏览器能用，在手机原生包却保存失败。沿着这一次调用找出开发者需要读懂哪一层 C++、应该在哪里停下，以及还缺哪份运行证据。

## 为什么写脚本还要学 C++

先把“存档”拆开。把分数加到游戏状态里、把状态转成字符串、把字符串交给存储接口、下一次启动能读回来，分别是四件事。前两步可以完全在脚本里完成。后两步开始依赖运行环境，类型检查通过不能替你验证对应设备上的目录和权限。

日常开发不需要把业务重写成 C++，但要知道何时该继续跟脚本，何时要看原生参数、对象寿命和平台实现。目录查询返回空字符串，与目录有效但写操作失败，应该在不同的代码处设断点。

## 同一份脚本，两个运行环境

| 观察点 | 浏览器 Web | 原生 Native |
| --- | --- | --- |
| 谁运行编译后的脚本 | 浏览器的 JavaScript 引擎 | 宿主集成的 JavaScript 引擎 |
| 引擎接下来调用谁 | 脚本实现或浏览器提供的接口，如存储和 WebGL | 可以留在脚本层；需要原生能力时，经绑定连接 C++ 与平台服务 |
| 存档失败先确认什么 | 页面来源、实际使用的存储接口以及能否读回 | 当前包有无入口、目标路径、文件操作结果和原生错误信息 |

浏览器内部可能用 C++ 实现存储或图形接口，这与项目调用 Creator 的 JSB 是两回事。也不能因为这是原生包，就认定 `node.x = 100` 必然对应一次跨语言调用。

## JSB 在中间做什么

JavaScript Binding 要把脚本可见的名字接到原生实现，转换参数和返回值。涉及对象时，还要维护脚本包装对象与原生实例的联系。涉及异步回调时，再问结果如何回到脚本、原来的页面是否还有效。同步查询路径不等于异步保存，别把两者的返回时机混起来。

## 工程案例：Web 正常，Native 保存失败

把原讲的全局 `jsb.fileUtils` 问题移到 3.8.7，先找[模块导出](../../engine/3.8.7engine/exports/base.ts#L59)和 [sys 的宿主信息](../../engine/3.8.7engine/cocos/core/platform/sys.ts#L114)。下面只判断入口和路径，不执行磁盘写入。

```ts
import { native, sys } from 'cc';

if (sys.isBrowser) {
    console.log('Web：核对存储和读回结果');
} else if (sys.isNative && typeof native.fileUtils?.getWritablePath === 'function') {
    const dir = native.fileUtils.getWritablePath();
    console.log('原生目录是否为空', !dir);
} else {
    console.log('当前运行环境没有这个文件入口');
}
```

Web 若用 `sys.localStorage`，在[初始化](../../engine/3.8.7engine/cocos/core/platform/sys.ts#L314)里能看到探测和失败后的警告替代。它和原生路径查询不是同一种存储。迁移时不要为了消除报错，给 Web 随意挂一个名叫 `jsb` 的空对象。

### 顺着 getWritablePath 读到 Android

1. [类型声明](../../engine/3.8.7engine/cocos/native-binding/index.ts#L1176)只说结果是字符串。找[实际导出](../../engine/3.8.7engine/cocos/native-binding/impl.ts#L149)，`native.fileUtils` 来自 `globalJsb.fileUtils`。再看[原生内置脚本](../../engine/3.8.7engine/platforms/native/builtin/index.js#L146)，它在 `jsb.FileUtils` 存在时取单例。能写出这个类型，不保证每个环境都注入了实例。
2. [C++ 的 FileUtils](../../engine/3.8.7engine/native/cocos/platform/FileUtils.h#L356) 把目录查询交给平台。读 [Android 实现](../../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L220)：已有 `_writablePath` 就先返回；否则通过 JNI 问 Java，非空结果补上 `/`，空结果仍为空。
3. 不要只看函数旁的缓存目录注释。跟 [JCLS_HELPER](../../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L45) 到 [CocosHelper.getWritablePath](../../engine/3.8.7engine/native/cocos/platform/android/java/src/com/cocos/lib/CocosHelper.java#L228)，本快照该分支调用 `getFilesDir()`。这是所选平台的静态证据，不代表所有设备，也不等于已完成文件写入。

## 实验：有文件接口，就一定会走到 Java 吗？

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
Web: 浏览器存储 / Java 0
无实例: 缺少绑定 / Java 0
空路径: 目录为空 / Java 1
有路径: 模拟写入失败 / Java 1
已指定目录: 模拟写入成功 / Java 0
```

实验对比了两种都没查 Java 的原生情形：没有文件实例与已有指定目录。后者甚至可以完成模拟写入。只统计 JNI 次数，不知道传入数据和结果，不能判断存档成功。

模型只模拟分支，不读写磁盘。实际复验时，在相同业务入口记录完整版本、平台、构建模式和输入，找到 Web、Native 第一次走不同代码的地方。把文件操作的错误码和读回值与界面回调分开记录，别在日志里输出存档内容。

## 误区、面试与练习

1. **概念：** 为什么不能把每个 Creator API 都算作一次 JSB？
2. **应用：** 一次存档包括生成数据、取目录、写入和刷新页面。哪一步开始需要原生平台证据？
3. **排错：** 原生包能读回新数据，页面却显示旧值。下一处该查哪里？若大量节点写入时变慢，又能不能直接归因于 JSB？

**参考答案：** ① 脚本可以自己完成计算，浏览器也有自己的接口；只有实际经过绑定的路径才有跨语言调用。② 当所选实现要求原生文件服务时，就要核对宿主实例与目录；拿到路径之后仍要验证权限、实际写入和读回。③ 用请求和页面实例标识检查回调时机、线程交接与对象寿命。性能问题另录一条调用栈，先分开脚本循环、变换更新与渲染提交，再验证有没有参数转换和跨边界开销。

## 本课小结

读 C++ 的价值是能沿着一次真实调用继续追问，而不是给所有故障找同一个原因。下一课从 `this.node.x = 100` 入手，辨认哪一步只改了脚本可见的数据，哪一步才与画面有关。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [下一课：02 位置赋值](../s02_position_write/README.md)
