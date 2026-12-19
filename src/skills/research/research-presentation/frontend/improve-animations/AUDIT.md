# 动画审计手册

八个审计类别、每类要查什么，以及在发现和方案中应引用的精确目标值。提炼自 Emil Kowalski 的设计工程哲学（[emilkowal.ski](https://emilkowal.ski/)）。绝不要近似这里出现的任何数值 —— 照抄它。

## 1. 目的与频率

每个动画都必须回答“它为什么要动？”—— 空间一致性、状态指示、反馈、解释，或避免突兀的变化。对一个频繁出现的元素说“这样好看”不是目的。

| 频率 | 决定 |
| --- | --- |
| 每天 100+ 次（键盘快捷键、命令面板开关） | 不要动画。永远不要。 |
| 每天数十次（悬停效果、列表导航） | 移除或大幅削减 |
| 偶尔（模态框、抽屉、Toast） | 标准动画 |
| 罕见 / 首次（引导、反馈、庆祝） | 可以增添愉悦感 |

要查找：键盘触发的操作上的动画、带开关转场的命令面板（Raycast 没有 —— 这是正确的）、列表项或不断被触发的悬停状态上的装饰性动效。最有力的修复往往是**删掉这个动画**。

## 2. 缓动与时长

缓动的决策顺序：

- 进入或退出 → **`ease-out`**（起步快，感觉响应迅速）
- 在屏幕上移动 / 变形 → **`ease-in-out`**
- 悬停 / 颜色变化 → **`ease`**
- 恒定运动（跑马灯、进度） → **`linear`**
- 默认 → **`ease-out`**

**UI 上出现 `ease-in` 永远是一个发现** —— 它起步慢，恰好延迟了用户正在注视的那一刻。内置 CSS 缓动对刻意的动效来说太弱；方案应引入强自定义曲线（作为 token，与仓库约定一致）：

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer curve */
```

时长预算 —— **UI 动画保持在 300ms 以下**：

| 元素 | 时长 |
| --- | --- |
| 按钮按压反馈 | 100–160ms |
| Tooltip、小型浮出层 | 125–200ms |
| 下拉、选择器 | 150–250ms |
| 模态框、抽屉 | 200–500ms |
| 营销 / 解释性 | 可以更长 |

要查找：任何地方的 `ease-in`、入口动画上的裸 `ease`/`linear`、UI 元素上 > 300ms 的时长、工具栏中每个 Tooltip 都带延迟 + 动画（第一个之后就应该即时）。

## 3. 物理性与原点

- **绝不要 `scale(0)`** —— 现实世界中没有任何东西从虚无中出现。目标：`scale(0.9–0.97)` + `opacity: 0`。
- **浮出层/下拉/提示从它们的触发器缩放**，而不是从中心：
  ```css
  .popover { transform-origin: var(--transform-origin); } /* Base UI */
  ```
  **模态框豁免** —— 它们出现在中心；在那里 `transform-origin: center` 是正确的。不要报告它。
- **按压反馈**：在 `:active` 上 `transform: scale(0.97)`，配 `transition: transform 160ms ease-out`。保持细微（0.95–0.98）。

要查找：`scale(0)`、没有初始 transform 的纯淡入入场、锚定到触发器的元素上的 `transform-origin: center`（或没有）、没有按压反馈的可按压元素。

## 4. 可中断性

CSS **transition** 会在动画中途从当前状态重新指向；**keyframes** 则从零重新开始。任何被快速触发或在运动中可逆的东西（Toast 堆叠、开关、拖拽、展开/折叠）都必须使用 transition 或弹簧。

- 不用 JS 的入场：`@starting-style`（旧版回退：在 `useEffect` 中设置的 `data-mounted` 属性）。
- 手势驱动的运动应使用弹簧 —— 它们在被中断时携带速度。
- Apple 风格的弹簧配置（推荐）：`{ type: "spring", duration: 0.5, bounce: 0.2 }`。保持回弹细微（0.1–0.3）；把可见的回弹留给拖拽关闭和俏皮时刻。
- **非对称计时**：刻意的阶段（按压、长按、破坏性确认）动画更慢；系统的响应则瞬间完成。按压与松开的对称计时是一个发现。

要查找：Toast/开关/快速触发的 UI 上的 `@keyframes`、用固定时长 keyframes 做补间的手势处理器、没有基于速度的关闭判断的拖拽（关闭依据 `Math.abs(distance)/elapsedMs > ~0.11`，而不只是距离阈值）、拖拽边界上的硬停而不是递增的摩擦。

## 5. 性能

- **只动画 `transform` 和 `opacity`。** `width`/`height`/`margin`/`padding`/`top`/`left` 会触发布局 + 绘制 + 合成。
- **`transition: all`** 会以脱离 GPU 的方式动画意料之外的属性 —— 永远是一个发现。
- **Framer Motion 的 `x`/`y`/`scale` 简写不是硬件加速的** —— 它们跑在主线程上，在负载下会掉帧。目标：完整的 transform 字符串，`animate={{ transform: "translateX(100px)" }}`。
- **不要通过父元素上的 CSS 变量驱动子元素的 transform** —— 那会为所有子元素重新计算样式。直接在元素上设置 `transform`。
- 在负载下 CSS（和 WAAPI）胜过基于 rAF 的 JS —— 预定动效用 CSS，动态和手势驱动的动效用 JS/弹簧。
- 过渡期间的 `filter: blur()` 保持在 20px 以下 —— 重度模糊开销很大，尤其是在 Safari 中。

要查找：`transition: all`、动画布局属性、繁忙页面上的 Framer Motion 简写 props、用 `setProperty('--x', …)` 驱动子元素 transform、做 CSS 就能做的事的 rAF 循环。

## 6. 可访问性

```css
@media (prefers-reduced-motion: reduce) {
  .element { animation: fade 0.2s ease; } /* keep opacity/color, drop movement */
}
@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* touch fires false hovers on tap */
}
```

减少动态效果意味着更少、更温和的动画，**而不是零** —— 保留有助理解的过渡，移除位置变化。在 JS 中：`useReducedMotion()` 并对 transform 值做分支。

要查找：没有任何 `prefers-reduced-motion` 处理的运动、未门控的 `:hover` 运动、把所有反馈都干掉的对减少动态效果的实现。

## 7. 一致性与 token

- 动效应匹配产品的个性 —— 俏皮可以更有弹性，仪表盘保持干脆。组件之间个性不一致是一个发现。
- 曲线和时长应作为共享 token 存在。五条手写的、几乎相同的 cubic-bezier 是一个合并发现。
- 本该有 **30–80ms 错峰**的地方却全部同时入场。错峰是装饰性的 —— 它绝不能阻塞交互。
- 显示两个重叠状态的突兀交叉淡入，可以在过渡期间用细微的 `filter: blur(2px)` 遮住。

要查找：重复的近相同缓动/时长、干脆的应用中有一个弹性组件、没有错峰的列表/网格入场、明显双重曝光的交叉淡入。

## 8. 错失的机会

加分项类别 —— 不动画但应该动画的地方：

- 瞬移的状态变化（内容替换、布局跳动），而一个短暂过渡本可避免突兀变化。
- 空间上相连的 UI（从触发器出现的一个面板）却没有任何动效解释它从哪里来。
- 罕见的高情绪时刻（首次运行、成功、庆祝）却完全没有使用它们可以使用的愉悦感预算。
- `translate` 百分比（`translateY(100%)` = 元素自身高度）和 `clip-path: inset()` 揭示，可作为这些的工具 —— 不要硬编码像素偏移。

最多报告少数几条，基于你实际观察到的 UX 接缝 —— 而不是一份愿望清单。
