# 工作台技能

在对话框输入 `/`，按名称或用途搜索技能。例如，输入 `/查新` 或 `/轻量评审` 选择 `/skill:research`，输入 `/办公` 或 `/PPT` 选择 `/skill:document-workbench`。选中后写下具体任务。也可以直接描述需求，由助手选择适用的技能。

在「设置 → 技能」管理开关。同名技能按工作区、个人、内置的顺序选择第一个已启用的版本。

## 内置入口

| 命令名 | 适用任务 |
|---|---|
| [research](src/skills/research/SKILL.md) | 查新、选题、实验设计、科研工具、论文写作、配图、投稿与评审 |
| [paper-discovery](src/app/conversations/skills/paper-discovery/SKILL.md) | 查找、核对与获取论文，在工作区标记论文 |
| [paper-translation](src/app/translation/skills/paper-translation/SKILL.md) | 论文翻译 |
| [document-workbench](src/app/reader/skills/document-workbench/SKILL.md) | [办公文档与 PDF](src/app/reader/skills/document-workbench/documents/REFERENCE.md)、TeX 工程、Markdown、CSV／TSV 与 Excel 阅读、HTML 可视化与实时实验看板 |
| [writing](src/skills/writing/SKILL.md) | 中文与英文写作、说明文、技术文档、编辑和风格调整 |
| [diagram-design](src/skills/diagram-design/SKILL.md) | 数据图选型、方法示意图和系统结构图 |
| [software](src/skills/software/SKILL.md) | 实验脚本、基线复现、数据处理、指标计算与验证 |
| [browser-use](src/skills/browser-use/SKILL.md) | 操作已打开的 Chrome 或 Edge 页面，使用登录状态、筛选动态表格、截图和下载附件 |
| [workbench-guide](src/app/settings/skills/workbench-guide/SKILL.md) | 工作台使用与配置 |
| [skill-installer](src/app/settings/skills/skill-installer/SKILL.md) | 加装个人或工作区技能 |

## 科研手册

以下手册共用 `/skill:research` 和一个设置开关。助手先读取科研目录，再按任务选读手册。例如，发送 `/skill:research 请对这份论文做轻量评审，重点检查因果表述`，即可指定评审范围。

| 任务 | 手册 |
|---|---|
| 检索与选题 | [论文检索](src/skills/research/search/REFERENCE.md)、[创新点核查](src/skills/research/novelty/REFERENCE.md)、[研究想法](src/skills/research/idea/REFERENCE.md) |
| 研究设计与实验 | [博导科研指导](src/skills/research/supervisor-skills/REFERENCE.md)、[科研工具](src/skills/research/scientific-tools/REFERENCE.md) |
| 写作与配图 | [论文写作](src/skills/research/writing/REFERENCE.md)（含[跨领域方法迁移](src/skills/research/writing/method-transfer-paper/SKILL.md)）、[PaperCash](src/skills/research/papercash/REFERENCE.md)、[获奖论文写作与配图](src/skills/research/bestpaper-writing/REFERENCE.md)、[科研绘图](src/skills/research/scientific-figure-making/REFERENCE.md) |
| 筛选、修订与投稿 | [文献筛选、引文核验、论文修订与审稿回复](src/skills/research/academic-research-suite/REFERENCE.md)、[论文、代码、基金与预分析计划评审](src/skills/research/ai-research-feedback/REFERENCE.md) |

## 安装与运行

`npm install` 安装内置技能。修改源码后，从项目根目录运行 `node src/app/install.mjs` 更新安装副本，重新打开技能设置，在新对话中验证。默认安装目录为 `.runtime/templates/`，个人技能位于 `.runtime/data/skills/`，工作区技能位于相应工作区的 `.pi/skills/`。

### 使用已登录的浏览器

在工作台后端所在电脑上打开目标页面。在对话框输入 `/浏览器`，选中 `/skill:browser-use`，写明浏览器、网页和要做的操作。例如「在 Chrome 打开的这篇论文页面里展开补充材料，下载附录到当前工作区」。通过 Remote Everything 访问时，控制的是后端电脑上的浏览器，授权提示也在那台电脑上。

使用支持远程调试授权的桌面浏览器，在 Chrome 中打开 `chrome://inspect/#remote-debugging`，或在 Edge 中打开 `edge://inspect/#remote-debugging`。启用远程调试，收到本次连接请求后再允许。浏览器授予的是整个实例的调试权限，请仅对可信工作台授权。结束后可在同一页面关闭远程调试。

工作台使用项目内的 Playwright 连接，无需安装扩展。连接条件与操作示例见[桌面浏览器手册](src/skills/browser-use/desktop.md)。[原版 Browser Use 手册](src/skills/browser-use/GUIDE.md)中的独立命令和云服务按需配置。

### 可选依赖

办公渲染器、数据库账号和模型服务按实际任务配置。任务委派和外部操作需按授权进行。

办公技能的结构检查只需 Python 标准库。示例和可选的渲染依赖见[办公技能说明](src/app/reader/skills/document-workbench/documents/README.md)。检索脚本需要 Python 和 `requests`，OpenReview 另需 `openreview-py`。在独立环境中使用检索、PaperCash 和 Matplotlib，可以从项目根目录执行以下命令。macOS 和 Linux 使用 `python3` 创建环境，将第二行解释器路径换成 `.runtime/env/research/bin/python`。

```powershell
python -m venv .runtime/env/research
.runtime/env/research/Scripts/python.exe -m pip install -r src/skills/research/papercash/requirements.txt matplotlib
```

## 来源与维护

- [共享仓库的 57e45f8 版本](https://github.com/hxaxd/skills/tree/57e45f8620241635bb0aa5c943979ceca958ecc6/skills)提供 `browser-use`、`diagram-design`、`writing` 和 `software`。来源路径 `skills/<家族>/` 对应工作台 `src/skills/<家族>/`。
- [共享库科研目录 1e717f7](https://github.com/hxaxd/skills/tree/1e717f7e524457d47ff8dd37aa3b567764564723/skills/research) 对应工作台 `src/skills/research/`。Pi 发现该目录的 `SKILL.md` 后即停止向下扫描，由手册链接组织内部资料。
- [documents](https://github.com/magnus919/agent-skills/tree/40d68483ff04e9f34487df1f06927aa717593cda/documents) 来自 Magnus Hedemark 的开源技能库，作为[文档与阅读区](src/app/reader/skills/document-workbench/SKILL.md)的办公文档手册随附[上游 MIT 许可证](src/app/reader/skills/document-workbench/documents/LICENSE.md)。
- 各家族和素材保留自己的许可与署名。分发前特别核对[科研绘图](src/skills/research/scientific-figure-making/LICENSE)、[论文修订与筛选](src/skills/research/academic-research-suite/LICENSE)和[博导科研技能](src/skills/research/supervisor-skills/LICENSE)中的非商业条款。另见[图形素材来源](src/skills/diagram-design/THIRD_PARTY_LICENSES.md)。

引入或更新时，以整个家族为单位核对来源文件清单与内容。把工作台的搜索关键词、技能发现路径和安装逻辑放在 `src/app/skills/`。在工作台整理出的通用改动可以单独回传。以下示例从工作台根目录导出论文写作手册的改动，并在来源仓库检查适用性。

```sh
git diff --relative=src --binary --output="<补丁绝对路径>" <整理前提交> <整理后提交> -- src/skills/research/writing
git -C "<来源仓库根目录>" apply --check "<补丁绝对路径>"
```

核对补丁后，在来源仓库应用选定改动并复验。两边各自提交，安装时不自动同步。
