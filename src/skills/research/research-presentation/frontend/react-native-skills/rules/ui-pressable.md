---
title: Use Pressable Instead of Touchable Components
impact: LOW
impactDescription: modern API, more flexible
tags: ui, pressable, touchable, gestures
---

## 使用 Pressable 而不是 Touchable 组件

绝不要使用 `TouchableOpacity` 或 `TouchableHighlight`。请改用 `react-native` 或 `react-native-gesture-handler` 提供的 `Pressable`。

**错误（旧的 Touchable 组件）：**

```tsx
import { TouchableOpacity } from 'react-native'

function MyButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Text>Press me</Text>
    </TouchableOpacity>
  )
}
```

**正确（Pressable）：**

```tsx
import { Pressable } from 'react-native'

function MyButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <Text>Press me</Text>
    </Pressable>
  )
}
```

**正确（在列表中使用 gesture handler 提供的 Pressable）：**

```tsx
import { Pressable } from 'react-native-gesture-handler'

function ListItem({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <Text>Item</Text>
    </Pressable>
  )
}
```

在可滚动列表中使用 `react-native-gesture-handler` 的 Pressable 可以更好地协调手势，前提是同时使用 `react-native-gesture-handler` 提供的 ScrollView。

**对于带动画的按压效果（缩放、透明度变化）：** 请使用 `GestureDetector` 配合 Reanimated 共享值，而不是 Pressable 的 style 回调。参见 `animation-gesture-detector-press` 规则。
