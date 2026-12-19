---
title: 尽量减少 RSC 边界上的序列化
impact: HIGH
impactDescription: 减小数据传输体积
tags: server, rsc, serialization, props
---

## 尽量减少 RSC 边界上的序列化

React 的 Server/Client 边界会把所有对象属性序列化成字符串，并嵌入 HTML 响应以及后续的 RSC 请求中。这些序列化数据直接影响页面体积与加载时间，所以**体积非常重要**。只传客户端真正会用到的字段。

**错误（把 50 个字段全部序列化）：**

```tsx
async function Page() {
  const user = await fetchUser()  // 50 fields
  return <Profile user={user} />
}

'use client'
function Profile({ user }: { user: User }) {
  return <div>{user.name}</div>  // uses 1 field
}
```

**正确（只序列化 1 个字段）：**

```tsx
async function Page() {
  const user = await fetchUser()
  return <Profile name={user.name} />
}

'use client'
function Profile({ name }: { name: string }) {
  return <div>{name}</div>
}
```
