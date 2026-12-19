---
title: Use contentInset for Dynamic ScrollView Spacing
impact: LOW
impactDescription: smoother updates, no layout recalculation
tags: scrollview, layout, contentInset, performance
---

## 使用 contentInset 实现动态的 ScrollView 间距

当需要给 ScrollView 的顶部或底部添加可能变化的空白（键盘、工具栏、动态内容）时，请使用 `contentInset` 而不是 padding。修改 `contentInset` 不会触发布局重算——它只调整滚动区域，而不重新渲染内容。

**错误（padding 会导致布局重算）：**

```tsx
function Feed({ bottomOffset }: { bottomOffset: number }) {
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottomOffset }}>
      {children}
    </ScrollView>
  )
}
// Changing bottomOffset triggers full layout recalculation
```

**正确（用 contentInset 实现动态间距）：**

```tsx
function Feed({ bottomOffset }: { bottomOffset: number }) {
  return (
    <ScrollView
      contentInset={{ bottom: bottomOffset }}
      scrollIndicatorInsets={{ bottom: bottomOffset }}
    >
      {children}
    </ScrollView>
  )
}
// Changing bottomOffset only adjusts scroll bounds
```

请把 `scrollIndicatorInsets` 与 `contentInset` 一起使用，以保持滚动指示器对齐。对于永远不变的静态间距，使用 padding 没有问题。
