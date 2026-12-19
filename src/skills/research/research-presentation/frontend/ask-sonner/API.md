# Sonner API 参考

精确的 props、类型和默认值。传给 `toast()` 的选项会覆盖通过 Toaster 的 `toastOptions` 设置的相同选项。

## `<Toaster />`

| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `theme` | `string` | `'light'` | `'light'`、`'dark'` 或 `'system'`。 |
| `richColors` | `boolean` | `false` | 让错误和成功状态色彩更丰富。 |
| `expand` | `boolean` | `false` | 默认展开 Toast（否则在悬停时展开）。 |
| `visibleToasts` | `number` | `3` | 可见 Toast 的数量。 |
| `id` | `string` | – | Toaster id，由 `toast()` 的 `toasterId` 选项指定目标。 |
| `position` | `string` | `'bottom-right'` | `top-left`、`top-center`、`top-right`、`bottom-left`、`bottom-center`、`bottom-right`。 |
| `closeButton` | `boolean` | `false` | 为所有 Toast 添加关闭按钮。 |
| `offset` | `string \| number \| object` | `'32px'` | 距屏幕边缘的偏移。对象形式按边设置：`{ bottom: '24px', right: '16px' }`。 |
| `mobileOffset` | `string \| number \| object` | `'16px'` | 屏幕宽度 < 600px 时的偏移。 |
| `swipeDirections` | `array` | 基于 position | 允许的滑动关闭方向。 |
| `dir` | `string` | `'ltr'` | 文本方向。 |
| `hotkey` | `string` | `⌥/alt + T` | 聚焦 Toast 区域的键盘快捷键。 |
| `invert` | `boolean` | `false` | 浅色模式下显示深色 Toast，反之亦然。 |
| `toastOptions` | `object` | – | 应用于每个 Toast 的默认选项（即下面任何 `toast()` 选项）。 |
| `gap` | `number` | `14` | 展开时 Toast 之间的间距。 |
| `icons` | `object` | – | 替换默认图标：`{ success, info, warning, error, loading }`；设为 `null` 可移除某个图标。 |

## `toast()` 选项

`toast(message, options)` —— message 是字符串、JSX 或返回 JSX 的函数。返回该 Toast 的 id。

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `description` | `ReactNode` | – | 渲染在标题下方；也接受返回 JSX 的函数。 |
| `closeButton` | `boolean` | `false` | 添加关闭按钮。 |
| `invert` | `boolean` | `false` | 浅色模式下显示深色 Toast，反之亦然。 |
| `duration` | `number` | `4000` | 自动关闭前的毫秒数。`Infinity` 会持久保留该 Toast。 |
| `position` | `string` | `'bottom-right'` | 该 Toast 的位置。 |
| `dismissible` | `boolean` | `true` | 若为 `false`，用户无法关闭该 Toast。 |
| `icon` | `ReactNode` | – | 文字前面的图标；设为 `null` 可移除默认图标。 |
| `action` | `ReactNode \| { label, onClick }` | – | 主按钮；点击会关闭 Toast，除非 `onClick` 调用了 `event.preventDefault()`。 |
| `cancel` | `ReactNode \| { label, onClick }` | – | 次要按钮；点击会关闭 Toast。 |
| `actionButtonStyle` | `object` | `{}` | 主按钮的样式。 |
| `cancelButtonStyle` | `object` | `{}` | 次要按钮的样式。 |
| `id` | `string` | – | 自定义 id；用相同 id 再次调用 `toast()` 会更新现有 Toast。 |
| `testId` | `string` | – | 渲染为 `data-testid`，用于 e2e 测试。 |
| `toasterId` | `string` | – | 在该 id 的 Toaster 中渲染此 Toast。 |
| `style` | `object` | – | Toast 的行内样式。 |
| `classNames` | `object` | – | 按部件设置类：`{ toast, title, description, actionButton, cancelButton, closeButton }`。除非使用 `unstyled`，否则需要 `!important`。 |
| `unstyled` | `boolean` | `false` | 移除所有默认样式。 |
| `onDismiss` | `(toast) => void` | – | 点击关闭按钮或滑走 Toast 时触发。 |
| `onAutoClose` | `(toast) => void` | – | 在 `duration` 后自动关闭时触发。 |
| `containerAriaLabel` | `string` | `'Notifications'` | Toast 容器的 ARIA 标签。 |

## 函数

| 函数 | 用途 |
| --- | --- |
| `toast(message, opts?)` | 渲染一个 Toast；返回其 id。 |
| `toast.success / .error / .info / .warning(message, opts?)` | 带对应图标的类型化 Toast。 |
| `toast.loading(message, opts?)` | 带 spinner 的 Toast；通过 id 更新它。 |
| `toast.promise(promise, { loading, success, error })` | 跟随 promise 的加载 Toast；`success`/`error` 接受字符串、JSX、针对结果的函数，或 Toast 选项对象。 |
| `toast.custom((t) => jsx, opts?)` | 无头 Toast —— 你的 JSX，Sonner 的行为。 |
| `toast.dismiss(id?)` | 关闭一个 Toast，或不传 id 时关闭全部。 |
| `toast.getActiveToasts()` | 所有活动 Toast，可在 React 之外使用。 |
| `useSonner()` | React hook，返回 `{ toasts }`。 |
