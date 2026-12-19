---
title: State Must Represent Ground Truth
impact: HIGH
impactDescription: cleaner logic, easier debugging, single source of truth
tags: state, derived-state, reanimated, hooks
---

## 状态必须表示真实状态

状态变量——无论是 React 的 `useState` 还是 Reanimated 的共享值——都应该表示某事物的实际状态（例如 `pressed`、`progress`、`isOpen`），而不是派生出来的视觉值（例如 `scale`、`opacity`、`translateY`）。请通过计算或插值从状态派生出视觉值。

**错误（存储视觉输出）：**

```tsx
const scale = useSharedValue(1)

const tap = Gesture.Tap()
  .onBegin(() => {
    scale.set(withTiming(0.95))
  })
  .onFinalize(() => {
    scale.set(withTiming(1))
  })

const animatedStyle = useAnimatedStyle(() => ({
  transform: [{ scale: scale.get() }],
}))
```

**正确（存储状态，派生视觉效果）：**

```tsx
const pressed = useSharedValue(0) // 0 = not pressed, 1 = pressed

const tap = Gesture.Tap()
  .onBegin(() => {
    pressed.set(withTiming(1))
  })
  .onFinalize(() => {
    pressed.set(withTiming(0))
  })

const animatedStyle = useAnimatedStyle(() => ({
  transform: [{ scale: interpolate(pressed.get(), [0, 1], [1, 0.95]) }],
}))
```

**为什么这很重要：**

状态变量应该表示真实的"状态"，而不一定表示期望的最终结果。

1. **单一真实来源** —— 状态（`pressed`）描述正在发生什么；视觉效果由它派生
2. **更易扩展** —— 要增加透明度、旋转或其他效果，只需从同一状态做出更多插值
3. **便于调试** —— 查看 `pressed = 1` 比查看 `scale = 0.95` 更清晰
4. **逻辑可复用** —— 同一个 `pressed` 值可以驱动多个视觉属性

**React 状态同样适用这一原则：**

```tsx
// Incorrect: storing derived values
const [isExpanded, setIsExpanded] = useState(false)
const [height, setHeight] = useState(0)

useEffect(() => {
  setHeight(isExpanded ? 200 : 0)
}, [isExpanded])

// Correct: derive from state
const [isExpanded, setIsExpanded] = useState(false)
const height = isExpanded ? 200 : 0
```

状态是最小的真实信息，其他一切皆为派生。
