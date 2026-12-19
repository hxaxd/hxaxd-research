# 国际 SEO：证据与来源

支撑 SEO 审计技能中“国际 SEO 与本地化”章节的详细证据。按主题组织，附来源 URL 和关键引文。

---

## Hreflang

### 放置方式

Google 支持三种等效方式：`<head>` 中的 HTML `<link>`、HTTP `Link` 头，以及 XML sitemap 中的 `<xhtml:link>` 元素。Google 确认没有任何一种方式被优先对待。

Google 会合并来自 HTML 和 sitemap 的信号。如果同一个语言-地区对在不同方式中指向不同 URL，Google 会丢弃该对，而不是去猜测。

- [Google Search Central：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [SEJ：Google 合并 Hreflang 信号](https://www.searchenginejournal.com/google-combines-hreflang-signals-from-html-sitemaps/389219/)

### 互指要求

Google 文档写道：“如果页面 X 链接到页面 Y，页面 Y 必须链接回页面 X。否则这些标注可能被忽略或无法被正确解释。”

每个页面都必须在 hreflang 集合中包含自身（自指）。缺少自指是 Semrush 审计发现的第一号错误。一项针对 374,756 个域名的研究发现，67% 的 hreflang 实现存在缺陷。

- [Google Search Central：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Semrush：9 个常见 Hreflang 错误](https://www.semrush.com/blog/hreflang-errors/)
- [SE Land：31% 的国际网站存在 Hreflang 错误](https://searchengineland.com/study-31-of-international-websites-contain-hreflang-errors-395161)

### x-default

这是为语言/地区未匹配的用户推荐的兜底，而不是语言注释有效性的强制条件。当兜底有用时，把它的缺失作为设计建议报告，而不是宣布整个 hreflang 实现无效。

2013 年 4 月引入。指定语言/地区与任何已声明变体都不匹配的用户所看到的兜底页面。它可以指向与某个语言特定替代页面相同的 URL。如果使用，就要在每个变体页面的完整注释集中一致地包含它。

- [Google 博客：x-default hreflang](https://developers.google.com/search/blog/2013/04/x-default-hreflang-for-international-pages)
- [Google 博客：x-default 如何帮到你（2023）](https://developers.google.com/search/blog/2023/05/x-default)

### 语言与地区代码

语言：ISO 639-1（2 个字母）。地区：ISO 3166-1 Alpha 2（2 个字母）。格式：`language[-script][-region]`。

不能单独指定地区代码。常见错误：`en-UK`（应为 `en-GB`）、`es-419`（不是 ISO 3166-1）。一项研究发现，使用 hreflang 的站点中有 8.9% 包含无效的语言代码。

- [Google Search Central：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [SE Land：31% 研究](https://searchengineland.com/study-31-of-international-websites-contain-hreflang-errors-395161)

### 规模化 Hreflang（20+ 个语言区域）

有 20 个语言区域时，HTML `<head>` 中的 hreflang 每个页面会增加约 1.5KB，而对用户零收益。基于 sitemap 的 hreflang 没有运行时性能影响。`<xhtml:link>` 子元素**不**计入 sitemap 的 50,000 URL 上限（只有 `<loc>` 元素计入）。

John Mueller 建议把 hreflang 集中在那些收到错误语言流量的页面上，而不是每个页面：“我不会为站点其他任何页面这样做，因为它太复杂、太难管理。”

- [SERoundtable：子元素不计入](https://www.seroundtable.com/google-child-elements-dont-count-towards-sitemap-url-limit-34377.html)
- [SERoundtable：Hreflang 应聚焦何处](https://www.seroundtable.com/using-hreflang-34127.html)
- [Yoast：hreflang 终极指南](https://yoast.com/hreflang-ultimate-guide/)

### Google 与 Bing

Bing 把 hreflang 视为“弱信号”。Bing 依赖 `content-language` meta 标签、HTML `lang` 属性、ccTLD 和服务器位置。Yandex 像 Google 一样支持 hreflang。

对两个引擎：都要实现 hreflang（Google/Yandex）+ `<html lang="...">` + `<meta http-equiv="content-language">`（Bing）。

- [Digital Ready Marketing：Bing 不使用 Hreflang](https://digitalreadymarketing.com/bing-doesnt-use-hreflang-annotation-what-does-it-use/)
- [Yoast：hreflang 终极指南](https://yoast.com/hreflang-ultimate-guide/)

---

## Canonical 与 i18n

### 按内容和语言选择 Canonical

对不同的语言区域页面使用自指向 canonical，包括真正翻译过的内容。不要仅仅因为不同语言的翻译描述同一个产品就把它们合并。

对于**同一语言**下相似或重复的地区页面，Google 建议选择一个首选 canonical 并使用一致的 `hreflang` 注释。例如，`example.de/` 和 `example.com/de/` 上的等效德语内容可以共享一个首选 canonical；并不要求每个地区 URL 都 canonical 到自身。

- [Google：处理重复的多语言/多地区页面](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites#handling-duplicate-pages-with-multilingualmulti-regional-sites)
- [Google：合并重复 URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

### 让 Canonical 与 Hreflang 信号一致

让 canonical 目标和 `hreflang` 集群与你选择的内容/语言策略保持一致。`hreflang` 标识本地化替代页面；它并不强制 Google 独立索引每个 URL。canonical 是给 Google 选择过程的信号，不是索引保证。

首选 canonical 必须是 `hreflang` 集群内的一个 URL。Google 会忽略那些被 canonical 到另一 URL 的 URL 上的 `hreflang`。

- [Google：合并重复 URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

### 近乎重复的地区变体

Mueller（2023 Office Hours）：“如果内容完全相同，我们分辨不出任何差异，那么为了简洁和用户体验，我们可能只展示一个版本 —— 即使存在 hreflang。”

尽管有 `hreflang`，Google 仍可能合并相同或近乎重复的地区内容。在适当处采用上面的同语言首选 canonical 策略；不要承诺自指向 canonical 或外观上的差异能让每个地区 URL 都保持被索引。

- [International Web Mastery：同语言重复页面](https://internationalwebmastery.com/blog/how-google-handles-canonicalization-of-same-language-duplicate-near-duplicate-pages/)
- [Google：管理多地区站点](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)

### 跨语言区域的分页

Google：“不要把分页序列的第一页当作规范页面。相反，给每个页面自己的规范 URL。”每个语言区域中每个分页页面都使用自指向 canonical。`rel="next/prev"` 已于 2019 年 3 月弃用。

- [Google：分页最佳实践](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading)

---

## 国际站点地图

### 结构

每个 `<url>` 条目都为每个语言区域包含 `<xhtml:link>` 替代项。需要 `xmlns:xhtml="http://www.w3.org/1999/xhtml"` 命名空间。

按内容类型而非语言区域拆分站点地图。按语言区域拆分会造成维护问题，因为每个语言区域的站点地图都必须引用其他每个语言区域（互指要求）。

- [Google Search Central：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Lumar：Google 如何处理 Hreflang](https://www.lumar.io/office-hours/hreflang/)

### 大小限制

每个站点地图 50,000 URL / 未压缩 50MB。只有 `<loc>` 元素计入 5 万上限。但每个条目有 20 个 hreflang 替代项时，50MB 的文件大小限制会成为瓶颈。使用完整 hreflang 时，按每个站点地图 2,000-5,000 个 URL 规划。

- [Google：构建并提交站点地图](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [SERoundtable：站点地图 50,000 上限](https://www.seroundtable.com/google-sitemap-50-000-limit-based-on-location-urls-not-alternative-urls-33843.html)

### 提交

在 Search Console 中提交站点地图索引，**并且**在 robots.txt 中引用它。各个子站点地图可以单独提交，以获得按站点地图的报告。

- [Google：构建并提交站点地图](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

### Next.js 注意事项

Next.js 的 `alternates.languages` **不会**自动为 `<loc>` URL 包含自指向的 `<xhtml:link>`。你必须把 `<loc>` URL 自身的语言显式加入 `languages` 对象。

- [Next.js 文档：sitemap.xml](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap)

---

## URL 结构

### 策略比较

Google 同等对待子目录和子域。Mueller：“从我们的角度看……他们说子域和子目录基本等效。”

按 Google 文档，URL 参数（`?lang=en`）明确“不推荐”。

- [Google：管理多地区站点](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)

### 默认语言

Mueller 建议：把 `/` 设为 x-default，每种语言放在自己的前缀下。如果不把 `/` 标记为 x-default，“在 Google 看来，'/' 就会像是与其他页面分离的一个独立页面”。

- [Google 博客：x-default](https://developers.google.com/search/blog/2023/05/x-default)
- [Google 博客：创建正确的首页](https://developers.google.com/search/blog/2014/05/creating-right-homepage-for-your)

### 内容协商 / IP 重定向

Google 强烈建议不要使用语言区域自适应页面。Googlebot 从美国 IP 抓取，且不发送 Accept-Language 头。必须使用独立的 URL + hreflang。

- [Google：语言区域自适应页面](https://developers.google.com/search/docs/specialty/international/locale-adaptive-pages)

### 结尾斜杠一致性

Mueller：结尾斜杠是“URL 的重要部分，有或没有都会改变 URL”。为所有语言区域路径、内链、canonical、hreflang 和站点地图选定一种格式。

Mueller（2025）：“一致性是最大的技术 SEO 因素。”

- [SERoundtable：一致性是最大的技术 SEO 因素](https://www.seroundtable.com/google-consistency-seo-40427.html)

### Search Console 地理定位

International Targeting 报告已弃用。Google 现在完全依赖 hreflang、内容语言分析和链接模式。你可以添加子目录资源，以获得按语言区域的报告。

- [Google 支持：International Targeting 已弃用](https://support.google.com/webmasters/answer/12474899?hl=en)

### 框架的语言区域模式

使用 `localePrefix: 'always'`（next-intl）或等效设置。绝不要把语言区域从 URL 中隐藏 —— Google 需要每种语言的唯一 URL。使用 `'never'` 模式会完全禁用替代链接。

- [next-intl：路由配置](https://next-intl.dev/docs/routing/configuration)
- [Next.js 讨论 #18419](https://github.com/vercel/next.js/discussions/18419)

---

## 跨语言区域的内容质量

### 自动翻译内容（2025 年立场）

Google 于 2025 年中期移除了长期建议，即不建议使用自动翻译内容。当前立场：“我们的政策并没有严格将 AI 翻译的内容定义为垃圾内容。”规模化内容滥用政策把翻译列为可能的载体，但并未禁止。

Reddit 在 Google 知情的情况下把 AI 翻译扩展到 35 种以上语言。关键区别在于意图和质量，而不在方法。

- [Google 垃圾内容政策](https://developers.google.com/search/docs/essentials/spam-policies)
- [Glenn Gabe：自动翻译内容](https://www.gsqi.com/marketing-blog/auto-translating-content-google-scaled-content-abuse/)
- [SE Land：Reddit 的 AI 翻译](https://searchengineland.com/google-comments-on-reddits-use-of-ai-to-translate-its-pages-456908)

### 内容单薄的语言区域页面

Google：“页面的本地化版本只有在该页面的主要内容仍未翻译时，才会被视为重复。”只翻译了样板文字（boilerplate）的页面会被聚类为重复页。

不要为不需要的语言区域页面使用 noindex（浪费抓取预算）。不要仅仅为了隐藏单薄内容而把各自独立的翻译 canonical 到另一种语言。最佳做法：不要创建你无法做得真正有用的语言区域页面。

- [Google：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Google：抓取预算管理](https://developers.google.com/search/docs/crawling-indexing/large-site-managing-crawl-budget)

### 有用内容系统的影响

2024 年 3 月并入核心排名。全站信号：“在被判定整体上含有相对较多无用内容的站点上，任何内容 —— 不只是无用内容 —— 都更不可能在搜索中表现良好。”

低质量的翻译页面会拖累整个站点。这是反对创建并非真正有用的语言区域页面的最强论据。

- [Google 博客：有用内容更新](https://developers.google.com/search/blog/2022/08/helpful-content-update)
- [Amsive：2024 年有哪些变化](https://www.amsive.com/insights/seo/googles-helpful-content-update-ranking-system-what-happened-and-what-changed-in-2024/)

### 部分翻译

Google：“只翻译页面的样板文字，而把大部分内容保持在单一语言……会造成糟糕的用户体验。”Google 使用可见内容（而非 lang 属性）来判断页面语言。

如果你创建语言区域版本，就翻译页面上的**所有**内容。语言错误的未翻译元数据（标题、描述）会降低 CTR。

- [Google：管理多地区站点](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)

### 抓取预算

只有 100 万+ 页面或每天变化 1 万+ 页面时才需要关注。但替代 URL（hreflang 目标）确实消耗抓取预算。损坏的 hreflang 链接既浪费预算**又**会使信号失效。

- [Google：抓取预算管理](https://developers.google.com/search/docs/crawling-indexing/large-site-managing-crawl-budget)
- [Google 博客：抓取预算](https://developers.google.com/search/blog/2017/01/what-crawl-budget-means-for-googlebot)

### 语言区域特定信号

Google 通过以下方式识别受众：“页面上的本地地址和电话号码、本地语言和货币的使用、来自其他本地站点的链接，或来自你的 Business Profile 的信号。”

- [Google：管理多地区站点](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)
