---
title: Never Use && with Potentially Falsy Values
impact: CRITICAL
impactDescription: prevents production crash
tags: rendering, conditional, jsx, crash
---

## 绝不要对可能为假值的值使用 &&

当 `value` 可能是空字符串或 `0` 时，绝不要使用 `{value && <Component />}`。这些值虽然是假值，但可以被 JSX 渲染——React Native 会试图把它们当作文本渲染到 `<Text>` 组件之外，从而在生产环境造成硬崩溃。

**错误（当 count 为 0 或 name 为 "" 时崩溃）：**

```tsx
function Profile({ name, count }: { name: string; count: number }) {
  return (
    <View>
      {name && <Text>{name}</Text>}
      {count && <Text>{count} items</Text>}
    </View>
  )
}
// If name="" or count=0, renders the falsy value → crash
```

**正确（配合 null 的三元表达式）：**

```tsx
function Profile({ name, count }: { name: string; count: number }) {
  return (
    <View>
      {name ? <Text>{name}</Text> : null}
      {count ? <Text>{count} items</Text> : null}
    </View>
  )
}
```

**正确（显式的布尔强制转换）：**

```tsx
function Profile({ name, count }: { name: string; count: number }) {
  return (
    <View>
      {!!name && <Text>{name}</Text>}
      {!!count && <Text>{count} items</Text>}
    </View>
  )
}
```

**最佳（提前返回）：**

```tsx
function Profile({ name, count }: { name: string; count: number }) {
  if (!name) return null

  return (
    <View>
      <Text>{name}</Text>
      {count > 0 ? <Text>{count} items</Text> : null}
    </View>
  )
}
```

提前返回是最清晰的做法。在行内书写条件渲染时，优先使用三元表达式或显式的布尔判断。

**Lint 规则：** 启用 [eslint-plugin-react](https://github.com/jsx-eslint/eslint-plugin-react/blob/master/docs/rules/jsx-no-leaked-render.md) 中的 `react/jsx-no-leaked-render` 即可自动捕获此类问题。
