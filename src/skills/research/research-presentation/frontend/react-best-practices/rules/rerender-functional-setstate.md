---
title: 使用函数式的 setState 更新
impact: MEDIUM
impactDescription: 防止过期闭包与不必要的回调重建
tags: react, hooks, useState, useCallback, callbacks, closures
---

## 使用函数式的 setState 更新

当要基于当前状态值更新状态时，使用 setState 的函数式更新形式，而不是直接引用状态变量。这样可以防止过期闭包、消除不必要的依赖，并产生稳定的回调引用。

**错误（需要把状态作为依赖）：**

```tsx
function TodoList() {
  const [items, setItems] = useState(initialItems)
  
  // Callback must depend on items, recreated on every items change
  const addItems = useCallback((newItems: Item[]) => {
    setItems([...items, ...newItems])
  }, [items])  // ❌ items dependency causes recreations
  
  // Risk of stale closure if dependency is forgotten
  const removeItem = useCallback((id: string) => {
    setItems(items.filter(item => item.id !== id))
  }, [])  // ❌ Missing items dependency - will use stale items!
  
  return <ItemsEditor items={items} onAdd={addItems} onRemove={removeItem} />
}
```

第一个回调在每次 `items` 变化时都会被重建，这会导致子组件不必要地重渲染。第二个回调存在过期闭包 bug——它总会引用最初的 `items` 值。

**正确（稳定的回调，没有过期闭包）：**

```tsx
function TodoList() {
  const [items, setItems] = useState(initialItems)
  
  // Stable callback, never recreated
  const addItems = useCallback((newItems: Item[]) => {
    setItems(curr => [...curr, ...newItems])
  }, [])  // ✅ No dependencies needed
  
  // Always uses latest state, no stale closure risk
  const removeItem = useCallback((id: string) => {
    setItems(curr => curr.filter(item => item.id !== id))
  }, [])  // ✅ Safe and stable
  
  return <ItemsEditor items={items} onAdd={addItems} onRemove={removeItem} />
}
```

**好处：**

1. **稳定的回调引用** - 状态变化时回调无需重建
2. **没有过期闭包** - 总是基于最新的状态值操作
3. **更少的依赖** - 简化依赖数组，减少内存泄漏
4. **防止 bug** - 消除 React 闭包 bug 最常见的来源

**该用函数式更新的场景：**

- 任何依赖当前状态值的 setState
- 在 useCallback/useMemo 内部需要用到状态时
- 引用了状态的事件处理函数
- 会更新状态的异步操作

**直接更新也可以的场景：**

- 把状态设为静态值：`setCount(0)`
- 仅从 props/参数设置状态：`setName(newName)`
- 状态不依赖先前的值

**注意：** 如果你的项目启用了 [React Compiler](https://react.dev/learn/react-compiler)，编译器可以自动优化其中部分情形，但为了正确性并防止过期闭包 bug，仍然推荐使用函数式更新。
