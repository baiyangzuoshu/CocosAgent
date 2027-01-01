# Looters 单机部署与回滚

这是 Linux 待验证的部署模板。模板使用一个 Skynet 进程、一个 SQLite 文件和同机 Nginx。必须在目标主机上单独验收编译、启动、TLS 和联机。没有对公网发包。域名 village.example.invalid 是不可用的占位符。

## 构建和校验

1. 开发机在 Looters 目录运行 `python -B server/deploy/package.py`。打包前需已有 CLI 的 Web 构建。发布脚本按 manifest 逐文件核对大小和 SHA-256，排除离线单文件、开发目录、运营密钥、存档和备份。归档名、文件数、摘要写入 dist/release.json。
2. 将经过授权的归档部署到 Linux 新建的空版本目录。先核对整个压缩包的 SHA-256，再解包。在目录根执行 `sha256sum -c SHA256SUMS`。目录结构保留并列的 Looters 和 skynet。
3. 在新版本目录进入 Looters/server，用非特权构建账号运行 `sh build-linux.sh`。需要 make、gcc、binutils、SQLite 和 OpenSSL 开发头文件、Python 3.10 以上。脚本复用所附的 Skynet 和 Lua 源码，使用 libc，无需 jemalloc。不要覆盖旧实例正在用的二进制和 .so。
4. 从解包后的 Looters/server 运行 `python3 -B deploy/smoke.py`。该脚本仅启动本地临时实例，使用随机回环端口和临时数据库，忽略既有 LOOTERS 环境变量。确认旧会话失效、双账号隔离、首关三星、重启恢复、数据库完整性和三个静态文件一致。需看到 passed 为 true，rules 为 5。脚本会结束自己启动的进程并清理临时库。
5. 如需浏览器预检，可再开独立空库。保持本机回环监听，完成后停止这个临时进程。以下命令从新版本的 Looters/server 运行。

```sh
LOOTERS_PORT=17588 LOOTERS_DB=./data/smoke.sqlite LOOTERS_WEB=../dist/web .build/skynet/skynet config
```

另开终端请求 `curl --fail http://127.0.0.1:17588/health`，核对 engine 为 skynet、version 为 2、rules 为 5，再实际注册、登录和战斗。生产环境的数据库放在发布目录之外。

## 服务和 HTTPS

- 用无登录权限的专用系统用户 looters 运行。版本根目录由部署账号管理，运行用户只读。让 /opt/looters/current 指向验过的新版本。systemd 通过 [looters.service](looters.service) 创建 /var/lib/looters，数据库文件为 world.sqlite。首次部署空库会自动初始化，旧库会执行版本迁移。
- 把 [环境示例](realm.env.example) 安放为 /etc/looters/realm.env，换成实际 HTTPS 源，末尾没有斜杠。在 [反向代理配置](looters.nginx.conf) 中同步替换两处域名和证书路径。配置文件放入 Nginx 的 http 上下文。仅开放 443，禁止将 7588 或 7590 暴露给公网。检查 `nginx -t`、证书链、主机名及到期提醒。
- 把 [游戏服务](looters.service)、[备份服务](looters-backup.service) 和 [定时器](looters-backup.timer) 安放在 /etc/systemd/system。用 `systemd-analyze verify` 核对三个单元，执行 `systemctl daemon-reload` 后启用 looters.service 与 looters-backup.timer。检查服务状态和日志，再启用已验证的反向代理。备份定时器每天 UTC 03:10 起随机延时最多两分钟执行。没有自动删除历史备份，需监控磁盘和备份时间并安排私有异机备份。
- 运营控制台按需运行。用 looters 身份在 Looters/server 下给当前进程提供单独随机的 LOOTERS_ADMIN_KEY，执行 `python3 ops.py --db /var/lib/looters/world.sqlite --operator 个人代号`。口令只允许 32 到 128 个字母、数字、下划线和连字符。通过 SSH 转发访问 127.0.0.1:7590，浏览器中也须使用同一地址端口。避免记录口令或把它放入游戏的环境文件。多人运营前应另配个人权限和外部审计。
- 上线验收至少需要两个不同设备和账号。在 HTTPS 下实测注册、刷新、第二台设备改用同一账号后的旧会话失效、训练、攻防、回放、复仇、互发消息和断线恢复。检查延迟分位数、SQLite 写入等待、磁盘空间、登录队列及备份恢复。回环压测不能推导目标服务器容量。

## 数据恢复

1. 上线前以运行账号执行 `python3 world.py backup --db /var/lib/looters/world.sqlite`。脚本通过 SQLite 一致性备份接口导出到同目录下的 backups，并做完整性检查。不要直接拷贝运行中的主库，WAL 可能仍有已提交事务。
2. 需要回退时暂停入口并停止游戏和管理服务，保留原数据库及 WAL、SHM 文件。对选中的备份执行 `python3 world.py status --db 备份绝对路径`。将备份复制到从未用过的数据库文件名，在独立端口验证登录、村庄和已领补偿。不要直接在备份文件上运行服务。
3. 版本指针和数据库架构必须匹配。切回旧版本时使用迁移前的备份副本。通过 /etc/looters/realm.env 的 LOOTERS_DB 同步指定新的数据库绝对路径，并同步修改备份单元中的 --db 和运营启动参数。恢复会丢失备份时间之后的更改，应先核实范围。确认只有一个写入游戏实例。重启后检查健康、登录、读档和备份，再开放入口。
