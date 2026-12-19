---
name: vercel-react-view-transitions
description: 使用 React 的 View Transition API（`<ViewTransition>` 组件、`addTransitionType` 以及 CSS view transition 伪元素）实现流畅、具有原生质感动画的指南。只要用户想要添加页面过渡、为路由切换做动画、创建共享元素动画、为组件的进入/退出做动画、为列表重排序做动画、实现方向性（前进/后退）导航动画，或在 Next.js 中集成 view transition，就使用此技能。当用户提到 view transitions、`startViewTransition`、`ViewTransition`、transition types，或询问如何在不使用第三方动画库的情况下在 React 中为 UI 状态之间做动画时，同样使用它。
metadata:
  version: "1.0.0"
---

# React View Transitions

使用浏览器原生的 `document.startViewTransition` 在 UI 状态之间做动画。用 `<ViewTransition>` 声明“对什么”做动画，用 `startTransition` / `useDeferredValue` / `Suspense` 触发“何时”做动画，用 CSS 类控制“如何”做动画。不支持该特性的浏览器会优雅地跳过动画。

## 何时添加动画

每个 `<ViewTransition>` 都应该传达某种空间关系或连续性。如果你说不清它传达了什么，就不要添加。

按以下顺序实现本列表中**所有**适用的模式：

| 优先级 | 模式 | 传达的含义 |
|----------|---------|---------------------|
| 1 | **共享元素**（`name`） | “同一个东西——进入更深层” |
| 2 | **Suspense 揭示** | “数据已加载” |
| 3 | **列表身份**（每项的 `key`） | “相同的条目，新的排列” |
| 4 | **状态变化**（`enter`/`exit`） | “有东西出现/消失了” |
| 5 | **路由变化**（页面级） | “前往一个新位置” |

这是一个实现顺序，而不是“任选其一”的清单。实现所有适合该应用的模式。只有当应用确实没有对应使用场景时才跳过某个模式。

### 选择动画风格

| 场景 | 动画 | 原因 |
|---------|-----------|-----|
| 层级式导航（列表 → 详情） | 按类型键控的 `nav-forward` / `nav-back` | 传达空间深度 |
| 横向导航（tab 到 tab） | 裸 `<ViewTransition>`（淡入淡出）或 `default="none"` | 没有需要传达的深度 |
| Suspense 揭示 | `enter`/`exit` 字符串 props | 内容正在到达 |
| 重新验证／后台刷新 | `default="none"` | 静默——不需要动画 |

把方向性滑动保留给层级式导航（列表 → 详情）和有序序列（上一张/下一张照片、轮播、分页结果）。对于有序序列，方向传达了位置：“下一张”从右侧滑入，“上一张”从左侧滑入。横向／无序导航（tab 到 tab）不应使用方向性滑动——它会错误地暗示空间深度。

---

## 可用性

- **Next.js：** **不要**安装 `react@canary` —— App Router 内部已经打包了 React canary。`ViewTransition` 开箱即用。`npm ls react` 可能显示一个看起来稳定的版本；这是预期现象。
- **不使用 Next.js 时：** 使用稳定的 `react` 和 `react-dom` 19.3 或更高版本（`ViewTransition` 和 `addTransitionType` 在 React 19.3 转为稳定）。更早的稳定 React 版本不包含这些 API。
- 浏览器支持：Chromium 125+（React 需要 `startViewTransition` 的 v2 object 形式）、Firefox 144+、Safari 18.2+。在不支持的浏览器上优雅降级。

---

## 实现工作流

在向现有应用添加 view transition 时，**逐步遵循 [references/implementation.md](references/implementation.md)**。从审计开始——不要跳过。使用 [references/css-recipes.md](references/css-recipes.md) 获取适用的 CSS，并根据应用进行调整。

---

## 核心概念

### `<ViewTransition>` 组件

```jsx
import { ViewTransition } from 'react';

<ViewTransition>
  <Component />
</ViewTransition>
```

React 会自动分配一个唯一的 `view-transition-name`，并在后台调用 `document.startViewTransition`。永远不要自己调用 `startViewTransition`。

### 动画触发器

| 触发器 | 触发时机 |
|---------|--------------|
| **enter** | `<ViewTransition>` 在一次 Transition 中首次被插入 |
| **exit** | `<ViewTransition>` 在一次 Transition 中首次被移除 |
| **update** | `<ViewTransition>` 内部的 DOM 变更，或边界本身因紧邻的同级元素而改变尺寸/位置。对于嵌套的 VT（view transition），变更应用于最内层的那个 |
| **share** | 具名 VT 卸载，同时另一个具有相同 `name` 的 VT 在同一次 Transition 中挂载 |

只有 `startTransition`、`useDeferredValue` 或 `Suspense` 会激活 VT。普通的 `setState` 不会触发动画。

### 关键的位置规则

`<ViewTransition>` 只有在出现在**任何 DOM 节点之前**时才会激活 enter/exit：

```jsx
// Works
<ViewTransition enter="auto" exit="auto">
  <div>Content</div>
</ViewTransition>

// Broken — div wraps the VT, suppressing enter/exit
<div>
  <ViewTransition enter="auto" exit="auto">
    <div>Content</div>
  </ViewTransition>
</div>
```

---

## 使用 View Transition 类设置样式

### Props

取值：`"auto"`（浏览器交叉淡入淡出）、`"none"`（禁用）、`"class-name"`（自定义 CSS），或 `{ [type]: value }` 用于按类型区分的动画。

```jsx
<ViewTransition default="none" enter="slide-in" exit="slide-out" share="morph" />
```

如果 `default` 为 `"none"`，除非显式列出，否则所有触发器都关闭。

### CSS 伪元素

- `::view-transition-old(.class)` —— 离开的截图
- `::view-transition-new(.class)` —— 进入的截图
- `::view-transition-group(.class)` —— 容器
- `::view-transition-image-pair(.class)` —— 旧图与新图的配对

参见 [references/css-recipes.md](references/css-recipes.md) 获取可直接使用的动画配方。

---

## Transition 类型

用 `addTransitionType` 为 transition 打上类型标签，这样 VT 就能根据上下文选择不同的动画。多次调用可以叠加类型——树中不同的 VT 会响应不同的类型：

```jsx
startTransition(() => {
  addTransitionType('nav-forward');
  addTransitionType('select-item');
  router.push('/detail/1');
});
```

传入对象可将类型映射到 CSS 类。对 `enter`、`exit` **以及** `share` 都有效：

```jsx
<ViewTransition
  enter={{ 'nav-forward': 'slide-from-right', 'nav-back': 'slide-from-left', default: 'none' }}
  exit={{ 'nav-forward': 'slide-to-left', 'nav-back': 'slide-to-right', default: 'none' }}
  share={{ 'nav-forward': 'morph-forward', 'nav-back': 'morph-back', default: 'morph' }}
  default="none"
>
  <Page />
</ViewTransition>
```

`enter` 和 `exit` 不必对称。例如淡入，但按方向滑出：

```jsx
<ViewTransition
  enter={{ 'nav-forward': 'fade-in', 'nav-back': 'fade-in', default: 'none' }}
  exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }}
  default="none"
>
```

**TypeScript：** `ViewTransitionClassPerType` 要求对象中有 `default` 键。

对于包含多个页面的应用，把按类型键控的 VT 提取为可复用的包装组件：

```jsx
export function DirectionalTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }}
      exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
```

### `router.back()` 与浏览器后退按钮

`router.back()` 以及浏览器的后退/前进按钮**不携带 transition 类型**，因此按类型键控的动画（方向性滑动）会解析到它们的 `default`，不会播放——未打类型的共享元素形变仍然生效。需要带类型的动画时，请使用带显式 URL 的 `router.push()`。

### 类型与 Suspense

类型在导航期间可用，但在后续的 Suspense 揭示期间**不可用**（那是单独的 transition，没有类型）。页面级 enter/exit 使用类型映射；Suspense 揭示使用简单的字符串 props。

### 共享元素的就绪性

只有当旧视图和新视图在同一次 Transition 中都被渲染时，共享元素过渡才能把元素配对。如果进入的内容发生了挂起（suspend），该次更新只有它的 fallback 存在；解析后的内容会出现在之后的 Suspense transition 中，可以单独做动画。

---

## 共享元素过渡

两个 VT 使用相同的 `name`——一个卸载、一个挂载——就会形成共享元素形变：

```jsx
<ViewTransition name="hero-image">
  <img src="/thumb.jpg" onClick={() => startTransition(() => onSelect())} />
</ViewTransition>

// On the other view — same name
<ViewTransition name="hero-image">
  <img src="/full.jpg" />
</ViewTransition>
```

- 同一时间只能挂载一个具有给定 `name` 的 VT——请使用唯一名称（`photo-${id}`）。注意可复用组件：如果一个带具名 VT 的组件同时渲染在模态框/浮层**和**页面中，两者会同时挂载并破坏形变。要么让名称变成有条件的（通过 prop），要么把具名 VT 从共享组件移到具体使用方中。
- `share` 的优先级高于 `enter`/`exit`。逐一推演每条导航路径：当没有形成匹配的一对时（例如目标页面没有同名元素），会改为触发 `enter`/`exit`。考虑该元素在这些路径上是否需要回退动画。
- 一个已接好的形变会以两种方式静默地永不触发：（1）`default="none"` 且没有显式 `share` prop——share 解析为 none；（2）`share` 按类型键控，但导航从未添加该类型——普通链接点击会解析到映射的 `default`。每个应当形变的链接都必须添加该类型（`next/link` 上的 `transitionTypes`，或 `addTransitionType`）。
- 在有共享形变的页面上，绝不要使用淡出的退出动画——改用方向性滑动。

---

## 常见模式

### 进入/退出

```jsx
{show && (
  <ViewTransition enter="fade-in" exit="fade-out"><Panel /></ViewTransition>
)}
```

### 列表重排序

```jsx
{items.map(item => (
  <ViewTransition key={item.id}><ItemCard item={item} /></ViewTransition>
))}
```

在 `startTransition` 内触发。避免在列表与 VT 之间放置包裹用的 `<div>`。

### 布局位移形变

只有被激活边界内的内容才会对位置做动画——其他所有东西都会瞬间移动到新的布局位置。把增长/收缩的列表下方的同级内容包裹在一个裸 `<ViewTransition>` 中，让它滑行而不是跳变。参见 [Layout Displacement Morph](references/patterns.md#布局位移形变)。

### 将共享元素与列表身份组合

共享元素和列表身份是两件独立的事情——不要把二者混为一谈。当列表项中包含共享元素时（例如一张图片形变进入详情视图），使用两层嵌套的 `<ViewTransition>` 边界：

```jsx
{items.map(item => (
  <ViewTransition key={item.id}>                                      {/* list identity */}
    <Link href={`/items/${item.id}`}>
      <ViewTransition name={`item-image-${item.id}`} share="morph">   {/* shared element */}
        <Image src={item.image} />
      </ViewTransition>
      <p>{item.name}</p>
    </Link>
  </ViewTransition>
))}
```

外层 VT 负责列表重排序/进入动画。内层 VT 负责跨路由的共享元素形变。缺任何一层，该动画都会静默地不发生。

### 用 `key` 强制重新进入

```jsx
<ViewTransition key={searchParams.toString()} enter="slide-up" default="none">
  <ResultsGrid />
</ViewTransition>
```

**注意：** 如果包裹的是 `<Suspense>`，改变 `key` 会重新挂载该边界并重新请求数据。

### Suspense 从 fallback 到内容

简单的交叉淡入淡出：
```jsx
<ViewTransition>
  <Suspense fallback={<Skeleton />}><Content /></Suspense>
</ViewTransition>
```

方向性揭示：
```jsx
<Suspense fallback={<ViewTransition exit="slide-down"><Skeleton /></ViewTransition>}>
  <ViewTransition enter="slide-up" default="none"><Content /></ViewTransition>
</Suspense>
```

更多模式参见 [references/patterns.md](references/patterns.md)。

---

## 多个 VT 如何相互作用

所有匹配触发器的 VT 都会在单次 `document.startViewTransition` 中同时触发。处于**不同** transition 中的 VT（导航 vs 之后的 Suspense 解析）不会相互竞争。

### 有意识地使用 `default="none"`

如果不设置它，每个 VT 都会在**每一次** transition 时触发浏览器交叉淡入淡出——Suspense 解析、`useDeferredValue` 更新、后台重新验证。在具名/共享元素和按类型键控的页面 VT 上使用 `default="none"`。

但它也会关闭 `update`（布局/重排形变）和 `share`（没有显式 `share` prop 的具名配对永远不会形变）。带 key 的列表项和被位移的同级元素**需要** update——让它们保持裸状态或设置 `update="auto"`。

### 两种模式共存

**模式 A——方向性滑动：** 每个页面上的按类型键控 VT，在导航期间触发。
**模式 B——Suspense 揭示：** 简单的字符串 props，在数据加载完成时触发（没有类型）。

它们能共存是因为触发的时刻不同。两者都设置 `default="none"` 可以避免相互干扰。始终把 `enter` 与 `exit` 配对。把方向性 VT 放在页面组件中，而不是布局中。

### 嵌套 VT 的限制

当一个父 VT **作为一个整体**挂载/卸载，且内部含有嵌套 VT 时，嵌套的 VT 不会触发自己的 enter/exit——只有最外层的 VT 会做动画。（在**持久的**父 VT 内部挂载的子 VT 会正常触发 enter/exit。）Next.js 目前不支持在页面导航期间做逐项错峰动画；有关上游的实验状态，参见 [troubleshooting](references/troubleshooting.md)。

---

## Next.js 集成

有关 Next.js 集成（`next/link` 和 `useRouter` 上的 `transitionTypes`、App Router 模式、Server Components），参见 [references/nextjs.md](references/nextjs.md)。

---

## 无障碍

始终把 [references/css-recipes.md](references/css-recipes.md#减少动态效果) 中的减少动态效果 CSS 加入你的全局样式表。

---

## 参考文件

- **[references/implementation.md](references/implementation.md)** —— 逐步实现工作流。
- **[references/patterns.md](references/patterns.md)** —— 模式、动画时长与 events API。
- **[references/troubleshooting.md](references/troubleshooting.md)** —— 症状驱动的调试与运行时限制。
- **[references/css-recipes.md](references/css-recipes.md)** —— 可直接使用的 CSS 动画配方。
- **[references/nextjs.md](references/nextjs.md)** —— Next.js App Router 模式与 Server Component 细节。
