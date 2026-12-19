---
title: 收窄 effect 的依赖
impact: LOW
impactDescription: 尽量减少 effect 重跑
tags: rerender, useEffect, dependencies, optimization
---

## 收窄 effect 的依赖

指定原始类型的依赖而不是对象，以尽量减少 effect 重跑。

**错误（user 任何字段变化都会重跑）：**

```tsx
useEffect(() => {
  console.log(user.id)
}, [user])
```

**正确（只在 id 变化时重跑）：**

```tsx
useEffect(() => {
  console.log(user.id)
}, [user.id])
```

**对于派生状态，在 effect 之外计算：**

```tsx
// Incorrect: runs on width=767, 766, 765...
useEffect(() => {
  if (width < 768) {
    enableMobileMode()
  }
}, [width])

// Correct: runs only on boolean transition
const isMobile = width < 768
useEffect(() => {
  if (isMobile) {
    enableMobileMode()
  }
}, [isMobile])
```
