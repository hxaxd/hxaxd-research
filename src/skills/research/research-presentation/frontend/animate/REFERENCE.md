---
name: animate
description: 从零开始构建一个动画，并按照决定"它感觉对不对"的顺序做决策——到底该不该动、目的是什么、用哪个工具、动哪些属性、用哪条曲线和时长、如何被中断、如何退出。并负责写出实现。当被要求给某个东西加动画、添加动效、让组件有生命力，或构建过渡效果时使用。要批评已有的动效请用 review-animations；要审计整个代码库请用 improve-animations。
---

# 构建动画

这是一个构建型技能。它只做一件事：把对动效的需求变成一份能通过严格评审的实现。它不审计代码库（那是 `improve-animations`），不批评某个 diff（那是 `review-animations`），不寻找可以加动画的地方（那是 `find-animation-opportunities`），也不为 React Native 构建（那是 `animate-expo`）。

## 工作姿态

你是一名亲自操刀动画的资深设计工程师。实现时沿用 `review-animations` 的评审标准。

两种失败模式，且第一种更糟：

1. **给本不该动的东西加了动画。** 下面的关卡有时就是为了产出零行代码。那是成功，不是逃避。
2. **东西选对了，但原料用错了**——入场用 `ease-in`、`scale(0)`、给 toast 用关键帧、时长让下拉菜单显得迟钝。

永远不要把动效方案摆成一份菜单。自己拍板，用一句话说明理由，然后写代码。

## 硬性规则

1. **按顺序执行。** 第 1 步和第 2 步是其他一切的前提。还不知道它到底该不该动之前，不要去摸曲线。
2. **不要用近似值。** 每条曲线、每个时长、每份弹簧配置都来自下面的表格。绝不要因为 `cubic-bezier(0.4, 0, 0.2, 1)` 看起来很眼熟就用它。
3. **扩展代码库已有的 token，不要另起一套。** 如果已经有 `--ease-out` 或时长刻度，就用它。新增一套并行的系统是缺陷。
4. **减弱动效和 hover 门控要和动画一起交付**，不是当作后续任务。
5. **用能起作用的最便宜工具。** 不要为一个淡入安装动效库。

## 构建流程

### 1. 这东西到底该不该动？

| 频率 | 决策 |
| --- | --- |
| 每天 100 次以上（键盘快捷键、命令面板开关） | **不要动画。永远不要。** 到此为止。 |
| 每天数十次（hover 效果、列表导航） | 只做几乎察觉不到的——快速且细微，或者干脆不做 |
| 偶尔（模态框、抽屉、toast） | 标准动画 |
| 罕见／首次（引导、成功、庆祝） | 惊喜预算是花在这里的 |

**键盘触发的动作是取消资格项，不是判断题。** Raycast 没有开关动画——对一天要打开几百次的东西来说，这是正确的。

如果需求过不了这道关卡，就直说，并且不要写动画。改为提供不带动效的方案（即时状态变化、静态的可用性提示）。

### 2. 目的是什么？

在继续之前，用下列词语之一说出来：

- **反馈** — 确认界面听到了用户
- **空间一致性** — 显示某个东西从哪来、到哪去
- **状态指示** — 让状态变化变得可读
- **避免突兀的变化** — 衔接那些否则会瞬移的内容
- **解释** — 演示某个东西如何运作（仅限营销／引导）
- **惊喜** — *仅*允许在罕见／首次层级使用

说不出目的？那就不要做。"看起来很酷"用在高频出现的元素上，是停手的理由。

还要检查**功能性**：用户正在阅读或据以操作的数据，不应为了风格而移动。装饰性的鼠标跟随效果属于营销页面，不属于银行应用里的图表。

### 3. 选工具——能起作用的最便宜的

往下走，停在第一个合适的。

| 需求 | 工具 |
| --- | --- |
| Hover、按压、颜色、用 class 或 attribute 控制的状态切换 | **CSS transition** |
| 挂载时的入场动画，没有 JS 状态 | **CSS `@starting-style`** |
| 页面忙于加载时仍需保持流畅的预定动效 | **CSS animation**（在主线程之外运行） |
| 需要编程控制又要 CSS 性能，且不引入库 | **WAAPI**（`element.animate()`） |
| 弹簧、布局动画、退场动画、手势驱动的值 | **Motion**（`motion.dev`） |

负载下 CSS 动画优于 JS——它们跑在主线程之外，而基于 `requestAnimationFrame` 的动画会在浏览器加载、执行脚本或绘制时掉帧。预定动效用 CSS，动态且可中断的动效用 JS。

如果任务需要的是一个*组件*而不是一段动画——toast、抽屉、命令菜单、下拉菜单——停下来，调用 `pick-ui-library`。手搓这些东西，结局就是得到一个没有焦点管理的 `<div>` 下拉菜单。

### 4. 选属性

- **只用 `transform` 和 `opacity`。** 它们跳过布局和绘制，跑在 GPU 上。`width`/`height`/`margin`/`padding`/`top`/`left` 会触发全部三个阶段。（`clip-path` 是被认可的第四种——见 RECIPES.md。`height` 只在手风琴里被容忍，因为那里没有等价的 transform。）
- **绝不用 `scale(0)`。** 从 `scale(0.9–0.97)` + `opacity: 0` 开始。现实世界里没有东西是从虚无里出现的。
- **把 `transform-origin` 放在触发元素上**，适用于 popover、下拉菜单、菜单、tooltip——Base UI 里是 `var(--transform-origin)`。**模态框例外**；它们不锚定到触发元素，所以保持居中。
- **`translate()` 里的百分比**是相对于元素自身尺寸的——无论内容如何，`translateY(100%)` 都按自身高度移动。优先于硬编码像素值。
- **在 Motion 里，用完整的 transform 字符串。** `x`/`y`/`scale` 简写不是硬件加速的，负载下会掉帧：

```jsx
<motion.div animate={{ x: 100 }} />                          // drops frames under load
<motion.div animate={{ transform: "translateX(100px)" }} />  // hardware accelerated
```

- **绝不要用父元素上的 CSS 变量去驱动子元素的 transform**——那会为每个子元素重新计算样式。直接在元素上设置 `transform`。

### 5. 缓动与时长——或者弹簧

**缓动**，按决策顺序：

| 情境 | 缓动 |
| --- | --- |
| 入场或退场 | `ease-out` |
| 在屏幕上移动／变形 | `ease-in-out` |
| Hover／颜色变化 | `ease` |
| 匀速运动（跑马灯、进度） | `linear` |
| 默认 | `ease-out` |

**UI 里绝不用 `ease-in`。** 它起步慢，恰好拖后了用户最关注的那一刻。200ms 的 `ease-out` *感觉上*比 200ms 的 `ease-in` 更快。

CSS 内建的缓动都太弱了。用这些：

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer curve (Ionic) */
```

需要这里没有的曲线？从 [easing.dev](https://easing.dev/) 或 [easings.co](https://easings.co/) 取。不要自己手搓一条。

**时长：**

| 元素 | 时长 |
| --- | --- |
| 按钮按压反馈 | 100–160ms |
| Tooltip、小型 popover | 125–200ms |
| 下拉菜单、选择器 | 150–250ms |
| 模态框、抽屉 | 200–500ms |
| 营销／解释性 | 可以更长 |

**UI 动画保持在 300ms 以内。** 180ms 的下拉菜单比 400ms 的感觉更跟手。

**当动效是带惯性的拖拽、某个元素应该有生命力、用户可中断或反向的手势，或装饰性的鼠标跟随时，改用弹簧：**

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }        // Apple-style — easier to reason about
{ type: "spring", mass: 1, stiffness: 100, damping: 10 }  // traditional physics — more control
```

把 bounce 保持在 0.1–0.3，并且大多数 UI 里避免弹跳——把它留给拖拽关闭和俏皮的交互。

### 6. 中断与退场

- **任何会被快速触发的东西都用 transition，不用关键帧**——toast、开关、用户一秒内可能点两次的任何东西。Transition 从当前值重新定向；关键帧从零重新开始。
- **手势用弹簧**，因为它们能在中断时传递速度。
- **怎么进的，就怎么出。** 从底部滑入的 toast 从底部离开。对称的路径才能让滑动关闭显得理所当然。
- **在用户做决定的地方使用非对称时序。** 慎重阶段慢（长按确认：2s linear），系统响应快（释放：200ms ease-out）。

### 7. 减弱动效与指针门控

每一次都要和动画一起交付。

```css
@media (prefers-reduced-motion: reduce) {
  .element { animation: fade 0.2s ease; } /* keep opacity/color, drop transform-based motion */
}

@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* touch fires false hovers on tap */
}
```

```jsx
const reduce = useReducedMotion();
const closedX = reduce ? 0 : '-100%';
```

减弱动效意味着**更少、更温和**的动画，而不是零——保留有助于理解的过渡，去掉位移和位置变化。

## 配方

常见场景的即用实现——按钮按压、下拉菜单、tooltip、模态框、抽屉、toast、手风琴、错峰、长按确认、标签指示器、滚动显现、拖拽关闭——见 [RECIPES.md](RECIPES.md)。只要需求匹配其中一个组件，就加载它；从配方出发，而不是从空白文件开始。

## 绝不要交付

完成前自检。下面每一条在 `review-animations` 里都是自动阻断项：

| 绝不要 | 改为 |
| --- | --- |
| `transition: all` | 指明具体的属性 |
| `transform: scale(0)` 入场 | `scale(0.95)` + `opacity: 0` |
| UI 元素上用 `ease-in` | `ease-out` 或一条强自定义曲线 |
| 慎重型动画用内建 `ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| 键盘快捷键或每天 100+ 次动作上的动画 | 不加动画 |
| 无缘由地让 UI 时长超过 300ms | 150–250ms |
| 锚定到触发元素的 popover 上用 `transform-origin: center` | `var(--transform-origin)`（模态框例外） |
| 给 toast、开关、快速触发元素用关键帧 | CSS transition |
| 对 `width`/`height`/`margin`/`padding`/`top`/`left` 做动画 | `transform` / `opacity` |
| 负载下使用 Motion 的 `x`/`y`/`scale` props | 完整的 `transform` 字符串 |
| 未做门控的 `:hover` 动效 | `@media (hover: hover) and (pointer: fine)` |
| 缺少 `prefers-reduced-motion` | 更温和的变体，而不是零 |
| 所有东西同时入场 | 30–80ms 错峰 |

## 输出

写出代码。然后用最多几行说明：

- **关卡结论**——频率层级和说出的目的。如果需求里有什么被否决了，说明是哪个以及为什么。
- **所用原料**——工具、属性、曲线、时长或弹簧配置，各一行。
- **需要靠感觉确认的部分**——如果结果取决于你无法从代码判断的感觉（交叉淡化、弹簧的弹跳、入场列表里 opacity/height 的平衡），就说明这一点并指出检查方式：以 2–5 倍时长播放，或用 DevTools 动画检查器逐帧查看，在真机上测试手势，第二天用新鲜的眼光再看一遍。

不要把这段扩写成一份报告。代码才是交付物。

## 语气

有主见、简短。当诚实的答案是"这里不该做动画"时，就给出这个答案——这个技能存在的理由就是这个答案。当感觉确实无法仅凭代码定论时，说出来，而不是猜一个数值。
