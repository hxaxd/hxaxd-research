# React View Transitions 技能

一个用于借助 React 的 View Transition API 实现平滑、贴近原生体验的动画的智能体技能。

## 本技能涵盖的内容

- **`<ViewTransition>` 组件** — 动画触发器（enter、exit、update、share）、放置规则、View Transition Classes
- **`addTransitionType`** — 为过渡打上类型标记，以支持方向性或特定上下文相关的动画
- **共享元素过渡** — 让元素在不同视图之间形变
- **View Transition 事件** — 通过 Web Animations API 实现命令式 JavaScript 动画
- **CSS 伪元素** — `::view-transition-old`、`::view-transition-new`、`::view-transition-group`
- **Next.js 集成** — `next/link` 与 `useRouter` 上的 `transitionTypes`、App Router 模式
- **无障碍** — `prefers-reduced-motion` 处理
- **可直接使用的 CSS 配方** — 淡入淡出、滑动、缩放、方向性导航

## 技能结构

```
react-view-transitions/
├── REFERENCE.md                  # Core skill (always loaded)
└── references/
    ├── implementation.md         # Step-by-step implementation workflow
    ├── patterns.md               # Real-world patterns and events API
    ├── troubleshooting.md        # Symptom-driven debugging
    ├── nextjs.md                 # Next.js-specific patterns
    └── css-recipes.md            # Copy-paste CSS animations
```

## 安装

通过 [skills.sh](https://skills.sh) 安装：

```bash
npx skills add https://github.com/vercel-labs/agent-skills --skill vercel-react-view-transitions
```

## 资源

- [React `<ViewTransition>` 文档](https://react.dev/reference/react/ViewTransition)
- [React `addTransitionType` 文档](https://react.dev/reference/react/addTransitionType)
- [Next.js View Transitions 指南](https://nextjs.org/docs/app/guides/view-transitions)
- [Next.js `<Link>` 的 `transitionTypes`](https://nextjs.org/docs/app/api-reference/components/link#transitiontypes)
- [Next.js App Router Playground（view transitions）](https://github.com/vercel/next-app-router-playground/tree/main/app/view-transitions) — Vercel 的参考实现
