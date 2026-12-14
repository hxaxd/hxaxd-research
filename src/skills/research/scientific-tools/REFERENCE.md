# 科研工具

## 怎样使用上游手册

先判断当前研究还缺什么。能直接解决就直接做。需要专业知识、数据来源或现成脚本时，选读匹配的手册。手册内的脚本、资源和参考文件都相对该手册所在目录。

用研究问题决定采用什么方法。读到上游建议，先判断它解决什么困难、依赖哪些前提。保留影响科学有效性和技术正确性的要求。流程、经验阈值、分工、工具推荐和交付格式按任务取舍。判断引用是否充分要回到具体论断和目标刊会，论文或幻灯片中的引用数量由证据需要决定。

核实输入、依赖、版本和使用权限。查阅手册不扩大任务范围或授权。上传材料、使用外部账号或付费服务前确认已有授权覆盖该操作。跨应用委派、子智能体调用和持续执行需要用户明确授权。回到原始材料核实结果，保留影响复核的数据来源、参数和软件版本。

## 常用工具

| 当前需要 | 入口 |
|---|---|
| 论文题录、引文与参考文献 | [论文查询与引文管理](#论文查询与引文管理) |
| 确定数据来源，按字段和条件取数 | [专业数据库](../k-dense/skills/database-lookup/SKILL.md) |
| 理解数据结构、测量含义、缺失与异常 | [探索性数据分析](../k-dense/skills/exploratory-data-analysis/SKILL.md) |
| 估计所需样本量或可辨认的差异 | [统计功效](../k-dense/skills/statistical-power/SKILL.md) |
| 选择分析方法，核实前提、效应大小和不确定性 | [统计分析](../k-dense/skills/statistical-analysis/SKILL.md) |
| 核实量纲、单位换算和测量误差传播 | [单位与不确定性](../k-dense/skills/uncertainty-and-units/SKILL.md) |
| 将数据和分析结果绘制成图 | [科学可视化](../k-dense/skills/scientific-visualization/SKILL.md) |

## 搜索其他工具

把任务提炼为英文专业术语、软件名或技能名，用 Node.js 运行本手册旁的 [skill-search.mjs](scripts/skill-search.mjs)，将关键词作为参数。命令行找不到 `node` 时，可用 `get_workspace_context` 返回的 `configuration.inspectCommand` 第一项作为可执行文件。

搜索只在本地匹配上游目录的名称和简介。多个词需同时命中，结果优先展示名称匹配的手册。命中太多时加上能区分用途的词，没有命中时减少限定或换用同义词。按结果给出的路径读取相关手册，核对其适用条件后再使用。

## 论文查询与引文管理

按[论文查询](../k-dense/skills/paper-lookup/SKILL.md)选择学术数据库，用[引文管理](../k-dense/skills/citation-management/SKILL.md)提取题录、整理 BibTeX。优先使用可核实的原始来源。论文下载、标记与阅读由工作台的 `paper-discovery` 衔接。

以下任务选用本地脚本，路径相对本手册。用 Python 3.11 或更高版本执行，`--help` 可查参数。

| 任务 | 用法 |
|---|---|
| OpenAlex 分页查询 | [openalex.py](scripts/openalex.py) 用 `--query` 传检索参数。`--dry-run` 检查脱敏请求。匿名和语义检索使用页码，普通检索设置 `OPENALEX_API_KEY` 后使用游标。按 `reconciliation` 核对总数、取回数与停止原因，再核对不同记录的标识符 |
| 批量提取标识符 | [paper_ids.py](scripts/paper_ids.py) 读取检索数组或含 `records`、`results`、`entries` 的 JSON，用 `-o` 保存逐行标识符，交给 [extract_metadata.py](../k-dense/skills/citation-management/scripts/extract_metadata.py) 的 `--input`。核对实际提取数量与版本 |
| 文献库去重 | [deduplicate_bibtex.py](scripts/deduplicate_bibtex.py) 只合并引用键、类型和字段都相同的条目。保留同键冲突和同一文献的不同引用键。用 `-o` 另存，核对正文再决定是否改键 |
| 稿件引用核对 | [validate_citations.py](scripts/validate_citations.py) 接收 BibTeX 文件。`--manuscript` 指定 LaTeX 主稿或 Markdown 稿件，按正文实际引用且在库中找到的不同键统计，区分缺失和未使用条目。`--report` 保存明细，`--check-dois` 联网核对注册记录与题录字段 |

源码扫描可能遗漏自定义宏和条件编译，最终以编译稿为准。`--min-count` 和 `--max-count` 用于明文限制，`--venue` 仅给出粗略估计。按[论文形态审查](../paper-review/form.md)核实目标刊会要求和同类论文的实际分布。区分标识符可解析、题录相符和原文支持论断。

## 来源

[K-Dense 科研工具集](https://github.com/K-Dense-AI/scientific-agent-skills/tree/157fc7be3a4b6784821be0b58fa19d69b26990e0)及基于它改编的本地脚本保留[上游许可与署名](../k-dense/LICENSE.md)。研究成果用到这些工具时，参考[引用信息](../k-dense/CITATION.cff)核实版本与出处。
