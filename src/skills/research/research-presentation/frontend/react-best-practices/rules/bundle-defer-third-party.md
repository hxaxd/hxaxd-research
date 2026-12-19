---
title: 推迟加载非关键的第三方库
impact: MEDIUM
impactDescription: 在水合之后加载
tags: bundle, third-party, analytics, defer
---

## 推迟加载非关键的第三方库

分析、日志与错误追踪并不会阻塞用户交互。把它们放到水合之后再加载。

**错误（阻塞初始包）：**

```tsx
import { Analytics } from '@vercel/analytics/react'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

**正确（水合之后加载）：**

```tsx
import dynamic from 'next/dynamic'

const Analytics = dynamic(
  () => import('@vercel/analytics/react').then(m => m.Analytics),
  { ssr: false }
)

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```
