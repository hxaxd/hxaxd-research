---
title: 根据用户意图预加载
impact: MEDIUM
impactDescription: 降低可感知延迟
tags: bundle, preload, user-intent, hover
---

## 根据用户意图预加载

在真正需要之前预加载大体积包，以降低可感知延迟。

**示例（在悬停/聚焦时预加载）：**

```tsx
function EditorButton({ onClick }: { onClick: () => void }) {
  const preload = () => {
    if (typeof window !== 'undefined') {
      void import('./monaco-editor')
    }
  }

  return (
    <button
      onMouseEnter={preload}
      onFocus={preload}
      onClick={onClick}
    >
      Open Editor
    </button>
  )
}
```

**示例（功能开关启用后预加载）：**

```tsx
function FlagsProvider({ children, flags }: Props) {
  useEffect(() => {
    if (flags.editorEnabled && typeof window !== 'undefined') {
      void import('./monaco-editor').then(mod => mod.init())
    }
  }, [flags.editorEnabled])

  return <FlagsContext.Provider value={flags}>
    {children}
  </FlagsContext.Provider>
}
```

`typeof window !== 'undefined'` 这一检查可防止在 SSR 时为预加载的模块打包，从而优化服务端包体积与构建速度。
