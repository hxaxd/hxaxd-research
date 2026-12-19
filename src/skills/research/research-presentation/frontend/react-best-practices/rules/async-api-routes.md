---
title: 在 API 路由中避免瀑布链
impact: CRITICAL
impactDescription: 2-10× 提升
tags: api-routes, server-actions, waterfalls, parallelization
---

## 在 API 路由中避免瀑布链

在 API 路由与 Server Actions 中，立即启动彼此独立的操作，即使你还没有 await 它们。

**错误（config 等 auth，data 等前面两者）：**

```typescript
export async function GET(request: Request) {
  const session = await auth()
  const config = await fetchConfig()
  const data = await fetchData(session.user.id)
  return Response.json({ data, config })
}
```

**正确（auth 与 config 立即启动）：**

```typescript
export async function GET(request: Request) {
  const sessionPromise = auth()
  const configPromise = fetchConfig()
  const session = await sessionPromise
  const [config, data] = await Promise.all([
    configPromise,
    fetchData(session.user.id)
  ])
  return Response.json({ data, config })
}
```

对于依赖链更复杂的操作，用 `better-all` 自动把并行度提到最高（参见“基于依赖的并行化”）。
