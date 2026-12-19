# 设计资料库

以下路径相对本目录。用现有文件搜索工具查英文名称、用途或视觉特征。中文需求可先换成产品类别、界面任务或视觉属性的英文关键词。先读表头和命中的行，选中候选再读细节。方向取舍见[视觉设计](../frontend-design/REFERENCE.md)。

## 从产品找到设计依据

1. 按用途或关键词搜 [products.csv](data/products.csv)。看产品类型、主次风格、落地页和仪表盘建议。没有同名行业时，按用户在页面上做的事情找相近类型。
2. [ui-reasoning.csv](data/ui-reasoning.csv) 和 [colors.csv](data/colors.csv) 与产品表共用 192 个类别。用完整产品名或首列 `No` 联查，前者给出选择理由、决策条件与反例，后者按背景、文字、强调、边框、焦点等角色给出颜色。
3. 需要落实其中一项时，按风格名、别名或关键词查下表。产品建议里的组合风格可以拆词分别查。

要精确匹配产品名，在本目录用 `rg` 搜索时，`rg -i '^[0-9]+,Analytics Dashboard,' data/products.csv` 命中编号 7，`rg '^7,' data/ui-reasoning.csv data/colors.csv` 取出对应两行。没有 `rg` 时可用编辑器搜索或按列读取 CSV。表内有带逗号的字段，按列提取时使用 CSV 解析器。

## 按具体问题查表

| 要决定什么 | 本地表 | 怎么找 |
|---|---|---|
| 风格、质感、暗色表现、实现细节 | [styles.csv](data/styles.csv) · 88 行 | 查 `Style Category`、`Aliases`、`Keywords`，对照适用与不适用场景、实现清单、设计变量 |
| 字体、字重、标题和正文字体搭配 | [typography.csv](data/typography.csv) · 74 行 | 查语种、内容、气质。简体中文可搜 `Chinese Simplified`，同时看目标字形覆盖 |
| 页面结构、区块顺序、主操作位置 | [landing.csv](data/landing.csv) · 34 行 | 查 `Pattern Name`、`Keywords` 或 `Pattern ID` |
| 趋势、比较、分布等数据表达 | [charts.csv](data/charts.csv) · 25 行 | 以数据关系检索，结合数据量、误用场景和无障碍替代方案选图 |
| 图标含义、组件名、导入方式 | [icons.csv](data/icons.csv) · 105 行 | 查操作语义和关键词，示例以 Phosphor 为主。沿用项目图标集 |
| 动效触发、时长、缓动和实现 | [motion.csv](data/motion.csv) · 17 行 | 查动作类别、强度和触发条件。GSAP 片段提供实现参考 |

风格表里有 50 条主风格、29 条补充和 9 条旧名。`supplemental` 有 `Parent Style ID` 时可回查主风格。`deprecated` 按 `Replacement Domain` 跳转，`style` 用 `Replacement ID` 匹配本表的 `Style ID`，`landing` 匹配页面结构表的 `Pattern ID`。

## 从已有产品或设计特征找规范

[设计系统索引](systems/index.json) 收录 2,144 条摘要。每个系统占一行，含名称、类别、视觉特征、文件大小和校验值。用 `rg -i -F 'linear-app' systems/index.json` 查名称，或搜 `Developer Tools & IDEs`、`serif` 等类别和特征。按需读少数匹配项。

- 找方向时看[六种设计原型](systems/archetypes.md)。把不同设计系统的颜色角色映射到项目变量时看[命名对照](systems/crosswalk.md)。
- 命中后用条目键作文件名。以下 12 份完整规范可直接读取，按需进入相关章节。
  - [Anthropic](systems/samples/anthropic.md) · [Claude](systems/samples/claude.md) · [Linear](systems/samples/linear-app.md) · [Notion](systems/samples/notion.md) · [Vercel](systems/samples/vercel.md) · [shadcn](systems/samples/shadcn.md)
  - [Apple](systems/samples/apple.md) · [Spotify](systems/samples/spotify.md) · [Stripe](systems/samples/stripe.md) · [Tesla](systems/samples/tesla.md) · [小红书](systems/samples/xiaohongshu.md) · [Brutalism](systems/samples/brutalism.md)
- 其他条目需要全文时，取索引顶层的 `repo`、`ref` 和命中的键 `slug`，读取 `https://raw.githubusercontent.com/<repo>/<ref>/design-systems/library/<slug>/DESIGN.md`。远端原文件的 SHA-256 应与该条目的 `sha256` 一致。离线时可用摘要和相近的本地规范。

## 在线补充

- 图标可用 Iconify。搜索 `https://api.iconify.design/search?query=<term>&limit=20`，追加 `&prefixes=lucide,ph,tabler` 限定图标集。单个图标为 `https://api.iconify.design/<prefix>/<name>.svg`，图标集信息见 `https://api.iconify.design/collections?prefixes=<prefix>`。
- 字体可用 Fontsource。按类别和字集筛选 `https://api.fontsource.org/v1/fonts?category=<serif|sans-serif|monospace|display|handwriting>&subsets=<chinese-simplified|latin|...>`，在 `https://api.fontsource.org/v1/fonts/<id>` 查询字重、字集和可变轴。
