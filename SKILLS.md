# 工作台技能

在对话框输入 `/`，按名称或用途搜索技能。例如，输入 `/查新` 或 `/轻量评审` 选择 `/skill:research`，输入 `/办公` 或 `/PPT` 选择 `/skill:document-workbench`。选中后写下具体任务。也可以直接描述需求，由助手选择适用的技能。

在「设置 → 技能」管理开关。同名技能按工作区、个人、内置的顺序选择第一个已启用的版本。

## 内置入口

| 命令名 | 适用任务 |
|---|---|
| [research](src/skills/research/SKILL.md) | 文献调研、选题与查新、方法与实验设计、实验执行与分析、论文写作、绘图、评审和 K-Dense 科研工具 |
| [paper-discovery](src/app/conversations/skills/paper-discovery/SKILL.md) | 论文检索、版本核实、引文追踪、获取原文与配套资料，在工作区标记论文。可输入 `/论文检索`、`/找论文` 或 `/论文查询` |
| [paper-translation](src/app/translation/skills/paper-translation/SKILL.md) | 论文翻译 |
| [document-workbench](src/app/reader/skills/document-workbench/SKILL.md) | [办公文档与 PDF](src/app/reader/skills/document-workbench/documents/REFERENCE.md)、TeX 工程、Markdown、CSV／TSV 与 Excel 阅读、HTML 可视化与实时实验看板 |
| [writing](src/skills/writing/SKILL.md) | 中文与英文写作、说明文、技术文档、编辑和风格调整 |
| [diagram-design](src/skills/diagram-design/SKILL.md) | 数据图选型、方法示意图和系统结构图 |
| [software](src/skills/software/SKILL.md) | 实验脚本、基线复现、数据处理、指标计算与验证 |
| [browser-use](src/skills/browser-use/SKILL.md) | 操作已打开的 Chrome 或 Edge 页面，使用登录状态、筛选动态表格、截图和下载附件 |
| [workbench-guide](src/app/settings/skills/workbench-guide/SKILL.md) | 工作台使用与配置 |
| [skill-installer](src/app/settings/skills/skill-installer/SKILL.md) | 加装个人或工作区技能 |

## 科研手册

以下手册共用 `/skill:research` 和一个设置开关。[科研总入口](src/skills/research/SKILL.md)集中说明科研哲学，按研究问题组织方法。需要专业工具时，查阅[上游手册的选用原则和索引](src/skills/research/scientific-tools/REFERENCE.md)。

Pi 在初始提示中只列出启用的顶层入口。进入科研后，助手按研究问题选择方法，常用工具从[科研工具索引](src/skills/research/scientific-tools/REFERENCE.md)直达，其他工具通过[本地搜索](src/skills/research/scientific-tools/scripts/skill-search.mjs)从 [K-Dense 完整目录](src/skills/research/k-dense/docs/skills.md)中查找。找到后再读取具体手册。依赖、数据、账号和算力按任务准备。

| 任务 | 手册 |
|---|---|
| 调研、选题与查新 | [文献调研](src/skills/research/literature-survey/SKILL.md)（含系统综述的文献筛选）、[研究想法的生成与验证](src/skills/research/research-idea/SKILL.md)（含[创新模式](src/skills/research/research-idea/innovation-patterns.md)） |
| 方法与实验 | [方法设计](src/skills/research/method-design/SKILL.md)、[实验设计](src/skills/research/experiment-design/SKILL.md)、[实验执行与分析](src/skills/research/experiment-execution/SKILL.md) |
| 写作与配图 | [论文写作](src/skills/research/writing/REFERENCE.md)（含[跨领域方法迁移](src/skills/research/writing/method-transfer-paper/SKILL.md)）、[科研绘图与论文主图](src/skills/research/research-figures/SKILL.md) |
| 论文形态审查 | 输入 `/形态审查` 或 `/参考文献数量`，对照目标刊会要求和同类论文，[逐项检查](src/skills/research/paper-review/SKILL.md)结构与篇幅、引文、图表、版面和投稿材料，汇报每项结果 |
| 评审与修订 | [内容评审](src/skills/research/paper-review/content.md)（含轻量初审）、[论文与代码核对](src/skills/research/paper-review/code.md)、[修订、审稿回复与复审](src/skills/research/paper-review/revision.md) |

## 安装与运行

`npm install` 安装内置技能。修改源码后，从项目根目录运行 `node src/app/install.mjs` 更新安装副本，重新打开技能设置，在新对话中验证。默认安装目录为 `.runtime/templates/`，个人技能位于 `.runtime/data/skills/`，工作区技能位于相应工作区的 `.pi/skills/`。

### 使用已登录的浏览器

在工作台后端所在电脑上打开目标页面。在对话框输入 `/浏览器`，选中 `/skill:browser-use`，写明浏览器、网页和要做的操作。例如「在 Chrome 打开的这篇论文页面里展开补充材料，下载附录到当前工作区」。通过 Remote Everything 访问时，控制的是后端电脑上的浏览器，授权提示也在那台电脑上。

使用支持远程调试授权的桌面浏览器，在 Chrome 中打开 `chrome://inspect/#remote-debugging`，或在 Edge 中打开 `edge://inspect/#remote-debugging`。启用远程调试，收到本次连接请求后再允许。浏览器授予的是整个实例的调试权限，请仅对可信工作台授权。结束后可在同一页面关闭远程调试。

工作台使用项目内的 Playwright 连接，无需安装扩展。连接条件与操作示例见[桌面浏览器手册](src/skills/browser-use/desktop.md)。[原版 Browser Use 手册](src/skills/browser-use/GUIDE.md)中的独立命令和云服务按需配置。

### 可选依赖

办公渲染器、数据库账号和模型服务按实际任务配置。任务委派和外部操作需按授权进行。

办公技能的结构检查只需 Python 标准库。示例和可选的渲染依赖见[办公技能说明](src/app/reader/skills/document-workbench/documents/README.md)。

[查找与获取论文](src/app/conversations/skills/paper-discovery/SKILL.md)可使用原生搜索和公开学术接口。数据库查询需要网络，支持 `curl` 等客户端。[科研工具](src/skills/research/scientific-tools/REFERENCE.md)中的论文查询脚本只需 Python 3.11 及以上版本的标准库。OpenAlex 普通翻页可匿名使用，深度游标翻页需要 `OPENALEX_API_KEY`。

输入 `/引文管理` 选择论文检索入口。工作台的[论文与引文脚本](src/skills/research/scientific-tools/REFERENCE.md#论文查询与引文管理)支持匿名翻页、批量提取标识符、保留引用键冲突的去重和跨章节引用统计。联网核对题录需要 `requests`，Google Scholar 检索另需 `scholarly`。

在独立环境中使用 Matplotlib 绘图，可以从项目根目录执行以下命令。macOS 和 Linux 使用 `python3` 创建环境，将第二行解释器路径换成 `.runtime/env/research/bin/python`。

```powershell
python -m venv .runtime/env/research
.runtime/env/research/Scripts/python.exe -m pip install matplotlib
```

## 来源与维护

### K-Dense

版本和许可见[科研工具来源](src/skills/research/scientific-tools/REFERENCE.md#来源)。`src/skills/research/k-dense/` 保存所选提交的完整 `skills/`、`docs/skills.md`、`LICENSE.md` 和 `CITATION.cff`。目录中的插图指南和工作流示例链接指向上游网站文档，可在[上游文档目录](https://github.com/K-Dense-AI/scientific-agent-skills/tree/main/docs)查阅。工作台的选择原则与专用脚本单独维护在 `scientific-tools/`。

更新时从上游仓库导出指定提交，解压到空目录，再整体替换 `k-dense/` 并更新来源链接。保留文件原名、内容和可执行权限。导出命令在上游仓库执行。

```sh
git -c core.autocrlf=false archive --format=tar -o k-dense.tar <提交号> skills docs/skills.md LICENSE.md CITATION.cff
```

在 Windows 上从工作台根目录用 PowerShell 记录上游标注为可执行的脚本。将 `$upstream` 和 `$revision` 分别设为上游仓库路径和所选提交号。

```powershell
$prefix = 'src/skills/research/k-dense'
$scripts = git -C $upstream ls-tree -r $revision -- skills | ForEach-Object {
  if ($_ -match '^100755 blob [0-9a-f]+\t(.+)$') { "$prefix/$($Matches[1])" }
}
if ($scripts) { git add --intent-to-add --chmod=+x -- $scripts }
```

用 `node src/app/install.mjs` 更新内置副本，运行 `python -B -m unittest discover -s tests/commands -p test_citations.py` 检查本地脚本。提交前核对工作台暂存区中 `k-dense/skills/` 的 Git 树与上游提交的 `skills/` 一致。

### 其他来源

- [共享仓库的 57e45f8 版本](https://github.com/hxaxd/skills/tree/57e45f8620241635bb0aa5c943979ceca958ecc6/skills)提供 `browser-use`、`diagram-design`、`writing` 和 `software`。来源路径 `skills/<家族>/` 对应工作台 `src/skills/<家族>/`。
- 工作台 `src/skills/research/` 整理自[共享库科研目录 1e717f7](https://github.com/hxaxd/skills/tree/1e717f7e524457d47ff8dd37aa3b567764564723/skills/research)。Pi 发现该目录的 `SKILL.md` 后即停止向下扫描，由手册链接组织内部资料。
- [创新模式](src/skills/research/research-idea/innovation-patterns.md)和科研手册中的部分研究方法改编自 Microsoft ResearchStudio 的 Idea Spark，见[来源与许可](src/skills/research/research-idea/THIRD_PARTY_NOTICES.md)。
- [论文评审](src/skills/research/paper-review/SKILL.md)中的部分方法整理自 Claes Bäckman 的科研评审工具，见[来源与许可](src/skills/research/paper-review/THIRD_PARTY_NOTICES.md)。
- 文献筛选、复现判断、改稿与复审参考了 Cheng-I Wu 的 [Academic Research Skills](https://github.com/Imbad0202/academic-research-skills-codex/tree/82725acb393c4410ac6f47634a7f51b40a162fa4/skills/academic-research-suite)，按工作台的科研任务重新编写。原作采用 [CC BY-NC 4.0 许可](https://creativecommons.org/licenses/by-nc/4.0/)。
- [documents](https://github.com/magnus919/agent-skills/tree/40d68483ff04e9f34487df1f06927aa717593cda/documents) 来自 Magnus Hedemark 的开源技能库，作为[文档与阅读区](src/app/reader/skills/document-workbench/SKILL.md)的办公文档手册随附[上游 MIT 许可证](src/app/reader/skills/document-workbench/documents/LICENSE.md)。
- 各家族和素材保留自己的许可与署名。另见[图形素材来源](src/skills/diagram-design/THIRD_PARTY_LICENSES.md)。

引入或更新时，以整个家族为单位核对来源文件清单与内容。把工作台的搜索关键词、技能发现路径和安装逻辑放在 `src/app/skills/`。在工作台整理出的通用改动可以单独回传。以下示例从工作台根目录导出论文写作手册的改动，并在来源仓库检查适用性。

```sh
git diff --relative=src --binary --output="<补丁绝对路径>" <整理前提交> <整理后提交> -- src/skills/research/writing
git -C "<来源仓库根目录>" apply --check "<补丁绝对路径>"
```

核对补丁后，在来源仓库应用选定改动并复验。两边各自提交，安装时不自动同步。
