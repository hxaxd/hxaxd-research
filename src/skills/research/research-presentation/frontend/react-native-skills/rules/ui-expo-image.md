---
title: Use expo-image for Optimized Images
impact: HIGH
impactDescription: memory efficiency, caching, blurhash placeholders, progressive loading
tags: images, performance, expo-image, ui
---

## 使用 expo-image 获得优化的图片

请使用 `expo-image` 而不是 React Native 自带的 `Image`。它提供内存高效的缓存、blurhash 占位符、渐进式加载，以及在列表中更好的性能。

**错误（使用 React Native 的 Image）：**

```tsx
import { Image } from 'react-native'

function Avatar({ url }: { url: string }) {
  return <Image source={{ uri: url }} style={styles.avatar} />
}
```

**正确（使用 expo-image）：**

```tsx
import { Image } from 'expo-image'

function Avatar({ url }: { url: string }) {
  return <Image source={{ uri: url }} style={styles.avatar} />
}
```

**配合 blurhash 占位符：**

```tsx
<Image
  source={{ uri: url }}
  placeholder={{ blurhash: 'LGF5]+Yk^6#M@-5c,1J5@[or[Q6.' }}
  contentFit="cover"
  transition={200}
  style={styles.image}
/>
```

**配合优先级与缓存：**

```tsx
<Image
  source={{ uri: url }}
  priority="high"
  cachePolicy="memory-disk"
  style={styles.hero}
/>
```

**关键 props：**

- `placeholder` — 加载期间显示的 Blurhash 或缩略图
- `contentFit` — `cover`、`contain`、`fill`、`scale-down`
- `transition` — 淡入时长（毫秒）
- `priority` — `low`、`normal`、`high`
- `cachePolicy` — `memory`、`disk`、`memory-disk`、`none`
- `recyclingKey` — 用于列表回收的唯一键

如需跨平台（Web + 原生），请使用 `solito/image` 中的 `SolitoImage`，它内部同样使用 `expo-image`。

参考：[expo-image](https://docs.expo.dev/versions/latest/sdk/image/)
