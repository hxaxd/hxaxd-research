---
title: Hoist Intl Formatter Creation
impact: LOW-MEDIUM
impactDescription: avoids expensive object recreation
tags: javascript, intl, optimization, memoization
---

## 提升 Intl 格式化器的创建位置

不要在渲染过程或循环中创建 `Intl.DateTimeFormat`、`Intl.NumberFormat` 或 `Intl.RelativeTimeFormat`。它们的实例化开销很大。当 locale/选项是静态的时，请提升到模块作用域。

**错误（每次渲染都新建格式化器）：**

```tsx
function Price({ amount }: { amount: number }) {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  })
  return <Text>{formatter.format(amount)}</Text>
}
```

**正确（提升到模块作用域）：**

```tsx
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

function Price({ amount }: { amount: number }) {
  return <Text>{currencyFormatter.format(amount)}</Text>
}
```

**对于动态 locale，请进行缓存：**

```tsx
const dateFormatter = useMemo(
  () => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }),
  [locale]
)
```

**常见的可提升格式化器：**

```tsx
// Module-level formatters
const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })
const timeFormatter = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' })
const percentFormatter = new Intl.NumberFormat('en-US', { style: 'percent' })
const relativeFormatter = new Intl.RelativeTimeFormat('en-US', {
  numeric: 'auto',
})
```

创建 `Intl` 对象的开销远高于 `RegExp` 或普通对象——每次实例化都要解析 locale 数据并构建内部查找表。
