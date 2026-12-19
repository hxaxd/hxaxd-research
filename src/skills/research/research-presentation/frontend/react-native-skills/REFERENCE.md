---
name: vercel-react-native-skills
description:
  React Native 与 Expo 的最佳实践，用于构建高性能移动应用。在构建 React Native
  组件、优化列表性能、实现动画，或使用原生模块时使用。适用于涉及 React Native、
  Expo、移动端性能或原生平台 API 的任务。
metadata:
  version: '1.0.0'
---

# React Native 技能

React Native 与 Expo 应用的全面最佳实践。包含多个类别的规则，涵盖性能、动画、UI 模式和平台特定优化。

## 何时适用

在以下情况下参考这些指南：

- 构建 React Native 或 Expo 应用
- 优化列表和滚动性能
- 使用 Reanimated 实现动画
- 处理图片和媒体
- 配置原生模块或字体
- 组织包含原生依赖的 monorepo 项目

## 按优先级划分的规则类别

| 优先级 | 类别 | 影响 | 前缀 |
| -------- | ---------------- | -------- | -------------------- |
| 1 | 列表性能 | 关键 | `list-performance-`  |
| 2 | 动画 | 高 | `animation-`         |
| 3 | 导航 | 高 | `navigation-`        |
| 4 | UI 模式 | 高 | `ui-`                |
| 5 | 状态管理 | 中 | `react-state-`       |
| 6 | 渲染 | 中 | `rendering-`         |
| 7 | Monorepo | 中 | `monorepo-`          |
| 8 | 配置 | 低 | `fonts-`、`imports-` |

## 快速参考

### 1. 列表性能（关键）

- `list-performance-virtualize` - 大型列表使用 FlashList
- `list-performance-item-memo` - 对列表项组件做 memo 化
- `list-performance-callbacks` - 稳定回调引用
- `list-performance-inline-objects` - 避免内联样式对象
- `list-performance-function-references` - 将函数提取到渲染之外
- `list-performance-images` - 优化列表中的图片
- `list-performance-item-expensive` - 将开销大的工作移出列表项
- `list-performance-item-types` - 对异构列表使用 item type

### 2. 动画（高）

- `animation-gpu-properties` - 只对 transform 和 opacity 做动画
- `animation-derived-value` - 使用 useDerivedValue 处理计算型动画
- `animation-gesture-detector-press` - 使用 Gesture.Tap 而不是 Pressable

### 3. 导航（高）

- `navigation-native-navigators` - 使用原生 stack 和原生 tab 导航器，而不是 JS 导航器

### 4. UI 模式（高）

- `ui-expo-image` - 所有图片都使用 expo-image
- `ui-image-gallery` - 图片灯箱使用 Galeria
- `ui-pressable` - 使用 Pressable 而不是 TouchableOpacity
- `ui-safe-area-scroll` - 在 ScrollView 中处理安全区域
- `ui-scrollview-content-inset` - 对头部使用 contentInset
- `ui-menus` - 使用原生上下文菜单
- `ui-native-modals` - 尽可能使用原生模态框
- `ui-measure-views` - 使用 onLayout，而不是 measure()
- `ui-styling` - 使用 StyleSheet.create 或 Nativewind

### 5. 状态管理（中）

- `react-state-minimize` - 尽量减少状态订阅
- `react-state-dispatcher` - 对回调使用 dispatcher 模式
- `react-state-fallback` - 在首次渲染时显示 fallback
- `react-compiler-destructure-functions` - 为 React Compiler 做解构
- `react-compiler-reanimated-shared-values` - 在 compiler 下处理 shared value

### 6. 渲染（中）

- `rendering-text-in-text-component` - 将文本包裹在 Text 组件中
- `rendering-no-falsy-and` - 条件渲染避免使用 falsy &&

### 7. Monorepo（中）

- `monorepo-native-deps-in-app` - 将原生依赖保留在应用包中
- `monorepo-single-dependency-versions` - 在各包中使用统一版本

### 8. 配置（低）

- `fonts-config-plugin` - 使用 config plugin 处理自定义字体
- `imports-design-system-folder` - 组织设计系统的导入
- `js-hoist-intl` - 提升 Intl 对象的创建

## 如何使用

阅读各个规则文件以获取详细说明和代码示例：

```
rules/list-performance-virtualize.md
rules/animation-gpu-properties.md
```

每个规则文件包含：

- 说明其重要性的简要解释
- 带解释的错误代码示例
- 带解释的正确代码示例
- 补充上下文与参考资料
