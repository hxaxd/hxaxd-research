# CSS 动画配方

可直接用于 `<ViewTransition>` 属性的 CSS。复制到你的全局样式表中即可。

本文件包含本技能中各模式所需的完整 CSS 配方集。只复制应用实际需要的部分。

---

## 时间变量

```css
:root {
  --duration-exit: 150ms;
  --duration-enter: 210ms;
  --duration-move: 400ms;
}
```

### 共享关键帧

```css
@keyframes fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slide {
  from { translate: var(--slide-offset); }
  to { translate: 0; }
}

@keyframes slide-y {
  from { transform: translateY(var(--slide-y-offset, 10px)); }
  to { transform: translateY(0); }
}
```

---

## 淡入淡出

```css
::view-transition-old(.fade-out) {
  animation: var(--duration-exit) ease-in fade reverse;
}
::view-transition-new(.fade-in) {
  animation: var(--duration-enter) ease-out var(--duration-exit) both fade;
}
```

用法：`<ViewTransition enter="fade-in" exit="fade-out" />`

让共享的淡入淡出关键帧只作用于不透明度。如果某个特定形变需要柔化效果，就为该类单独提供一个模糊关键帧，这样普通内容的显现仍然保持清晰。

---

## 滑动（垂直方向）

```css
::view-transition-old(.slide-down) {
  animation:
    var(--duration-exit) ease-out both fade reverse,
    var(--duration-exit) ease-out both slide-y reverse;
}
::view-transition-new(.slide-up) {
  animation:
    var(--duration-enter) ease-in var(--duration-exit) both fade,
    var(--duration-move) ease-in both slide-y;
}
```

用法：
```jsx
<Suspense fallback={<ViewTransition exit="slide-down"><Skeleton /></ViewTransition>}>
  <ViewTransition default="none" enter="slide-up"><Content /></ViewTransition>
</Suspense>
```

---

## 方向性导航

### 分离的进入/退出类

```css
::view-transition-new(.slide-from-right) {
  --slide-offset: 60px;
  animation:
    var(--duration-enter) ease-out var(--duration-exit) both fade,
    var(--duration-move) ease-in-out both slide;
}
::view-transition-old(.slide-to-left) {
  --slide-offset: -60px;
  animation:
    var(--duration-exit) ease-in both fade reverse,
    var(--duration-move) ease-in-out both slide reverse;
}

::view-transition-new(.slide-from-left) {
  --slide-offset: -60px;
  animation:
    var(--duration-enter) ease-out var(--duration-exit) both fade,
    var(--duration-move) ease-in-out both slide;
}
::view-transition-old(.slide-to-right) {
  --slide-offset: 60px;
  animation:
    var(--duration-exit) ease-in both fade reverse,
    var(--duration-move) ease-in-out both slide reverse;
}
```

### 单类方案

```css
::view-transition-old(.nav-forward) {
  --slide-offset: -60px;
  animation:
    var(--duration-exit) ease-in both fade reverse,
    var(--duration-move) ease-in-out both slide reverse;
}
::view-transition-new(.nav-forward) {
  --slide-offset: 60px;
  animation:
    var(--duration-enter) ease-out var(--duration-exit) both fade,
    var(--duration-move) ease-in-out both slide;
}

::view-transition-old(.nav-back) {
  --slide-offset: 60px;
  animation:
    var(--duration-exit) ease-in both fade reverse,
    var(--duration-move) ease-in-out both slide reverse;
}
::view-transition-new(.nav-back) {
  --slide-offset: -60px;
  animation:
    var(--duration-enter) ease-out var(--duration-exit) both fade,
    var(--duration-move) ease-in-out both slide;
}
```

---

## 共享元素形变

```css
::view-transition-group(.morph) {
  animation-duration: var(--duration-move);
}

::view-transition-image-pair(.morph) {
  animation-name: via-blur;
}

@keyframes via-blur {
  30% { filter: blur(3px); }
}
```

用法：`<ViewTransition name={`product-${id}`} share="morph" />`

**注意：** 共享元素过渡使用的是位图快照。对于尺寸差异明显的文本（例如 `<h3>` → `<h1>`），旧快照会被放大，从而产生可见的鬼影伪影。文本类共享元素请使用 `text-morph`。

## 文本形变

通过隐藏旧快照并以全分辨率显示新文本，避免文本上的位图缩放伪影：

```css
::view-transition-group(.text-morph) {
  animation-duration: var(--duration-move);
}
::view-transition-old(.text-morph) {
  display: none;
}
::view-transition-new(.text-morph) {
  animation: none;
  object-fit: none;
  object-position: left top;
}
```

用法：`<ViewTransition name={`title-${id}`} share="text-morph" />`

---

## 缩放

```css
::view-transition-old(.scale-out) {
  animation: var(--duration-exit) ease-in scale-down;
}
::view-transition-new(.scale-in) {
  animation: var(--duration-enter) ease-out var(--duration-exit) both scale-up;
}

@keyframes scale-down {
  from { transform: scale(1); opacity: 1; }
  to { transform: scale(0.85); opacity: 0; }
}
@keyframes scale-up {
  from { transform: scale(0.85); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
```

用法：`<ViewTransition enter="scale-in" exit="scale-out" />`

---

## 过渡期间的交互性

`::view-transition` 覆盖层会捕获所有指针事件。当根组不参与动画时，React 会把它收缩为零，但仍在进行中的动画依然会阻挡点击。若要在动画进行时也能让点击/悬停穿透：

```css
::view-transition {
  pointer-events: none;
}
```

取舍：点击可能命中仍在移动的快照之下的活动元素，而且这仅对**未命名**的内容有效——命名参与者在过渡持续期间会被命中测试跳过，CSS 无法覆盖（[csswg#10930](https://github.com/w3c/csswg-drafts/issues/10930)）。在给交互元素命名之前请权衡这一点；对命名的弹出层使用 portal（见[将元素与父级动画隔离](patterns.md#将元素与父级动画隔离)）。

---

## 禁用根级交叉淡化（实时根）

根节点会在每次过渡时交叉淡化，把未命名内容冻结在过时的快照之后——在过渡稳定之前，悬停与激活样式都会停止渲染。`::view-transition-new(root)` 是**实时**捕获，因此禁用根动画可以让未命名区域继续渲染（配合上面的 `pointer-events` 配方，还可保持可交互）：

```css
::view-transition-old(root) {
  display: none;
}
::view-transition-new(root) {
  animation: none;
}
```

有名称的和带类的组仍会动画——它们堆叠在根之上。取舍：未命名内容会瞬间切换，因此本应淡出的区域需要有自己的 VT。这也消除了手动命名静态界面外壳的主要理由；只为那些必须堆叠在动画组之上的元素保留名称。

这与仅进入式显现搭配得很好：完全跳过回退退出 VT（用 `<ViewTransition enter="auto" default="none">` 包裹内容，骨架屏上什么都不加）——骨架屏实时消失，同时内容淡入。

---

## 常驻元素隔离

```css
::view-transition-group(persistent-nav) {
  animation: none;
  z-index: 100;
}
```

用 z-index 层级来分层多个被固定的组——界面外壳用 `100`，必须压过一切的通知/覆盖层用 `200`。

### 背景模糊变通方案

对于使用 `backdrop-filter` 的元素，隐藏旧快照以避免闪烁：

```css
::view-transition-old(persistent-nav) {
  display: none;
}
::view-transition-new(persistent-nav) {
  animation: none;
}
```

### 浮动元素隔离（弹出层、菜单、工具提示、控件组）

同样会被冻结，与常驻界面外壳一样。若浮动/交互元素在后台过渡运行期间保持渲染，否则它会被捕获进 `root` 快照并在稳定过程中闪烁。给它一个真实的、唯一的 `view-transition-name`（绝不要用 `none`——那是 CSS 的默认值，等于没有隔离），然后：

```css
::view-transition-group(popover) {
  animation: none;
  z-index: 100;
}
::view-transition-old(popover),
::view-transition-new(popover) {
  animation: none;
}
```

### 滑动指示器（标签下划线 / 分段胶囊）

一个共享名称的指示器在位置之间形变。让组滑动；禁用 old/new，让实心条滑动而不是交叉淡化：

```css
::view-transition-group(.tab-underline) {
  animation-duration: 220ms;
  animation-timing-function: cubic-bezier(0.5, 0, 0.2, 1);
}
::view-transition-old(.tab-underline),
::view-transition-new(.tab-underline) {
  animation: none;
  height: 100%;
}
```

---

## 减少动态效果

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(*),
  ::view-transition-new(*),
  ::view-transition-group(*) {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
  }
}
```
