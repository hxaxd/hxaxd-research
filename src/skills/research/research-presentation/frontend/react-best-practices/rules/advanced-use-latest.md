---
title: 用 useEffectEvent 获得稳定的回调 ref
impact: LOW
impactDescription: 防止 effect 重跑
tags: advanced, hooks, useEffectEvent, refs, optimization
---

## 用 useEffectEvent 获得稳定的回调 ref

在回调中访问最新值，同时不把它们加进依赖数组。这样既能防止 effect 重跑，又能避免过期闭包。

**错误（每次回调变化都会让 effect 重跑）：**

```tsx
function SearchInput({ onSearch }: { onSearch: (q: string) => void }) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    const timeout = setTimeout(() => onSearch(query), 300)
    return () => clearTimeout(timeout)
  }, [query, onSearch])
}
```

**正确（使用 React 的 useEffectEvent）：**

```tsx
import { useEffectEvent } from 'react';

function SearchInput({ onSearch }: { onSearch: (q: string) => void }) {
  const [query, setQuery] = useState('')
  const onSearchEvent = useEffectEvent(onSearch)

  useEffect(() => {
    const timeout = setTimeout(() => onSearchEvent(query), 300)
    return () => clearTimeout(timeout)
  }, [query])
}
```
