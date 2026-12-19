---
title: 跨请求的 LRU 缓存
impact: HIGH
impactDescription: 跨请求缓存
tags: server, cache, lru, cross-request
---

## 跨请求的 LRU 缓存

`React.cache()` 只在单个请求内有效。对于在先后多次请求之间共享的数据（用户先点按钮 A，再点按钮 B），应使用 LRU 缓存。

**实现：**

```typescript
import { LRUCache } from 'lru-cache'

const cache = new LRUCache<string, any>({
  max: 1000,
  ttl: 5 * 60 * 1000  // 5 minutes
})

export async function getUser(id: string) {
  const cached = cache.get(id)
  if (cached) return cached

  const user = await db.user.findUnique({ where: { id } })
  cache.set(id, user)
  return user
}

// Request 1: DB query, result cached
// Request 2: cache hit, no DB query
```

适用于用户的连续操作会在数秒内命中多个端点、而这些端点需要同一份数据的场景。

**在 Vercel 的 [Fluid Compute](https://vercel.com/docs/fluid-compute) 下：** LRU 缓存尤其有效，因为多个并发请求可以共享同一个函数实例与缓存。这意味着缓存能跨请求持续存在，无需像 Redis 这样的外部存储。

**在传统 serverless 下：** 每次调用都彼此隔离，因此应当考虑用 Redis 做跨进程缓存。

参考：[https://github.com/isaacs/node-lru-cache](https://github.com/isaacs/node-lru-cache)
