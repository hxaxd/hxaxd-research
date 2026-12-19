---
title: 在循环中缓存属性访问
impact: LOW-MEDIUM
impactDescription: 减少查找次数
tags: javascript, loops, optimization, caching
---

## 在循环中缓存属性访问

在热点路径中缓存对象属性查找。

**错误（3 次查找 × N 轮迭代）：**

```typescript
for (let i = 0; i < arr.length; i++) {
  process(obj.config.settings.value)
}
```

**正确（总共只查找 1 次）：**

```typescript
const value = obj.config.settings.value
const len = arr.length
for (let i = 0; i < len; i++) {
  process(value)
}
```
