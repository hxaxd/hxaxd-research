---
name: workbench-maintenance
description: 在目标电脑上安装、启动、升级、排障或卸载 hxaxd-research，配置 Linux 用户服务，构建 Windows 安装包。
---

# 工作台安装与维护

先确认运行账号、现有安装目录、启动方式和端口。已有实例优先沿用它的目录和进程管理器。检查 `APP_CONFIG_FILE` 和 `node src/app/config.mjs` 输出的有效路径，避免在另一份空数据目录上启动。已有用户资料时，升级前确认数据和配置已备份。不要输出密钥。

## 安装

Windows x64 桌面用户通常使用[发布页](https://github.com/hxaxd/hxaxd-research/releases/latest)的安装包。下载同一版本的 `SHA256SUMS.txt`，用 `Get-FileHash` 核对安装包。在线版下载并验证同一标签的离线包。以用户身份运行安装向导。默认目录是 `%LOCALAPPDATA%\hxaxd-research`，托盘菜单可打开工作台、切换登录启动和退出。更新前先从托盘退出。

Linux 和需要维护源码的环境按以下步骤操作。

1. 在目标用户环境检查 Git、Node.js 24+ 和 npm。缺少运行环境时，优先使用该用户已有的版本管理器或系统发行包。安装到持久路径。检查 `127.0.0.1:8642` 的占用者，已有管理器时通过原入口操作。
2. 定位现有仓库。新安装可执行 `git clone https://github.com/hxaxd/hxaxd-research.git`。Linux 默认使用 `~/.local/share/hxaxd-research`。在仓库根目录运行 `npm run setup`，完成依赖安装、模板初始化和生产构建。
3. 根据部署方式启动。Linux 桌面使用下方用户服务。Remote Everything 已托管的实例继续使用它的启动、停止和状态入口。其他环境从仓库根目录执行 `npm start`，需要持续运行时交给用户现有的进程管理器。
4. 按下方步骤检查，交付实际访问地址、启停方法、配置和数据位置。由用户在「设置 → 模型」登录 ChatGPT 或添加模型连接。

## Linux 用户服务

在运行工作台的用户会话内执行。用 [服务模板](hxaxd-research.service) 生成 `~/.config/systemd/user/hxaxd-research.service`，把 `@PROJECT@` 换成仓库绝对路径，`@NODE_BIN@` 换成包含 node 和 npm 的持久目录。模板里的引号和 `%h` 按 systemd 语法保留。服务需要的代理、配置文件路径和自定义工具路径应在用户服务环境中明确设置。

```sh
systemd-analyze --user verify ~/.config/systemd/user/hxaxd-research.service
systemctl --user daemon-reload
systemctl --user enable --now hxaxd-research.service
systemctl --user status hxaxd-research.service
```

查看日志用 `journalctl --user -u hxaxd-research.service -n 80`。需要手动启停时使用 `systemctl --user start` 或 `stop`，取消登录自启用 `systemctl --user disable hxaxd-research.service`。没有用户服务管理器的容器或精简系统使用当前环境的进程管理器。需要退出登录后持续运行时，再和用户确认账号驻留策略。

## 检查与配置

- 从目标机器请求首页、`/api/workspaces` 和 `/api/settings/skills`，检查响应、内置技能和用户已有工作区。通过服务管理器重启后再次检查。保留现有材料和对话，不用真实模型消耗额度来探测服务状态。
- 默认地址为 `http://127.0.0.1:8642`。工作台以运行账号权限操作文件和执行命令，没有内置登录认证。远程访问优先使用 Remote Everything。受信反向代理的外部来源填入 `network.allowedOrigins`，仅在代理覆写转发头且无法绕过时启用 `network.trustProxy`。麦克风需要安全上下文。
- 运行配置默认是 `.runtime/config.jsonc`。工作区、对话、模型连接和个人技能在 `dataDir`，默认 `.runtime/data`。备份或搬迁时保留整份数据和运行配置。修改路径参数不会移动文件。
- 环境按需求准备。翻译需要 uv，执行 `npm run translation:setup`。TeX 用 `npm run tex:setup`。扫描件识别用 `npm run ocr:setup -- --device cpu`，先确认 Linux x64 或 Windows 上的 WSL 环境。安装包内可通过随附的 `node.exe` 运行对应的 `src/app/{translation,latex,ocr}/setup.mjs`。

## 更新与卸载

- 检查活跃对话和排队消息，等任务结束或和用户确认中断。源码更新先停止原服务，检查 Git 工作区，使用 `git pull --ff-only`，再执行 `npm run setup`，启动并复查。只更新本地模板时运行 `node src/app/install.mjs`。
- Windows 安装包通过系统的「已安装的应用」卸载。Linux 用户服务用 `systemctl --user disable --now hxaxd-research.service`，删除本次创建的服务文件并执行 `systemctl --user daemon-reload`。源码默认与运行数据同目录，清理程序前逐项核对保存路径。保留用户资料，只有明确要求删除数据时才另行处理。

## 开发与发布

- 首次运行完整检查或打包前，用 `npm run translation:setup` 准备翻译测试环境，用 `npx playwright-core install chromium` 安装测试浏览器。
- `npm run check` 检查类型、代码和依赖，再构建生产版本，运行接口、命令行、翻译和浏览器测试。检查会重建 `.next/`，工作台运行期间请用独立副本。开发时可单跑 `npm run test:node`、`npm test`（含翻译）或 `npm run test:browser`（含布局）。
- 在 Windows x64 上使用官方 Node.js 24+、Git、系统自带的 .NET Framework 编译器和 Inno Setup 7。确认版本号、Git 跟踪的文件和工作区内容，运行 `npm run package:windows`。打包脚本在独立目录中自动运行 `npm run check`，通过后把受测版本打包到 `dist/`。
- 发布标签为 `v` 加 `package.json` 的版本号。在线版内含此标签对应的下载地址和离线包摘要。每次发布都使用新标签，从同一次构建上传两个安装包和 `SHA256SUMS.txt`，核对下载内容和校验值。
