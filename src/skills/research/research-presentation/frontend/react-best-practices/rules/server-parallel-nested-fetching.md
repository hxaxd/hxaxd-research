---
title: 并行获取嵌套数据
impact: CRITICAL
impactDescription: 消除服务端瀑布流
tags: server, rsc, parallel-fetching, promise-chaining
---

## 并行获取嵌套数据

并行获取嵌套数据时，把有依赖的获取链接在每一项自己的 promise 里，这样慢的项就不会阻塞其他项。

**错误（单个慢项阻塞所有嵌套获取）：**

```tsx
const chats = await Promise.all(
  chatIds.map(id => getChat(id))
)

const chatAuthors = await Promise.all(
  chats.map(chat => getUser(chat.author))
)
```

如果 100 次 `getChat(id)` 中有一次特别慢，其他 99 个 chat 的作者加载就无法开始，尽管它们的数据已经就绪。

**正确（每一项各自链式执行嵌套获取）：**

```tsx
const chatAuthors = await Promise.all(
  chatIds.map(id => getChat(id).then(chat => getUser(chat.author)))
)
```

每一项都独立地把 `getChat` → `getUser` 链接起来，因此某个慢的 chat 不会阻塞其他项的作者获取。
