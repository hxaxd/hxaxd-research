---
title: 在异步标志之前先检查廉价条件
impact: HIGH
impactDescription: 当同步守卫已经失败时，避免不必要的异步工作
tags: async, await, feature-flags, short-circuit, conditional
---

## 在异步标志之前先检查廉价条件

当某个分支为读取标志或远程值而使用 `await`，同时又要求一个**廉价的同步**条件（本地 props、请求元数据、已加载的状态）时，应当**先**判断那个廉价条件。否则即使复合条件永远不可能为真，你也要为这次异步调用付出代价。

这是 [把 await 推迟到需要时](./async-defer-await.md) 在 `flag && cheapCondition` 这类检查上的特化情形。

**错误：**

```typescript
const someFlag = await getFlag()

if (someFlag && someCondition) {
  // ...
}
```

**正确：**

```typescript
if (someCondition) {
  const someFlag = await getFlag()
  if (someFlag) {
    // ...
  }
}
```

当 `getFlag` 会走网络、访问功能开关服务，或涉及 `React.cache` / 数据库操作时，这一点很重要：当 `someCondition` 为假时跳过它，就能在冷路径上省去这笔开销。

如果 `someCondition` 本身开销很大、依赖该标志，或者你必须按固定顺序执行副作用，那就保留原来的顺序。
