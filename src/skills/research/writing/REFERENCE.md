# 论文写作

正式动笔前，先研读同一细分领域、贡献类型相近、与目标层次相当的优秀论文。看它们从哪里引出问题，读者到哪一步才需要知道方法细节，哪项证据让结论有说服力。写某一节时，重点对读这一节。

## 从当前稿件进入

- **从研究组织成文。** 用[论文写作笔记](references/writing-methods.md)理清问题、观察、直觉和贡献。有了主线，按[章节索引](references/writing-methods.md#按章节选读)看写法和范例。技术流程图、预告图与标题见[论文规划](references/planning-and-figures.md)，主图与组图见[科研绘图](../research-figures/REFERENCE.md)。
- **主要贡献是数据集、任务或评测基准。** 当读者最关心“原来的评测漏掉了什么，新设计为什么测得到”时，直接读[基准论文结构](../experiments/benchmark-paper-template/references/paper-structure.md)。任务设计、构建和验证共用[基准论文模板](../experiments/benchmark-paper-template/REFERENCE.md)。
- **把已有方法迁到新场景。** 在[迁移论文写法](method-transfer-paper/REFERENCE.md#从主结果写到完整稿件)中分开写原方法的作用、适配带来的增益，以及新场景揭示的条件。
- **已有稿件。** 按当前问题读[论证与段落](references/writing-methods.md#检查段落之间的推理)或下面的润色建议。投稿前检查、内容评审、修订和审稿回复见[评审与发表](../paper-review/REFERENCE.md)。

## 需要参照时

[章节写法与示例](references/writing-methods.md#按章节选读)侧重机器学习论文。看结构时，分清某一段要帮读者解决什么疑问，再决定在本文里放在哪。段落数量、顺序和图表布局取决于论证与目标刊会的惯例。

- **看一篇论文怎样展开。** [从论证到引言](references/examples/paper-outlines.md)把同一篇论文的技术思路和引言逐段对照，可看[引言构思图](references/images/intro_flowchart_board.png)和[逐篇剖析](references/examples/cases)。
- **找同类论文的不同写法。** 从[获奖论文库](../resources/bestpaper-writing/REFERENCE.md#files)按[贡献类型](../resources/bestpaper-writing/references/routing.md)选读[摘要](../resources/bestpaper-writing/references/abstract.md)、[引言布局](../resources/bestpaper-writing/references/introduction.md#4-route-paragraph-plans)、[方法](../resources/bestpaper-writing/references/method.md)或[实验](../resources/bestpaper-writing/references/experiments.md)的写法。按段落作用或句子用途查[原文范例](../resources/bestpaper-writing/references/exemplars/README.md)。在本目录运行 `python ../resources/bestpaper-writing/scripts/find_exemplars.py --para list` 查看段落分类，`--phrases list` 查看句式分类。用[检索脚本](../resources/bestpaper-writing/scripts/find_exemplars.py)返回的论文类型和出处判断可比性。[语料统计](../resources/bestpaper-writing/references/corpus-profile.md)只描述这些样本。

## 润色与改写

只润色时，沿用原文的术语、符号和论断范围。尤其看清主语是谁、与谁比、在哪些条件下成立，以及原句说的是观察、解释还是猜想。改写、压缩或重组时，按目标调整内容和顺序，把影响结论的限定放在读者第一次遇到这条结论的地方。

术语见[中英对照](references/terms.md)。要区分论断强弱、表达前作局限或比较结果时，可查[中英学术措辞](references/academic-phrasebank.md)和[不同结果怎样措辞](../resources/bestpaper-writing/references/claim-calibration.md)。需要去 AI 味时按[正文语言](../../writing/SKILL.md#去-ai-味)选读。跨语言校对见[论文翻译](../paper-translation/REFERENCE.md)。

核查某句引文是否支持当前论断时，用[论文检索](../paper-discovery/REFERENCE.md)找到原文，比对研究对象、条件和结论。题录、引用格式与文献表见[引文管理](../paper-discovery/citation-management/REFERENCE.md)。
