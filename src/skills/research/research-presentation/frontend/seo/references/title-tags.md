# 标题标签

如何为排名和点击撰写与审计标题。标题是你掌控的最强的页面内相关性信号，也是搜索者读到的第一样东西，因此它有两项职责。它必须匹配查询，并且必须在与其他九个结果的竞争中赢得点击。

## 从结果页开始

写之前先搜索该页面的目标查询。已经在排名的标题会告诉你三件事：
- **Google 对该查询偏好的格式**：列表、指南、工具、产品页、对比。
- **搜索者预期看到的词**：诸如 "best"、"free"、"template"、"vs"、年份、数字这类修饰词。
- **缺口**：每个标题都承诺了什么，而没有一个做到什么。

匹配格式、使用预期词，并在缺口上做出区分。在一个每个结果都是工具页的查询上写操作指南式标题，无论写得多好都会输。

## 默认结构

```text
[Primary query] + [what makes this result worth clicking] + [brand, if it helps]
```

- **查询在前。** 把它放在最开头的几个词里，那里既是排名也是读者扫视的起点。
- **然后是点击理由**：一个数字、一个具体结果、一个范围（"for Shopify stores"）、新鲜度，或一种格式（"free template"）。
- **品牌放最后**，且只在它值得占位的地方。知名品牌能带来点击；不知名品牌大多只会增加截断风险。
- **约 50–60 个字符。** Google 按像素宽度而非字符数截断，所以把重要词放在前 50 个字符内。

## 按页面类型选择模式

先确定页面类型，再选模式。除非结果页如此，否则不要在一个标题里混用两种模式。

| 页面类型 | 何时 | 模式 |
|-----------|------|---------|
| 产品 / 功能 | 针对你所售之物的商业查询 | `[Category] for [Audience] \| [Brand]` |
| 定价 | "[brand] pricing"、"[category] cost" | `[Brand] Pricing: Plans and Costs` |
| 对比 | "X vs Y" | `[A] vs [B]: [the deciding difference]` |
| 替代品 | "[competitor] alternatives" | `[N] Best [Competitor] Alternatives ([Year])` |
| 清单文 | "best [things]" | `[N] Best [Things] for [Audience] in [Year]` |
| 操作指南 | 任务型查询 | `How to [Task]` 或 `How to [Task] Without [Obstacle]` |
| 定义 | "what is [term]" | `What Is [Term]? [Short payoff]` |
| 指南 / 支柱页 | 宽泛主题 | `[Topic]: A Complete Guide for [Audience]` |
| 模板 / 工具 | "[thing] template"、"[thing] calculator" | `Free [Thing] [Template/Calculator] ([Format])` |
| 故障排查 | 错误或问题查询 | `How to Fix [Problem]` 或 `[Error]: What It Means and How to Fix It` |

只在页面确实兑现时，才使用 "free"、年份或数字。在最后更新于 2024 年的页面上写 "2026" 标题，是一个内容会打脸的承诺。

## 保持整套一致

- **标题、H1、URL slug 和 meta description** 都应描述同一个主题。它们不需要措辞完全相同，但读者从标题进入页面时，绝不该怀疑自己是否来对了地方。
- **每个标题都唯一。** 重复会分裂相关性，通常意味着某个模板在每个地方都填入同一个字符串。
- **不要改 slug** 去追一个年份或数字。改标题；别动 URL 及其链接。

## Google 会重写标题

在相当比例的结果中，Google 会用自己的文本替换标题标签，通常取自 H1 或锚文本。它最常在标题出现以下情况时这样做：
- 远长于显示宽度
- 堆砌关键词或重复样板（"| Brand | Brand Blog | Home"）
- 与页面的 H1 或内容不符
- 泛泛无物（"Home"、"Products"、"Untitled"）

如果 Search Console 或实时搜索显示的标题与你写的不一样，把它当作一个信号：收紧标题，并让它与 H1 对齐。

## 修复低点击率

一个排在前五、点击率却远低于同位置其他页面的页面，问题在标题或描述，而不是内容。把它与周围的结果对比，然后重写以：
- 陈述具体结果或答案，而不是主题
- 补上搜索者正在筛选的限定词（受众、平台、价格、格式）
- 删掉只增加长度不增加含义的词（"Ultimate"、"Complete Guide to the Many..."）

一次只改一个页面，并记录基线 CTR，这样增益才可归因。等 3–4 周再评判。

## 常见修复

| 问题 | 改前 | 改后 |
|---------|--------|-------|
| 什么也没说 | `Home` | `Invoicing Software for Freelancers \| Acme` |
| 臃肿 | `The Ultimate Complete Guide to Everything About Email Deliverability` | `Email Deliverability: 12 Fixes for Inbox Placement` |
| 页面类型错误 | `Plans That Grow With You` | `Acme Pricing: Plans and Costs` |
| 不知名品牌却把品牌放前面 | `Acme \| Project Management for Agencies` | `Project Management for Agencies \| Acme` |
| 页面兑现不了的承诺 | `Free CRM Templates`（只有一个付费模板） | `CRM Template for Small Teams (Google Sheets)` |

## 批量审计

从抓取导出（URL、标题、H1、长度、可索引状态）开始，如有条件，再加上 Search Console 中每页的查询。以表格形式返回改动，让所有者可以逐行批准：

```markdown
| Page | Current title | Proposed title | Reason |
|------|---------------|----------------|--------|
| /pricing | Plans That Grow With You | Acme Pricing: Plans and Costs | Matches the "acme pricing" query |
```

只为最重要的页面（收入最高的页面、CTR 偏弱的前五排名）给出 2–3 个选项。对于长尾，每页一个提案能让评审更快。
