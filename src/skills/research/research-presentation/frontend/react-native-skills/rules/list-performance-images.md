---
title: Use Compressed Images in Lists
impact: HIGH
impactDescription: faster load times, less memory
tags: lists, images, performance, optimization
---

## 在列表中使用压缩图片

在列表中始终加载压缩过的、尺寸合适的图片。全分辨率图片会占用过多内存并导致滚动卡顿。请从服务器请求缩略图，或使用带缩放参数的图片 CDN。

**错误（全分辨率图片）：**

```tsx
function ProductItem({ product }: { product: Product }) {
  return (
    <View>
      {/* 4000x3000 image loaded for a 100x100 thumbnail */}
      <Image
        source={{ uri: product.imageUrl }}
        style={{ width: 100, height: 100 }}
      />
      <Text>{product.name}</Text>
    </View>
  )
}
```

**正确（请求尺寸合适的图片）：**

```tsx
function ProductItem({ product }: { product: Product }) {
  // Request a 200x200 image (2x for retina)
  const thumbnailUrl = `${product.imageUrl}?w=200&h=200&fit=cover`

  return (
    <View>
      <Image
        source={{ uri: thumbnailUrl }}
        style={{ width: 100, height: 100 }}
        contentFit='cover'
      />
      <Text>{product.name}</Text>
    </View>
  )
}
```

使用带有内置缓存和占位符支持的优化图片组件，例如 `expo-image` 或 `SolitoImage`（它底层使用 `expo-image`）。在视网膜屏幕上按显示尺寸的 2 倍请求图片。
