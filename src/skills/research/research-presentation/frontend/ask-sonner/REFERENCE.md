---
name: ask-sonner
description: Sonner（React toast 库）指南——安装并接好 Toaster、选对 toast() 调用、promise 与 loading toast、更新、关闭与常驻 toast、样式、主题与图标、定位与多个 toaster。在使用 Sonner 或排查其问题时使用——toast 不出现、出现两次、丢失样式、忽略 Tailwind class、被模态框挡住，或不跟随深色模式。
---

# 使用 Sonner

这是 [Sonner](https://sonner.emilkowal.ski) 这个 toast 库的指南技能。当任务涉及 Sonner——接线、渲染 toast、给它们加样式，或修复它们——先从这个文件回答。`<Toaster />` 和 `toast()` 的完整 props 表在 [API.md](API.md)；当需要确切的 prop 名、类型或默认值时读它。

## 安装配置

两块，且只有两块：

1. **一个 `<Toaster />`，只挂载一次**，尽量靠近根节点（Next.js 里是 `layout.tsx`——它在服务端组件里也能工作）。永远不要按页面渲染或有条件地渲染；多挂载一个 Toaster 会让每个 toast 都重复一份。
2. **从客户端代码调用 `toast()`**——事件处理器、effect、回调。它是一个普通函数，不需要 hook 或 provider，但它在服务端什么都不做：在 server action 里返回结果，然后在接收它的客户端代码里调用 `toast()`。

```jsx
import { Toaster } from 'sonner'; // once, in layout
import { toast } from 'sonner';   // anywhere client-side
```

## 选对调用

| 你想要 | 调用 |
| --- | --- |
| 纯文本消息 | `toast('Title')`——加 `{ description }` 作为第二行 |
| 成功／错误／信息／警告图标 | `toast.success('…')`、`toast.error('…')` 等 |
| 自己管理状态时的 spinner | `toast.loading('…')`，然后按 id 更新它 |
| 与 promise 绑定的 loading → 成功／失败 | `toast.promise(promise, { loading, success, error })`——success/error 接受接收 resolve 值／错误的函数 |
| 做某件事的按钮 | `{ action: { label, onClick } }`——除非 `onClick` 调用 `event.preventDefault()`，否则会关闭 toast；`cancel` 是次级变体 |
| 自定义 JSX，保留默认 toast 外壳 | `toast(<jsx />)` |
| 自定义 JSX，完全不要样式 | `toast.custom((t) => <jsx />)`——无头，`t` 给你用于关闭的 id |

## 配方

**更新一个 toast**——用相同的 `id` 再调一次 `toast()`；只有你传入的 props 会变。切换到 `toast.success(…, { id })` 会改变类型。这就是不用 `toast.promise` 实现 loading → 成功流程的方式：

```jsx
const id = toast.loading('Uploading…');
toast.success('Uploaded', { id });
```

**常驻**——`{ duration: Infinity }`。**关闭**——`toast.dismiss(id)`，或 `toast.dismiss()` 关闭全部。**读取活跃的 toast**——在 React 里用 `useSonner()`，之外用 `toast.getActiveToasts()`。

**文字里的链接或组件**——给标题或描述传一个函数：`toast(() => <a href="…">View</a>)`。

**多个 toaster**——给每个一个 `id`，并用 `toast('…', { toasterId: 'canvas' })` 定位。没有 `toasterId` 时，每个 toaster 都会渲染这个 toast。

**关闭回调**——`onDismiss` 在点关闭按钮或滑动时触发；`onAutoClose` 在超时时触发。它们是分开的；没有单一的"已关闭"回调。

## 样式——逐级上升的阶梯

只爬到改动所需的那一级；直接跳到最高级也没问题（那是推荐的最终状态），但卡在中间不行。

1. **默认值**——再加上 Toaster 上的 `richColors` 以获得彩色的成功／错误，`invert` 以反转主题。
2. **内联微调**——Toaster 上的 `toastOptions={{ style: {…} }}` 作用于所有 toast，或在每次 `toast()` 调用里传 `style`。
3. **各部件的 class**——`toastOptions={{ classNames: { toast, title, description, actionButton, cancelButton, closeButton } }}`。Sonner 注入的样式在层叠中胜出，所以每个 class 都需要 `!important`（Tailwind：`!text-red-900`）。如果你要给不止几处标 `!important`，停下——走无头方案。
4. **无头**——`toast.custom()` 配你自己的 JSX，保留 Sonner 的定位、堆叠和滑动。这是设计系统 toast 的推荐做法：把它包进你自己的 `toast()` 抽象里。（`unstyled: true` 是半途方案，但同样的功夫下无头给你更多控制。）

**图标**——用 Toaster 的 `icons` prop 按类型替换默认值，用 `icon` 按单个 toast 替换，用 `null` 移除。

**主题**——`theme` 默认是 `'light'`，且不跟随系统。传 `theme="system"`，或接上你的主题 provider：来自 `next-themes` 的 `<Toaster theme={resolvedTheme} />`。

## 故障排查

| 症状 | 原因 → 修复 |
| --- | --- |
| Toast 从不出现 | 没有挂载 `<Toaster />`，或它被卸载了（条件渲染、按页面放置）。在根节点挂载一个。如果从 server action 调用：`toast()` 只在客户端有效——在客户端用 action 的结果调用它。 |
| 同一个 toast 出现两次 | 挂载了两个 Toaster（layout **和** page）——保留一个。或者 `toast()` 在 React StrictMode 开发期双调用的 effect 里被触发——改为从事件处理器触发，或传一个稳定的 `id` 让第二次调用是更新而不是重复。 |
| Tailwind/CSS class 没有效果 | 默认样式覆盖了它们。标记为 `!important`，或使用 `unstyled` / 无头（见上面的阶梯）。 |
| Toast 完全没有样式（常见于 Astro、view transitions） | Sonner 注入的样式表丢了——在 layout 里显式引入：`import 'sonner/dist/styles.css'`。 |
| Shadow DOM 里没有样式 | 样式落在 `document.head` 而不是 shadow root。把文本包含 `[data-sonner-toaster]` 的那个 style 标签复制进 shadow root。 |
| Toast 被模态框／浮层挡住，或被裁切 | 某个祖先创建了层叠上下文（`transform`、`filter`、`overflow`），或浮层的 z-index 高于 toaster。把 `<Toaster />` 移到文档根节点，放在任何 dialog/portal 容器之外。 |
| 深色模式被忽略 | `theme` 默认是 `'light'`——设置 `theme="system"` 或传入解析后的主题（见上面的主题部分）。 |
| 成功／错误显示为灰色而不是绿色／红色 | 那是默认行为。给 Toaster 加 `richColors`。 |
| Toast 永不关闭 | `duration: Infinity`、`dismissible: false`，或一个永不 settle 的 `toast.promise`——loading toast 会永远等下去。 |
| `toast.promise` 卡在 loading | 它的第一个参数需要是一个 promise（或返回 promise 的函数），而且这个 promise 必须真的 resolve/reject。 |
| 滑动关闭方向不对／不工作 | 方向由 `position` 推导。用 Toaster 上的 `swipeDirections` 覆盖。 |
| Toast 出现在每个 toaster 里 | 多个 toaster 需要指定目标：给每个 Toaster 一个 `id`，并在 `toast()` 调用里传 `toasterId`。 |
| 移动端 toast 离屏幕边缘太近 | `offset`（桌面，默认 32px）和 `mobileOffset`（<600px，默认 16px）——数字、CSS 字符串，或按边的对象。 |
