# 动画标准参考

评审背后的精确数值、曲线和规则。在发现中引用这些，而不是近似。提炼自 Emil Kowalski 的设计工程哲学。

## 它应该动画吗？（频率表）

| 频率 | 决定 |
| --- | --- |
| 每天 100+ 次（键盘快捷键、命令面板开关） | 不要动画。永远不要。 |
| 每天数十次（悬停效果、列表导航） | 移除或大幅削减 |
| 偶尔（模态框、抽屉、Toast） | 标准动画 |
| 罕见 / 首次（引导、反馈、庆祝） | 可以增添愉悦感 |

**绝不要为键盘发起的操作做动画** —— 它们每天重复数百次；动画让它们感觉缓慢且脱节。（Raycast 没有开关动画 —— 对每天使用数百次的东西来说是正确的。）

动效的正当目的：空间一致性、状态指示、解释、反馈、避免突兀变化。对频繁出现的元素说“这样好看”不是正当目的。

## 缓动

决策顺序：
- 进入或退出 → **`ease-out`**（起步快，感觉响应迅速）
- 在屏幕上移动 / 变形 → **`ease-in-out`**
- 悬停 / 颜色变化 → **`ease`**
- 恒定运动（跑马灯、进度） → **`linear`**
- 默认 → **`ease-out`**

**UI 上绝不用 `ease-in`。** 它起步慢，恰好延迟了用户正在注视的那一刻。200ms 的 `ease-out` *感觉*比 200ms 的 `ease-in` 更快。

内置 CSS 缓动太弱。使用强自定义曲线：

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer curve (Ionic) */
```

在 [easing.dev](https://easing.dev/) 或 [easings.co](https://easings.co/) 找曲线 —— 不要从零手写。

## 时长

| 元素 | 时长 |
| --- | --- |
| 按钮按压反馈 | 100–160ms |
| Tooltip、小型浮出层 | 125–200ms |
| 下拉、选择器 | 150–250ms |
| 模态框、抽屉 | 200–500ms |
| 营销 / 解释性 | 可以更长 |

**规则：UI 动画保持在 300ms 以下。** 180ms 的下拉比 400ms 的更有响应感。更快的 spinner 让加载感觉更快（实际时间相同）。第一个之后的即时 Tooltip（跳过延迟 + 动画）让工具栏感觉更快。

## 物理性

- **绝不要 `scale(0)`。** 从 `scale(0.9–0.97)` + `opacity: 0` 开始。现实世界中没有任何东西从虚无中出现。
- **感知原点的浮出层。** 从触发器缩放，而不是从中心：
  ```css
  .popover { transform-origin: var(--transform-origin); } /* Base UI */
  ```
  **模态框豁免** —— 它们出现在视口中心，保持 `transform-origin: center`。
- **按钮按压反馈。** `:active` 上 `transform: scale(0.97)`，`transition: transform 160ms ease-out`。细微（0.95–0.98）。适用于任何可按压元素。

## 弹簧

它们模拟物理，所以感觉自然；没有固定时长 —— 它们按参数稳定下来。用于：带动量的拖拽、“有生命”的元素（灵动岛）、可中断的手势、装饰性的鼠标跟随。

```js
// Apple-style (easier to reason about) — recommended
{ type: "spring", duration: 0.5, bounce: 0.2 }

// Traditional physics (more control)
{ type: "spring", mass: 1, stiffness: 100, damping: 10 }
```

保持回弹细微（0.1–0.3）；大多数 UI 中避免回弹 —— 留给拖拽关闭和俏皮交互。弹簧在被中断时保持速度（keyframes 会从零重新开始），所以它们非常适合用户可能在运动中反向的手势。

鼠标交互：用 `useSpring` 做插值，而不是把值直接绑到鼠标位置（直接绑定 = 人工感、没有动量）。只在动效是装饰性时才这样做。

## 可中断性

CSS **transition** 可以被中断并在动画中途重新指向；**keyframes** 会从零重新开始。对于任何被快速触发的东西（不断添加的 Toast、开关），transition 更平滑。

```css
/* Interruptible — good for dynamic UI */
.toast { transition: transform 400ms ease; }

/* Not interruptible — avoid for dynamic UI */
@keyframes slideIn { from { transform: translateY(100%); } to { transform: translateY(0); } }
```

用 `@starting-style` 实现无需 JS 的入场：

```css
.toast {
  opacity: 1; transform: translateY(0);
  transition: opacity 400ms ease, transform 400ms ease;
  @starting-style { opacity: 0; transform: translateY(100%); }
}
```

旧版回退：`useEffect(() => setMounted(true), [])` + `data-mounted` 属性。

## 非对称计时

在用户做决定的地方慢，在系统响应的地方快。

```css
.overlay { transition: clip-path 200ms ease-out; }            /* release: fast */
.button:active .overlay { transition: clip-path 2s linear; }  /* press: slow, deliberate */
```

## 性能

- **只动画 `transform` 和 `opacity`** —— 它们跳过布局/绘制并运行在 GPU 上。`padding`/`margin`/`height`/`width`/`top`/`left` 会触发全部三个渲染步骤。
- **不要通过父元素上的 CSS 变量驱动子元素的 transform** —— 那会为所有子元素重新计算样式。直接在元素上设置 `transform`。
  ```js
  element.style.setProperty('--swipe-amount', `${d}px`); // bad: recalc on all children
  element.style.transform = `translateY(${d}px)`;        // good: only this element
  ```
- **Framer Motion 的简写不是硬件加速的。** `x`/`y`/`scale` 通过 rAF 跑在主线程上，在负载下会掉帧。使用完整的 transform 字符串：
  ```jsx
  <motion.div animate={{ x: 100 }} />                          // drops frames under load
  <motion.div animate={{ transform: "translateX(100px)" }} />  // hardware accelerated
  ```
- **在负载下 CSS 动画胜过 JS** —— 它们跑在主线程之外；当浏览器加载/执行脚本/绘制时，基于 rAF 的动画会卡顿。预定动效用 CSS，动态/可中断动效用 JS。
- **WAAPI** 提供 JS 控制力加 CSS 性能（硬件加速、可中断、无需库）：
  ```js
  element.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
    { duration: 1000, fill: 'forwards', easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
  ```

## Transform 与 clip-path

- **`translate` 百分比**相对于元素自身尺寸 —— `translateY(100%)` 不管尺寸如何都按元素高度移动（Sonner/Vaul 定位 Toast/抽屉的方式）。优先于硬编码 px。
- **`scale()` 也会缩放子元素**（字体、图标、内容）—— 对按压反馈来说是个特性。
- **3D**：`rotateX/Y` + `transform-style: preserve-3d` 可在不用 JS 的情况下实现深度/环绕/翻转。
- **`clip-path: inset(t r b l)`** 是强大的动画工具：每个值从该边向内侵蚀。用途：滚动揭示（`inset(0 0 100% 0)` → `inset(0 0 0 0)`）、长按删除覆盖层、无缝标签颜色过渡（复制并裁剪激活副本）、对比滑块。

## 手势与拖拽

- **动量关闭**：不要要求跨越距离阈值 —— 计算速度（`Math.abs(distance)/elapsedMs`）；若 `> ~0.11` 则关闭。一甩就应该足够。
- **边界阻尼**：拖过自然边缘时，越远移动越少（真实事物在停下之前会减速）。
- **指针捕获**：拖拽一开始就捕获，这样当指针离开边界时仍继续。
- **多点触控保护**：拖拽开始后忽略额外的触点（`if (isDragging) return`）—— 防止跳变。
- **摩擦优于硬停** —— 允许越界拖拽但阻力递增，而不是一堵无形的墙。

## 遮盖不完美的交叉淡入

当交叉淡入在调校缓动/时长后仍显示两个重叠状态时，在过渡期间添加细微的 `filter: blur(2px)`，把它们融合成一次可感知的变换。保持模糊 < 20px（重度模糊开销大，尤其是 Safari）。

## 错峰

对分组入场做错峰；条目之间 30–80ms。更长的延迟会显得慢。错峰是装饰性的 —— 播放时绝不能阻塞交互。

```css
.item { opacity: 0; transform: translateY(8px); animation: fadeIn 300ms ease-out forwards; }
.item:nth-child(2) { animation-delay: 50ms; }
.item:nth-child(3) { animation-delay: 100ms; }
@keyframes fadeIn { to { opacity: 1; transform: translateY(0); } }
```

## 可访问性

```css
@media (prefers-reduced-motion: reduce) {
  .element { animation: fade 0.2s ease; } /* keep opacity/color, drop transform-based motion */
}
@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* gate hover motion — touch fires false hovers on tap */
}
```

```jsx
const reduce = useReducedMotion();
const closedX = reduce ? 0 : '-100%';
```

减少动态效果意味着更少、更温和的动画，而不是零 —— 保留有助理解的过渡，移除运动/位置变化。

## 调试（当感受不确定时在评审中建议）

- **慢放**：把时长调大 2–5× 或使用 DevTools 动画检查器。检查颜色是否干净地交叉淡入、缓动没有突兀停止、`transform-origin` 正确、协同属性保持同步。
- **逐帧**：Chrome DevTools 的 Animations 面板能揭示协同属性之间的计时漂移。
- **真实设备**用于手势（抽屉、滑动）—— 连接手机，用 IP 访问开发服务器，使用 Safari 远程调试工具。
- **第二天用新鲜的眼睛** —— 开发期间看不见的瑕疵之后会浮现。

## 一致性

让动效匹配组件的个性：俏皮可以更有弹性；专业仪表盘应该干脆而快速。Sonner 感觉对，部分原因是缓动、时长、设计甚至名称都和谐 —— 稍慢一点，用 `ease` 而不是 `ease-out`，以显得优雅。进入/退出列表中的不透明度和高度是试错；没有公式 —— 调整到感觉对了为止。
