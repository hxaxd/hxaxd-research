---
title: 用 useRef 存放瞬时值
impact: MEDIUM
impactDescription: 避免频繁更新造成不必要的重渲染
tags: rerender, useref, state, performance
---

## 用 useRef 存放瞬时值

当某个值变化频繁，而你又不想每次都触发重渲染时（例如鼠标位置追踪、定时器、瞬时标志），把它存进 `useRef` 而不是 `useState`。组件状态留给 UI 使用；ref 用来存放与 DOM 相邻的临时值。更新 ref 不会触发重渲染。

**错误（每次更新都渲染）：**

```tsx
function Tracker() {
  const [lastX, setLastX] = useState(0)

  useEffect(() => {
    const onMove = (e: MouseEvent) => setLastX(e.clientX)
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: lastX,
        width: 8,
        height: 8,
        background: 'black',
      }}
    />
  )
}
```

**正确（追踪时不触发重渲染）：**

```tsx
function Tracker() {
  const lastXRef = useRef(0)
  const dotRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      lastXRef.current = e.clientX
      const node = dotRef.current
      if (node) {
        node.style.transform = `translateX(${e.clientX}px)`
      }
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  return (
    <div
      ref={dotRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: 8,
        height: 8,
        background: 'black',
        transform: 'translateX(0px)',
      }}
    />
  )
}
```
