---
title: 为滚动性能使用 passive 事件监听器
impact: MEDIUM
impactDescription: 消除事件监听器造成的滚动延迟
tags: client, event-listeners, scrolling, performance, touch, wheel
---

## 为滚动性能使用 passive 事件监听器

给 touch 与 wheel 事件监听器加上 `{ passive: true }`，让滚动可以立即响应。浏览器通常要等监听器执行完，才能判断是否调用了 `preventDefault()`，这就造成了滚动延迟。

**错误：**

```typescript
useEffect(() => {
  const handleTouch = (e: TouchEvent) => console.log(e.touches[0].clientX)
  const handleWheel = (e: WheelEvent) => console.log(e.deltaY)
  
  document.addEventListener('touchstart', handleTouch)
  document.addEventListener('wheel', handleWheel)
  
  return () => {
    document.removeEventListener('touchstart', handleTouch)
    document.removeEventListener('wheel', handleWheel)
  }
}, [])
```

**正确：**

```typescript
useEffect(() => {
  const handleTouch = (e: TouchEvent) => console.log(e.touches[0].clientX)
  const handleWheel = (e: WheelEvent) => console.log(e.deltaY)
  
  document.addEventListener('touchstart', handleTouch, { passive: true })
  document.addEventListener('wheel', handleWheel, { passive: true })
  
  return () => {
    document.removeEventListener('touchstart', handleTouch)
    document.removeEventListener('wheel', handleWheel)
  }
}, [])
```

**该用 passive 的场景：** 埋点/分析、日志，以及任何不会调用 `preventDefault()` 的监听器。

**不该用 passive 的场景：** 实现自定义滑动手势、自定义缩放控件，或任何需要 `preventDefault()` 的监听器。
