# PDF OCR 与块翻译

先调用 `get_workspace_context` 读取 `translation.command`、`translation.modelsCommand` 与 `translation.ocr`。环境缺失时先读 [runtime.md](runtime.md) 并取得安装同意。需要 Python 整理材料时使用 `translation.command[0]`，不依赖系统 `python` 别名。如需用 JSON 覆盖流水线设置，在子命令前追加 `--config <配置文件>`。

## 1. OCR 识别与准备

需要规范化 `document.json`、提取插图与坐标回填时，优先走流水线 `ocr` 子命令（自动处理 Windows／WSL 路径转换）：

```text
<translation.command> ocr --input paper.pdf --output translation --title "论文标题"
<translation.command> prepare --document translation/document.json --target zh-CN --output translation/request.json
```

（若直接调 `translation.ocr.command`，追加 `--input` 与 `--save_path`；Windows 上须传 WSL `/mnt/<盘符>/...` 路径。）

`ocr` 保留原始 JSON、Markdown、页面尺寸、阅读顺序、块坐标与插图；`document.json` 是全文块与定位数据，`prepare` 将全文与固定提示词写入 `request.json`。

## 2. 翻译文本块

- **当前助手直接翻译**：读取完整 `document.json` 或 `request.json`，按其中系统提示词输出 `translation/translations.json`，格式为 `{"blocks":[{"id":"...","text":"..."}]}`。每个源块一一对应，`preserve: true` 的块原样复制；定位始终保留在原文数据中。
- **调用已注册模型翻译**：先用 `<modelsCommand> --list` 确认完整 `provider/model-id`，再执行：

```text
<translation.command> translate --document translation/document.json --target zh-CN --model provider/model-id --output translation
```

  - 默认一次提交全部块；仅在上下文或输出容量不足时自动按连续块分批并带相邻上下文。可用 `--instructions <文件>` 与 `--glossary <文件>` 指定要求和术语表。
  - `translate` 固定使用 [blocks.md](../../../prompts/blocks.md)，在输出目录 `run-*` 记录每批请求与原始响应并校验块 ID 完整性；重译时旧 `translations.json` 归档到 `previous-*`。
  - **异常处理**：响应损坏或漏块时读取报错所指文件，由当前助手补全并修复为完整 `translations.json`（禁止用原文填充冒充译文），修复后直接运行 `render`，不重复 OCR。

## 3. 渲染与原版式回填

- **重排阅读版（默认）**：

```text
<translation.command> render --document translation/document.json --translations translation/translations.json --output translation --target zh-CN
```

- **保留 PDF 原版式（附加 `--layout`）**：

```text
<translation.command> render --document translation/document.json --translations translation/translations.json --output translation --target zh-CN --layout
```

  - 额外产出原版式译文 PDF 与原译交替 PDF，不覆盖原 PDF。行内公式依赖项目 TeX 环境。
  - **核验完成标准**：读取 `layout-report.json` 核查缩放、表格与异常，并实际渲染检查页边、双栏、公式、遮盖和溢出；不以命令退出码为 0 代替版面验收。

- **一步全自动（仅限已选定模型调用模式）**：

```text
<translation.command> pdf --input paper.pdf --output translation --target zh-CN --model provider/model-id [--layout]
```
