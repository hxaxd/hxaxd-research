# 工作台技能

在对话框输入 `/`，按名称或用途搜索技能。例如，输入 `/查新` 或 `/轻量评审` 选择 `/skill:research`，输入 `/办公` 或 `/PPT` 选择 `/skill:document-workbench`。选中后写下具体任务。也可以直接描述需求，由助手选择适用的技能。

在「设置 → 技能」管理开关。同名技能按工作区、个人、内置的顺序选择第一个已启用的版本。

## 内置入口

| 命令名 | 适用任务 |
|---|---|
| [research](src/skills/research/SKILL.md) | 文献调研、研究构思、查新、论文预写、正式实验、论文写作、绘图、评审和投稿 |
| [exploration-and-optimization](src/skills/exploration-and-optimization/SKILL.md) | 从实际现象和小实验找突破口，优化可测的方案，比较竞赛路线和提交版本 |
| [paper-discovery](src/app/conversations/skills/paper-discovery/SKILL.md) | 论文检索、版本核实、引文追踪、获取原文与配套资料，在工作区标记论文。可输入 `/论文检索`、`/找论文` 或 `/论文查询` |
| [paper-translation](src/app/translation/skills/paper-translation/SKILL.md) | 论文翻译 |
| [document-workbench](src/app/reader/skills/document-workbench/SKILL.md) | [办公文档与 PDF](src/app/reader/skills/document-workbench/documents/REFERENCE.md)、TeX 工程、Markdown、CSV／TSV 与 Excel 阅读、HTML 可视化与实时实验看板 |
| [writing](src/skills/writing/SKILL.md) | 讲解复杂内容、撰写说明和技术文档、中英文编辑与风格调整 |
| [diagram-design](src/skills/diagram-design/SKILL.md) | 数据图选型、方法示意图和系统结构图 |
| [software](src/skills/software/SKILL.md) | 实验脚本、基线复现、数据处理、指标验证、软件开发与代码审查 |
| [browser-use](src/skills/browser-use/SKILL.md) | 操作已打开的 Chrome 或 Edge 页面，使用登录状态、筛选动态表格、截图和下载附件 |
| [workbench-guide](src/app/settings/skills/workbench-guide/SKILL.md) | 工作台使用与配置 |
| [skill-installer](src/app/settings/skills/skill-installer/SKILL.md) | 加装个人或工作区技能 |

## 科研手册

对话中输入 `/查新` 或 `/形态审查` 可选择[科研入口](src/skills/research/SKILL.md)，输入 `/小实验` 或 `/迭代优化` 可选择[探索与优化](src/skills/exploration-and-optimization/SKILL.md)。Pi 在初始提示里只列出启用的顶层入口，子手册、范文和工具按任务读取。

| 当前任务 | 从哪里开始 |
|---|---|
| 了解领域、构思和查新 | [研究构思](src/skills/research/research-idea/REFERENCE.md)按任务指向[文献调研](src/skills/research/research-idea/literature.md)、[生成研究想法](src/skills/research/research-idea/ideation.md)和[静态验证](src/skills/research/research-idea/validation.md)。[论文检索](src/skills/research/research-idea/paper-discovery/REFERENCE.md)介绍如何找前作、公开评审和合适的评测数据 |
| 只有研究方向，想寻找线索 | [小实验](src/skills/exploration-and-optimization/trials.md)从真实任务中的差异提出可能的解释。研究主张需要另取独立证据。多轮探索可用[假设图](src/skills/exploration-and-optimization/coordinator.md)组织分支 |
| 已有评测目标，想改进方案 | [迭代优化](src/skills/exploration-and-optimization/optimization.md)定位瓶颈，比较同一起点和预算下的实际收益。选赛、跟榜和终选见[竞赛](src/skills/exploration-and-optimization/competition.md) |
| 做正式研究、写成论文 | [正式实验](src/skills/research/formal-research/experiments/REFERENCE.md)从研究主张安排方法、对照和分析。[论文写作](src/skills/research/formal-research/writing/REFERENCE.md)按章节组织写法与范例，配套[科研绘图](src/skills/research/formal-research/research-figures/REFERENCE.md)和[评审与发表](src/skills/research/formal-research/paper-review/REFERENCE.md) |

工作区的下载与标记见[查找与获取论文](src/app/conversations/skills/paper-discovery/SKILL.md)。翻译任务由[论文翻译](src/app/translation/skills/paper-translation/SKILL.md)执行，见[译稿组织与校对](src/app/translation/skills/paper-translation/references/manuscript.md)。给读者讲解论文、组织报告或改稿时可查[写作与修订](src/skills/writing/editing.md)。

[获奖论文语料](src/skills/research/formal-research/writing/corpus/README.md)可以按段落或句子在论文里起的作用检索。在项目根目录运行以下命令，可查看作者在引言中怎样说明现有研究的不足。

```sh
python src/skills/research/formal-research/writing/corpus/find_exemplars.py intro.gap
```

## 安装与运行

`npm install` 安装内置技能。修改源码后，从项目根目录运行 `node src/app/install.mjs` 更新安装副本，重新打开技能设置，在新对话中验证。默认安装目录为 `.runtime/templates/`，个人技能位于 `.runtime/data/skills/`，工作区技能位于相应工作区的 `.pi/skills/`。

### 使用已登录的浏览器

在工作台后端所在电脑上打开目标页面。在对话框输入 `/浏览器`，选中 `/skill:browser-use`，写明浏览器、网页和要做的操作。例如「在 Chrome 打开的这篇论文页面里展开补充材料，下载附录到当前工作区」。通过 Remote Everything 访问时，控制的是后端电脑上的浏览器，授权提示也在那台电脑上。

使用支持远程调试授权的桌面浏览器，在 Chrome 中打开 `chrome://inspect/#remote-debugging`，或在 Edge 中打开 `edge://inspect/#remote-debugging`。启用远程调试，收到本次连接请求后再允许。浏览器授予的是整个实例的调试权限，请仅对可信工作台授权。结束后可在同一页面关闭远程调试。

工作台使用项目内的 Playwright 连接，无需安装扩展。连接条件与操作示例见[桌面浏览器手册](src/skills/browser-use/desktop.md)。[原版 Browser Use 手册](src/skills/browser-use/GUIDE.md)中的独立命令和云服务按需配置。

### 可选依赖

办公渲染器、数据库账号和模型服务按实际任务配置。任务委派和外部操作需按授权进行。

办公技能的结构检查只需 Python 标准库。示例和可选的渲染依赖见[办公技能说明](src/app/reader/skills/document-workbench/documents/README.md)。

[查找与获取论文](src/app/conversations/skills/paper-discovery/SKILL.md)可使用原生搜索和公开学术接口。数据库查询需要网络，支持 `curl` 等客户端。[科研工具](src/skills/research/research-idea/paper-discovery/REFERENCE.md)中的论文查询脚本只需 Python 3.11 及以上版本的标准库。OpenAlex 普通翻页可匿名使用，深度游标翻页需要 `OPENALEX_API_KEY`。

输入 `/引文管理` 选择论文检索入口。工作台的[论文与引文脚本](src/skills/research/research-idea/paper-discovery/REFERENCE.md#工作台题录与引文脚本)支持匿名翻页、批量提取标识符、保留引用键冲突的去重和跨章节引用统计。联网提取与核对题录需要 `requests`。

在独立环境中使用 Matplotlib 绘图，可以从项目根目录执行以下命令。macOS 和 Linux 使用 `python3` 创建环境，将第二行解释器路径换成 `.runtime/env/research/bin/python`。

```powershell
python -m venv .runtime/env/research
.runtime/env/research/Scripts/python.exe -m pip install matplotlib
```

## 来源与维护

共享库提供科研、探索与优化、写作、图表和通用软件开发手册。工作台维护浏览器连接、论文下载与标记、翻译执行、实验代码验证和[题录与引文脚本](src/skills/research/research-idea/paper-discovery/scripts)。更新同名技能时，先比对各自负责的文件。工作台的配置、命令、工具调用和安装路径以本项目为准。安装时只读取项目内的预设。

- [K-Dense 科研工具集](https://github.com/K-Dense-AI/scientific-agent-skills/tree/157fc7be3a4b6784821be0b58fa19d69b26990e0)提供论文查询、题录提取和解析脚本，按工作台目录调整了导入路径。见[许可](src/skills/research/research-idea/paper-discovery/paper-lookup/LICENSE.md)和[引用信息](src/skills/research/research-idea/paper-discovery/paper-lookup/CITATION.cff)。
- [创新模式](src/skills/research/research-idea/researchstudio/idea/references/ideation-patterns/overview.md)及部分研究方法来自 Microsoft ResearchStudio 的 Idea Spark，见[来源与许可](src/skills/research/research-idea/THIRD_PARTY_NOTICES.md)。
- [论文剖析](src/skills/research/formal-research/writing/examples/paper-outlines.md)、绘图示例和部分研究方法取自 Yuyu Luo 与贡献者的 [Supervisor-Skills](https://github.com/HKUSTDial/Supervisor-Skills/tree/364d96236dab51eacbeb45bcfb56ebd7e3938d5c)。按研究任务选编、改写并调整了图片位置与引用。相关材料沿用[署名、非商业性使用、相同方式共享 4.0 许可](src/skills/research/formal-research/experiments/LICENSE)。
- [论文写作笔记](src/skills/research/formal-research/writing/REFERENCE.md)结合了 [Master-cai 的论文写作手册](https://github.com/Master-cai/Research-Paper-Writing-Skills)，见[许可](src/skills/research/formal-research/writing/LICENSE)。[获奖论文写作资料](src/skills/research/formal-research/writing/corpus/README.md)选自 [Best-Paper-Writing-Skill](https://github.com/gulucaptain/Best-Paper-Writing-Skill/tree/f10ba78efb1f9b6c79799acd884e73ef4d4e1145/skills/bestpaper-writing)，按章节整理写作指导、英文范文和检索工具。见[署名和引文说明](src/skills/research/formal-research/writing/corpus/NOTICE.md)及[许可](src/skills/research/formal-research/writing/corpus/LICENSE)。
- [论文评审](src/skills/research/formal-research/paper-review/REFERENCE.md)中的部分方法整理自 Claes Bäckman 的科研评审工具，见[来源与许可](src/skills/research/formal-research/paper-review/THIRD_PARTY_NOTICES.md)。
- 文献筛选、复现判断、改稿与复审参考了 Cheng-I Wu 的 [Academic Research Skills](https://github.com/Imbad0202/academic-research-skills-codex/tree/82725acb393c4410ac6f47634a7f51b40a162fa4/skills/academic-research-suite)，按工作台的科研任务重新编写。原作采用 [CC BY-NC 4.0 许可](https://creativecommons.org/licenses/by-nc/4.0/)。
- [documents](https://github.com/magnus919/agent-skills/tree/40d68483ff04e9f34487df1f06927aa717593cda/documents) 来自 Magnus Hedemark 的开源技能库，作为[文档与阅读区](src/app/reader/skills/document-workbench/SKILL.md)的办公文档手册随附[上游 MIT 许可证](src/app/reader/skills/document-workbench/documents/LICENSE.md)。
- [图表设计](src/skills/diagram-design/SKILL.md)选用 [diagram-design](https://github.com/cathrynlavery/diagram-design/tree/bddddb607f0416815084b7db25255ee646076ca9/skills/diagram-design) 的图形手册，见[许可](src/skills/diagram-design/LICENSE)。[英文去 AI 味](src/skills/writing/english-humanizer/REFERENCE.md)来自 [Humanizer](https://github.com/blader/humanizer/blob/b48c832f0f809c1b5658edbb838c2521b72f2413/SKILL.md)，见[许可](src/skills/writing/english-humanizer/LICENSE)。
- [PostgreSQL 手册](src/skills/software/postgres/REFERENCE.md)来自 Supabase，见[许可](src/skills/software/postgres/LICENSE)。浏览器和写作资料的许可随各手册保留。
