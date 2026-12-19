---
title: 把 await 推迟到需要时
impact: HIGH
impactDescription: 避免阻塞用不到的代码路径
tags: async, await, conditional, optimization
---

## 把 await 推迟到需要时

把 `await` 操作移进真正用到它的分支里，避免阻塞那些并不需要它的代码路径。

**错误（两条分支都被阻塞）：**

```typescript
async function handleRequest(userId: string, skipProcessing: boolean) {
  const userData = await fetchUserData(userId)
  
  if (skipProcessing) {
    // Returns immediately but still waited for userData
    return { skipped: true }
  }
  
  // Only this branch uses userData
  return processUserData(userData)
}
```

**正确（只在需要时阻塞）：**

```typescript
async function handleRequest(userId: string, skipProcessing: boolean) {
  if (skipProcessing) {
    // Returns immediately without waiting
    return { skipped: true }
  }
  
  // Fetch only when needed
  const userData = await fetchUserData(userId)
  return processUserData(userData)
}
```

**另一个例子（提前返回优化）：**

```typescript
// Incorrect: always fetches permissions
async function updateResource(resourceId: string, userId: string) {
  const permissions = await fetchPermissions(userId)
  const resource = await getResource(resourceId)
  
  if (!resource) {
    return { error: 'Not found' }
  }
  
  if (!permissions.canEdit) {
    return { error: 'Forbidden' }
  }
  
  return await updateResourceData(resource, permissions)
}

// Correct: fetches only when needed
async function updateResource(resourceId: string, userId: string) {
  const resource = await getResource(resourceId)
  
  if (!resource) {
    return { error: 'Not found' }
  }
  
  const permissions = await fetchPermissions(userId)
  
  if (!permissions.canEdit) {
    return { error: 'Forbidden' }
  }
  
  return await updateResourceData(resource, permissions)
}
```

当被跳过的分支经常被走到，或被推迟的操作开销很大时，这项优化的价值尤其明显。

关于 `await getFlag()` 与廉价同步守卫（`flag && someCondition`）组合使用的情形，参见 [在异步标志之前先检查廉价条件](./async-cheap-condition-before-await.md)。
