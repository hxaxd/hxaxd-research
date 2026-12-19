---
title: 不要把 Effect Event 放进依赖数组
impact: LOW
impactDescription: 避免不必要的 effect 重跑与 lint 报错
tags: advanced, hooks, useEffectEvent, dependencies, effects
---

## 不要把 Effect Event 放进依赖数组

Effect Event 函数没有稳定的标识。它们的标识会刻意在每次渲染时变化。不要把 `useEffectEvent` 返回的函数放进 `useEffect` 的依赖数组。应当把真正的响应式值保留为依赖，并在 effect 体内、或在该 effect 创建的订阅中调用 Effect Event。

**错误（把 Effect Event 作为依赖）：**

```tsx
import { useEffect, useEffectEvent } from 'react'

function ChatRoom({ roomId, onConnected }: {
  roomId: string
  onConnected: () => void
}) {
  const handleConnected = useEffectEvent(onConnected)

  useEffect(() => {
    const connection = createConnection(roomId)
    connection.on('connected', handleConnected)
    connection.connect()

    return () => connection.disconnect()
  }, [roomId, handleConnected])
}
```

把 Effect Event 放进依赖会让 effect 在每次渲染时重跑，并触发 React Hooks 的 lint 规则。

**正确（依赖响应式值，而不是 Effect Event）：**

```tsx
import { useEffect, useEffectEvent } from 'react'

function ChatRoom({ roomId, onConnected }: {
  roomId: string
  onConnected: () => void
}) {
  const handleConnected = useEffectEvent(onConnected)

  useEffect(() => {
    const connection = createConnection(roomId)
    connection.on('connected', handleConnected)
    connection.connect()

    return () => connection.disconnect()
  }, [roomId])
}
```

参考：[React useEffectEvent：把 Effect Event 放进依赖](https://react.dev/reference/react/useEffectEvent#effect-event-in-deps)
