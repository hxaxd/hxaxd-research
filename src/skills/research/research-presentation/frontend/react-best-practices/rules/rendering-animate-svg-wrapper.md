---
title: 对 SVG 外层容器做动画，而不是 SVG 元素本身
impact: LOW
impactDescription: 启用硬件加速
tags: rendering, svg, css, animation, performance
---

## 对 SVG 外层容器做动画，而不是 SVG 元素本身

许多浏览器对 SVG 元素上的 CSS3 动画没有硬件加速。把 SVG 包进一个 `<div>`，改为对该容器做动画。

**错误（直接对 SVG 做动画 - 没有硬件加速）：**

```tsx
function LoadingSpinner() {
  return (
    <svg 
      className="animate-spin"
      width="24" 
      height="24" 
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" />
    </svg>
  )
}
```

**正确（对容器 div 做动画 - 有硬件加速）：**

```tsx
function LoadingSpinner() {
  return (
    <div className="animate-spin">
      <svg 
        width="24" 
        height="24" 
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="10" stroke="currentColor" />
      </svg>
    </div>
  )
}
```

这条规则适用于所有 CSS 变换与过渡（`transform`、`opacity`、`translate`、`scale`、`rotate`）。容器 div 让浏览器可以使用 GPU 加速，从而获得更平滑的动画。
