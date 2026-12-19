---
title: 不要用共享模块状态存放请求数据
impact: HIGH
impactDescription: 防止并发 bug 与请求数据泄漏
tags: server, rsc, ssr, concurrency, security, state
---

## 不要用共享模块状态存放请求数据

对于 React Server Components 以及 SSR 期间渲染的客户端组件，不要用可变的模块级变量来共享请求作用域的数据。服务端渲染可以在同一进程内并发执行。如果一次渲染写入共享模块状态，而另一次渲染读取它，就可能出现竞态条件、跨请求污染，以及一个用户的数据出现在另一个用户响应中的安全问题。

应当把服务端的模块作用域视为整个进程共享的内存，而不是请求本地的状态。

**错误（请求数据在并发渲染之间泄漏）：**

```tsx
let currentUser: User | null = null

export default async function Page() {
  currentUser = await auth()
  return <Dashboard />
}

async function Dashboard() {
  return <div>{currentUser?.name}</div>
}
```

如果两个请求时间重叠，请求 A 设置了 `currentUser`，请求 B 可能在请求 A 渲染完 `Dashboard` 之前把它覆盖掉。

**正确（让请求数据局限在渲染树内）：**

```tsx
export default async function Page() {
  const user = await auth()
  return <Dashboard user={user} />
}

function Dashboard({ user }: { user: User | null }) {
  return <div>{user?.name}</div>
}
```

安全的例外情况：

- 在模块作用域只加载一次的不可变静态资源或配置
- 有意为跨请求复用而设计、且键构造正确的共享缓存
- 不存放请求级或用户级可变数据的进程级单例

关于静态资源与配置，参见 [把静态 I/O 提升到模块层](./server-hoist-static-io.md)。
