---
title: 用 after() 执行非阻塞操作
impact: MEDIUM
impactDescription: 更快的响应时间
tags: server, async, logging, analytics, side-effects
---

## 用 after() 执行非阻塞操作

用 Next.js 的 `after()` 来安排那些应该在响应发出之后才执行的工作。这样日志、分析以及其他副作用就不会阻塞响应。

**错误（阻塞响应）：**

```tsx
import { logUserAction } from '@/app/utils'

export async function POST(request: Request) {
  // Perform mutation
  await updateDatabase(request)
  
  // Logging blocks the response
  const userAgent = request.headers.get('user-agent') || 'unknown'
  await logUserAction({ userAgent })
  
  return new Response(JSON.stringify({ status: 'success' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}
```

**正确（不阻塞）：**

```tsx
import { after } from 'next/server'
import { headers, cookies } from 'next/headers'
import { logUserAction } from '@/app/utils'

export async function POST(request: Request) {
  // Perform mutation
  await updateDatabase(request)
  
  // Log after response is sent
  after(async () => {
    const userAgent = (await headers()).get('user-agent') || 'unknown'
    const sessionCookie = (await cookies()).get('session-id')?.value || 'anonymous'
    
    logUserAction({ sessionCookie, userAgent })
  })
  
  return new Response(JSON.stringify({ status: 'success' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}
```

响应会立即发出，而日志记录在后台进行。

**常见使用场景：**

- 埋点追踪
- 审计日志
- 发送通知
- 缓存失效
- 清理任务

**重要说明：**

- 即使响应失败或发生重定向，`after()` 仍会执行
- 可用于 Server Actions、Route Handlers 与 Server Components

参考：[https://nextjs.org/docs/app/api-reference/functions/after](https://nextjs.org/docs/app/api-reference/functions/after)
