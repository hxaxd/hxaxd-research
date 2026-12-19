---
title: Hoist callbacks to the root of lists
impact: MEDIUM
impactDescription: Fewer re-renders and faster lists
tags: tag1, tag2
---

## 列表性能回调

**影响：HIGH（更少的重渲染，更快的列表）**

把回调函数传给列表项时，请在列表根部只创建该回调的一个实例。然后由各项用一个唯一标识符来调用它。

**错误（每次渲染都创建新的回调）：**

```typescript
return (
  <LegendList
    renderItem={({ item }) => {
      // bad: creates a new callback on each render
      const onPress = () => handlePress(item.id)
      return <Item key={item.id} item={item} onPress={onPress} />
    }}
  />
)
```

**正确（把单个函数实例传给每一项）：**

```typescript
const onPress = useCallback(() => handlePress(item.id), [handlePress, item.id])

return (
  <LegendList
    renderItem={({ item }) => (
      <Item key={item.id} item={item} onPress={onPress} />
    )}
  />
)
```

参考：[文档或资源链接](https://example.com)
