---
description: 论文检索与原文获取，版本核对、引文追踪和公开评审，科研数据库查询、数据集与评测基准的选择。
---

# 论文与科研数据检索

检索论文时，按[文献调研](../REFERENCE.md#文献调研)构造检索式、筛选和解读结果。为实验寻找材料时，见[选择数据集与评测基准](#选择数据集与评测基准)。

## 选择来源与取回题录

按 [K-Dense 论文查询手册](paper-lookup/REFERENCE.md)选择来源，把同一检索意图写成各库支持的检索式。

- 批量取回题录时，用 Python 3.11 或更高版本运行[分页脚本](paper-lookup/scripts/paginate.py)。`--list-apis` 列出支持自动分页的来源，`--dry-run` 预览请求。用 `--max-records` 限定取回数，`-o` 保存 JSON。保存的请求中隐去凭据和联系信息。
- OpenAlex 优先用工作台的 [openalex.py](scripts/openalex.py)，支持匿名查询、语义检索和游标翻页。字段见 [OpenAlex 接口说明](paper-lookup/references/openalex.md)。
- 合并记录时优先匹配 DOI 或 arXiv 编号，再对照标题、作者和时间。保留各条记录的来源，关联同一工作的预印本、会议版和期刊版。查优先权、勘误、撤稿、数据或代码时，按对应版本区分。
- 要求完整检索时，按来源比较命中总数、实际取回数和去重结果。对限流、失败或被截断的来源单独补查，必要时按年份拆分查询。保留检索式、日期、筛选条件和排序。

遇到登录、人机验证或动态加载时，用[浏览器](../../../browser-use/SKILL.md)查看来源原页。验证页表示查询未完成，不能计为零命中。

## 计算机科学文献和公开评审

[paper_search.py](paper_search.py) 复用上述分页脚本，支持以下查询。用 `--max-records` 限定本次取回数，`-o` 保存 JSON。`reconciliation` 给出检索覆盖情况，`provenance` 记录来源。

| 查询对象 | 查询方式 |
|---|---|
| 论文作者、发表年份、刊会和数字对象标识符 | `dblp --query <检索式>` 查 [DBLP](https://dblp.org/faq/How+to+use+the+dblp+search+API.html) |
| 投稿记录与讨论页 | `openreview --query <检索词>` 查 OpenReview 的论文记录。可用 `--venue <venueid>` 限定来源。创建时间不代表发表年份 |
| 指定论文的公开评审、作者回复与决定 | `openreview --forum <讨论页链接或编号>` 读取[公开讨论](https://docs.openreview.net/how-to-guides/data-retrieval-and-modification/how-to-get-all-notes-for-submissions-reviews-rebuttals-etc) |

按邀请类型、公开署名和回复关系区分正式评审、公开评论、作者答复、综合意见与最终决定。脚本使用公开的第二版接口，旧会议可能需要从原页面读取。

## 追踪引文和整理题录

追溯主张的来源时，沿参考文献找到提出该主张的原作。追踪后续验证、修正和反例时，查引用这篇原作的工作。判定具体想法是否已有前作，见[构思与查新](../REFERENCE.md#查新与比较)。

从 DOI、arXiv 编号等标识符取回题录，优先用对应出版页或数据库导出的 BibTeX。合并多来源记录时见[引文与题录](../../formal-research/writing/REFERENCE.md#引文与题录)。检查目标刊会的参考文献数量、分布和体例时读[论文形态审查](../../formal-research/paper-review/form.md)。

## 工作台题录与引文脚本

以下任务选用本地脚本，路径相对本手册。用 Python 3.11 或更高版本执行，`--help` 可查参数。

| 任务 | 用法 |
|---|---|
| OpenAlex 分页查询 | [openalex.py](scripts/openalex.py) 用 `--query` 传检索参数。`--dry-run` 检查脱敏请求。匿名和语义检索使用页码，普通检索设置 `OPENALEX_API_KEY` 后使用游标。按 `reconciliation` 核对总数、取回数与停止原因，再核对不同记录的标识符 |
| 批量提取标识符 | [paper_ids.py](scripts/paper_ids.py) 读取检索数组或含 `records`、`results`、`entries` 的 JSON，用 `-o` 保存逐行标识符，交给 [extract_metadata.py](scripts/extract_metadata.py) 的 `--input`。通过标识符取回题录需要 `requests`，核对实际提取数量与版本 |
| 文献库去重 | [deduplicate_bibtex.py](scripts/deduplicate_bibtex.py) 只合并引用键、类型和字段都相同的条目。保留同键冲突和同一文献的不同引用键。用 `-o` 另存，核对正文再决定是否改键 |
| 稿件引用核对 | [validate_citations.py](scripts/validate_citations.py) 接收 BibTeX 文件。`--manuscript` 指定 LaTeX 主稿或 Markdown 稿件，按正文实际引用且在库中找到的不同键统计，区分缺失和未使用条目。`--report` 保存明细，`--check-dois` 联网核对注册记录与题录字段 |

源码扫描可能遗漏自定义宏和条件编译，最终以编译稿为准。`--min-count` 和 `--max-count` 用于明文限制，`--venue` 仅给出粗略估计。按[论文形态审查](../../formal-research/paper-review/form.md)核实目标刊会要求和同类论文的实际分布。区分标识符可解析、题录相符和原文支持论断。

## 获取原文

先查项目材料和已有文献库，再从出版方、论文库、作者主页和官方代码仓库查找正文、源码与补充材料。区分全文、摘要和局部摘录。查改版、勘误或补充材料时以发布页的版本和时间为准。下载和标记论文见[工作台论文获取](../../../../app/conversations/skills/paper-discovery/SKILL.md)。翻译与校对见[论文翻译](../../../../app/translation/skills/paper-translation/SKILL.md)。

## 选择数据集与评测基准

**从要观察的差异出发。** 研究的困难在什么条件下出现？如果判断成立，哪些对象的表现会变，变化会在哪里显现？选实验材料时先看手头的真实记录能否回答这些问题。缺少关键条件、必要的对照或可比较的结果时，扩大检索范围。

**沿研究问题找来源。** 选数据集或评测基准时，把熟悉的选择和同一细分领域优秀论文实际采用的方案放在一起比较。沿有竞争力的基线追到原始评测，再找用不同术语研究同一现象的工作。需要原始观测时，沿数据出处查专业数据库，核对记录范围和字段含义。需要可比结果时，查公开评测、数据集原始论文和官方实现。

**核对样本与评测方式。** 看数据如何采集和标注，抽查真实样本，了解已有方法在哪些情形下成功或失败。假定要改进的那一步已经做对，评分规则能体现出多大差异？若关键情形罕见、标注含糊、分数接近上限，或评测允许绕过这一步，换用更能区分预期结果的材料或测量方式。

探索时可从真实数据中挑出最能区分解释的对照。要与前作比较，沿用可比的版本、划分与计分方式。若通行基准漏掉了关键现象，保留它能回答的比较，另找或采集能暴露该现象的材料。
