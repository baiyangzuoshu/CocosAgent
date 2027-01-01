# 2.4.15 Web 开发与运行

在 cocos.json 核对 viewport、engine 与运行时。src/main.tsx 或 src/main.ts 是入口。TSX 中的 Piece 声明节点及其 parts 组件。资源路径与启动逻辑由项目目录决定，先看 public/catalog.json 或 assets.config.ts。

用 cocos scene tree 查声明位置，cocos scene validate 检查编译与静态引用。开发预览通过 cocos dev --port 0 返回回环地址。cocos runtime inspect --id 只适用于可在开发桥中定位的实例。迁移工程中的动态弹窗可在 Playwright 里根据 cc.find 和实际可见性判断。关闭缓存面板时检查透明度及位置。

发布包入口位于 dist/web。Canvas、WebGL 与离线单文件各自有加载边界，性能与渲染证据分开记录。
