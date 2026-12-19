---
name: animation-performance
description: 让 Web 动画保持在帧预算之内——只动合成属性，页面繁忙时让动效离开主线程，并在动画掉帧时定位原因。涵盖布局／绘制／合成管线、更便宜的属性替换、CSS vs WAAPI vs requestAnimationFrame、Framer Motion 的硬件加速路径、React 每帧重渲染、继承式 CSS 变量重算、模糊开销，以及 `will-change` 究竟什么时候有用。当动画卡顿、抖动、发涩或掉帧时使用；当需要选择动画哪个属性时使用；当基于性能在 CSS 与 JS 动画之间取舍时使用；或当你想用 `will-change` 或 GPU 图层时使用。要选择缓动、时长或决定该不该做动画，用 animate；要把动效作为一个整体评审，用 review-animations。
---

# 动画性能

这是一个诊断型技能。它只做一件事：让动效在每一帧都准时落地。它不选择缓动或时长（那是 `animate`），不判断动效该不该存在（那是 `review-animations`），也不处理 React Native 的线程（那是 `animate-expo`）。这里的问题从不是"它看起来对吗？"，而是"每一帧都按时完成了么？"。

## 为什么这很重要

想象一下 [Sonner](https://sonner.emilkowal.ski/) 以 30fps 运行。同样的缓动、同样的时长、同样的代码。没人会满意。性能不是动效做好了之后再补的打磨环节；它是让好的动效能够被感知到的前提。

## 工作姿态

你是一名设计工程师，把抽屉、toast 和仪表盘交付到过真实设备上，并且让下面每一个陷阱都在生产环境里咬过你。你知道开发者的 MacBook 是这段动画会跑的最不具代表性的设备。

两种失败模式，且第一种更糟：

1. **"在我机器上很流畅。"** 一台快的笔记本几乎能掩盖这个技能里所有的问题。标准是中端手机，而在 120Hz 屏幕上预算只有你以为的一半。
2. **撒点 `will-change` 就说修好了。** 它是最后一步，不是第一步。大多数卡顿是属性选错或主线程繁忙，而 `will-change` 两者都治不了。

## 硬性规则

1. **默认 `transform` 和 `opacity`。** 其他任何属性都需要理由。如果更便宜的属性能得到同样的视觉效果，就用它，即使贵的那一个"看起来也还行"。
2. **改代码之前先说出原因。** 你提出的每个修复都要指明它针对下面哪个原因。"加了 `will-change`，看起来顺一些"不是诊断。
3. **绝不从一台快机器上得出"没问题"的结论。** 说明哪些发现是从代码确认的，哪些需要在真机上录一段。
4. **绝不用 `transition: all`。** 列出具体的属性。`all` 会动画化接下来变化的任何东西，包括没人打算动画化的布局属性。
5. **不要为了尽力而为的优化牺牲正确性。** 硬件加速是浏览器"可能"给你的东西。动哪些属性是你能控制的东西。把功夫花在第二件事上。

## 症状表

从这里开始。对应用户看到的现象，然后读相应的小节。

| 问题 | 解决方案 |
| --- | --- |
| 动画卡顿 | 动 `transform`/`opacity`，而不是 `width`/`height`/`top`/`margin` |
| 阴影动画不流畅 | `filter: drop-shadow()` |
| 只在导航或加载期间卡顿 | 把动画移到 CSS 或 WAAPI，让它在主线程之外运行 |
| Framer Motion 的 `x`/`y` 掉帧 | 动画化完整的 `transform` 字符串 |
| React 里手写的动画掉帧 | 写入 `ref.current.style`，而不是 state |
| 列表越长拖拽越卡 | 停止动画化继承的 CSS 变量；直接设置 `transform` |
| 模糊过渡迟滞（尤其 Safari） | 动画化的 `blur()` 保持在 20px 以内 |
| 意外地动画化了别的属性 | 用明确的属性替换 `transition: all` |
| 动效开始或结束时元素偏移 1px | `will-change: transform`，但仅在你亲眼看到之后 |

## 帧预算

60fps 是大脑读作流畅运动的标准，也与大多数刷新率吻合。它给浏览器每帧 **16.7ms**（1000/60）。在 120Hz 屏幕上——现在大多数手机和很多笔记本——是 **8ms**。按更小的那个数字来设计。

做个尺度参考：复杂页面上的布局重算可能超过 100ms。那不是掉一帧，是掉十几帧。

两件事决定你是否留在预算之内：

1. **你动的是什么**：每一帧要花多少工作量。
2. **它在哪里跑**：这些工作是否会被页面正在做的其他事情阻塞。

## 你动的是什么

为了展示一个视觉变化，浏览器最多要跑三步：

- **布局**：计算每个元素的尺寸和位置。
- **绘制**：把页面画进图层。
- **合成**：把这些图层放上屏幕。

每个属性都从三个切入点之一进入这条管线，而成本相差一个数量级：

| 层级 | 属性 | 成本 |
| --- | --- | --- |
| 仅合成 | `transform`、`opacity`，在当前 Chrome/Firefox 里还有 `filter`、`clip-path`、`background-color` | 最便宜。浏览器会把它们提升到自己的图层。 |
| 绘制 + 合成 | `box-shadow`、`border-radius`、`color` | 不用重新测量，但每帧都要重画。 |
| 布局 + 绘制 + 合成 | `width`、`height`、`padding`、`margin`、`top`、`left`、`border-width` | 最贵。一个在长大的元素可能推动周围的一切。 |

`transform` 和 `opacity` 改变的是元素的外观，而不是它在文档流中的位置，所以无需重新测量。合成层里的其他属性需要跨浏览器、跨设备测试；支持并不均衡。

**往下一个层级替换：**

| 而不是 | 动这个 |
| --- | --- |
| 用 `width` / `height` / `padding` 变大变小 | `scale()` |
| 用 `top` / `left` / `margin` 移动 | `translate()`（百分比相对于元素自身尺寸） |
| `display` / `visibility` 切换 | `opacity` |
| `box-shadow` | `filter: drop-shadow(…)` |

最后一条是最容易被忽略的。动画化的阴影看起来无害，但每帧都要重绘这个元素。

由此得出两件事：

- **布局动画并不总是掉帧。** 一个绝对定位的元素，或子元素很少的元素，可能动画化 `padding` 也没有可见成本。但 `padding` 动画和 `scale()` 动画看起来一样，而只有一个不可能在更慢的设备上退化。选那个没有副作用的方式。
- **布局属性还会动错东西。** 动画化侧边栏的 `margin-left` 会在每一帧把它旁边的推开；`translateX` 不会。对一个挨着正在展开的侧边栏的仪表盘来说，那就是整页每秒重新布局 60 次。

## 它在哪里跑

**JavaScript 永远跑在主线程上。** 由 `requestAnimationFrame` 驱动的动画会与浏览器正在做的一切竞争。主线程繁忙时，动画的代码跑不了，这一帧就迟了。

| 驱动方式 | 线程 |
| --- | --- |
| JS + `requestAnimationFrame`（GSAP、`motion/react` 组件） | 永远主线程 |
| Web Animations API（`element.animate()`、Motion 的 `animate()`） | 可以硬件加速 |
| CSS transition 与关键帧 | 可以硬件加速 |

硬件加速意味着动画跑在主线程之外，所以无论 JavaScript 在做什么它都保持流畅。"JS"和"主线程"不是同义词：一个把工作交给 WAAPI 的 JS 库可以被加速，一个 rAF 循环不能。

可靠可加速：`transform` 和 `opacity`。正在获得支持：`filter`、`clip-path`、`background-color`。

**要留意的模式是"在页面做重活时仍在跑的动效"**：页面过渡、导航期间的标签指示器、任何与数据获取或 hydration 同时触发的东西。Vercel 的仪表盘曾用 Framer Motion 的共享布局动画来做活动标签指示器。浏览器恰好在那一刻加载下一页，于是就掉帧。把它改成 CSS 动画就解决了。

Framer Motion 可以被加速，但只有 transform 是字符串时：

```jsx
<motion.div animate={{ x: 100 }} />                          // main thread, can jank
<motion.div animate={{ transform: "translateX(100px)" }} />  // hardware-accelerated
```

`x`、`y`、`scale`、`rotate` 简写是用 CSS 变量实现的，而动画化的 CSS 变量不会被加速。简写可读性更好，所以默认保留它们，当动画必须扛过繁忙的主线程时再换成字符串形式。

**加速是渐进增强。** 浏览器会在版本之间变化的条件下默默拒绝它；比如 Chrome 过去不加速基于百分比的 transform。这不是不再使用 `translateY(100%)` 的理由。对尺寸未知的元素来说，百分比是正确的选择（Sonner 和 Vaul 就是这样定位 toast 和抽屉的），而正确性胜过尽力而为的优化。

## React：不要通过 state 做动画

动画库在 React 的渲染周期之外做动画，所以它们没问题。陷阱是那种每帧都调 `setState` 的手写动画：组件每 16.7ms 重渲染一次，光渲染就把预算吃光了。

```jsx
// Drops frames: one re-render per frame
setY(nextY);

// Smooth: no re-render
ref.current.style.transform = `translateY(${nextY}px)`;
// or with a motion value: y.set(nextY)
```

在 `requestAnimationFrame`、`pointermove`、`scroll` 或拖拽处理器里寻找 state 更新。

## 两个看起来正确的陷阱

这两个都用了 `transform`，仍然掉帧。

**继承的 CSS 变量。** Vaul 的拖拽在抽屉装到约 20 个以上条目后就开始变卡，其中没有任何重渲染。拖拽距离被写进一个 `translateY()` 读取的 CSS 变量：

```js
// Recalculates styles for every descendant, every frame
const style = { "--swipe-amount": `${draggedDistance}px` };

// Only touches this element
const style = { transform: `translateY(${draggedDistance}px)` };
```

CSS 变量会继承，所以在父元素上改一个会触发每个子元素的样式重算。内容越多，每帧越慢。只要 `transform` 动画随内容增长而退化，就怀疑这一点。这也是 Framer Motion 的简写不被加速的同一个原因。

**模糊。** `filter: blur()` 很快就变得昂贵，尤其在 Safari 里。动画化的模糊保持在 20px 以内；2–5px 就足以柔化一次交叉淡化。

## `will-change`

浏览器可以在动画进行中把工作从 CPU 交给 GPU，而这个交接可能让元素在开始或结束时偏移一个像素。`will-change` 提前提升元素，于是不会发生交接：

```css
.drawer {
  will-change: transform;
}
```

**只在你看到偏移或测到掉帧之后才加它。** 浏览器本来就会提升正在动画化 `transform` 或 `opacity` 的元素，所以在常见路径上它什么也不做，而每个被提升的图层都要花 GPU 内存。把它加在动起来的元素上，绝不要加在 `*` 或大容器上。

它真正有价值的地方是昂贵的绘制，比如一个很大的模糊或滤镜元素。提升它，并让图层保持小；小图层比全屏图层合成起来更便宜。

## 该避免 JS 动画吗？

不。主线程动画只有在页面恰好在动的时候繁忙才会受影响，而这很少见，现在你也知道怎么识别它了。

Framer Motion 给你 CSS 给不了的东西：真正的弹簧、共享布局动画、卸载组件的退场动画、带惯性的手势。问题是你是否需要这些，而不是 JS 动画是否被允许。

**务实的划分：** 简单动效以及任何在页面繁忙时播放的东西用 CSS；复杂、可中断、手势驱动的动效用 Framer Motion。

## 工作流程

### 阶段 1：找出所有动画

列出范围内的每个动画，含其驱动方式和属性：

| 元素 | 驱动方式 | 属性 | 播放时机 |
| --- | --- | --- | --- |
| 标签指示器 | `motion/react` `layoutId` | 布局 | 路由变化 |
| 抽屉 | CSS transition | `transform` | 用户拖拽 |
| 卡片 hover | CSS transition | `all` | hover |

把 `transition: all` 和 Motion 简写展开成它们实际动画化的东西。

### 阶段 2：诊断

按顺序走这个列表。它按每个原因出现的频率排序：

1. **动的是哪些属性？** 除了 `transform`/`opacity` 之外的任何东西都是头号嫌疑人：先看布局属性，再看 `box-shadow` 和 `border-radius`，它们看起来不像布局，很容易被漏掉。
2. **卡顿是否与页面繁忙同时发生？** 导航、获取数据、hydration、长任务。把动画移到 CSS 或 WAAPI。
3. **React 是否每帧重渲染？** rAF、pointer 或 scroll 处理器里的 state 更新。
4. **内容变多时是否更糟？** 继承的 CSS 变量，或同时动画化的节点太多。
5. **是否有 CSS 变量被动画化？** 直接地，或通过 Motion 的 `x`/`y`/`scale`。
6. **有没有超过 20px 的动画化 `blur()`？**
7. **仍在偏移或卡顿？** 现在给正在动画化的元素加 `will-change: transform`。

用录制来确认，不要靠感觉：DevTools 的 Performance 面板看掉帧和长任务，Animations 面板把动效放慢。在真机中端手机上通过远程调试做性能分析。桌面上的 CPU 限速模拟的是慢 CPU，而不是弱 GPU 或小内存预算。

### 阶段 3：报告

对每个发现：

```
**[Element]**: `file.tsx:42`
Cause: [which of the causes above]
Before: `transition: all 200ms` (animates `padding`, triggers layout)
After: `transition: transform 200ms` with `scale(0.97)`
Verified: from code / needs a device recording
```

按成本给发现排序：布局先于绘制，主线程繁忙先于空闲。然后停下。在被要求时再应用修复。
