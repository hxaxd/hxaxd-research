---
title: 抑制可预期的水合不匹配
impact: LOW-MEDIUM
impactDescription: 对已知差异避免噪声式的水合警告
tags: rendering, hydration, ssr, nextjs
---

## 抑制可预期的水合不匹配

在 SSR 框架（例如 Next.js）中，有些值在服务端与客户端本来就会不同（随机 ID、日期、语言/时区格式化结果）。对于这类*可预期的*不匹配，用带 `suppressHydrationWarning` 的元素包住那段动态文本，以免产生噪声式警告。不要用它来掩盖真实的 bug，也不要滥用。

**错误（明明已知不匹配却会告警）：**

```tsx
function Timestamp() {
  return <span>{new Date().toLocaleString()}</span>
}
```

**正确（只抑制可预期的不匹配）：**

```tsx
function Timestamp() {
  return (
    <span suppressHydrationWarning>
      {new Date().toLocaleString()}
    </span>
  )
}
```
