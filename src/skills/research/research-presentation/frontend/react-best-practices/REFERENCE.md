---
name: vercel-react-best-practices
description: 来自 Vercel Engineering 的 React 与 Next.js 性能优化指南。在编写、审查或重构 React/Next.js 代码以确保采用最佳性能模式时，应使用此技能。适用于涉及 React 组件、Next.js 页面、数据获取、打包体积优化或性能改进的任务。
metadata:
  version: "1.0.0"
---

# Vercel React 最佳实践

由 Vercel 维护的、面向 React 与 Next.js 应用的全面性能优化指南。包含 8 个类别共 70 条规则，按影响程度排序，用于指导自动化重构和代码生成。

## 何时适用

在以下情况下参考这些指南：
- 编写新的 React 组件或 Next.js 页面
- 实现数据获取（客户端或服务端）
- 审查代码中的性能问题
- 重构现有的 React/Next.js 代码
- 优化打包体积或加载时间

## 按优先级划分的规则类别

| 优先级 | 类别 | 影响 | 前缀 |
|----------|----------|--------|--------|
| 1 | 消除瀑布式请求 | 关键 | `async-` |
| 2 | 打包体积优化 | 关键 | `bundle-` |
| 3 | 服务端性能 | 高 | `server-` |
| 4 | 客户端数据获取 | 中高 | `client-` |
| 5 | 重渲染优化 | 中 | `rerender-` |
| 6 | 渲染性能 | 中 | `rendering-` |
| 7 | JavaScript 性能 | 低中 | `js-` |
| 8 | 高级模式 | 低 | `advanced-` |

## 快速参考

### 1. 消除瀑布式请求（关键）

- `async-cheap-condition-before-await` - 在等待标志位或远程值之前，先检查开销低的同步条件
- `async-defer-await` - 将 await 移到真正使用它的分支中
- `async-parallel` - 对相互独立的操作使用 Promise.all()
- `async-dependencies` - 对部分依赖使用 better-all
- `async-api-routes` - 在 API 路由中尽早启动 promise，较晚 await
- `async-suspense-boundaries` - 使用 Suspense 以流式方式传输内容

### 2. 打包体积优化（关键）

- `bundle-barrel-imports` - 直接导入，避免 barrel 文件
- `bundle-analyzable-paths` - 优先使用可静态分析的导入路径和文件系统路径，以避免过大范围的打包和追踪
- `bundle-dynamic-imports` - 对重型组件使用 next/dynamic
- `bundle-defer-third-party` - 在水合（hydration）之后加载分析/日志脚本
- `bundle-conditional` - 仅在功能被激活时加载模块
- `bundle-preload` - 在 hover/focus 时预加载，以提升感知速度

### 3. 服务端性能（高）

- `server-auth-actions` - 像对待 API 路由一样对 server action 进行身份验证
- `server-cache-react` - 使用 React.cache() 实现按请求去重
- `server-cache-lru` - 使用 LRU 缓存实现跨请求缓存
- `server-dedup-props` - 避免在 RSC props 中重复序列化
- `server-hoist-static-io` - 将静态 I/O（字体、logo）提升到模块级别
- `server-no-shared-module-state` - 避免在 RSC/SSR 中使用模块级可变请求状态
- `server-serialization` - 尽量减少传递给客户端组件的数据
- `server-parallel-fetching` - 重构组件以并行执行 fetch
- `server-parallel-nested-fetching` - 在 Promise.all 中按条目串联嵌套 fetch
- `server-after-nonblocking` - 对非阻塞操作使用 after()

### 4. 客户端数据获取（中高）

- `client-swr-dedup` - 使用 SWR 实现自动请求去重
- `client-event-listeners` - 对全局事件监听器去重
- `client-passive-event-listeners` - 对滚动使用 passive 监听器
- `client-localstorage-schema` - 为 localStorage 数据做版本管理并尽量减少体积

### 5. 重渲染优化（中）

- `rerender-defer-reads` - 不要订阅仅在回调中使用的状态
- `rerender-memo` - 将开销大的工作提取到已 memo 化的组件中
- `rerender-memo-with-default-value` - 提升（hoist）默认的非原始类型 props
- `rerender-dependencies` - 在 effect 中使用原始类型依赖
- `rerender-derived-state` - 订阅派生出的布尔值，而非原始值
- `rerender-derived-state-no-effect` - 在渲染期间派生状态，而不是在 effect 中
- `rerender-functional-setstate` - 使用函数式 setState 以获得稳定的回调
- `rerender-lazy-state-init` - 对开销大的值向 useState 传入函数
- `rerender-simple-expression-in-memo` - 对简单原始值避免使用 memo
- `rerender-split-combined-hooks` - 拆分依赖相互独立的 hook
- `rerender-move-effect-to-event` - 将交互逻辑放在事件处理器中
- `rerender-transitions` - 对非紧急更新使用 startTransition
- `rerender-use-deferred-value` - 延迟昂贵的渲染以保持输入响应
- `rerender-use-ref-transient-values` - 对瞬时高频变化的值使用 ref
- `rerender-no-inline-components` - 不要在组件内部定义组件

### 6. 渲染性能（中）

- `rendering-animate-svg-wrapper` - 对 div 包裹层做动画，而不是 SVG 元素
- `rendering-content-visibility` - 对长列表使用 content-visibility
- `rendering-hoist-jsx` - 将静态 JSX 提取到组件外部
- `rendering-svg-precision` - 降低 SVG 坐标精度
- `rendering-hydration-no-flicker` - 对仅客户端数据使用内联 script
- `rendering-hydration-suppress-warning` - 抑制预期内的不匹配警告
- `rendering-activity` - 使用 Activity 组件实现显示/隐藏
- `rendering-conditional-render` - 条件渲染使用三元表达式，而不是 &&
- `rendering-usetransition-loading` - 加载状态优先使用 useTransition
- `rendering-resource-hints` - 使用 React DOM 的资源提示进行预加载
- `rendering-script-defer-async` - 在 script 标签上使用 defer 或 async

### 7. JavaScript 性能（低中）

- `js-batch-dom-css` - 通过 class 或 cssText 批量处理 CSS 变更
- `js-index-maps` - 为重复查找构建 Map
- `js-cache-property-access` - 在循环中缓存对象属性
- `js-cache-function-results` - 在模块级 Map 中缓存函数结果
- `js-cache-storage` - 缓存 localStorage/sessionStorage 的读取
- `js-combine-iterations` - 将多个 filter/map 合并为一次循环
- `js-length-check-first` - 在昂贵的比较之前先检查数组长度
- `js-early-exit` - 从函数中提前返回
- `js-hoist-regexp` - 将 RegExp 的创建提升到循环外部
- `js-min-max-loop` - 用循环求最小/最大值，而不是排序
- `js-set-map-lookups` - 使用 Set/Map 实现 O(1) 查找
- `js-tosorted-immutable` - 使用 toSorted() 保持不可变性
- `js-flatmap-filter` - 使用 flatMap 一次完成映射和过滤
- `js-request-idle-callback` - 将非关键工作推迟到浏览器空闲时间

### 8. 高级模式（低）

- `advanced-effect-event-deps` - 不要把 `useEffectEvent` 的结果放入 effect 依赖
- `advanced-event-handler-refs` - 将事件处理器存入 ref
- `advanced-init-once` - 每次应用加载只初始化一次应用
- `advanced-use-latest` - 用 useLatest 获得稳定的回调 ref

## 如何使用

阅读各个规则文件以获取详细说明和代码示例：

```
rules/async-parallel.md
rules/bundle-barrel-imports.md
```

每个规则文件包含：
- 说明其重要性的简要解释
- 带解释的错误代码示例
- 带解释的正确代码示例
- 补充上下文与参考资料
