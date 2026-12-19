---
title: Use Single Dependency Versions Across Monorepo
impact: MEDIUM
impactDescription: avoids duplicate bundles, version conflicts
tags: monorepo, dependencies, installation
---

## 在 Monorepo 中统一依赖版本

在 monorepo 的所有包中使用每个依赖的单一版本。优先使用精确版本而非版本范围。多个版本会导致打包产物中出现重复代码、运行时冲突，以及各包之间行为不一致。

使用 syncpack 这样的工具来强制这一点。作为最后手段，可以使用 yarn resolutions 或 npm overrides。

**错误（版本范围，多个版本）：**

```json
// packages/app/package.json
{
  "dependencies": {
    "react-native-reanimated": "^3.0.0"
  }
}

// packages/ui/package.json
{
  "dependencies": {
    "react-native-reanimated": "^3.5.0"
  }
}
```

**正确（精确版本，单一事实来源）：**

```json
// package.json (root)
{
  "pnpm": {
    "overrides": {
      "react-native-reanimated": "3.16.1"
    }
  }
}

// packages/app/package.json
{
  "dependencies": {
    "react-native-reanimated": "3.16.1"
  }
}

// packages/ui/package.json
{
  "dependencies": {
    "react-native-reanimated": "3.16.1"
  }
}
```

使用包管理器的 override/resolution 功能在根部强制版本。添加依赖时，指定精确版本，不要带 `^` 或 `~`。
