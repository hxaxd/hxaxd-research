# 动画配方

针对最常出现的场景、可直接构建的实现。从配方开始，然后调整 —— 不要从零重建。

曲线是 REFERENCE.md 中定义的 `--ease-out`、`--ease-in-out` 和 `--ease-drawer` token。

---

## 按钮按下

任何可按压的元素。即时反馈，表明界面听到了用户。

```css
.button {
  transition: transform 160ms var(--ease-out);
}

.button:active {
  transform: scale(0.97);
}
```

`scale()` 也会缩放子元素 —— 标签和图标随之缩放，这正是它读起来像物理按压的原因。

这里不需要对 hover 做门控：在触摸设备上 `:active` 是真实的按压。对任何 `:hover` 样式单独做门控。

---

## 下拉、浮出层、菜单、选择器

从它的触发器缩放出，而不是凭空出现。

```css
.popover {
  transform-origin: var(--transform-origin); /* Base UI supplies this */
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}

.popover[data-starting-style],
.popover[data-ending-style] {
  opacity: 0;
  transform: scale(0.95);
}
```

`transform-origin` 正是关键所在 —— 面板应该看起来像是从你点击的那个东西里出来的。

---

## Tooltip

形状与浮出层相同，更快，外加大多数实现遗漏的那个细节。

```css
.tooltip {
  transform-origin: var(--transform-origin);
  transition:
    transform 125ms var(--ease-out),
    opacity 125ms var(--ease-out);
}

.tooltip[data-starting-style],
.tooltip[data-ending-style] {
  opacity: 0;
  transform: scale(0.97);
}

/* Once one tooltip is open, neighbours open instantly */
.tooltip[data-instant] {
  transition-duration: 0ms;
}
```

初始延迟防止意外激活。在那之后，同时跳过延迟和动画让整个工具栏感觉更快。

---

## 模态框

唯一保持居中的浮出层。

```css
.modal {
  transform-origin: center; /* exempt — not anchored to a trigger */
  transition:
    opacity 250ms var(--ease-out),
    transform 250ms var(--ease-out);
}

.modal[data-starting-style],
.modal[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}

.backdrop {
  transition: opacity 250ms var(--ease-out);
}
```

同时为背景的透明度做动画，使两者读起来像同一个表面。

---

## 抽屉 / 面板

```css
.drawer {
  transform: translateY(0);
  transition: transform 500ms var(--ease-drawer);
}

.drawer[data-closed] {
  transform: translateY(100%);
}
```

这就是 Vaul 在把抽屉动画引入之前先隐藏它的方式。

加上拖拽就变成手势问题 —— 见下面的 **拖拽关闭**。

---

## Toast

```css
.toast {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 400ms ease,
    transform 400ms ease;

  @starting-style {
    opacity: 0;
    transform: translateY(100%);
  }
}
```

- 用 `ease` 而不是 `ease-out`，比典型 UI 稍慢：Sonner 读起来优雅，部分原因是它的动效按组件的个性调校，而不是按通用的 UI 预算。
- 如果 `@starting-style` 不可用，退回挂载标志：

```jsx
useEffect(() => { setMounted(true); }, []);
// <div data-mounted={mounted}>
```

当 Toast 堆叠且列表重排时，透明度变化必须与高度变化协同工作。这一对没有公式 —— 调整到感觉对了为止，第二天再看一遍。

---

## 手风琴 / 折叠

```css
.content {
  overflow: hidden;
  transition:
    height 200ms var(--ease-out),
    opacity 200ms var(--ease-out);
}
```

保持简短 —— 这是少数每帧都要付出布局代价的动画之一，所以长时长既昂贵又迟滞。在 JS 中测量内容高度（或使用提供该值的无头原语），而不是动画到 `auto`。

---

## 分组入场错峰

用于用户偶尔才看到的列表或网格 —— 不用于他们整天滚过的列表。

```css
.item {
  opacity: 0;
  transform: translateY(8px);
  animation: fadeIn 300ms var(--ease-out) forwards;
}

.item:nth-child(2) { animation-delay: 50ms; }
.item:nth-child(3) { animation-delay: 100ms; }
.item:nth-child(4) { animation-delay: 150ms; }

@keyframes fadeIn {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

错峰是装饰性的 —— 播放期间绝不能阻塞交互。

---

## 长按确认

用于那些单击太容易误触发的破坏性操作。

```css
.overlay {
  clip-path: inset(0 100% 0 0);
  transition: clip-path 200ms var(--ease-out); /* release: snappy */
}

.button:active .overlay {
  clip-path: inset(0 0 0 0);
  transition: clip-path 2s linear;             /* press: slow and deliberate */
}

.button:active {
  transform: scale(0.97);
}
```

这里用 `linear` 是正确的 —— 填充是进度指示器，而进度不应该有缓动。

---

## 带颜色过渡的标签指示器

在一个标签列表上为各处的颜色过渡计时，总是不太对。改用裁剪。

复制一份标签列表。把副本样式化为激活状态 —— 不同的背景、不同的文字颜色。裁剪副本，使只有激活的标签显示出来，并在变化时对裁剪做动画：

```css
.tabs-active-copy {
  clip-path: inset(0 60% 0 20%); /* driven by the active tab's position */
  transition: clip-path 250ms var(--ease-in-out);
}
```

文字和背景一起变化，完全同步，因为它们是同一个元素被揭示，而不是两种颜色在插值。

---

## 滚动揭示

仅用于营销表面。不要对用户每天访问的功能性 UI 这样做。

```css
.reveal {
  clip-path: inset(0 0 100% 0);
  transition: clip-path 600ms var(--ease-in-out);
}

.reveal[data-visible] {
  clip-path: inset(0 0 0 0);
}
```

用 `IntersectionObserver` 触发，或使用 Motion 的 `useInView` 配合 `{ once: true, margin: "-100px" }`。只触发一次 —— 每次滚过都重新动画，是界面在对抗它的读者。

---

## 拖拽关闭

手势配方。用弹簧而非时长，因为用户可以在运动中反向。

```js
// Dismiss on a flick, not just on distance
const timeTaken = Date.now() - dragStartTime.current;
const velocity = Math.abs(swipeAmount) / timeTaken;

if (Math.abs(swipeAmount) >= SWIPE_THRESHOLD || velocity > 0.11) {
  dismiss();
}
```

```js
// Set transform on the dragged element directly.
// Driving it through a CSS variable on the parent recalcs styles for every child.
element.style.transform = `translateY(${distance}px)`;
```

区分好的拖拽与差的拖拽的四个细节：

- **指针捕获**：拖拽一开始就捕获，这样当指针离开元素边界时拖拽仍继续。
- **多点触控保护** —— 新的触点到来时 `if (isDragging) return`，否则在拖拽中途换手指会让元素跳变。
- **越过边界时的阻尼** —— 拖过自然边缘越远，元素移动得越少。真实事物在停下之前会先减速。
- **摩擦，而非墙** —— 允许越界拖拽，但阻力递增，而不是拒绝它。

用弹簧归位，这样被打断的拖拽能保留其速度：

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }
```

---

## 遮住无法稳定的交叉淡入

当两个状态在过渡期间明显重叠，而无论怎么调整缓动或时长都修不好时，模糊接缝：

```css
.content {
  transition:
    filter 200ms ease,
    opacity 200ms ease;
}

.content.transitioning {
  filter: blur(2px);
  opacity: 0.7;
}
```

没有模糊时，眼睛会读到两个不同对象在互换。模糊把它们融合成一次可感知的变换。保持在 20px 以下 —— 重度模糊开销很大，尤其是在 Safari 中。

---

## 以编程方式实现，不用库

当动效需要 JS 控制但不想引入依赖时，WAAPI 给你 CSS 级别的性能：

```js
element.animate(
  [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
  { duration: 1000, fill: 'forwards', easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
);
```

硬件加速、可中断、无包体积成本。
