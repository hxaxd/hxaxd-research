# 办公文档与 PDF

按文件格式选读手册。处理已有文件时先检查原件，提取文字、表格或结构可直接按相应手册操作。新建文件时优先使用用户提供的模板，没有指定模板时可参考下表。

| 文件 | 格式手册 | 新建模板 |
|---|---|---|
| PDF（`.pdf`） | [固定版面、转换与检查](references/pdf.md) | [打印用 HTML／CSS 或 LaTeX](templates/pdf-template.md) |
| Word（`.docx`） | [正文、样式与文档结构](references/word.md) | [标题、正文与表格](templates/word-template.md) |
| Excel（`.xlsx`） | [工作表、单元格与公式](references/excel.md) | [工作簿与公式](templates/excel-template.md) |
| PowerPoint（`.pptx`） | [幻灯片、母版与备注](references/powerpoint.md) | [版式与演讲备注](templates/powerpoint-template.md) |

## 1. 确定交付要求

从用户材料确认用途、读者、交付格式、篇幅、页面尺寸、版式约束与数据来源。需要继续编辑时保留源文件，要求固定版式或打印时输出 PDF。

## 2. 组织内容

保留能复现成稿的原稿、大纲、Markdown、JSON、CSV 或数据表。文稿按标题、章节、正文与元数据组织，表格记录列类型、单位、公式和行列关系，幻灯片按逐页主张、图表与讲稿组织。区分原始数据、计算结果和排版。

## 3. 应用模板

按上表读取相应模板，替换示例内容和 `[fill: ...]` 占位符。修改原件时保留与请求无关的内容，注意跨页表格、交叉引用、工作表间引用和演示母版。

## 4. 生成、转换与修复

- PDF 可从打印样式的 HTML 或 LaTeX 生成。编译 TeX 工程时见 [TeX 编译与环境](../references/tex.md)。
- Word、Excel 和 PowerPoint 可分别用 `python-docx`、`openpyxl` 和 `python-pptx`。直接处理压缩包及 XML 时，按对应格式手册核对内部部件和引用关系。修复损坏文件先定位出错部件。
- 按需从 `get_workspace_context` 取得 `envDir`，将额外依赖放在其中的独立环境。工作区内保存原件与产物。

## 5. 校验

用 Python 3.8 或更高版本运行[校验脚本](scripts/validate-documents.py)。下例以本手册所在目录为基准，从工作区执行时把脚本路径换成安装副本的绝对路径，文件参数换成实际产物。可一次检查多份文件。

```sh
python scripts/validate-documents.py --render-check --json report.pdf brief.docx data.xlsx deck.pptx
```

- **结构**。仅用标准库即可检查 PDF 文件头、末尾标记和页面对象，以及 Office 压缩包中的必要部件和 XML。旧版 `.doc`、`.xls`、`.ppt` 仅识别二进制容器。
- **渲染**。PDF 使用 pdftoppm、MuPDF 或 Ghostscript，Office 使用 LibreOffice 转成 PDF。逐个查看 `files[].status` 和 `files[].render.status`。缺少渲染器会返回 `unavailable`，不支持的文件会跳过。退出码 0 仍可能有未检查项，1 表示结构或渲染失败，2 表示参数或文件读写错误。
- **成稿**。按[交付检查表](references/output-quality.md)核对数字、公式、引用、页数、图表和可访问性。查看实际渲染结果，检查字体、裁切、遮挡、溢出和空白页。脚本能渲染首页不代表整份文件排版正确。

单独检查结构时省略 `--render-check`，查看可读的报告时省略 `--json`。可用[四种样例](fixtures/)验证脚本环境。

```sh
python scripts/validate-documents.py --json fixtures/sample.pdf fixtures/sample.docx fixtures/sample.xlsx fixtures/sample.pptx
```

## 6. 交付

确认产物与材料和要求相符，修复检查发现的问题并复验。提供工作区文件链接，按需说明来源、采用的模板及版本、检查结果和仍未验证的部分，例如字体替换、图片降采样或缺少渲染器。
