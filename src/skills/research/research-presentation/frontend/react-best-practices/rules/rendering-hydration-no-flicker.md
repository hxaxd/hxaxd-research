---
title: 防止水合不匹配且不出现闪烁
impact: MEDIUM
impactDescription: 避免视觉闪烁与水合错误
tags: rendering, ssr, hydration, localStorage, flicker
---

## 防止水合不匹配且不出现闪烁

当渲染的内容依赖客户端存储（localStorage、cookies）时，通过注入一段在 React 水合之前就更新 DOM 的同步脚本来同时避免 SSR 报错和水合后的闪烁。

**错误（破坏 SSR）：**

```tsx
function ThemeWrapper({ children }: { children: ReactNode }) {
  // localStorage is not available on server - throws error
  const theme = localStorage.getItem('theme') || 'light'
  
  return (
    <div className={theme}>
      {children}
    </div>
  )
}
```

因为 `localStorage` 是 undefined，服务端渲染会失败。

**错误（出现视觉闪烁）：**

```tsx
function ThemeWrapper({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState('light')
  
  useEffect(() => {
    // Runs after hydration - causes visible flash
    const stored = localStorage.getItem('theme')
    if (stored) {
      setTheme(stored)
    }
  }, [])
  
  return (
    <div className={theme}>
      {children}
    </div>
  )
}
```

组件先用默认值（`light`）渲染，然后在水合后更新，造成可见的错误内容闪现。

**正确（不闪烁，也没有水合不匹配）：**

```tsx
function ThemeWrapper({ children }: { children: ReactNode }) {
  return (
    <>
      <div id="theme-wrapper">
        {children}
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `
            (function() {
              try {
                var theme = localStorage.getItem('theme') || 'light';
                var el = document.getElementById('theme-wrapper');
                if (el) el.className = theme;
              } catch (e) {}
            })();
          `,
        }}
      />
    </>
  )
}
```

内联脚本会在元素显示之前同步执行，确保 DOM 里已经是正确的值。既不闪烁，也没有水合不匹配。

这个模式对主题切换、用户偏好、登录状态，以及任何需要立即渲染、不能闪现默认值的仅客户端数据特别有用。
