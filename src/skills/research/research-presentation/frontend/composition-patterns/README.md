# React 组合模式

一个结构化的仓库，收录可扩展的 React 组合模式。这些模式通过使用复合组件、提升状态和组合内部实现，帮助避免布尔属性泛滥。

## 结构

- `rules/` - 各条规则文件（每条规则一个文件）
  - `_sections.md` - 章节元数据（标题、影响级别、描述）
  - `_template.md` - 用于创建新规则的模板
  - `area-description.md` - 各条规则文件
- `metadata.json` - 文档元数据（版本、组织、摘要）

## 规则

### 组件架构（CRITICAL）

- `architecture-avoid-boolean-props.md` - 不要通过添加布尔属性来自定义行为
- `architecture-compound-components.md` - 以共享上下文的复合组件来组织结构

### 状态管理（HIGH）

- `state-lift-state.md` - 把状态提升到 Provider 组件中
- `state-context-interface.md` - 定义清晰的上下文接口（state/actions/meta）
- `state-decouple-implementation.md` - 将状态管理与 UI 解耦

### 实现模式（MEDIUM）

- `patterns-children-over-render-props.md` - 优先使用 children 而非 renderX 属性
- `patterns-explicit-variants.md` - 创建显式的组件变体

## 核心原则

1. **组合优于配置** —— 不要添加属性，而是让使用方自行组合
2. **提升状态** —— 状态放在 Provider 中，而不是困在组件里
3. **组合内部实现** —— 子组件访问上下文，而不是属性
4. **显式变体** —— 创建 ThreadComposer、EditComposer，而不是带 isThread 的 Composer

## 创建新规则

1. 把 `rules/_template.md` 复制为 `rules/area-description.md`
2. 选择合适的前缀区域：
   - `architecture-` 用于组件架构
   - `state-` 用于状态管理
   - `patterns-` 用于实现模式
3. 填写 frontmatter 和内容
4. 确保你有清晰的示例并配有解释

## 影响级别

- `CRITICAL` - 基础性模式，防止代码变得难以维护
- `HIGH` - 显著提升可维护性
- `MEDIUM` - 让代码更整洁的良好实践
