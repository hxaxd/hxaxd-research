---
title: 缓存 Storage API 调用
impact: LOW-MEDIUM
impactDescription: 减少昂贵的 I/O
tags: javascript, localStorage, storage, caching, performance
---

## 缓存 Storage API 调用

`localStorage`、`sessionStorage` 与 `document.cookie` 都是同步且昂贵的。把读取结果缓存在内存里。

**错误（每次调用都读一次存储）：**

```typescript
function getTheme() {
  return localStorage.getItem('theme') ?? 'light'
}
// Called 10 times = 10 storage reads
```

**正确（用 Map 缓存）：**

```typescript
const storageCache = new Map<string, string | null>()

function getLocalStorage(key: string) {
  if (!storageCache.has(key)) {
    storageCache.set(key, localStorage.getItem(key))
  }
  return storageCache.get(key)
}

function setLocalStorage(key: string, value: string) {
  localStorage.setItem(key, value)
  storageCache.set(key, value)  // keep cache in sync
}
```

用 Map（而不是 hook），这样它在任何地方都能用：工具函数、事件处理函数，不只是 React 组件。

**Cookie 缓存：**

```typescript
let cookieCache: Record<string, string> | null = null

function getCookie(name: string) {
  if (!cookieCache) {
    cookieCache = Object.fromEntries(
      document.cookie.split('; ').map(c => c.split('='))
    )
  }
  return cookieCache[name]
}
```

**重要（外部变更时要让缓存失效）：**

如果存储内容可能被外部改变（其他标签页、服务端设置的 cookie），就要让缓存失效：

```typescript
window.addEventListener('storage', (e) => {
  if (e.key) storageCache.delete(e.key)
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    storageCache.clear()
  }
})
```
