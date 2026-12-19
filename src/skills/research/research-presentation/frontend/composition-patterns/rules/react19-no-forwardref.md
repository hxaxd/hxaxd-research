---
title: React 19 API Changes
impact: MEDIUM
impactDescription: cleaner component definitions and context usage
tags: react19, refs, context, hooks
---

## React 19 的 API 变化

> **⚠️ 仅适用于 React 19+。** 如果你还在用 React 18 或更早版本，请跳过本节。

在 React 19 中，`ref` 现在是普通属性（不再需要 `forwardRef` 包装），并且 `use()` 取代了 `useContext()`。

**错误（在 React 19 中使用 forwardRef）：**

```tsx
const ComposerInput = forwardRef<TextInput, Props>((props, ref) => {
  return <TextInput ref={ref} {...props} />
})
```

**正确（把 ref 作为普通属性）：**

```tsx
function ComposerInput({ ref, ...props }: Props & { ref?: React.Ref<TextInput> }) {
  return <TextInput ref={ref} {...props} />
}
```

**错误（在 React 19 中使用 useContext）：**

```tsx
const value = useContext(MyContext)
```

**正确（用 use 代替 useContext）：**

```tsx
const value = use(MyContext)
```

与 `useContext()` 不同，`use()` 还可以有条件地调用。
