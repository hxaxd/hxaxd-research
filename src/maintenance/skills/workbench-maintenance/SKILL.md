---
name: workbench-maintenance
description: 从工作台外安装、升级、配置或排查 hxaxd-research。
---

1. 确认目标环境，定位或拉取仓库，按当前 README 和脚本完成安装或升级。
2. 通过加载代码定位生效的配置。遇到下载或服务连接失败，定位发起请求的进程，再决定在哪配代理。代理地址、要改的参数等需要用户决定时，每次问清一项。
3. 保留已有数据和无关设置，在目标环境验证用户要的结果。

## 运行配置

- 仅在可信局域网中使用 `--hostname 0.0.0.0`，从客户端访问主机的局域网地址。工作台没有内置登录认证，不宜直接暴露到公网。
- 使用 HTTPS 反向代理时，在 `.runtime/config.jsonc` 的 `network.allowedOrigins` 中填写外部来源（协议、主机和端口）。仅当代理覆写转发头且客户端无法绕过代理时，才启用 `network.trustProxy`。
- 浏览器麦克风需要安全上下文，例如 HTTPS 或本机回环地址。
- 在 `.runtime/config.jsonc` 中通过 `dataDir` 指定数据目录；备份时保留整个数据目录。

## 测试验证

- 首次运行翻译测试前，用 `npm run translation:setup` 初始化 Python 环境。`npm test` 运行接口与命令测试；`npm run test:node` 只运行 TypeScript 测试。
- 首次运行浏览器测试前，用 `npx playwright-core install chromium` 安装 Chromium。用 `npm run test:browser` 验证浏览器交互，或用 `npm run test:layout` 仅验证布局。
