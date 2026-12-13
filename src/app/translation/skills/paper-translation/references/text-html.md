# HTML 与文本翻译

使用 `get_workspace_context` 读取 `translation.command` 与 `translation.modelsCommand`（完整程序及参数数组，在 PowerShell 用 `&`、在 Bash 正确引用后直接追加子命令）。

## 提取与转换 HTML

- 优先将论文主体的原始 HTML 片段交给翻译模型，仅去除网页导航、脚本与无关样式，保留表格、数学节点与图片地址，无需重写完整解析器。
- **数学节点防重复**：每个数学公式只取一份语义表达，优先保留 TeX 注释；不要同时拼接 MathML 显示树与注释文本，避免数字和公式重复。
- **表格与图片**：保留表格单元格及跨行、跨列关系（复杂表格在重排网页中保留 HTML 表格）。图片地址以原始页面 URL 为基准用标准 URL 解析（`urljoin`／`new URL`），下载并核验文件实际可读后再引用，不留失效占位符。
- 网页源码字节数不等于待译正文长度；当前助手直接翻译时按章节逐节读取、翻译并写入。

## 使用 `modelsCommand` 批处理翻译文本

选择「调用已注册模型翻译」处理 TeX、HTML 或 Markdown 文本时，将完整要求和正文写入请求 JSON（`{"system":"翻译要求","prompt":"待翻译全文","maxTokens":...}`），执行：

```text
<modelsCommand> --model provider/model-id --input request.json --output response.json
```

读取 `response.json` 的 `text` 保存为译稿。长文按模型上下文与输出容量合理分节，保持术语与引用一致，不截断输入或忽略输出上限。

## 重排 Markdown 与渲染阅读版 HTML

- 重排译稿使用标准 Markdown 分级标题、列表、引用、管道表格、代码块与链接，数学公式使用 `$...$` 和 `$$...$$`。图片放在同目录树并用 `![图注摘要](assets/figure-1.png)` 引用，完整图注另起一段。
- 默认用项目模板生成阅读版 HTML（与 Markdown 同目录以复用相对资源路径；自动跟随工作台明暗主题，独立打开时跟随系统；仅在存在对应原文时提供原文对照）：

```text
<translation.command> render-markdown --input translated.md --output translated.html --title "论文标题" --target zh-CN
```

模板源文件位于 [assets/paper.html](../assets/paper.html)，运行期由 `translation.templates` 提供安装副本。
