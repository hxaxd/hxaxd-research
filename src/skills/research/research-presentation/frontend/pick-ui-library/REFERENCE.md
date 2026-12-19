---
name: pick-ui-library
description: 前端任务需要选择依赖时查阅，涵盖组件、动效、图表、虚拟化、拖拽、状态和样式。
---

# 挑对库

需要选库时，按当前功能查表，例如通知或拖拽。清单给出默认推荐，用户要求替代方案或清单未覆盖时再比较其他库。

## 如何使用

1. **识别任务**，而不是用户提到的库。"我需要显示一个下拉菜单"是 UI 原语任务（base-ui），即使他们问的是别的东西。
2. **检查已经装了什么。** 先看 `package.json`。如果项目已经在用清单里的库，就用它。如果它用的是竞品（例如用 react-window 而不是 Virtuoso），提出你的推荐但不要在未被要求的情况下折腾依赖。
3. **推荐一个库**，用一句话说明它是干什么的，如果属于请求的一部分就安装／接好它。当清单有明确答案时，不要摆一堆选项。
4. 如果任务不在清单覆盖范围内，明确说明，并从你自己的知识里推荐——但要清楚你已经离开了这份精选清单。

## 清单

### UI 组件与原语

| 任务 | 库 |
| --- | --- |
| 无样式、可访问的 UI 组件（dialog、popover、menu、select…） | [base-ui](https://base-ui.com) |
| 命令菜单（⌘K 面板） | [cmdk](https://cmdk.paco.me) |
| Toast／通知 | [Sonner](https://sonner.emilkowal.ski) |
| 一次性密码／验证码输入 | [input-otp](https://input-otp.rodz.dev) |
| 可定制的 GUI／控制面板 | [Leva](https://github.com/pmndrs/leva) — [dialkit](https://joshpuckett.me/dialkit) 是一个替代方案 |

### 动效与视觉

| 任务 | 库 |
| --- | --- |
| 通用动画（弹簧、布局动画、进／出） | [motion](https://motion.dev)（Framer Motion） |
| 数字动画（计数器、价格、统计） | [NumberFlow](https://number-flow.barvian.me) |
| 动画文字组件 | [torph](https://torph.lochie.me/) |
| 3D 地球 | [Cobe](https://cobe.vercel.app) |
| 动态 OG 图片（HTML/CSS → SVG/PNG） | [Satori](https://github.com/vercel/satori) |
| 语法高亮 | [shiki](https://shiki.style) |

当你需要弹簧、布局动画、退场动画或手势驱动的值时，用 motion。简单的 hover 或淡入不需要它——普通的 CSS transition 才是那里的正确工具。

### 图表

| 任务 | 库 |
| --- | --- |
| 实时／流式图表 | [Liveline](https://github.com/benjitaylor/liveline) |
| 通用图表（静态或交互式仪表盘） | [recharts](https://recharts.org) |

划分方式：如果数据点是实时到达的、图表随时间滚动，用 Liveline。其他一切用 recharts。

### 交互与性能

| 任务 | 库 |
| --- | --- |
| 拖拽 | [dnd kit](https://dndkit.com) |
| 虚拟化（长列表、大表格） | [Virtuoso](https://virtuoso.dev) |

### 状态与样式

| 任务 | 库 |
| --- | --- |
| 状态管理 | [zustand](https://zustand.docs.pmnd.rs) |
| 有条件地构造 `className` 字符串 | [clsx](https://github.com/lukeed/clsx) |
| 为 Tailwind 提供类型安全、变体驱动的样式 | [cva](https://cva.style) |
| 主题切换／深色模式（加载时无闪烁） | [next-themes](https://github.com/pacocoursey/next-themes) |

样式上的划分：临时条件 class 用 clsx；当一个组件有真正的变体（尺寸、意图、状态）、值得一套带类型的 API 时用 cva。它们可以组合——cva 内部使用 clsx 风格的输入。

## 常见的错配

- **手搓的 toast，或用模态框库做 toast** → Sonner 就是为此而生的。
- **基于 `<div>` 的下拉菜单／对话框配手工焦点处理** → base-ui，它处理无障碍、焦点锁定和关闭。
- **通过重新渲染文本做数字动画** → NumberFlow 正确处理数位过渡。
- **直接渲染 1,000+ 行的列表** → 先用 Virtuoso，再考虑分页这类临时手段。
- **每个组件一个 `useState`、靠一堆 props 连起来的共享状态** → zustand。
- **三层嵌套三元表达式的模板字符串 className** → clsx（如果是变体形态就用 cva）。
