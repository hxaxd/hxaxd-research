---
title: 对高开销的派生渲染使用 useDeferredValue
impact: MEDIUM
impactDescription: 在重型计算期间保持输入响应
tags: rerender, useDeferredValue, optimization, concurrent
---

## 对高开销的派生渲染使用 useDeferredValue

当用户输入会触发高开销的计算或渲染时，用 `useDeferredValue` 保持输入的响应性。被推迟的值会滞后，从而让 React 优先处理输入更新，并在空闲时渲染开销大的结果。

**错误（过滤时输入明显卡顿）：**

```tsx
function Search({ items }: { items: Item[] }) {
  const [query, setQuery] = useState('')
  const filtered = items.filter(item => fuzzyMatch(item, query))

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <ResultsList results={filtered} />
    </>
  )
}
```

**正确（输入保持流畅，结果就绪后再渲染）：**

```tsx
function Search({ items }: { items: Item[] }) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const filtered = useMemo(
    () => items.filter(item => fuzzyMatch(item, deferredQuery)),
    [items, deferredQuery]
  )
  const isStale = query !== deferredQuery

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <div style={{ opacity: isStale ? 0.7 : 1 }}>
        <ResultsList results={filtered} />
      </div>
    </>
  )
}
```

**适用场景：**

- 对大列表做过滤/搜索
- 需要响应输入的高开销可视化（图表、图形）
- 任何会造成明显渲染延迟的派生状态

**注意：** 要把这项高开销计算用 `useMemo` 包起来，并把被推迟的值作为依赖，否则它仍然会在每次渲染时执行。

参考：[React useDeferredValue](https://react.dev/reference/react/useDeferredValue)
