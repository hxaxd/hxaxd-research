---
title: 不要在组件内部定义组件
impact: HIGH
impactDescription: 防止每次渲染都重新挂载
tags: rerender, components, remount, performance
---

## 不要在组件内部定义组件

**影响：HIGH（防止每次渲染都重新挂载）**

在组件内部定义组件，会在每次渲染时创建一个新的组件类型。React 每次都会把它视为不同的组件并完整地重新挂载，从而销毁所有状态与 DOM。

开发者这样做的一个常见原因是为了不传 props 就能访问父级变量。正确的做法始终是传 props。

**错误（每次渲染都重新挂载）：**

```tsx
function UserProfile({ user, theme }) {
  // Defined inside to access `theme` - BAD
  const Avatar = () => (
    <img
      src={user.avatarUrl}
      className={theme === 'dark' ? 'avatar-dark' : 'avatar-light'}
    />
  )

  // Defined inside to access `user` - BAD
  const Stats = () => (
    <div>
      <span>{user.followers} followers</span>
      <span>{user.posts} posts</span>
    </div>
  )

  return (
    <div>
      <Avatar />
      <Stats />
    </div>
  )
}
```

每当 `UserProfile` 渲染，`Avatar` 与 `Stats` 都是新的组件类型。React 会卸载旧实例、挂载新实例，导致内部状态丢失、effect 重新执行、DOM 节点重新创建。

**正确（改为传 props）：**

```tsx
function Avatar({ src, theme }: { src: string; theme: string }) {
  return (
    <img
      src={src}
      className={theme === 'dark' ? 'avatar-dark' : 'avatar-light'}
    />
  )
}

function Stats({ followers, posts }: { followers: number; posts: number }) {
  return (
    <div>
      <span>{followers} followers</span>
      <span>{posts} posts</span>
    </div>
  )
}

function UserProfile({ user, theme }) {
  return (
    <div>
      <Avatar src={user.avatarUrl} theme={theme} />
      <Stats followers={user.followers} posts={user.posts} />
    </div>
  )
}
```

**这个 bug 的症状：**
- 输入框每次按键都失去焦点
- 动画意外重新开始
- `useEffect` 的清理/建立每次父级渲染都执行
- 组件内部的滚动位置被重置
