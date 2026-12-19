---
title: 用 Activity 组件实现显示/隐藏
impact: MEDIUM
impactDescription: 保留 state/DOM
tags: rendering, activity, visibility, state-preservation
---

## 用 Activity 组件实现显示/隐藏

对那些会频繁切换可见性的重型组件，用 React 的 `<Activity>` 来保留 state/DOM。

**用法：**

```tsx
import { Activity } from 'react'

function Dropdown({ isOpen }: Props) {
  return (
    <Activity mode={isOpen ? 'visible' : 'hidden'}>
      <ExpensiveMenu />
    </Activity>
  )
}
```

避免了昂贵的重渲染与状态丢失。
