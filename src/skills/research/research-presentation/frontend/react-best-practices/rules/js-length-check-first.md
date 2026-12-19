---
title: 数组比较前先做长度检查
impact: MEDIUM-HIGH
impactDescription: 长度不同时避免执行昂贵操作
tags: javascript, arrays, performance, optimization, comparison
---

## 数组比较前先做长度检查

在用昂贵操作（排序、深度相等、序列化）比较数组时，先检查长度。如果长度不同，两个数组不可能相等。

在真实应用中，当比较发生在热点路径（事件处理函数、渲染循环）里时，这项优化的价值尤其明显。

**错误（总是执行昂贵的比较）：**

```typescript
function hasChanges(current: string[], original: string[]) {
  // Always sorts and joins, even when lengths differ
  return current.sort().join() !== original.sort().join()
}
```

即使 `current.length` 是 5、`original.length` 是 100，也仍会执行两次 O(n log n) 的排序。此外还要付出拼接数组、比较字符串的开销。

**正确（先做 O(1) 的长度检查）：**

```typescript
function hasChanges(current: string[], original: string[]) {
  // Early return if lengths differ
  if (current.length !== original.length) {
    return true
  }
  // Only sort when lengths match
  const currentSorted = current.toSorted()
  const originalSorted = original.toSorted()
  for (let i = 0; i < currentSorted.length; i++) {
    if (currentSorted[i] !== originalSorted[i]) {
      return true
    }
  }
  return false
}
```

新写法更高效，原因在于：
- 长度不同时，它省去了排序与拼接数组的开销
- 它不会为拼接出的字符串占用内存（对大数组尤其重要）
- 它不会修改原数组
- 一旦发现差异就提前返回
