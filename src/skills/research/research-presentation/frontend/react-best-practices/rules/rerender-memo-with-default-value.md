---

title: 把记忆化组件的非原始类型默认参数值提取为常量
impact: MEDIUM
impactDescription: 用常量作为默认值可恢复记忆化
tags: rerender, memo, optimization

---

## 把记忆化组件的非原始类型默认参数值提取为常量

当记忆化组件为某个非原始类型的可选参数（例如数组、函数或对象）设置了默认值时，不传该参数来调用组件会破坏记忆化。这是因为每次重渲染都会创建新的值实例，而它们在 `memo()` 中无法通过严格相等比较。

要解决这个问题，把默认值提取成一个常量。

**错误（`onClick` 每次重渲染都是不同的值）：**

```tsx
const UserAvatar = memo(function UserAvatar({ onClick = () => {} }: { onClick?: () => void }) {
  // ...
})

// Used without optional onClick
<UserAvatar />
```

**正确（稳定的默认值）：**

```tsx
const NOOP = () => {};

const UserAvatar = memo(function UserAvatar({ onClick = NOOP }: { onClick?: () => void }) {
  // ...
})

// Used without optional onClick
<UserAvatar />
```
