---
title: useState Dispatch updaters for State That Depends on Current Value
impact: MEDIUM
impactDescription: avoids stale closures, prevents unnecessary re-renders
tags: state, hooks, useState, callbacks
---

## 对依赖当前值的状态使用 Dispatch 更新函数

当新状态依赖当前状态时，请使用 dispatch 更新函数（`setState(prev => ...)`），而不是在回调中直接读取状态变量。这样可以避免闭包捕获过期值，并确保你比较的是最新值。

**错误（直接读取状态）：**

```tsx
const [size, setSize] = useState<Size | undefined>(undefined)

const onLayout = (e: LayoutChangeEvent) => {
  const { width, height } = e.nativeEvent.layout
  // size may be stale in this closure
  if (size?.width !== width || size?.height !== height) {
    setSize({ width, height })
  }
}
```

**正确（dispatch 更新函数）：**

```tsx
const [size, setSize] = useState<Size | undefined>(undefined)

const onLayout = (e: LayoutChangeEvent) => {
  const { width, height } = e.nativeEvent.layout
  setSize((prev) => {
    if (prev?.width === width && prev?.height === height) return prev
    return { width, height }
  })
}
```

从更新函数中返回先前的值会跳过重渲染。

对于原始类型的状态，你不需要在触发重渲染之前比较值。

**错误（对原始类型状态做不必要的比较）：**

```tsx
const [size, setSize] = useState<Size | undefined>(undefined)

const onLayout = (e: LayoutChangeEvent) => {
  const { width, height } = e.nativeEvent.layout
  setSize((prev) => (prev === width ? prev : width))
}
```

**正确（直接设置原始类型状态）：**

```tsx
const [size, setSize] = useState<Size | undefined>(undefined)

const onLayout = (e: LayoutChangeEvent) => {
  const { width, height } = e.nativeEvent.layout
  setSize(width)
}
```

不过，如果新状态依赖当前状态，你仍然应该使用 dispatch 更新函数。

**错误（在回调中直接读取状态）：**

```tsx
const [count, setCount] = useState(0)

const onTap = () => {
  setCount(count + 1)
}
```

**正确（dispatch 更新函数）：**

```tsx
const [count, setCount] = useState(0)

const onTap = () => {
  setCount((prev) => prev + 1)
}
```
