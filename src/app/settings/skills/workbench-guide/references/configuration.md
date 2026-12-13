# 配置说明

## 配置文件与示例

任意路径、模型 ID、供应商名称与字典键均为开放输入。模型和语音示例里的占位连接仅作格式参考，按需选取字段，不整份替换已有连接与凭据。`clearKey`、`reset` 是界面保存参数；`hasKey`、`recognized`、`automatic` 是接口响应字段，均不写入配置文件。

| 配置范围 | 实际路径（以 `get_workspace_context` 为准） | 参考示例与真实加载器 |
| --- | --- | --- |
| 应用目录、文件限制、超时、重试、事件、网络代理、OCR、翻译入口 | `configuration.application`（默认 `.runtime/config.jsonc` 或 `APP_CONFIG_FILE`） | `projectRoot/config.default.jsonc`；加载于 `src/app/config.mjs` |
| 文字模型供应商、模型参数、推理映射、请求头与兼容选项 | `configuration.models`（默认 `<dataDir>/pi/models.json`） | [models.example.jsonc](models.example.jsonc)；Pi 原生格式 |
| 语音输入、ChatGPT 转写模型、自定义连接与朗读音色 | `configuration.speech`（默认 `<dataDir>/speech.json`） | [speech.example.jsonc](speech.example.jsonc)；校验于 `src/app/models/server/speech-connections.ts` |
| 全局追加提示词 | `<dataDir>/assistant-prompt.md` | 缺失时回退到 `configuration.templates` 下的 `app/conversations/prompts/assistant-prompt.default.md`；加载于 `src/app/settings/server/assistant-prompt.ts` |
| SDK 授权凭据 | `<piDir>/auth.json` | 由设置界面授权/断开管理，不作为普通配置手工编辑或输出 |

## 读取与目录解析

- 从 `projectRoot` 执行 `configuration.inspectCommand`（即 `node src/app/config.mjs`）可校验并输出解析后的完整路径与生效配置；追加 `--defaults` 输出默认值。命令只读不改配置。
- `config.default.jsonc` 纳入 Git，`npm install` 或 `node src/app/config.mjs --init` 仅在运行配置缺失时复制，不覆盖已有文件。
- 应用配置中的相对路径以 `projectRoot` 为基准，不以当前工作区为基准。`configFile`、`workspaceDir`、`userSkillsDir`、`piDir`、`stagingDir`、`texDir`、`ocrDir`、`translationDir` 均为加载器派生值，不写入配置文件。
- 监听地址与端口由启动命令决定（默认 `npm start -- --hostname 127.0.0.1 --port 8642`）。密钥如需取环境变量，在对应连接的 `apiKey` 中显式填写 `$变量名`。Pi CLI 自身的 `settings.json` 不属于工作台配置入口。
- 应用、模型与语音三份配置均支持 `//` 和 `/* */` 注释，不支持尾随逗号。无原文件时按最小结构新建，不把派生值或整份默认输出写回配置。

## 模板源文件与安装副本

- 技能、主/子助手提示词、翻译提示词和 HTML 模板的源文件在 `projectRoot/src/` 下；`node src/app/install.mjs`（以及 `npm install`）按相对层次复制到 `configuration.templates`（默认 `.runtime/templates/`）。
- 应用运行期读取安装副本。长期修改默认技能、提示词或模板时，修改 `src/` 源文件后再执行 `node src/app/install.mjs` 更新副本。

## 网络、反向代理与自定义模型命令

- **`network.proxy`**：HTTP/HTTPS 代理 URL，默认 `null`（此时回退到环境变量 `HTTP_PROXY` / `HTTPS_PROXY`，支持小写；均无时直连）。Windows 系统代理和浏览器代理不会自动传给 Node。`network.noProxy` 默认 `localhost,127.0.0.1,::1`，与环境变量 `NO_PROXY` 合并。修改后需重启服务。
- **`network.allowedOrigins`**：默认 `[]`，按协议、主机和端口放行额外写请求来源（默认放行本机回环和局域网同源写请求）。
- **`network.trustProxy`**：默认 `false`。仅当反向代理会覆写 `X-Forwarded-Proto` 与 `X-Forwarded-Host` 且客户端无法绕过代理直连后台时启用；修改后需重启。
- **`translation.modelsCommand`**：默认使用工作台内置命令（`src/app/models/invoke.mjs`）。自定义命令须支持 `--list --model <provider/model>` 输出 `{ "models": [{ "id", "contextWindow", "maxTokens" }], "issues": [] }`，以及 `--model <ID> --input <req.json> --output <res.json>` 读取 `system`/`prompt`/可选 `maxTokens`/`thinkingLevel` 并将结果写入输出文件的 `text` 字段，失败返回非零退出码。

## 离线验证与生效时机

| 配置 | 校验方式 | 生效时机 |
| --- | --- | --- |
| 应用配置（`config.jsonc`） | 在 `projectRoot` 执行 `configuration.inspectCommand`（禁止只用 `JSON.parse`） | 进程启动时读取，需重启服务 |
| 文字模型（`models.json`） | 在 `projectRoot` 用项目安装的 Pi `ModelRuntime.create` 离线检查 `getError()`（见下方代码） | 设置界面保存自动刷新；外部直改文件不刷新当前进程缓存，需在活动任务结束后重启或经界面触发刷新 |
| 语音配置（`speech.json`） | 按 `speech-connections.ts` 格式核验 | 按请求实时读取，无需重启 |
| 全局追加提示词（`assistant-prompt.md`） | 纯文本 Markdown；清空保存会写入空文件覆盖默认模板 | 按请求与会话执行实时读取，无需重启 |

### Pi 模型配置离线检查脚本

在 `projectRoot` 下用临时 `.mjs` 运行（避免在工作区找不到依赖；检查完删除临时脚本）：

```javascript
import path from 'node:path';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';

const modelsPath = '<configuration.models>';
const runtime = await ModelRuntime.create({
  modelsPath,
  authPath: path.join(path.dirname(modelsPath), 'auth.json'),
  allowModelNetwork: false,
  refreshOnCreate: false,
});
const error = runtime.getError();
if (error) {
  console.error(error);
  process.exitCode = 1;
} else {
  console.log('模型配置加载通过');
}
```

检查要点：
- Pi 会把路径不存在的 `models.json` 当作“无自定义模型”而不报错，务必确认传入的是实际写入路径。
- `getError()` 非空必须先修正（可先验候选文件再覆盖）；不要刷新当前会话试错，转述错误时脱敏秘密值。
- 离线加载通过不代表网络、额度或远端模型可用；仅在执行经授权的真实连接测试后，才报告远端可用。

## 浏览器持久偏好

以下偏好由前端保存在浏览器，不属于服务端配置文件。配色预设完整列表见权威源码 `src/app/settings/appearance.ts`（浅色与暗色各 20 套，含经典编辑器与设计风尚）。

| 偏好 | 取值与默认值 | 保存键名 |
| --- | --- | --- |
| 界面语言 | `zh-CN`、`en` | Cookie `research-locale` |
| 打开应用时 | `resume`（继续上次位置，默认）、`choose`（选择工作区） | Cookie `research-startup` |
| 上次工作区 | 工作区路径及当前文件/对话查询参数 | Cookie `research-last-workspace` |
| 发送快捷键 | `auto`（默认）、`enter`、`modifier` | `research-send-shortcut` |
| 阅读字体 | `sans`（默认）、`serif` | `research-reading-font` |
| 界面字体大小 | `12..22` px（步长 1，默认 `14`） | `research-font-size` |
| 界面缩放 | `75..150`%（步长 5，默认 `100`） | `research-ui-scale` |
| 外观模式 | `system`（默认）、`light`、`dark` | `research-theme` |
| 浅/暗色配色预设 | 默认浅色 `github-light`、暗色 `one-dark-pro` | `research-light-palette`、`research-palette` |
| 浅/暗色自定义 CSS | 开关 `true`/`false`（默认关）及 CSS 字符串，两模式独立 | `research-light-custom-active`、`research-custom-active`、`research-light-custom-css`、`research-custom-css` |
| 当前模型与推理强度 | `供应商ID/模型ID`；推理强度映射表（`off`..`max`） | `research-model`、`research-thinking-levels` |
| PDF 阅读方式与配色 | `continuous`（默认）/`page`；`light`/`dark`（未设则跟随主题） | `research-pdf-mode`、`research-pdf-colors` |
| 两侧栏布局 | `{ "materials": { "open", "width" }, "conversation": { "open", "width" } }`；材料栏默认 `248`（`240..320`），对话栏默认 `384`（最小 `300`） | `research-layout` |
| 单工作区阅读与最近文件 | 标签页分屏状态、最近打开文件、PDF 读到的页码 | `research-editor-layout:<id>`、`research-recent-files:<id>`、`research-pdf-page:<url>` |
