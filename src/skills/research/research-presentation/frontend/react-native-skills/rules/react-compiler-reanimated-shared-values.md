---
title: Use .get() and .set() for Reanimated Shared Values (not .value)
impact: LOW
impactDescription: required for React Compiler compatibility
tags: reanimated, react-compiler, shared-values
---

## 在 React Compiler 下对共享值使用 .get() 和 .set()

启用 React Compiler 后，请使用 `.get()` 和 `.set()`，而不是直接读写 Reanimated 共享值上的 `.value`。编译器无法跟踪属性访问——显式方法能确保行为正确。

**错误（在 React Compiler 下失效）：**

```tsx
import { useSharedValue } from 'react-native-reanimated'

function Counter() {
  const count = useSharedValue(0)

  const increment = () => {
    count.value = count.value + 1 // opts out of react compiler
  }

  return <Button onPress={increment} title={`Count: ${count.value}`} />
}
```

**正确（兼容 React Compiler）：**

```tsx
import { useSharedValue } from 'react-native-reanimated'

function Counter() {
  const count = useSharedValue(0)

  const increment = () => {
    count.set(count.get() + 1)
  }

  return <Button onPress={increment} title={`Count: ${count.get()}`} />
}
```

更多内容见
[Reanimated 文档](https://docs.swmansion.com/react-native-reanimated/docs/core/useSharedValue/#react-compiler-support)。
