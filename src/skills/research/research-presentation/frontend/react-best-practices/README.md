# React 最佳实践

一个结构化仓库，用于创建和维护针对智能体与 LLM 优化的 React 最佳实践。

## 结构

- `rules/` - 各条规则文件（每条规则一个文件）
  - `_sections.md` - 章节元数据（标题、影响等级、描述）
  - `_template.md` - 用于创建新规则的模板
  - `area-description.md` - 各条规则文件
- `src/` - 构建脚本与工具
- `metadata.json` - 文档元数据（版本、组织、摘要）
- __`test-cases.json`__ - 用于 LLM 评估的测试用例（生成产物）

## 快速开始

1. 安装依赖：
   ```bash
   pnpm install
   ```

2. 从规则构建 AGENTS.md：
   ```bash
   pnpm build
   ```

3. 校验规则文件：
   ```bash
   pnpm validate
   ```

4. 提取测试用例：
   ```bash
   pnpm extract-tests
   ```

## 创建新规则

1. 把 `rules/_template.md` 复制为 `rules/area-description.md`
2. 选择合适的前缀：
   - `async-` 表示消除瀑布流（第 1 节）
   - `bundle-` 表示包体积优化（第 2 节）
   - `server-` 表示服务端性能（第 3 节）
   - `client-` 表示客户端数据获取（第 4 节）
   - `rerender-` 表示重渲染优化（第 5 节）
   - `rendering-` 表示渲染性能（第 6 节）
   - `js-` 表示 JavaScript 性能（第 7 节）
   - `advanced-` 表示高级模式（第 8 节）
3. 填写 frontmatter 与正文内容
4. 确保示例清晰且配有说明
5. 运行 `pnpm build` 重新生成 AGENTS.md 和 test-cases.json

## 规则文件结构

每个规则文件都应遵循以下结构：

```markdown
---
title: Rule Title Here
impact: MEDIUM
impactDescription: Optional description
tags: tag1, tag2, tag3
---

## Rule Title Here

Brief explanation of the rule and why it matters.

**Incorrect (description of what's wrong):**

```typescript
// Bad code example
```

**Correct (description of what's right):**

```typescript
// Good code example
```

Optional explanatory text after examples.

Reference: [Link](https://example.com)

## 文件命名约定

- 以 `_` 开头的文件是特殊文件（不参与构建）
- 规则文件：`area-description.md`（例如 `async-parallel.md`）
- 章节由文件名前缀自动推断
- 规则在每个章节内按标题字母顺序排序
- ID（例如 1.1、1.2）在构建过程中自动生成

## 影响等级

- `CRITICAL` - 最高优先级，性能收益最大
- `HIGH` - 显著的性能提升
- `MEDIUM-HIGH` - 中高幅度提升
- `MEDIUM` - 中等性能提升
- `LOW-MEDIUM` - 低中幅度提升
- `LOW` - 渐进式改进

## 脚本

- `pnpm build` - 把规则编译成 AGENTS.md
- `pnpm validate` - 校验所有规则文件
- `pnpm extract-tests` - 提取用于 LLM 评估的测试用例
- `pnpm dev` - 构建并校验

## 贡献

添加或修改规则时：

1. 为你的章节使用正确的前缀文件名
2. 遵循 `_template.md` 的结构
3. 包含清晰的错误/正确示例并附带说明
4. 添加合适的标签
5. 运行 `pnpm build` 重新生成 AGENTS.md 和 test-cases.json
6. 规则会自动按标题排序——无需手动管理编号！
