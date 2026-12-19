---
title: 用 useTransition 代替手动维护 loading 状态
impact: LOW
impactDescription: 减少重渲染并提升代码清晰度
tags: rendering, transitions, useTransition, loading, state
---

## 用 useTransition 代替手动维护 loading 状态

加载状态应当用 `useTransition`，而不是手写的 `useState`。它提供内置的 `isPending` 状态，并自动管理过渡。

**错误（手动维护加载状态）：**

```tsx
function SearchResults() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [isLoading, setIsLoading] = useState(false)

  const handleSearch = async (value: string) => {
    setIsLoading(true)
    setQuery(value)
    const data = await fetchResults(value)
    setResults(data)
    setIsLoading(false)
  }

  return (
    <>
      <input onChange={(e) => handleSearch(e.target.value)} />
      {isLoading && <Spinner />}
      <ResultsList results={results} />
    </>
  )
}
```

**正确（用 useTransition 的内置 pending 状态）：**

```tsx
import { useTransition, useState } from 'react'

function SearchResults() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [isPending, startTransition] = useTransition()

  const handleSearch = (value: string) => {
    setQuery(value) // Update input immediately
    
    startTransition(async () => {
      // Fetch and update results
      const data = await fetchResults(value)
      setResults(data)
    })
  }

  return (
    <>
      <input onChange={(e) => handleSearch(e.target.value)} />
      {isPending && <Spinner />}
      <ResultsList results={results} />
    </>
  )
}
```

**好处：**

- **自动的 pending 状态**：无需手动管理 `setIsLoading(true/false)`
- **错误韧性**：即使过渡过程中抛错，pending 状态也能正确复位
- **更好的响应性**：更新期间 UI 保持可响应
- **中断处理**：新的过渡会自动取消尚未完成的过渡

参考：[useTransition](https://react.dev/reference/react/useTransition)
