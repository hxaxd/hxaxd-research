---
title: 使用惰性状态初始化
impact: MEDIUM
impactDescription: 每次渲染都会浪费计算
tags: react, hooks, useState, performance, initialization
---

## 使用惰性状态初始化

对于初始化开销较大的值，给 `useState` 传一个函数。如果不使用函数形式，初始化器会在每次渲染时执行，尽管这个值只会被用到一次。

**错误（每次渲染都执行）：**

```tsx
function FilteredList({ items }: { items: Item[] }) {
  // buildSearchIndex() runs on EVERY render, even after initialization
  const [searchIndex, setSearchIndex] = useState(buildSearchIndex(items))
  const [query, setQuery] = useState('')
  
  // When query changes, buildSearchIndex runs again unnecessarily
  return <SearchResults index={searchIndex} query={query} />
}

function UserProfile() {
  // JSON.parse runs on every render
  const [settings, setSettings] = useState(
    JSON.parse(localStorage.getItem('settings') || '{}')
  )
  
  return <SettingsForm settings={settings} onChange={setSettings} />
}
```

**正确（只执行一次）：**

```tsx
function FilteredList({ items }: { items: Item[] }) {
  // buildSearchIndex() runs ONLY on initial render
  const [searchIndex, setSearchIndex] = useState(() => buildSearchIndex(items))
  const [query, setQuery] = useState('')
  
  return <SearchResults index={searchIndex} query={query} />
}

function UserProfile() {
  // JSON.parse runs only on initial render
  const [settings, setSettings] = useState(() => {
    const stored = localStorage.getItem('settings')
    return stored ? JSON.parse(stored) : {}
  })
  
  return <SettingsForm settings={settings} onChange={setSettings} />
}
```

当初始化值来自 localStorage/sessionStorage、需要构建数据结构（索引、映射）、需要读取 DOM，或需要执行重型转换时，就应当使用惰性初始化。

对于简单的原始类型（`useState(0)`）、直接引用（`useState(props.value)`）或开销很小的字面量（`useState({})`），函数形式没有必要。
