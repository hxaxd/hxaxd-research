---
title: 用 Set/Map 实现 O(1) 查找
impact: LOW-MEDIUM
impactDescription: 从 O(n) 降到 O(1)
tags: javascript, set, map, data-structures, performance
---

## 用 Set/Map 实现 O(1) 查找

当需要反复判断成员是否存在时，把数组转成 Set/Map。

**错误（每次判断 O(n)）：**

```typescript
const allowedIds = ['a', 'b', 'c', ...]
items.filter(item => allowedIds.includes(item.id))
```

**正确（每次判断 O(1)）：**

```typescript
const allowedIds = new Set(['a', 'b', 'c', ...])
items.filter(item => allowedIds.has(item.id))
```
