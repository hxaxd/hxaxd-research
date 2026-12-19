---
name: paper-translation
description: 翻译论文或科研材料：先确定执行方（当前助手或已注册模型），按 TeX、官方 HTML、PDF OCR 重排或原版式回填路线产出译稿并核验交付。
---

# 论文翻译

## 1. 先确定执行方

翻译前先确认用户是否已选定执行方；未选定时调用 `ask_user`（问题为“由谁完成翻译？”，选项为“当前助手直接翻译”和“调用已注册模型翻译”），等待返回后继续。仅指定模型名或限定调试模型不等于选定 API 路线；用户取消时不代选。

- **当前助手直接翻译**：在当前会话完成全文阅读、翻译与写入，不调用额外翻译 API。长文按章节分次读写并覆盖正文、图注、表格、脚注与附录，保持前后术语一致，不以摘要充数。
- **调用已注册模型翻译**：通过 `get_workspace_context` 的 `translation.modelsCommand` 调用已登记模型。模型未指定且未授权代选时，先运行 `<modelsCommand> --list` 获取完整 `provider/model-id` 列表，再用 `ask_user` 让用户选择。

## 2. 按优先级选择翻译底稿

用户明确指定的来源、方法或输出形式优先；未指定时按下列顺序逐层查找，拿到一层完整可用底稿即采用，其他来源仅作核对，不混拼不同版本独有的内容：

| 优先级 | 来源与路线 | 按需读取手册 |
| --- | --- | --- |
| 1 | 已有或可在线获取的同版本官方 **TeX 工程**（在副本中保留公式、引用与结构翻译并编译为 PDF） | 读取 `document-workbench` 技能（及其 `references/tex.md`） |
| 2 | 同一论文的**官方 HTML** 或纯文本／Markdown（保留公式、图片与表格，重排为 Markdown 与阅读版 HTML） | [HTML 与文本翻译](references/text-html.md) |
| 3 | 仅有 **PDF**（PaddleOCR 解析后重排为 HTML／Markdown，或按要求执行固定块翻译与原版式 PDF 回填） | [PDF OCR 与块翻译](references/pdf-ocr.md) |

- 检索优先使用当前模型的原生网页搜索，下载使用命令工具；不支持原生搜索时通过命令查询公开接口或网页。
- 直接写入并预览 Markdown／HTML 或调用 `modelsCommand` 不需要安装 Python 翻译或 OCR 环境；只有确实需要对应运行环境且 `configured` 为 `false` 时，读取 [翻译运行时](references/runtime.md)，先说明安装内容与联网下载并经 `ask_user` 同意后再安装。

## 3. 落盘约定与完成标准

确定术语、分批衔接、核对原意和版面时，参阅[译稿组织与校对](../../../../skills/research/paper-translation/REFERENCE.md)。

- **不破坏原件**：原文所在文件夹带有 `research.json` 论文标记时，译稿和中间产物统一保存在该文件夹内，保留原 PDF／原 TeX 工程，不修改 `research.json` 中的 `main`。
- **交付与报告**：完成后给出实际产物的工作区相对链接，并说明采用的来源、执行方式（当前助手直接翻译时写明“由当前助手完成，未调用额外翻译 API”）、成果路径与实际核验范围。仅在用户明确要求阅读区打开时调用 `open_document`（HTML 使用 `mode: "preview"`，PDF 可指定页码）。
