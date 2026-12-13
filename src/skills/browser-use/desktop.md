# 连接桌面浏览器

## 本机授权

工作台通过后端命令连接同一台电脑上当前运行账号可访问的浏览器。用户可以远程发起任务，浏览器的确认框仍出现在这台电脑的桌面上。若目标网页只在另一台设备上打开，应先说明设备差异。

浏览器授予的是整个实例的调试权限。先确认用户要使用该浏览器，再请求连接。将读取和操作限制在任务页面，不导出登录凭据、复制浏览器配置或对外开放调试端口。

| 浏览器 | 首次使用或连接未启用时，由用户在对应浏览器打开 | Playwright 通道 |
|---|---|---|
| Chrome | `chrome://inspect/#remote-debugging` | `chrome` |
| Edge | `edge://inspect/#remote-debugging` | `msedge` |

在支持的版本里勾选允许远程调试。首次连接前提醒用户留意桌面弹窗，连接请求发出后等待用户在浏览器中允许。用户拒绝时停止。若没有此选项，检查版本和组织策略。若服务账号看不到用户的桌面会话，说明需要在对应用户环境中运行工作台。

## 操作已有标签页

调用 `get_workspace_context` 取得 `projectRoot` 和 `stagingDir`。在临时目录写本次任务的 `.mjs` 脚本，通过命令工具运行。工作区仍是命令的默认目录，额外依赖从工作台项目解析。将同一任务的定位、操作和结果检查放在一次连接中。

以下脚本按完整网址匹配已有标签页，只返回命中页的标题。根据任务把标题读取换成实际操作。参数依次为项目根目录、上表的通道和用户指定的公开网址。含临时授权参数的链接只在内存中匹配，不写入命令行、脚本或输出。

```js
import { createRequire } from 'node:module';
import path from 'node:path';

const [projectRoot, channel, url] = process.argv.slice(2);
const { chromium } = createRequire(path.join(projectRoot, 'package.json'))('playwright-core');
const target = new URL(url);
const browser = await chromium.connectOverCDP(channel, { noDefaults: true, timeout: 60000 });
try {
  const pages = browser.contexts()[0].pages().filter(page => page.url() === target.href);
  if (pages.length !== 1) throw new Error(`目标标签页匹配到 ${pages.length} 个，请核对网址和浏览器`);
  const [page] = pages;
  console.log(await page.title());
} finally {
  await browser.close();
}
```

调用示例（将路径和网址替换为实际值）：

```sh
node "<stagingDir>/task.mjs" "<projectRoot>" chrome "https://example.org/paper"
```

- **目标定位**。只有网站或题名时，先按已知来源域名筛选，再在候选内核对标题和路径。多个候选只向用户列出必要的区别。不要假定第一个标签页就是用户当前正在看的页面。只有用户要求访问新网址时才在已有上下文中新建标签页。
- **展开或筛选**。例如页面有“补充材料”按钮时，使用 `await page.getByRole('button', { name: '补充材料', exact: true }).click()`，再以目标表格、链接或正文出现为准。未知布局先读目标区域的 `ariaSnapshot()`，只输出与任务相关的部分。
- **下载**。在点击前开始等待下载事件。保留浏览器原有的下载设置。若浏览器自行保存文件，核对本次下载结果与实际路径，再将用户需要的文件复制到工作区。不要根据同名旧文件判断下载成功。
- **断开**。这里的 `browser` 由 `connectOverCDP` 连接。`browser.close()` 断开这条连接；保留原有上下文和用户标签页。不要退出用户的浏览器或关闭其默认上下文。

## 无需登录的独立验证

需要单独检查页面时，用同一依赖的 `chromium.launch({ channel: 'chrome' })` 或 `chromium.launch({ channel: 'msedge' })` 启动临时浏览器，再用 `browser.newPage()` 打开待测页面。这里的浏览器由任务创建，结束时调用 `browser.close()` 退出。

[Chrome 授权说明](https://developer.chrome.com/blog/chrome-devtools-mcp-debug-your-browser-session) · [浏览器通道](https://playwright.dev/mcp/configuration/browser-extension) · [Playwright 连接选项](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp)
