---
title: 把静态 JSX 元素提升出去
impact: LOW
impactDescription: 避免重复创建
tags: rendering, jsx, static, optimization
---

## 把静态 JSX 元素提升出去

把静态 JSX 提取到组件之外，避免重复创建。

**错误（每次渲染都重新创建元素）：**

```tsx
function LoadingSkeleton() {
  return <div className="animate-pulse h-20 bg-gray-200" />
}

function Container() {
  return (
    <div>
      {loading && <LoadingSkeleton />}
    </div>
  )
}
```

**正确（复用同一个元素）：**

```tsx
const loadingSkeleton = (
  <div className="animate-pulse h-20 bg-gray-200" />
)

function Container() {
  return (
    <div>
      {loading && loadingSkeleton}
    </div>
  )
}
```

这对大型静态 SVG 节点尤其有帮助，因为每次渲染都重新创建它们代价很高。

**注意：** 如果你的项目启用了 [React Compiler](https://react.dev/learn/react-compiler)，编译器会自动提升静态 JSX 元素并优化组件重渲染，手动提升就不再必要了。
