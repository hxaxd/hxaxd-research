---
title: 用 flatMap 一次完成映射与过滤
impact: LOW-MEDIUM
impactDescription: 省去中间数组
tags: javascript, arrays, flatMap, filter, performance
---

## 用 flatMap 一次完成映射与过滤

**影响：LOW-MEDIUM（省去中间数组）**

链式调用 `.map().filter(Boolean)` 会创建一个中间数组并遍历两次。改用 `.flatMap()`，可以在一次遍历中完成转换与过滤。

**错误（2 次遍历，产生中间数组）：**

```typescript
const userNames = users
  .map(user => user.isActive ? user.name : null)
  .filter(Boolean)
```

**正确（1 次遍历，没有中间数组）：**

```typescript
const userNames = users.flatMap(user =>
  user.isActive ? [user.name] : []
)
```

**更多示例：**

```typescript
// Extract valid emails from responses
// Before
const emails = responses
  .map(r => r.success ? r.data.email : null)
  .filter(Boolean)

// After
const emails = responses.flatMap(r =>
  r.success ? [r.data.email] : []
)

// Parse and filter valid numbers
// Before
const numbers = strings
  .map(s => parseInt(s, 10))
  .filter(n => !isNaN(n))

// After
const numbers = strings.flatMap(s => {
  const n = parseInt(s, 10)
  return isNaN(n) ? [] : [n]
})
```

**适用场景：**
- 在转换元素的同时过滤掉一部分
- 条件式映射，其中某些输入不产生输出
- 解析/校验，其中非法输入应当被跳过
