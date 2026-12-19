---
title: Use a List Virtualizer for Any List
impact: HIGH
impactDescription: reduced memory, faster mounts
tags: lists, performance, virtualization, scrollview
---

## 任何列表都使用列表虚拟化组件

使用 LegendList 或 FlashList 这样的列表虚拟化组件，而不是用 ScrollView 配合 map 出来的子元素——即使列表很短也如此。虚拟化组件只渲染可见项，从而减少内存占用和挂载时间。ScrollView 会一次性渲染所有子元素，很快就会变得昂贵。

**错误（ScrollView 一次性渲染所有项）：**

```tsx
function Feed({ items }: { items: Item[] }) {
  return (
    <ScrollView>
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </ScrollView>
  )
}
// 50 items = 50 components mounted, even if only 10 visible
```

**正确（虚拟化组件只渲染可见项）：**

```tsx
import { LegendList } from '@legendapp/list'

function Feed({ items }: { items: Item[] }) {
  return (
    <LegendList
      data={items}
      // if you aren't using React Compiler, wrap these with useCallback
      renderItem={({ item }) => <ItemCard item={item} />}
      keyExtractor={(item) => item.id}
      estimatedItemSize={80}
    />
  )
}
// Only ~10-15 visible items mounted at a time
```

**替代方案（FlashList）：**

```tsx
import { FlashList } from '@shopify/flash-list'

function Feed({ items }: { items: Item[] }) {
  return (
    <FlashList
      data={items}
      // if you aren't using React Compiler, wrap these with useCallback
      renderItem={({ item }) => <ItemCard item={item} />}
      keyExtractor={(item) => item.id}
    />
  )
}
```

这些好处适用于任何带有可滚动内容的界面——个人资料、设置、信息流、搜索结果。默认使用虚拟化。
