# 最坏情况目录

会破坏 UI 的真实取值，按组件渲染的取值类型分组。使用适用于你第 1 阶段表格中那些字段的行。每个取值都是真实用户可能产生的；注释说明它通常破坏什么。

电子邮箱和 URL 使用 `example.com`、`example.org` 或 `.test` 域名，这样测试数据永远不会指向真实的收件箱或网站。

---

## 人物与姓名

| 取值 | 破坏点 |
| --- | --- |
| `Aleksandra Wiśniewska-Kowalczyk` | 长、带连字符、变音符号；折成两行，而连字符是断行点 |
| `Christopher Alexander Montgomery III` | 长且带后缀；朴素的首字母 + 尾字母缩写得到 `CI` |
| `Konstantin Oberhauser-Wettstein` | 长且复合；溢出单行行 |
| `Jo` | 两个字母；姓名列大部分为空，而朴素缩写得到 `J` |
| `J` | 一个字母；单字符缩写，若姓名即链接则点击目标极短 |
| `Ólafur Darri Ólafsson` | 首字母带重音大写；大写/排序逻辑，缩写 `ÓÓ` |
| `Đặng Thị Ngọc Hân` | 堆叠的越南语变音符号；被紧凑的 `line-height` + `overflow: hidden` 裁切 |
| `王秀英` | CJK，无空格；“首词 + 尾词”的缩写逻辑只找到一个词，而 CJK 可在任意处断行 |
| `نور الهدى عبد الرحمن` | RTL；没有 `dir="auto"` 时标点和图标会落在错误一侧 |
| `Seán O'Brien-Ó Súilleabháin` | 撇号和变音符号；转义、缩写、搜索 |
| `María José de la Cruz y Fernández` | 小写虚词；缩写得到 `Md` 或 `MF`，按“姓”排序 |
| `dana` | 全小写；缩写仍应大写 |
| `🦊 Fox` | Emoji 开头；`.charAt(0)` 返回半个代理对（`�`） |
| `👩🏽‍💻 Priya` | ZWJ emoji 序列；`.length` 是 7+，切片会把它切成碎片 |
| `  Sam   Lee ` | 前导、尾随和重复空格；缩写来自空词，间隙古怪 |
| *（缺失）* | 完全没有姓名，只有邮箱；UI 必须回退到某个东西 |

## 电子邮箱、URL、标识符

不可断开的字符串：它们没有空格，浏览器无处换行。

| 取值 | 破坏点 |
| --- | --- |
| `bartholomew.fitzgerald@northwind-industries-holdings.example.com` | 经典问题。没有 `overflow-wrap: anywhere` 时把每个兄弟元素挤出该行 |
| `a@b.co` | 最短的真实取值；假定长邮箱的布局看起来空荡荡 |
| `first.last+billing-notifications@example.com` | 加号寻址；拒绝 `+` 的校验，截断有意义部分的显示 |
| `ops@sub.department.region.example.co.uk` | 多级子域、两段式 TLD；“域名”提取逻辑 |
| `https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved` | 长 URL；溢出，而末尾截断会隐藏有差异的部分 |
| `9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f` | UUID；等宽宽度，中间截断的候选 |
| `Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf` | 文件名；末尾截断会隐藏版本和扩展名，路径中的方括号和破折号 |
| `IMG_20250914_183022_HDR_portrait_edited_edited.HEIC` | 相机文件名；不可断开，大写扩展名 |
| `@a` / `@thisisaverylongusernamethatisallowed` | 用户名极端值 |

## 来自数据的标签、标题和文案

| 取值 | 破坏点 |
| --- | --- |
| `Senior Product Design Engineer, Platform Infrastructure` | 长职位名；在次要位置折成三行 |
| `Invitation expired 12 days ago` | 长状态徽章；徽章折行或挤压姓名列 |
| `Benachrichtigungseinstellungen` | 德语复合词（30 字符，无空格）；标签溢出，不可断开 |
| `Paramètres de confidentialité et de sécurité` | “Privacy & security” 的法语展开；翻译后 UI 文案约长出 30% |
| 一个条目上有十二个标签：`design`、`frontend`、`q3`、`urgent`、`needs-review`…… | 标签行折成一堵墙；需要 `+8` 溢出 |
| 一个名为 `customer-feedback-from-enterprise-onboarding` 的标签 | 一个标签比其容器更宽 |
| `Untitled` / 空字符串 / `   ` | 标题缺失；折叠的标题、零高度的行 |
| `<script>alert(1)</script>` / `&amp;` / `**bold**` | 转义；必须渲染为字面文本 |
| `Line one` + 换行 + `Line two` | 单行字段中的换行；使行高翻倍或被静默丢弃 |
| 粘贴的 2,000 字符描述 | 截断、“show more”以及 textarea 增长 |

## 数字与金额

| 取值 | 破坏点 |
| --- | --- |
| `0` | 零状态：“0 members”、空进度条、百分比中的除零 |
| `1` | 复数：“1 members”、“1 days ago” |
| `1284` | 需要千位分隔符：`1,284` |
| `1000000` | 计数徽章的宽度；精度不重要时考虑紧凑形式 `1M` |
| 作为货币的 `12345678.9` | `$12,345,678.90`；溢出合计列 |
| `-42.5` | 负号、红色逻辑、会计格式中的括号 |
| `0.1 + 0.2` | 原样渲染出 `0.30000000000000004` |
| `142%` / `-3%` | 超出边界的进度条和量表 |
| `null` / `undefined` / `NaN` | 被原样渲染 |
| `de-DE` 中的 `1.284` 与 `en-US` 中的 `1,284` | 本地化格式；硬编码的分隔符对世界上一半的人是错的 |
| 实时变化的值（`99` → `100`） | 没有 `tabular-nums` 时的宽度跳动和抖动 |

## 集合

| 取值 | 破坏点 |
| --- | --- |
| 0 个条目 | 空状态，以及它是否真的存在 |
| 1 个条目 | 只有一张卡片时看起来坏掉的网格；“1 of 1” |
| 恰好一页的数量，以及一页 + 1 | “Showing 40 of 40” 中的差一错误，分页显示空的第 2 页 |
| 1,000+ 个条目，未分页 | 滚动性能、渲染时间、内存；还有 “Showing 40 of 1,284” 文案 |
| 一个条目是其他条目的 10 倍大 | 瀑布流和网格行被拉伸到最高的条目 |
| 名称完全相同的条目 | 名称是唯一区分字段的列表 |

## 时间

| 取值 | 破坏点 |
| --- | --- |
| 现在 | “0 seconds ago” 而不是 “just now” |
| 12 天前、11 个月前、3 年前 | 相对时间阈值；大约一周后切换为绝对日期 |
| 未来的日期 | “in 3 days” 与 “-3 days ago” |
| `1970-01-01` | 零时间戳显示为真实日期 |
| `2025-12-31T23:30:00-08:00` | 在 UTC 和用户时区中显示为不同的日期 |
| 极长时长（`1,284 hours`） | 从不进位到天的时长格式 |

使用 `Intl.RelativeTimeFormat` 和 `Intl.DateTimeFormat`，不要手工拼接字符串。

## 图片与媒体

| 取值 | 破坏点 |
| --- | --- |
| 返回 404 的头像 URL | 显示破图图标，而不是缩写回退 |
| 完全没有头像 | 回退本身：缩写、颜色、与真实头像的尺寸一致 |
| 4000×200 的全景图作为头像或封面 | 没有 `object-fit: cover` 时的变形 |
| 200×4000 的竖长图 | 同上，另一个轴向；也可能撑爆卡片高度 |
| 透明 PNG 标志、深色模式下的深色标志 | 在背景上不可见 |
| 加载缓慢的图片 | 没有固定尺寸或 `aspect-ratio` 时的布局偏移 |

## 状态

| 取值 | 破坏点 |
| --- | --- |
| 加载中 | 与最终布局不匹配的骨架屏、导致内容位移的 spinner |
| API 返回错误 | 没有错误状态，或显示原始错误信息（`TypeError: Cannot read properties of undefined`） |
| 部分数据 | 同一列表中一些可选字段有值、另一些没有；行错位 |
| 同时出现所有状态 | 一个列表中包含所有枚举值（`active`、`invited`、`expired`、`suspended`）；徽章宽度不一 |
| 无权限 | 禁用的操作；该行是否仍然按同样方式布局？ |
| 当前用户在列表中 | “You” 标签、不应适用于自己的操作 |

## 环境

不是数据，但以同样方式检查：切到最坏情况，然后改变这些。

| 条件 | 破坏点 |
| --- | --- |
| 容器宽度 320px | 上面每一个溢出同时发生 |
| 狭窄侧边栏位置 | 按全宽设计、却在 280px 列中复用的组件 |
| 2560px 宽 | 行太长难以阅读，内容搁置在一侧 |
| 浏览器缩放 200% / 大字号设置 | 固定高度裁切变大的文字 |
| 深色模式 | 硬编码的颜色、不可见的边框和标志 |
| `dir="rtl"` | 图标、chevron、内边距，以及尾随操作的顺序 |
| 触摸设备 | 仅悬停可用的操作（悬停时才出现的 •••）无法触达 |
