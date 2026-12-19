---
title: 使用显式的条件渲染
impact: LOW
impactDescription: 防止渲染出 0 或 NaN
tags: rendering, conditional, jsx, falsy-values
---

## 使用显式的条件渲染

当条件可能是 `0`、`NaN` 或其他会被渲染出来的假值时，条件渲染应使用显式的三元运算符（`? :`），而不是 `&&`。

**错误（count 为 0 时会渲染出 "0"）：**

```tsx
function Badge({ count }: { count: number }) {
  return (
    <div>
      {count && <span className="badge">{count}</span>}
    </div>
  )
}

// When count = 0, renders: <div>0</div>
// When count = 5, renders: <div><span class="badge">5</span></div>
```

**正确（count 为 0 时什么都不渲染）：**

```tsx
function Badge({ count }: { count: number }) {
  return (
    <div>
      {count > 0 ? <span className="badge">{count}</span> : null}
    </div>
  )
}

// When count = 0, renders: <div></div>
// When count = 5, renders: <div><span class="badge">5</span></div>
```
