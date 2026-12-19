# 模式与准则

API 机制请参考官方的 [React `<ViewTransition>` 文档](https://react.dev/reference/react/ViewTransition)。本文件收集了来自生产应用的可复用实现模式和失败模式。

## 使用 `useDeferredValue` 的可搜索网格

`useDeferredValue` 会把筛选更新变成一次过渡，从而激活 `<ViewTransition>`：

```tsx
'use client';

import { useDeferredValue, useState, ViewTransition, Suspense } from 'react';

export default function SearchableGrid({ itemsPromise }) {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  return (
    <>
      <input value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
      <ViewTransition>
        <Suspense fallback={<GridSkeleton />}>
          <ItemGrid itemsPromise={itemsPromise} search={deferredSearch} />
        </Suspense>
      </ViewTransition>
    </>
  );
}
```

在延迟列表中逐项使用 `<ViewTransition name={...}>` 会在每次按键时触发交叉淡化。用 `default="none"` 修复：

```tsx
{filteredItems.map(item => (
  <ViewTransition key={item.id} name={`item-${item.id}`} share="morph" default="none">
    <ItemCard item={item} />
  </ViewTransition>
))}
```

## 使用 `startTransition` 的卡片展开/收起

在网格视图与详情视图之间切换，并带有共享元素形变：

```tsx
'use client';

import { useState, useRef, startTransition, ViewTransition } from 'react';

export default function ItemGrid({ items }) {
  const [expandedId, setExpandedId] = useState(null);
  const scrollRef = useRef(0);

  return expandedId ? (
    <ViewTransition enter="slide-in" name={`item-${expandedId}`}>
      <ItemDetail
        item={items.find(i => i.id === expandedId)}
        onClose={() => {
          startTransition(() => {
            setExpandedId(null);
            setTimeout(() => window.scrollTo({ behavior: 'smooth', top: scrollRef.current }), 100);
          });
        }}
      />
    </ViewTransition>
  ) : (
    <div className="grid grid-cols-3 gap-4">
      {items.map(item => (
        <ViewTransition key={item.id} name={`item-${item.id}`}>
          <ItemCard
            item={item}
            onSelect={() => {
              scrollRef.current = window.scrollY;
              startTransition(() => setExpandedId(item.id));
            }}
          />
        </ViewTransition>
      ))}
    </div>
  );
}
```

## 类型安全的过渡辅助函数

使用 `as const` 数组和派生类型，避免 ID 冲突：

```tsx
const transitionTypes = ['default', 'transition-to-detail', 'transition-to-list'] as const;
const animationTypes = ['auto', 'none', 'animate-slide-from-left', 'animate-slide-from-right'] as const;

type TransitionType = (typeof transitionTypes)[number];
type AnimationType = (typeof animationTypes)[number];
type TransitionMap = { default: AnimationType } & Partial<Record<Exclude<TransitionType, 'default'>, AnimationType>>;

export function HorizontalTransition({ children, enter, exit }: {
  children: React.ReactNode;
  enter: TransitionMap;
  exit: TransitionMap;
}) {
  return <ViewTransition enter={enter} exit={exit}>{children}</ViewTransition>;
}
```

## 不重新挂载的交叉淡化

省略 `key` 可触发更新（交叉淡化），而不是 exit + enter。这样可以避免 Suspense 重新挂载/重新取数：

```jsx
<ViewTransition>
  <TabPanel tab={activeTab} />
</ViewTransition>
```

当内容标识发生变化（状态需要重置）时使用 `key`。做交叉淡化时（标签页、面板、轮播）则省略它。

## 将元素与父级动画隔离

通过给元素单独的 `view-transition-name`，把它从参与动画的 `root` 快照中拉出来。**`view-transition-name: none` 是空操作**——它是 CSS 的默认值，元素仍留在 `root` 中（这是一个常见的闪烁 bug）。请使用真实的、唯一的名称，然后用 `<ViewTransition default="none">`（无需 CSS）或 CSS 来中和——当你需要 `z-index`/`display` 控制时，CSS 是必需的，见 [css-recipes.md](css-recipes.md#常驻元素隔离)。

- **常驻界面外壳**（导航、侧边栏、播放器栏）：`<nav style={{ viewTransitionName: 'persistent-nav' }}>` + 隔离 CSS。`<ViewTransition default="none">` 也可以，但它的自动名称无法承载 `z-index`/背景的 `display:none`——需要这些时请手动命名。
- **浮动元素**（弹出层、菜单）：保持打开时，它们会被捕获进 `root` 并在稳定时闪烁。使用真实名称 + 隔离（[浮动元素隔离](css-recipes.md#浮动元素隔离弹出层菜单工具提示控件组)）。如果同时只挂载一个（`unmountOnHide`），静态名称即可；原生顶层（`popover`/`<dialog>`）的稳定期闪烁是浏览器限制。
- **给交互元素命名是有代价的：** 过渡运行期间，命名参与者会被命中测试跳过（[csswg#10930](https://github.com/w3c/csswg-drafts/issues/10930)）——点击和悬停会穿透到其下方的内容。请对命名的弹出层/菜单使用 portal；如果内联渲染在可点击的行中，过渡途中的点击会激活该行，并被视为关闭弹出层的外部点击。
- **第三方浮动组件**（Toast 库、非你渲染的 portal）：把名称放在一个你拥有的、始终挂载的包裹元素上——`<div style={{ viewTransitionName: 'toaster' }} className="pointer-events-none fixed inset-0">`。库的容器通常在为空时卸载，因此直接为其命名会导致恰好在过渡途中出现 Toast 时该组没有被固定。请把对话框的背景与其面板分别命名，以便各自独立固定。

## Suspense 显现闪烁

同时渲染在 fallback **和**内容中的元素会在显现时闪烁（不透明度跌落）——它在与自己交叉淡化。这不是形变。**修复方法：把它渲染在 `<Suspense>` 边界之外**（只挂载一次，位于其上方），或用 `view-transition-name` 将其固定。

```jsx
<h1>{title}</h1>
<Suspense fallback={<BodySkeleton />}><Body /></Suspense>
```

不要在 `<ViewTransition>` 内的根 DOM 节点上手动设置 `viewTransitionName`——React 的自动名称会覆盖它。

## 滑动指示器（标签页）

一个共享名称的指示器渲染在**激活**标签之下，在切换时于各位置之间形变（让组滑动，禁用 old/new——见[滑动指示器](css-recipes.md#滑动指示器标签下划线--分段胶囊)）。只在激活标签下渲染它，这样恰好只有一个元素持有 `indicatorName`；每一条标签条使用不同的 `indicatorName`。把状态变更放在 `startTransition` 内，让移动过程有动画。由持有 `active` 的一方驱动它——这里是本地状态，Next 中则是路由（见[路由驱动的标签页](nextjs.md#路由驱动的标签页)）。

```tsx
import { useState, useTransition, ViewTransition } from 'react';

export function Tabs({ tabs, indicatorName = 'tab-indicator' }) {
  const [active, setActive] = useState(tabs[0].value);
  const [, startTransition] = useTransition();
  return (
    <nav>
      {tabs.map(t => (
        <button key={t.value} type="button"
          aria-current={active === t.value ? 'page' : undefined}
          onClick={() => startTransition(() => setActive(t.value))}>
          <span>{t.label}</span>
          {active === t.value && (
            <ViewTransition name={indicatorName} share="tab-underline">
              <span className="active-underline" aria-hidden />
            </ViewTransition>
          )}
        </button>
      ))}
    </nav>
  );
}
```

由于状态变更是过渡，如果新激活的标签渲染了挂起的内容，整个更新——指示器**以及** `aria-current`——都会等它提交，点击时整条标签条会显得毫无反应。用 `useOptimistic` 给控件一个即时值（由它来驱动 `aria-current`），这样内容流式加载期间反馈是即时的。路由版本（[路由驱动的标签页](nextjs.md#路由驱动的标签页)）正是这么做的：乐观的 `aria-current`，已提交的 `active` 供滑块使用。

## 布局位移形变

只有已激活边界内的内容会为位置播放动画——其他所有内容都会瞬移到新的布局位置。当列表增长或收缩时，包裹其下方的同级内容，让它滑动而不是跳跃：

```jsx
<FavoritesList />              {/* rows enter/exit */}
<ViewTransition>               {/* bare: update enabled */}
  <section>
    <h2>You Might Also Like</h2>
    <Recommendations />
  </section>
</ViewTransition>
```

当上方新增或删除行时，该小节——包括标题——会作为一个组形变。小节内部的任何内容都没有变化；这次更新本身就是*位移*。

- React 只会测量沿变化路径的节点的直接子级所形成的边界——埋在额外包裹元素之下的 VT 不会激活。请把边界放在变化内容的直接同级位置。
- 有时更好的修复方式是根本不做形变：用不可见的填充把固定尺寸列表补齐到恒定的槽位数，这样网格高度永远不变，其下方的任何东西也不会移动。
- `default="none"` 恰好禁用的就是这种形变——它会关闭 `update`。具名/共享元素要设 `default="none"`；被位移的同级元素和带 key 的列表项保持裸状态，或设置 `update="auto"`。

## 可复用的动画折叠

```jsx
function AnimatedCollapse({ open, children }) {
  if (!open) return null;
  return (
    <ViewTransition enter="expand-in" exit="collapse-out">
      {children}
    </ViewTransition>
  );
}

// Usage: toggle with startTransition
<button onClick={() => startTransition(() => setOpen(o => !o))}>Toggle</button>
<AnimatedCollapse open={open}><SectionContent /></AnimatedCollapse>
```

## 与 Activity 组合

`Activity` 与视图过渡是正交的：它保留隐藏子树的状态，`ViewTransition` 则为它播放动画。把它们组合用于页面内的显示/隐藏（抽屉、面板、标签页主体），使其在出入动画期间保持滚动/表单状态：

```jsx
<Activity mode={isVisible ? 'visible' : 'hidden'}>
  <ViewTransition enter="slide-in" exit="slide-out">
    <Sidebar />
  </ViewTransition>
</Activity>
```

只有当确实有值得保留的状态时才使用 Activity——无状态元素（例如上面的滑动指示器）从中得不到任何好处。在 Next.js 中，由布局承载的界面外壳本就无需 Activity 即可跨导航持续存在（见 [nextjs.md](nextjs.md#布局级-viewtransition)）。

## 用 `useOptimistic` 排除元素

`useOptimistic` 的值会在过渡快照之前更新，从而把它们排除在动画之外。用于控件（标签）；动画内容使用已提交的状态：

```tsx
const [sort, setSort] = useState('newest');
const [optimisticSort, setOptimisticSort] = useOptimistic(sort);

function cycleSort() {
  const nextSort = getNextSort(optimisticSort);
  startTransition(() => {
    setOptimisticSort(nextSort);  // before snapshot — no animation
    setSort(nextSort);            // between snapshots — animates
  });
}

<button>Sort: {LABELS[optimisticSort]}</button>
{items.sort(comparators[sort]).map(item => (
  <ViewTransition key={item.id}><ItemCard item={item} /></ViewTransition>
))}
```

---

## View Transition 事件

通过 `onEnter`、`onExit`、`onUpdate`、`onShare` 进行命令式控制。返回一个清理函数，在过渡结束时取消你的动画。`onShare` 优先于 `onEnter`/`onExit`。

```jsx
<ViewTransition
  onEnter={(instance, types) => {
    const anim = instance.new.animate(
      [{ transform: 'scale(0.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 300, easing: 'ease-out' }
    );
    return () => anim.cancel();
  }}
>
  <Component />
</ViewTransition>
```

`instance` 对象：`instance.old`、`instance.new`、`instance.group`、`instance.imagePair`、`instance.name`。

`types` 数组（第二个参数）让你可以按过渡类型改变动画。

---

## 动画时长

| 交互 | 时长 |
|------------|----------|
| 直接切换（展开/收起） | 100–200ms |
| 路由过渡（滑动） | 150–250ms |
| Suspense 显现（骨架 → 内容） | 200–400ms |
| 共享元素形变 | 300–500ms |
