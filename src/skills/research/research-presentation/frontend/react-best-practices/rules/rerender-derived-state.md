---
title: 订阅派生状态
impact: MEDIUM
impactDescription: 降低重渲染频率
tags: rerender, derived-state, media-query, optimization
---

## 订阅派生状态

订阅派生的布尔状态，而不是连续变化的值，以降低重渲染频率。

**错误（每变化一个像素就重渲染一次）：**

```tsx
function Sidebar() {
  const width = useWindowWidth()  // updates continuously
  const isMobile = width < 768
  return <nav className={isMobile ? 'mobile' : 'desktop'} />
}
```

**正确（只在布尔值变化时重渲染）：**

```tsx
function Sidebar() {
  const isMobile = useMediaQuery('(max-width: 767px)')
  return <nav className={isMobile ? 'mobile' : 'desktop'} />
}
```
