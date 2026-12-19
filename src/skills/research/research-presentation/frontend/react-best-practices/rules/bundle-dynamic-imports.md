---
title: 为重型组件使用动态导入
impact: CRITICAL
impactDescription: 直接影响 TTI 与 LCP
tags: bundle, dynamic-import, code-splitting, next-dynamic
---

## 为重型组件使用动态导入

用 `next/dynamic` 懒加载那些初始渲染并不需要的大组件。

**错误（Monaco 打进主 chunk，约 300KB）：**

```tsx
import { MonacoEditor } from './monaco-editor'

function CodePanel({ code }: { code: string }) {
  return <MonacoEditor value={code} />
}
```

**正确（Monaco 按需加载）：**

```tsx
import dynamic from 'next/dynamic'

const MonacoEditor = dynamic(
  () => import('./monaco-editor').then(m => m.MonacoEditor),
  { ssr: false }
)

function CodePanel({ code }: { code: string }) {
  return <MonacoEditor value={code} />
}
```
