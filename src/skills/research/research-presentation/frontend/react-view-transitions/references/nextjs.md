# Next.js 中的 View Transitions

## 设置

`<ViewTransition>` 在 App Router 中无需任何配置即可使用。打包的 React 通道已包含它，而且 Next.js 的导航运行在 React Transitions 中。**不要**添加旧的 `experimental.viewTransition` 标志，也不要在 Next.js 应用中安装 `react@canary`。

在编辑之前，请阅读最新的 [Next.js View Transitions 指南](https://nextjs.org/docs/app/guides/view-transitions)，以及 `node_modules/next/dist/docs/` 下对应的指南。已安装的版本才是标志和 API 签名的权威依据。

因为每次链接点击都是一次过渡，任何设置了 `default="auto"` 的 VT 都会在**每一次**导航时触发——请使用 `default="none"` 以避免相互竞争的动画。

关于意外的或失效的动画行为，见 [troubleshooting.md](troubleshooting.md)。

---

## Next.js 特有的实现补充

在遵循 [implementation.md](implementation.md) 时，还需应用以下补充：

**第 4 步：** 在 `<Link>` 上使用 `transitionTypes`——见 [`transitionTypes` 属性](#nextlink-上的-transitiontypes-属性)。如果动画依赖动态的目标内容，也请见[内容必须就绪的情况](#内容必须就绪的情况)。

**第 6 步之后：** 对于同路由的动态段（例如 `/collection/[slug]`），使用 `key` + `name` + `share` 模式——见[同路由动态段过渡](#同路由动态段的过渡)。

---

## 布局级 ViewTransition

**如果页面本身已有 VT，就不要再添加包裹 `{children}` 的布局级 VT。** 只有当嵌套 VT 与父级 VT *作为一个整体*挂载或卸载时，它才会跳过自己的 enter/exit，而包裹 `{children}` 的布局级 VT 恰好造成了这种情况——页面级的 enter/exit 会悄无声息地失效。请完全移除布局级 VT。除此之外嵌套没有问题，有时甚至是必需的：位于*常驻*父级 VT 内部的子 VT 会正常触发 enter/exit，而两层嵌套边界正是[列表项内部的共享元素](../REFERENCE.md#将共享元素与列表身份组合)所期望的形态。

只有当页面**没有**自己的 VT 时，布局中的裸 `<ViewTransition>` 才有效。

**布局会跨导航持续存在**——`enter`/`exit` 只在初始挂载时触发，不会在路由变化时触发。不要在布局中使用按类型键控的映射。由于布局会持续存在，承载在布局中的界面外壳（导航、侧边栏、播放器）无需额外处理即可在导航之间保持状态——不需要 `Activity`。请把 `Activity` 留给页面内的显示/隐藏（见[与 Activity 组合](patterns.md#与-activity-组合)）。

---

## `next/link` 上的 `transitionTypes` 属性

无需包装组件，可在 Server Components 中使用：

```tsx
<Link href="/products/1" transitionTypes={['transition-to-detail']}>
  View Product
</Link>
```

它取代了 `onNavigate` + `startTransition` + `addTransitionType` + `router.push()` 的手动模式。请把手动 `startTransition` 留给非链接交互（按钮、表单）。

**可用性：** `transitionTypes` 随 **Next.js 16.2.0** 发布（它不受 `experimental.viewTransition` 标志控制）。如果不可用，请使用 `startTransition` + `addTransitionType` + `router.push()`（见[编程式导航](#编程式导航)）。检查方法：`grep -r "transitionTypes" node_modules/next/dist/`——如果没有结果，就回退到编程式导航。

---

## 内容必须就绪的情况

页面过渡可以为 Next.js 在导航期间渲染的任何内容播放动画，包括加载回退。内容到内容的共享形变，只有在导航提交时传入的内容已就绪才有效；尚未渲染的内容无法构成配对的进入一侧。

当动画依赖动态的目标内容时，请使用 Next.js 的预取和缓存让这些内容提前可用。`<Link>` 在生产环境会自动预取，但对于动态路由，默认行为可能只预取一个外壳或加载边界。设置 `prefetch={true}` 以预取整条路由，并缓存渲染共享内容所需的数据。

```tsx
<Link href={nextHref} prefetch={true} transitionTypes={['nav-forward']}>
  Next
</Link>
```

使用 Cache Components 时，把可复用的路由数据放进 `use cache` 这样的缓存作用域，以便预取能包含它。如果目标仍位于未解析的 Suspense 边界之后，路由过渡会改为对 fallback 播放动画。内容会在一个不带原始 `nav-forward` 或 `nav-back` 类型的独立 Suspense 过渡中解析，因此需要时请给该内容自己的显现动画。

在客户端缓存为冷的生产构建中验证方向性过渡。开发模式不会执行自动的 `<Link>` 预取。

参见 Next.js 的 [View Transitions 指南](https://nextjs.org/docs/app/guides/view-transitions)和[预取指南](https://nextjs.org/docs/app/guides/prefetching)。

---

## 编程式导航

```tsx
'use client';

import { useRouter } from 'next/navigation';

function DetailButton({ href }: { href: string }) {
  const router = useRouter();

  return (
    <button onClick={() => router.push(href, { transitionTypes: ['nav-forward'] })}>
      Open
    </button>
  );
}
```

`transitionTypes` 选项会在路由器导航的 Transition 内添加类型。对于非导航的状态更新，或在不支持该路由器选项的 Next.js 版本上，请使用 `startTransition` + `addTransitionType`。

---

## 使用 `router.replace` 的服务端筛选

对于在服务端重新渲染的搜索/排序/筛选（通过 URL 参数），请使用 `startTransition` + `router.replace`。因为状态更新位于 `startTransition` 内，VT 会被激活：

```tsx
'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';

function SortControl() {
  const router = useRouter();

  function handleSort(sort: string) {
    startTransition(() => {
      router.replace(`?sort=${sort}`);
    });
  }

  return <button onClick={() => handleSort('newest')}>Newest</button>;
}
```

包裹在 `<ViewTransition key={item.id}>` 中的列表项会为重排播放动画。这是客户端 [可搜索网格](patterns.md#使用-usedeferredvalue-的可搜索网格)模式在服务端组件下的替代方案。

若要在路由提交期间获得即时的控件反馈，请用 `useOptimistic` 处理按钮状态，但让带动画的列表仍与已提交的排序值绑定。见[用 `useOptimistic` 排除元素](patterns.md#用-useoptimistic-排除元素)。

---

## 路由驱动的标签页

这是由导航而非本地状态驱动的通用化滑动指示器（[滑动指示器](patterns.md#滑动指示器标签页))：标签是 `<Link>`，`active` 来自 URL（一个服务端属性），`useOptimistic` 在路由提交期间立即滑动指示器。把挂载的指示器按键绑定到已提交的 `active`，这样滑块会落在导航实际稳定下来的位置。

```tsx
'use client';
import Link from 'next/link';
import { useOptimistic, useTransition, ViewTransition } from 'react';

export function Tabs({ tabs, active, indicatorName = 'tab-indicator' }) {
  const [optimisticActive, setOptimisticActive] = useOptimistic(active);
  const [, startTransition] = useTransition();
  return (
    <nav>
      {tabs.map(t => (
        <Link key={t.value} href={t.href} scroll={false}
          aria-current={optimisticActive === t.value ? 'page' : undefined}
          onNavigate={() => startTransition(() => setOptimisticActive(t.value))}>
          <span>{t.label}</span>
          {active === t.value && (
            <ViewTransition name={indicatorName} share="tab-underline">
              <span className="active-underline" aria-hidden />
            </ViewTransition>
          )}
        </Link>
      ))}
    </nav>
  );
}
```

---

## 双层模式（方向性 + Suspense）

方向性滑动 + Suspense 显现可以共存，因为它们在不同时刻触发。请把方向性 VT 放在**页面组件**中（而不是布局）：

```tsx
<ViewTransition
  enter={{ "nav-forward": "slide-from-right", default: "none" }}
  exit={{ "nav-forward": "slide-to-left", default: "none" }}
  default="none"
>
  <div>
    <Suspense fallback={<ViewTransition exit="slide-down"><Skeleton /></ViewTransition>}>
      <ViewTransition enter="slide-up" default="none"><Content /></ViewTransition>
    </Suspense>
  </div>
</ViewTransition>
```

---

## 把 `loading.tsx` 作为 Suspense 边界

Next.js 的 `loading.tsx` 是一个隐式的 `<Suspense>` 边界。在 `loading.tsx` 中用 `<ViewTransition exit="...">` 包裹骨架屏，在页面中用 `<ViewTransition enter="..." default="none">` 包裹内容：

```tsx
// loading.tsx
<ViewTransition exit="slide-down"><PhotoGridSkeleton /></ViewTransition>

// page.tsx
<ViewTransition enter="slide-up" default="none"><PhotoGrid photos={photos} /></ViewTransition>
```

规则与显式 `<Suspense>` 相同：使用简单的字符串属性（而非类型映射），因为 Suspense 显现触发时不带过渡类型。

---

## 跨路由的共享元素

```tsx
// List page
{products.map((product) => (
  <Link key={product.id} href={`/products/${product.id}`} transitionTypes={['nav-forward']}>
    <ViewTransition name={`product-${product.id}`}>
      <Image src={product.image} alt={product.name} width={400} height={300} />
    </ViewTransition>
  </Link>
))}

// Detail page — same name
<ViewTransition name={`product-${product.id}`}>
  <Image src={product.image} alt={product.name} width={800} height={600} />
</ViewTransition>
```

如果配对的 `share` 是按类型键控的（或通过期望类型的 CSS 分类），那么两个视图之间的每一个 `<Link>` 都必须通过 `transitionTypes` 携带该类型——普通链接点击会解析 share 映射的 `default`，如果它是 `none`，形变就会悄无声息地永不触发。

---

## 同路由动态段的过渡

在同一路由的动态段之间导航时（例如 `/collection/[slug]`），路由器会替换按键值区分的子树，而不是做普通的卸载/挂载——enter/exit 不会可靠触发。请使用 `key` + `name` + `share`：

```tsx
<Suspense fallback={<Skeleton />}>
  <ViewTransition key={slug} name="collection-content" share="auto" default="none">
    <Content slug={slug} />
  </ViewTransition>
</Suspense>
```

- `key={slug}` 会在变化时强制卸载/重新挂载
- 稳定的 `name` 会把离开的容器和进入的容器配对；`share="auto"` 创建交叉淡化
- 把 VT 放在 `<Suspense>` 内部（而不给 Suspense 加 key）可以在加载期间保持旧内容可见

## Server Components

- `<ViewTransition>` 在 Server Components 和 Client Components 中都能使用
- `<Link transitionTypes>` 可在 Server Components 中使用——无需 `'use client'`
- `router.push(..., { transitionTypes })`、`addTransitionType` 和 `startTransition` 需要 Client Components
