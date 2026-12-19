---
title: Prefer useDerivedValue Over useAnimatedReaction
impact: MEDIUM
impactDescription: cleaner code, automatic dependency tracking
tags: animation, reanimated, derived-value
---

## 优先使用 useDerivedValue 而非 useAnimatedReaction

当从一个共享值派生另一个共享值时，请使用 `useDerivedValue` 而不是 `useAnimatedReaction`。派生值是声明式的，会自动跟踪依赖，并返回一个可直接使用的值。动画反应（animated reaction）是用于副作用的，不是用于派生的。

**错误（用 useAnimatedReaction 做派生）：**

```tsx
import { useSharedValue, useAnimatedReaction } from 'react-native-reanimated'

function MyComponent() {
  const progress = useSharedValue(0)
  const opacity = useSharedValue(1)

  useAnimatedReaction(
    () => progress.value,
    (current) => {
      opacity.value = 1 - current
    }
  )

  // ...
}
```

**正确（useDerivedValue）：**

```tsx
import { useSharedValue, useDerivedValue } from 'react-native-reanimated'

function MyComponent() {
  const progress = useSharedValue(0)

  const opacity = useDerivedValue(() => 1 - progress.get())

  // ...
}
```

`useAnimatedReaction` 只应用于不产生值的副作用（例如触发触觉反馈、日志记录、调用 `runOnJS`）。

参考：
[Reanimated useDerivedValue](https://docs.swmansion.com/react-native-reanimated/docs/core/useDerivedValue)
