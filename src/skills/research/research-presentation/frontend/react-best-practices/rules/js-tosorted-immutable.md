---
title: 为保证不可变性用 toSorted() 而不是 sort()
impact: MEDIUM-HIGH
impactDescription: 防止 React 状态中的变更类 bug
tags: javascript, arrays, immutability, react, state, mutation
---

## 为保证不可变性用 toSorted() 而不是 sort()

`.sort()` 会原地修改数组，这可能引发 React state 与 props 相关的 bug。改用 `.toSorted()` 可以在不修改原数组的情况下得到新的已排序数组。

**错误（修改了原数组）：**

```typescript
function UserList({ users }: { users: User[] }) {
  // Mutates the users prop array!
  const sorted = useMemo(
    () => users.sort((a, b) => a.name.localeCompare(b.name)),
    [users]
  )
  return <div>{sorted.map(renderUser)}</div>
}
```

**正确（创建新数组）：**

```typescript
function UserList({ users }: { users: User[] }) {
  // Creates new sorted array, original unchanged
  const sorted = useMemo(
    () => users.toSorted((a, b) => a.name.localeCompare(b.name)),
    [users]
  )
  return <div>{sorted.map(renderUser)}</div>
}
```

**为什么这在 React 中很重要：**

1. 修改 props/state 会破坏 React 的不可变性模型——React 期望 props 与 state 被视为只读
2. 会引发过期闭包 bug——在闭包（回调、effect）里修改数组可能导致意外行为

**浏览器支持（对旧浏览器的回退）：**

`.toSorted()` 在所有现代浏览器中可用（Chrome 110+、Safari 16+、Firefox 115+、Node.js 20+）。在更旧的环境中，使用展开运算符：

```typescript
// Fallback for older browsers
const sorted = [...items].sort((a, b) => a.value - b.value)
```

**其他不可变数组方法：**

- `.toSorted()` - 不可变排序
- `.toReversed()` - 不可变反转
- `.toSpliced()` - 不可变 splice
- `.with()` - 不可变元素替换
