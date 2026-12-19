---
title: 优先使用可静态分析的路径
impact: HIGH
impactDescription: 避免意外的过大打包范围与文件追踪
tags: bundle, nextjs, vite, webpack, rollup, esbuild, path
---

## 优先使用可静态分析的路径

当 import 与文件系统路径在构建时一目了然时，构建工具的表现最好。如果你把真实路径藏进变量里，或用过于动态的方式拼接它，工具要么不得不纳入一大批可能的文件，要么警告无法分析该 import，要么为确保安全而扩大文件追踪范围。

优先使用显式的映射表或字面量路径，让可达文件集合保持狭窄、可预测。无论你是在用 `import()` 选择模块，还是在服务端/构建代码中读取文件，这条规则同样适用。

一旦分析范围过宽，代价是实打实的：
- 更大的服务端包体积
- 更慢的构建
- 更差的冷启动
- 更高的内存占用

### Import 路径

**错误（打包器无法判断可能导入什么）：**

```ts
const PAGE_MODULES = {
  home: './pages/home',
  settings: './pages/settings',
} as const

const Page = await import(PAGE_MODULES[pageName])
```

**正确（使用一份显式的允许模块映射）：**

```ts
const PAGE_MODULES = {
  home: () => import('./pages/home'),
  settings: () => import('./pages/settings'),
} as const

const Page = await PAGE_MODULES[pageName]()
```

### 文件系统路径

**错误（即便只有两个取值的枚举，最终路径对静态分析依然不可见）：**

```ts
const baseDir = path.join(process.cwd(), 'content/' + contentKind)
```

**正确（在调用处把每个最终路径写成字面量）：**

```ts
const baseDir =
  kind === ContentKind.Blog
    ? path.join(process.cwd(), 'content/blog')
    : path.join(process.cwd(), 'content/docs')
```

在 Next.js 的服务端代码中，这对输出文件的追踪同样重要。`path.join(process.cwd(), someVar)` 会扩大被追踪的文件集合，因为 Next.js 会静态分析 `import`、`require` 与 `fs` 的用法。

参考：[Next.js 输出](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)、[Next.js 动态导入](https://nextjs.org/learn/seo/dynamic-imports)、[Vite 功能](https://vite.dev/guide/features.html)、[esbuild API](https://esbuild.github.io/api/)、[Rollup 动态导入变量](https://www.npmjs.com/package/@rollup/plugin-dynamic-import-vars)、[Webpack 依赖管理](https://webpack.js.org/guides/dependency-management/)
