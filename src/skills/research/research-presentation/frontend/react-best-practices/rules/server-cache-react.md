---
title: 用 React.cache() 做单请求内去重
impact: MEDIUM
impactDescription: 在单个请求内去重
tags: server, cache, react-cache, deduplication
---

## 用 React.cache() 做单请求内去重

用 `React.cache()` 做服务端请求去重。认证与数据库查询受益最大。

**用法：**

```typescript
import { cache } from 'react'

export const getCurrentUser = cache(async () => {
  const session = await auth()
  if (!session?.user?.id) return null
  return await db.user.findUnique({
    where: { id: session.user.id }
  })
})
```

在单个请求内，多次调用 `getCurrentUser()` 只会执行一次查询。

**避免用内联对象作为参数：**

`React.cache()` 使用浅相等（`Object.is`）来判断是否命中缓存。内联对象每次调用都会创建新引用，导致无法命中。

**错误（永远缓存未命中）：**

```typescript
const getUser = cache(async (params: { uid: number }) => {
  return await db.user.findUnique({ where: { id: params.uid } })
})

// Each call creates new object, never hits cache
getUser({ uid: 1 })
getUser({ uid: 1 })  // Cache miss, runs query again
```

**正确（命中缓存）：**

```typescript
const getUser = cache(async (uid: number) => {
  return await db.user.findUnique({ where: { id: uid } })
})

// Primitive args use value equality
getUser(1)
getUser(1)  // Cache hit, returns cached result
```

如果必须传对象，就传同一个引用：

```typescript
const params = { uid: 1 }
getUser(params)  // Query runs
getUser(params)  // Cache hit (same reference)
```

**Next.js 专属说明：**

在 Next.js 中，`fetch` API 会被自动扩展出请求记忆化能力。相同 URL 与选项的请求会在单个请求内自动去重，因此对于 `fetch` 调用你并不需要 `React.cache()`。不过，对其他异步任务来说 `React.cache()` 仍然不可或缺：

- 数据库查询（Prisma、Drizzle 等）
- 重型计算
- 认证检查
- 文件系统操作
- 任何非 fetch 的异步工作

用 `React.cache()` 在整棵组件树中为这些操作去重。

参考：[React.cache documentation](https://react.dev/reference/react/cache)
