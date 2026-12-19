---
title: 拆分合并在一起的 hook 计算
impact: MEDIUM
impactDescription: 避免重复计算彼此独立的步骤
tags: rerender, useMemo, useEffect, dependencies, optimization
---

## 拆分合并在一起的 hook 计算

当一个 hook 里包含多个彼此独立、依赖各不相同的任务时，把它们拆成单独的 hook。合并的 hook 会在任一依赖变化时重跑所有任务，即使某些任务并不使用那个变化的值。

**错误（改变 `sortOrder` 会重新计算过滤）：**

```tsx
const sortedProducts = useMemo(() => {
  const filtered = products.filter((p) => p.category === category)
  const sorted = filtered.toSorted((a, b) =>
    sortOrder === "asc" ? a.price - b.price : b.price - a.price
  )
  return sorted
}, [products, category, sortOrder])
```

**正确（只有 products 或 category 变化时才重新计算过滤）：**

```tsx
const filteredProducts = useMemo(
  () => products.filter((p) => p.category === category),
  [products, category]
)

const sortedProducts = useMemo(
  () =>
    filteredProducts.toSorted((a, b) =>
      sortOrder === "asc" ? a.price - b.price : b.price - a.price
    ),
  [filteredProducts, sortOrder]
)
```

当把互不相关的副作用合并在一起时，这个模式同样适用于 `useEffect`：

**错误（任一依赖变化都会让两个 effect 都跑）：**

```tsx
useEffect(() => {
  analytics.trackPageView(pathname)
  document.title = `${pageTitle} | My App`
}, [pathname, pageTitle])
```

**正确（两个 effect 各自独立运行）：**

```tsx
useEffect(() => {
  analytics.trackPageView(pathname)
}, [pathname])

useEffect(() => {
  document.title = `${pageTitle} | My App`
}, [pageTitle])
```

**注意：** 如果你的项目启用了 [React Compiler](https://react.dev/learn/react-compiler)，它会自动优化依赖追踪，并可能替你处理其中部分情形。
