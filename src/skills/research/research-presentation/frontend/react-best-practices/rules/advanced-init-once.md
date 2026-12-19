---
title: 应用只初始化一次，而不是每次挂载都初始化
impact: LOW-MEDIUM
impactDescription: 避免开发环境中的重复初始化
tags: initialization, useEffect, app-startup, side-effects
---

## 应用只初始化一次，而不是每次挂载都初始化

不要把每次应用加载只需执行一次的应用级初始化放进组件的 `useEffect([])` 里。组件可能重新挂载，effect 会重跑。应当改用模块级守卫，或在入口模块的顶层做初始化。

**错误（开发环境下跑两次，重新挂载时又重跑）：**

```tsx
function Comp() {
  useEffect(() => {
    loadFromStorage()
    checkAuthToken()
  }, [])

  // ...
}
```

**正确（每次应用加载只跑一次）：**

```tsx
let didInit = false

function Comp() {
  useEffect(() => {
    if (didInit) return
    didInit = true
    loadFromStorage()
    checkAuthToken()
  }, [])

  // ...
}
```

参考：[Initializing the application](https://react.dev/learn/you-might-not-need-an-effect#initializing-the-application)
