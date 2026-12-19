---
title: 用 requestIdleCallback 推迟非关键工作
impact: MEDIUM
impactDescription: 在后台任务期间保持 UI 响应
tags: javascript, performance, idle, scheduling, analytics
---

## 用 requestIdleCallback 推迟非关键工作

**影响：MEDIUM（在后台任务期间保持 UI 响应）**

用 `requestIdleCallback()` 把非关键工作安排到浏览器的空闲时段。这样主线程就能腾出来处理用户交互与动画，减少卡顿并提升可感知的性能。

**错误（在用户交互期间阻塞主线程）：**

```typescript
function handleSearch(query: string) {
  const results = searchItems(query)
  setResults(results)

  // These block the main thread immediately
  analytics.track('search', { query })
  saveToRecentSearches(query)
  prefetchTopResults(results.slice(0, 3))
}
```

**正确（把非关键工作推迟到空闲时间）：**

```typescript
function handleSearch(query: string) {
  const results = searchItems(query)
  setResults(results)

  // Defer non-critical work to idle periods
  requestIdleCallback(() => {
    analytics.track('search', { query })
  })

  requestIdleCallback(() => {
    saveToRecentSearches(query)
  })

  requestIdleCallback(() => {
    prefetchTopResults(results.slice(0, 3))
  })
}
```

**对必须完成的工作设置超时：**

```typescript
// Ensure analytics fires within 2 seconds even if browser stays busy
requestIdleCallback(
  () => analytics.track('page_view', { path: location.pathname }),
  { timeout: 2000 }
)
```

**拆分大任务：**

```typescript
function processLargeDataset(items: Item[]) {
  let index = 0

  function processChunk(deadline: IdleDeadline) {
    // Process items while we have idle time (aim for <50ms chunks)
    while (index < items.length && deadline.timeRemaining() > 0) {
      processItem(items[index])
      index++
    }

    // Schedule next chunk if more items remain
    if (index < items.length) {
      requestIdleCallback(processChunk)
    }
  }

  requestIdleCallback(processChunk)
}
```

**为不支持的浏览器提供回退：**

```typescript
const scheduleIdleWork = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1))

scheduleIdleWork(() => {
  // Non-critical work
})
```

**适用场景：**

- 埋点与遥测
- 把状态保存到 localStorage/IndexedDB
- 为可能的下一步操作预取资源
- 处理不紧急的数据转换
- 懒初始化非关键功能

**不适用场景：**

- 需要即时反馈的用户触发操作
- 用户正在等待的渲染更新
- 时间敏感的操作
