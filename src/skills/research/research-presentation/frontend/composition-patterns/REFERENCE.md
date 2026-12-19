---
name: vercel-composition-patterns
description:
  React 组合模式，可随规模扩展。在重构存在布尔属性泛滥的组件、构建灵活的组件库，
  或设计可复用 API 时使用。适用于涉及复合组件（compound components）、
  render props、context provider 或组件架构的任务。包含 React 19 API
  变更。
metadata:
  version: '1.0.0'
---

# React 组合模式

用于构建灵活、易维护的 React 组件的组合模式。通过使用复合组件、提升状态和组合内部实现，避免布尔属性泛滥。这些模式让代码库在规模扩大时，无论对开发者还是 AI 智能体都更易于处理。

## 何时适用

在以下情况下参考这些指南：

- 重构带有大量布尔属性的组件
- 构建可复用的组件库
- 设计灵活的组件 API
- 审查组件架构
- 处理复合组件或 context provider

## 按优先级划分的规则类别

| 优先级 | 类别 | 影响 | 前缀 |
| ------ | ---- | ---- | ---- |
| 1 | 组件架构 | 高 | `architecture-` |
| 2 | 状态管理 | 中 | `state-` |
| 3 | 实现模式 | 中 | `patterns-` |
| 4 | React 19 API | 中 | `react19-` |

## 快速参考

### 1. 组件架构（高）

- `architecture-avoid-boolean-props` - 不要用布尔属性来自定义行为；改用组合
- `architecture-compound-components` - 用共享 context 构建复杂组件

### 2. 状态管理（中）

- `state-decouple-implementation` - Provider 是唯一知道状态如何被管理的地方
- `state-context-interface` - 定义包含 state、actions、meta 的通用接口，以支持依赖注入
- `state-lift-state` - 将状态移入 provider 组件，以便同级组件访问

### 3. 实现模式（中）

- `patterns-explicit-variants` - 创建显式的变体组件，而不是用布尔模式
- `patterns-children-over-render-props` - 用 children 进行组合，而不是用 renderX props

### 4. React 19 API（中）

> **⚠️ 仅限 React 19+。** 如果使用 React 18 或更早版本，请跳过本节。

- `react19-no-forwardref` - 不要使用 `forwardRef`；改用 `use()` 代替 `useContext()`

## 如何使用

阅读各个规则文件以获取详细说明和代码示例：

```
rules/architecture-avoid-boolean-props.md
rules/state-context-interface.md
```

每个规则文件包含：

- 说明其重要性的简要解释
- 带解释的错误代码示例
- 带解释的正确代码示例
- 补充上下文与参考资料
