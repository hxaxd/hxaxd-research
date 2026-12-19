---
title: 求最小值/最大值用循环而不是排序
impact: LOW
impactDescription: O(n) 而不是 O(n log n)
tags: javascript, arrays, performance, sorting, algorithms
---

## 求最小值/最大值用循环而不是排序

找出最小或最大元素只需遍历数组一遍。排序既浪费又更慢。

**错误（O(n log n) - 为了找最新的而排序）：**

```typescript
interface Project {
  id: string
  name: string
  updatedAt: number
}

function getLatestProject(projects: Project[]) {
  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt)
  return sorted[0]
}
```

只是为了求最大值就排序整个数组。

**错误（O(n log n) - 为了找最旧和最新而排序）：**

```typescript
function getOldestAndNewest(projects: Project[]) {
  const sorted = [...projects].sort((a, b) => a.updatedAt - b.updatedAt)
  return { oldest: sorted[0], newest: sorted[sorted.length - 1] }
}
```

当只需要 min/max 时，这仍然做了不必要的排序。

**正确（O(n) - 单次循环）：**

```typescript
function getLatestProject(projects: Project[]) {
  if (projects.length === 0) return null
  
  let latest = projects[0]
  
  for (let i = 1; i < projects.length; i++) {
    if (projects[i].updatedAt > latest.updatedAt) {
      latest = projects[i]
    }
  }
  
  return latest
}

function getOldestAndNewest(projects: Project[]) {
  if (projects.length === 0) return { oldest: null, newest: null }
  
  let oldest = projects[0]
  let newest = projects[0]
  
  for (let i = 1; i < projects.length; i++) {
    if (projects[i].updatedAt < oldest.updatedAt) oldest = projects[i]
    if (projects[i].updatedAt > newest.updatedAt) newest = projects[i]
  }
  
  return { oldest, newest }
}
```

只遍历数组一遍，不复制，不排序。

**替代方案（小数组可用 Math.min/Math.max）：**

```typescript
const numbers = [5, 2, 8, 1, 9]
const min = Math.min(...numbers)
const max = Math.max(...numbers)
```

这对小数组可行，但对非常大的数组，由于展开运算符的限制，可能更慢，甚至直接抛错。最大数组长度在 Chrome 143 中约为 124000，在 Safari 18 中约为 638000；确切数值可能变化——参见 [the fiddle](https://jsfiddle.net/qw1jabsx/4/)。要稳妥就改用循环写法。
