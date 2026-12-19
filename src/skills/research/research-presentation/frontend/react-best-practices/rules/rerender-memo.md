---
title: 提取为记忆化组件
impact: MEDIUM
impactDescription: 让提前返回成为可能
tags: rerender, memo, useMemo, optimization
---

## 提取为记忆化组件

把开销大的工作提取到记忆化组件中，从而在计算之前就能提前返回。

**错误（即使正在加载也会计算头像）：**

```tsx
function Profile({ user, loading }: Props) {
  const avatar = useMemo(() => {
    const id = computeAvatarId(user)
    return <Avatar id={id} />
  }, [user])

  if (loading) return <Skeleton />
  return <div>{avatar}</div>
}
```

**正确（加载时跳过计算）：**

```tsx
const UserAvatar = memo(function UserAvatar({ user }: { user: User }) {
  const id = useMemo(() => computeAvatarId(user), [user])
  return <Avatar id={id} />
})

function Profile({ user, loading }: Props) {
  if (loading) return <Skeleton />
  return (
    <div>
      <UserAvatar user={user} />
    </div>
  )
}
```

**注意：** 如果你的项目启用了 [React Compiler](https://react.dev/learn/react-compiler)，就不再需要用 `memo()` 和 `useMemo()` 手动做记忆化。编译器会自动优化重渲染。
