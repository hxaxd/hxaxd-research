# TeX 编译与环境

先调用 `get_workspace_context` 读取 `tex.root`（运行资源目录）、`tex.executable`（Tectonic 默认位置）、`tex.fonts`（字体目录）与 `tex.setupCommand`。返回路径不代表已经安装，编译前先检查实际程序是否可用。

## 按需准备环境

- 已有可用环境直接复用；缺失时先说明需要安装的内容及联网下载，经 `ask_user` 同意后再安装（本任务已有明确安装授权时不重复询问；不同意则说明未完成的步骤）。
- 默认环境包含 Tectonic（XeTeX 引擎）、基础资源缓存与中文字体，支持 Windows x64、Linux x64/arm64 和 macOS x64/arm64。优先直接展开执行 `tex.setupCommand`（或在 `projectRoot` 执行 `npm run tex:setup`）。
- 工程需要 LuaLaTeX、Biber、额外字体或辅助程序时，同样在取得同意后按需安装到 `tex.root` 内。
- **严格隔离**：下载的安装包、解压目录、程序、宏包、字体、虚拟环境、缓存、配置与临时目录全部放进 `tex.root`，仅通过当前进程环境变量引用，不写入系统目录或用户主目录缓存，不修改全局 PATH。用户源文件、译稿、PDF 与 `.log` 留在当前工作区。

## 使用 Tectonic 编译

将工作目录切到主 `.tex` 所在目录，并通过环境变量指向项目缓存与字体配置（先替换上下文返回的实际路径并创建输出目录）：

```powershell
$env:TECTONIC_CACHE_DIR = '<tex.root>/cache'
$env:FONTCONFIG_FILE = '<tex.root>/fonts.conf'
& '<tex.executable>' -b 'https://data1b.fullyjustified.net/tlextras-2022.0r0.tar' -Z 'search-path=<tex.fonts>' --keep-logs --synctex --outdir '../build' 'main.tex'
```

macOS／Linux 使用相同的参数和对应环境变量。

- **缓存与联网**：`--only-cached` 仅使用已有缓存；需下载缺失宏包时，遵循当前任务的安装授权。
- **参数注意**：`--pass tex` 只生成 XDV、不产出 PDF；可用 `--reruns` 控制重跑次数；保留 `.log` 和 `--synctex` 便于排错与定位。
- **中文排版**：项目自带字体位于 `tex.fonts`，无需依赖系统中文字体。使用 `ctex` 模板时设为 `fontset=none` 并显式指定字体：

```tex
\usepackage{xeCJK}
\setCJKmainfont{NotoSerifCJKsc-Regular.otf}
```

## 工程修改与排错闭环

1. 查找包含 `\documentclass` 和 `\begin{document}` 的主文件，读取其引用的子文件、模板和参考文献，保持 `\input`、图片与引用关系。
2. 翻译或大改前先编译原工程确认基线，再在独立副本目录保留原工程结构进行修改，不覆盖原工程。
3. 工程自带 `.bbl` 时，可在编译副本中把 `\bibliography{...}` 改为 `\input{已有文件.bbl}` 复用参考文献，保留引用键。
4. 翻译正文、标题和图注时保留公式、命令、引用键与标签，不用正则粗暴替换整套 TeX 语法。
5. **完成标准**：编译失败时读取 `.log` 定位实际错误、在副本中修正并重编，直至产出本次成功编译的新 PDF，不把旧 PDF 充当本次结果。
