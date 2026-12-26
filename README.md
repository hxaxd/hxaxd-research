<div align="center">

# hxaxd-research

<p><b>中文</b> &nbsp;·&nbsp; <a href="README.en.md">English</a></p>

<h3>在移动设备上，用语音推进整个科研过程。</h3>

<p>自己的电脑 · 自己的网络 · 自己的算力</p>

<p>
  <a href="#快速开始"><b>开始使用</b></a> &nbsp;·&nbsp;
  <a href="#为什么选择它">为什么选择它</a> &nbsp;·&nbsp;
  <a href="#从一个研究问题开始">使用示例</a> &nbsp;·&nbsp;
  <a href="https://github.com/hxaxd/hxaxd-research/issues">反馈与建议</a>
</p>

<sub>浏览器使用 &nbsp; / &nbsp; ChatGPT 订阅 &nbsp; / &nbsp; <a href="https://github.com/hxaxd/remote-everything">Remote Everything</a> 提供移动设备支持 &nbsp; / &nbsp; 横屏平板适配</sub>

</div>

找论文、翻译论文、学懂论文，围绕自己的想法设计实验、写代码、运行并分析结果，最后写成论文、投稿与发表。hxaxd-research 的目标，是让你在任何能接入自己研究环境的地方，拿起移动设备、开口说出需求，就能和 AI 一起推进这条完整的科研链路。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/workbench-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/workbench-light.png">
  <img src=".github/assets/workbench-light.png" alt="科研工作台：左侧组织材料，中间阅读带公式和表格的文档，右侧引用原文与 AI 讨论">
</picture>

<p align="center"><sub>乏善可陈，但是熟悉而舒适的界面。</sub></p>

你在移动设备上阅读、提问和作决定，AI 在你自己的电脑上处理文件、运行代码，使用你的网络和算力，并将成果展示给你。

## 为什么选择它

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>随身接入自己的研究环境</h3>
      <p>通过 <a href="https://github.com/hxaxd/remote-everything">Remote Everything</a>，在移动设备的浏览器中接入自己的电脑，文件和实验仍留在原来的研究环境里。</p>
    </td>
    <td width="50%" valign="top">
      <h3>看着材料，直接开口推进</h3>
      <p>读到有疑问的地方，直接开口和助手讨论，不必离开手头的材料。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>拿起平板，舒适地读下去</h3>
      <p>在横屏平板上并排阅读不同文档，对照论文里的方法与结论。</p>
    </td>
    <td width="50%" valign="top">
      <h3>复用已经在用的 ChatGPT 订阅</h3>
      <p>用符合条件的 ChatGPT 订阅额度，继续读论文、做实验。</p>
    </td>
  </tr>
</table>

### 论文翻译的两个核心设计

1. **优先拿到原始内容，再翻译与重新编译。** 寻找论文的 TeX 工程或官方 HTML，直接翻译成中文：TeX 保留工程结构并重新编译，HTML 翻译后重新渲染。只有找不到这些来源、仅有 PDF 时，才使用 OCR。尽量从源头保留准确的文本、公式、引用和章节关系，减少识别与版面重建带来的误差。
2. **把原始文本交给强模型，译出准确、易懂且有学术品味的中文。** 结合全文上下文理解概念与论证，保持术语一致，保留原文的逻辑与细节，同时让中文表达自然、清晰，便于真正读懂论文。

## 快速开始

### Windows 安装包

[下载在线安装包](https://github.com/hxaxd/hxaxd-research/releases/latest/download/hxaxd-research-windows-x64-online.exe) · [下载离线安装包](https://github.com/hxaxd/hxaxd-research/releases/latest/download/hxaxd-research-windows-x64.exe) · [SHA-256 校验值](https://github.com/hxaxd/hxaxd-research/releases/latest/download/SHA256SUMS.txt)

适用于 64 位 Windows。在线版会下载并校验同一版本的离线包。离线版已包含运行环境和工作台，双击安装即可，无需预装 Node.js、Git 或智能体。

从开始菜单打开 **hxaxd-research**。登录时默认自动启动，可在安装时取消，也可以右键托盘图标随时切换。关闭浏览器后工作台继续运行，从托盘选择「退出工作台」即可停止。升级前先退出，再运行新版安装包。配置和数据默认放在 `%LOCALAPPDATA%\hxaxd-research\.runtime`，卸载时保留。

### 让智能体安装

把下面这段发给能操作目标电脑的智能体。

> 帮我安装并启动 https://github.com/hxaxd/hxaxd-research 。先读仓库根目录的 AGENTS.md 和工作台维护技能，保留已有数据。完成后告诉我访问地址、数据位置和启停方法。

Linux 默认使用当前用户的 systemd 服务。已有 Remote Everything 等进程管理器时，复用原来的启动入口。具体步骤见[维护技能](src/maintenance/skills/workbench-maintenance/SKILL.md)。

### 第一次使用

在运行工作台的电脑打开 **<http://127.0.0.1:8642>**，进入「设置 → 模型」登录 ChatGPT 或配置模型供应商。模型连接和云端推理需要相应的网络与账号。翻译、OCR 和 TeX 编译环境按需安装。

<details>
<summary>从源码运行与开发</summary>

准备 Git 和 Node.js 24+，在仓库根目录执行。

```sh
npm run setup
npm start
```

`npm run setup` 按锁文件安装依赖、更新模板并构建生产版本。配置见 `config.default.jsonc`，实际运行使用 `.runtime/config.jsonc`。开发用 `npm run dev`。按[开发与发布](src/maintenance/skills/workbench-maintenance/SKILL.md#开发与发布)准备好翻译环境和浏览器后，运行 `npm run check` 构建并完整检查工作台。Windows 打包会自动执行这一步。

</details>

## 从一个研究问题开始

1. 新建工作区，导入与问题相关的材料。
2. 边读边问，遇到疑问就开口和助手讨论。
3. 把讨论整理成笔记或草稿，在同一工作区接着做。

<details>
<summary><b>找论文 → 翻译 → 一起读懂</b></summary>

> 帮我找与小目标检测相关的论文，下载到工作区，挑一篇最值得先读的打开。

> 直接翻译这篇论文，然后我们从方法部分开始一节一节读。

</details>

<details>
<summary><b>一个想法 → 设计实验 → 编码验证</b></summary>

> 我想把刚才讨论的模块换成这个方案。先帮我设计一个能验证它的最小实验，我们确定后就写代码运行。

在阅读区打开 CSV、TSV 或 Excel 文件，选中一段数据就能引用到对话。CSV 和 TSV 也可以切到源码编辑。

> 帮我看一下提升主要来自哪几组实验。把准确率和耗时放在一张图里，让我能对照原表看。

助手可以把图表做成 HTML 文件。点击回复里的链接，在阅读区并排查看原表和图表。需要交互时，确认页面来源可信后再运行脚本。

</details>

<details>
<summary><b>文献与实验记录 → 论文草稿</b></summary>

> 根据已有文献、代码和实验记录，整理方法与实验部分的初稿，标出缺少证据的结论，一起修改论文。

</details>

### 调整字体和布局

在「设置 → 字体」分别调整界面、阅读、对话和代码。界面字号是全局基准，其余区域可以单独缩放。选「自定义字体」后输入设备上已安装的字体名称。支持读取本机字体的浏览器还可以点「从本机选择」授权列出字体。字体列表只在本机使用。

阅读设置作用于 Markdown 正文，PDF 和网页保留原有排版。「设置 → 外观」可调整列表与消息间距、圆角和动效。「设置 → 常规」可缩放整个界面。这些偏好保存在当前浏览器，手机和电脑可以分别设置。

### 服务重启后继续任务

服务重启会中断当前回答。回到原对话，点「继续」或直接发消息即可接着讨论。未回答的问题可以在输入框里直接回复。排队消息会保留，点「继续发送」或等新一轮回答完成后按顺序发送。

## 使用技能

在对话框输入 `/` 搜索技能，例如输入 `/查新` 或 `/轻量评审` 选择科研总入口 `/skill:research`，输入 `/办公` 选择 `/skill:document-workbench` 处理 Word、Excel、PowerPoint 或 PDF 文件。输入 `/浏览器` 可[操作工作台所在电脑已登录的 Chrome 或 Edge](SKILLS.md#使用已登录的浏览器)。在「设置 → 技能」管理内置、个人和工作区技能。参阅[技能目录、可选依赖与维护方法](SKILLS.md)。

## 资料与使用范围

<details>
<summary><b>资料保存、模型调用与运行权限</b></summary>

- **本地保存**：材料、对话与模型凭据默认保存在 `.runtime/data/`。
- **模型调用**：使用云端服务时，相关上下文会发送给你选择的供应商。
- **个人使用**：平台无需注册账号，默认仅监听本机。Agent 可访问运行账号有权操作的文件和程序。

</details>

## 参与项目

欢迎在 [Issues](https://github.com/hxaxd/hxaxd-research/issues) 分享科研使用场景或反馈问题，也欢迎贡献代码。

[界面设计](DESIGN.md)说明各窗格怎样配合。[浏览器测试](tests/browser/run.mjs)按用户操作列出预期行为。[接口测试](tests/api)覆盖工作区、材料、对话、模型和语音，[命令行测试](tests/commands)覆盖安装、配置、模型调用、引文和论文翻译。可以只跑一组，例如 `npm run test:node -- tests/api/conversations`。

<p align="center">
  <a href="LICENSE">MIT License</a> &nbsp;·&nbsp; © 2026 hxaxd
</p>
