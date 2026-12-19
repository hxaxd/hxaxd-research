---
description: 论文检索与原文获取，题录、发表记录与版本核对，引文追踪，全文与补充材料查找，OpenReview 公开评审与录用决定，Zotero 文献库、批量文档提取、原文位置查找，以及科研数据库、计算与分析工具查询。
---

# 论文与科研工具检索

检索论文时，按[文献调研](../literature-survey/REFERENCE.md)构造检索式、筛选和解读结果。下面按所需材料选择来源与工具。

## 选择来源与取回题录

按 [K-Dense 论文查询手册](paper-lookup/REFERENCE.md)选择来源。手册列出 18 个接口的查询条件、可取字段和访问要求。跨库检索时，把同一检索意图分别写成各库支持的检索式。

- 批量取回题录时，用 Python 3.11 或更高版本运行[分页脚本](paper-lookup/scripts/paginate.py)。`--list-apis` 列出支持自动分页的 5 个来源和参数格式。其余来源按手册直接查询。用 `--api` 选来源，`--query` 传查询参数，`--dry-run` 预览请求，`--max-records` 限定取回数，`-o` 保存 JSON。
- OpenAlex 分页优先用工作台的 [openalex.py](scripts/openalex.py)，支持匿名查询、语义检索和游标翻页。字段见 [OpenAlex 接口说明](paper-lookup/references/openalex.md)。
- 合并记录时优先匹配 DOI 或 arXiv 编号，再对照标题、作者和时间。保留各条记录的来源，关联同一工作的预印本、会议版和期刊版。查优先权、勘误、撤稿、数据或代码时，按对应版本区分。
- 要求完整检索时，按来源比较命中总数、实际取回数和去重结果。对限流、失败或被截断的来源单独补查，必要时按年份拆分查询。保留检索式、日期、筛选条件和排序，保存的请求中隐去凭据和联系信息。

遇到登录、人机验证或动态加载时，按[浏览器操作](../../browser-use/SKILL.md)查看来源原页。验证页表示查询未完成，不能计为零命中。

## 计算机科学文献和公开评审

用同一 Python 环境运行 [paper_search.py](paper_search.py)，只依赖标准库和上述分页脚本。用 `--max-records` 限定本次取回数，`-o` 保存 JSON。`reconciliation` 给出检索覆盖情况，`provenance` 记录来源。

| 查询对象 | 查询方式 |
|---|---|
| 论文作者、发表年份、刊会和数字对象标识符 | `dblp --query <检索式>` 查 [DBLP](https://dblp.org/faq/How+to+use+the+dblp+search+API.html) |
| 投稿记录与讨论页 | `openreview --query <检索词>` 查 OpenReview 的论文记录。可用 `--venue <venueid>` 限定来源。创建时间不代表发表年份 |
| 指定论文的公开评审、作者回复与决定 | `openreview --forum <讨论页链接或编号>` 读取[公开讨论](https://docs.openreview.net/how-to-guides/data-retrieval-and-modification/how-to-get-all-notes-for-submissions-reviews-rebuttals-etc) |

按邀请类型、公开署名和回复关系区分正式评审、公开评论、作者答复、综合意见与最终决定。脚本使用公开的第二版接口，旧会议可能需要从原页面读取。

## 追踪引文和整理题录

追溯主张的来源时，沿参考文献找到提出该主张的原作。追踪后续验证、修正和反例时，查引用这篇原作的工作。判定具体想法是否已有前作，见[构思与查新](../research-idea/REFERENCE.md#查新与比较)。

从 DOI、arXiv 编号等标识符生成 BibTeX 时，见[引文管理](citation-management/REFERENCE.md)。检查目标刊会的参考文献数量、分布和体例时读[论文形态审查](../paper-review/form.md)。

## 工作台题录与引文脚本

以下任务选用本地脚本，路径相对本手册。用 Python 3.11 或更高版本执行，`--help` 可查参数。

| 任务 | 用法 |
|---|---|
| OpenAlex 分页查询 | [openalex.py](scripts/openalex.py) 用 `--query` 传检索参数。`--dry-run` 检查脱敏请求。匿名和语义检索使用页码，普通检索设置 `OPENALEX_API_KEY` 后使用游标。按 `reconciliation` 核对总数、取回数与停止原因，再核对不同记录的标识符 |
| 批量提取标识符 | [paper_ids.py](scripts/paper_ids.py) 读取检索数组或含 `records`、`results`、`entries` 的 JSON，用 `-o` 保存逐行标识符，交给 [extract_metadata.py](citation-management/scripts/extract_metadata.py) 的 `--input`。核对实际提取数量与版本 |
| 文献库去重 | [deduplicate_bibtex.py](scripts/deduplicate_bibtex.py) 只合并引用键、类型和字段都相同的条目。保留同键冲突和同一文献的不同引用键。用 `-o` 另存，核对正文再决定是否改键 |
| 稿件引用核对 | [validate_citations.py](scripts/validate_citations.py) 接收 BibTeX 文件。`--manuscript` 指定 LaTeX 主稿或 Markdown 稿件，按正文实际引用且在库中找到的不同键统计，区分缺失和未使用条目。`--report` 保存明细，`--check-dois` 联网核对注册记录与题录字段 |

源码扫描可能遗漏自定义宏和条件编译，最终以编译稿为准。`--min-count` 和 `--max-count` 用于明文限制，`--venue` 仅给出粗略估计。按[论文形态审查](../paper-review/form.md)核实目标刊会要求和同类论文的实际分布。区分标识符可解析、题录相符和原文支持论断。

## 读取已有材料

- **Zotero 文献库。** 按[文献库操作](pyzotero/REFERENCE.md)查条目、分类、标签和附件，或导出题录。跨库合并时按论文标识符和版本匹配。同一篇论文在不同文献库和推荐列表中可以有不同的记录号。
- **批量转成可检索的文本。** 按 [MarkItDown](markitdown/REFERENCE.md) 选择对应格式的依赖。混合文档、演示文稿和表格用[通用批量转换](markitdown/scripts/batch_convert.py)。整批论文 PDF 可用[论文转换脚本](markitdown/scripts/convert_literature.py)转为 Markdown，加 `--create-index` 生成目录。
- **定位原文。** 用 [LiteParse](liteparse/REFERENCE.md) 提取页码、版面文本和坐标。处理整个目录时用[批量解析](liteparse/scripts/batch_parse_dir.py)导出 JSON。文字版 PDF 可传 `--no-ocr` 跳过图像识别。

## 获取原文

下载到工作区、标记论文和接入阅读区时，按[工作台论文获取](../../../app/conversations/skills/paper-discovery/SKILL.md)处理。

先查已有材料，再从出版方、论文库、作者主页和官方代码仓库查找论文与配套材料。保存时沿用项目目录和命名方式，将同一论文的正文、源码、补充材料和笔记放在一起。下载链接有时返回登录页、报错页或摘要页，可按文件格式和正文识别。

批量取原文时，按论文区分拿到的是全文、摘要还是局部摘录。查改版、勘误或补充材料时回到发布页，看当前版本和更新时间。检索服务的抓取日期只能说明它何时读取了页面。

已有 Bash 环境时可用[提取脚本](fetch_paper.sh)，显式把 `CLAUDE_PROJECT_DIR` 指向目标项目，传入 PDF 地址和不含目录的文件名主体。输出在项目的 `papers/` 下，先核对同名文件。

还要翻译时，按[工作台翻译](../../../app/translation/skills/paper-translation/SKILL.md)选择执行方和底稿，保留原文定位。

## 科研工具检索

[通用工具目录](../resources/k-dense/docs/skills.md)列出每个工具能解决的问题。既可以按下面的方向浏览，也可以在科研目录运行 `node skill-search.mjs` 查看全部。追加中文用途、软件名或英文关键词可直接定位手册，多个词用空格分隔。见[搜索脚本](../skill-search.mjs)。命令行找不到 `node` 时，可用 `get_workspace_context` 返回的 `configuration.inspectCommand` 第一项作为可执行文件。

| 想做什么 | 目录 |
|---|---|
| 估算机器配额、加速计算、安排云端或批量作业 | [算力与作业](../resources/k-dense/docs/skills.md#算力与作业) |
| 管理数据版本，处理大表、多维数组或超出内存的数据 | [数据管理与处理](../resources/k-dense/docs/skills.md#数据管理与处理) |
| 找模型、训练与解释模型、做图学习或强化学习 | [模型与训练](../resources/k-dense/docs/skills.md#模型与训练) |
| 做回归、贝叶斯建模、生存分析、时间序列预测或多目标优化 | [统计、时序与优化](../resources/k-dense/docs/skills.md#统计时序与优化) |
| 画数据图、分析网络、推导公式或做离散事件仿真 | [绘图、网络与数值计算](../resources/k-dense/docs/skills.md#绘图网络与数值计算) |

需要专业学科的数据格式、分析方法或专用平台时，查[专业领域索引](domains.md)。确定数据来源和分析方法时，按下表选读。

| 当前需要 | 入口 |
|---|---|
| 确定数据来源，按字段和条件取数 | [专业数据库](database-lookup/REFERENCE.md) |
| 理解数据结构、测量含义、缺失与异常 | [探索性数据分析](../experiments/exploratory-data-analysis/REFERENCE.md) |
| 估计所需样本量或可辨认的差异 | [统计功效](../experiments/statistical-power/REFERENCE.md) |
| 选择分析方法，核实前提、效应大小和不确定性 | [统计分析](../experiments/statistical-analysis/REFERENCE.md) |
| 核实量纲、单位换算和测量误差传播 | [单位与不确定性](../experiments/uncertainty-and-units/REFERENCE.md) |
| 将数据和分析结果绘制成图 | [科学可视化](../research-figures/scientific-visualization/REFERENCE.md) |
