---
title: 按条件加载模块
impact: HIGH
impactDescription: 只在需要时加载大数据
tags: bundle, conditional-loading, lazy-loading
---

## 按条件加载模块

只有当某项功能被启用时，才加载大数据或大模块。

**示例（懒加载动画帧）：**

```tsx
function AnimationPlayer({ enabled, setEnabled }: { enabled: boolean; setEnabled: React.Dispatch<React.SetStateAction<boolean>> }) {
  const [frames, setFrames] = useState<Frame[] | null>(null)

  useEffect(() => {
    if (enabled && !frames && typeof window !== 'undefined') {
      import('./animation-frames.js')
        .then(mod => setFrames(mod.frames))
        .catch(() => setEnabled(false))
    }
  }, [enabled, frames, setEnabled])

  if (!frames) return <Skeleton />
  return <Canvas frames={frames} />
}
```

`typeof window !== 'undefined'` 这一检查可防止在 SSR 时为本模块打包，从而优化服务端包体积与构建速度。
