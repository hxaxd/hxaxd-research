# React Native 准则

一个结构化的仓库，用于创建和维护面向智能体与 LLM 优化的 React Native 最佳实践。

## 结构

- `rules/` - 各条规则文件（每条规则一个文件）
  - `_sections.md` - 章节元数据（标题、影响级别、描述）
  - `_template.md` - 用于创建新规则的模板
  - `area-description.md` - 各条规则文件
- `metadata.json` - 文档元数据（版本、组织、摘要）

## 规则

### 核心渲染（CRITICAL）

- `rendering-text-in-text-component.md` - 把字符串包裹在 Text 组件中
- `rendering-no-falsy-and.md` - 在 JSX 中避免使用可能为假值的 && 运算符

### 列表性能（HIGH）

- `list-performance-virtualize.md` - 使用虚拟化列表（LegendList、FlashList）
- `list-performance-function-references.md` - 保持稳定的对象引用
- `list-performance-callbacks.md` - 把回调提升到列表根部
- `list-performance-inline-objects.md` - 避免在 renderItem 中内联对象
- `list-performance-item-memo.md` - 传递原始值以便缓存
- `list-performance-item-expensive.md` - 保持列表项轻量
- `list-performance-images.md` - 在列表中使用压缩图片
- `list-performance-item-types.md` - 为异构列表使用项类型

### 动画（HIGH）

- `animation-gpu-properties.md` - 为 transform/opacity 而非布局属性做动画
- `animation-gesture-detector-press.md` - 使用 GestureDetector 处理按压动画
- `animation-derived-value.md` - 优先使用 useDerivedValue 而非 useAnimatedReaction

### 滚动性能（HIGH）

- `scroll-position-no-state.md` - 绝不在 useState 中跟踪滚动位置

### 导航（HIGH）

- `navigation-native-navigators.md` - 使用原生堆栈与原生标签页

### React 状态（MEDIUM）

- `react-state-dispatcher.md` - 使用函数式 setState 更新
- `react-state-fallback.md` - 状态应只表示用户意图
- `react-state-minimize.md` - 最小化状态变量，派生值

### 状态架构（MEDIUM）

- `state-ground-truth.md` - 状态必须表示真实状态

### React Compiler（MEDIUM）

- `react-compiler-destructure-functions.md` - 尽早解构函数
- `react-compiler-reanimated-shared-values.md` - 对共享值使用 .get()/.set()

### 用户界面（MEDIUM）

- `ui-expo-image.md` - 使用 expo-image 获得优化的图片
- `ui-image-gallery.md` - 使用 Galeria 实现灯箱/图库
- `ui-menus.md` - 使用 Zeego 实现原生下拉菜单与上下文菜单
- `ui-native-modals.md` - 使用带 formSheet 的原生 Modal
- `ui-pressable.md` - 使用 Pressable 而非 TouchableOpacity
- `ui-measure-views.md` - 测量视图尺寸
- `ui-safe-area-scroll.md` - 使用 contentInsetAdjustmentBehavior
- `ui-scrollview-content-inset.md` - 使用 contentInset 实现动态间距
- `ui-styling.md` - 现代样式模式（gap、boxShadow、渐变）

### 设计系统（MEDIUM）

- `design-system-compound-components.md` - 使用复合组件

### Monorepo（LOW）

- `monorepo-native-deps-in-app.md` - 在 app 目录中安装原生依赖
- `monorepo-single-dependency-versions.md` - 统一依赖版本

### 第三方依赖（LOW）

- `imports-design-system-folder.md` - 从设计系统目录导入

### JavaScript（LOW）

- `js-hoist-intl.md` - 提升 Intl 格式化器的创建

### 字体（LOW）

- `fonts-config-plugin.md` - 在构建时原生加载字体

## 创建新规则

1. 把 `rules/_template.md` 复制为 `rules/area-description.md`
2. 选择合适的前缀区域：
   - `rendering-` 用于核心渲染
   - `list-performance-` 用于列表性能
   - `animation-` 用于动画
   - `scroll-` 用于滚动性能
   - `navigation-` 用于导航
   - `react-state-` 用于 React 状态
   - `state-` 用于状态架构
   - `react-compiler-` 用于 React Compiler
   - `ui-` 用于用户界面
   - `design-system-` 用于设计系统
   - `monorepo-` 用于 Monorepo
   - `imports-` 用于第三方依赖
   - `js-` 用于 JavaScript
   - `fonts-` 用于字体
3. 填写 frontmatter 和内容
4. 确保你有清晰的示例并配有解释

## 规则文件结构

每个规则文件都应遵循以下结构：

````markdown
---
title: Rule Title Here
impact: MEDIUM
impactDescription: Optional description
tags: tag1, tag2, tag3
---

## 规则标题

简要说明这条规则以及它为何重要。

**错误（说明哪里不对）：**

```tsx
// Bad code example
```
````

**正确（说明哪里是对的）：**

```tsx
// Good code example
```

参考：[链接](https://example.com)

```

## 文件命名约定

- 以 `_` 开头的文件是特殊文件（不参与构建）
- 规则文件：`area-description.md`（例如 `animation-gpu-properties.md`）
- 章节会根据文件名前缀自动推断
- 每个章节内的规则按标题字母顺序排序

## 影响级别

- `CRITICAL` - 最高优先级，会导致崩溃或界面损坏
- `HIGH` - 显著的性能提升
- `MEDIUM` - 中等程度的性能提升
- `LOW` - 增量式改进
```
