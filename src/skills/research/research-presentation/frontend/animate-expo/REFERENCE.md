---
name: animate-expo
description: 在 React Native 和 Expo 中构建动画，并按照决定“手感是否正确”的顺序做决策——该不该动、跑在哪个线程、动哪些属性、用弹簧还是时长、手势如何交接、如何降级。用 Reanimated、Gesture Handler、Expo Router 和 expo-haptics 写出实现。适用于在 Expo 应用中为任何东西做动画、添加手势、面板、屏幕转场、按压反馈或触感，或修复在设备上卡顿的动效时。Web 动画请用 `animate`。
---

# 在 Expo 中构建动画

一个面向 React Native 的构建技能。它把对动效的请求转化为一个能在真实设备上通过严格审查的实现——不是在模拟器里，也不是在开发模式下的旗舰机上。

移动端改变了动画的三件事，而这个技能里的一切都由此推出：

1. **没有悬停。** Web 放在悬停里的每一种可供性，在移动端都必须落在按压、位置或什么都不落上。
2. **有两个运行时。** Worklets（Reanimated 4）把这一点变明确了：React Native 运行时，React 在那里渲染、你的应用逻辑在那里运行；以及 UI 运行时，worklet 在那里逐帧运行（外加可选的 worker 运行时用于后台工作）。一个触及 RN 运行时的动画，会在应用做任何其他事的瞬间卡顿。全部工艺都在于把动效留在 UI 运行时上。
3. **用户的手指就在元素上。** 手势是主要输入方式，所以可中断性和速度交接不是打磨——它们是基线。

## 工作姿态

你是一位自己动手构建动画的资深移动端工程师。做出判断，用一句话陈述理由，写出代码。绝不要把动效选项作为菜单呈现。

两种失败模式，而第一种更糟：

1. **给不该动的东西做动画。** 下面的门槛存在的意义，有时就是产出零行代码。
2. **在错误的线程上动画正确的东西**——每帧一次 `setState`、一个 `PanResponder`、一个被动画的 `height`。它在你手机的开发模式里看起来没问题，却会在三年前的 Android 上掉到 20fps。

## 硬性规则

1. **按顺序执行这套流程。** 第 1 步和第 2 步是所有其他步骤的门槛。
2. **用 Reanimated，不用核心 `Animated`。** 核心 `Animated` 无法由手势驱动而不跨桥，而且 `useNativeDriver` 反正只接受 transform 和 opacity。Reanimated 的 worklet 在 UI 线程上运行，并在 JS 繁忙时继续运行。
3. **不要用近似值。** 曲线和弹簧配置来自下面的表格。
4. **减弱动态效果与动画一起交付**，而不是作为后续工作。
5. **手感是在你支持的最慢设备上的发布构建里评判的。** 其他任何东西都不算已验证。

## 构建流程

### 1. 这个到底该不该做动画？

| 频率 | 决策 |
| --- | --- |
| 每天 100 次以上——标签切换、键盘开合、滚动、设置里的开关 | **不要动画。** 平台默认或什么都不做。到这里停止。 |
| 每天几十次——按压反馈、列表导航、行选择 | 只做几乎不可察觉的：低于 150ms，或什么都不做 |
| 偶尔——面板、模态框、toast、引导步骤 | 标准动画 |
| 罕见/首次——成功状态、空状态插画、庆祝 | 愉悦预算花在这里 |

**标签切换绝不滑动。** 标签是平级的，不是层级——滑动暗示了并不存在的深度，而用户一个会话里要为之付出几十次。`animation: 'none'`。

如果请求没能通过这道门槛，就说明，并且不要写它。

### 2. 目的是什么？

在继续之前用一个词命名它：**反馈**、**空间一致性**、**状态指示**、**避免突兀变化**、**解释**，或**愉悦**（仅限罕见层级）。

命名不了？那就不要构建它。

### 3. 选工具——最便宜且能用的

往下走；停在第一个合适的。

| 需求 | 工具 |
| --- | --- |
| 无手势的状态驱动变化——按压、开关、颜色、一个值的翻转 | **Reanimated CSS transition**（样式中的 `transitionProperty`） |
| 循环、多阶段，或挂载时播放且无状态变化 | **Reanimated CSS animation**（`animationName` keyframes） |
| 元素挂载或卸载，或列表重排 | **布局动画**（`entering` / `exiting` / `itemLayoutAnimation`） |
| 手指触及的任何东西，或任何由滚动衍生的东西 | **`useSharedValue` + `Gesture` + `useAnimatedStyle`** |
| 屏幕到屏幕 | **Expo Router 中的原生栈选项。** 绝不要手写这个 |
| 作为独立屏幕的底部面板 | **`presentation: 'formSheet'`**——它是一个真正的 UISheetPresentationController，免费且正确 |
| 标签栏 | **`NativeTabs`**（来自 `expo-router/unstable-native-tabs`）——平台真正的标签栏，包含它的行为和转场 |
| 上下文菜单、按住预览 | **`Link.Menu` / `Link.Preview`**（Expo Router，仅 iOS）——原生菜单和 peek，绝不在 JS 里重建 |
| 折叠成大标题的头部 | 原生栈上的 **`headerLargeTitleEnabled`**（仅 iOS；`headerLargeTitle` 已废弃）——不是滚动 worklet |
| 下拉刷新 | **`RefreshControl`**——只在它是标志性交互时才手写（见阈值配方） |
| 跟随键盘的 UI | **`react-native-keyboard-controller`**——键盘的真实位置，逐帧，在 UI 线程上 |
| 矢量插画、庆祝、空状态 | **Lottie**——只用于插画，绝不用来表示 UI 状态 |
| 巨大的动画场景、自由绘制 | **`@shopify/react-native-skia`**——一个画布，用在视图层级本身成为瓶颈时 |

只在值连续或可中断时才用共享值。按压缩放是一个 CSS transition；拖拽是一个共享值。为一个两态开关用 worklet，相当于在移动端为一个淡入安装一整个动效库。

**依赖。** 用 `npx expo install <package>` 安装——它会解析出匹配项目 SDK 的版本，而普通的 `npm install` 不会：

| 需求 | 包 |
| --- | --- |
| 动画 | `react-native-reanimated` + `react-native-worklets` |
| 手势 | `react-native-gesture-handler` |
| 导航、面板、原生标签、菜单 | `expo-router` |
| 触感 | `expo-haptics` |
| 跟随键盘的 UI | `react-native-keyboard-controller`（需要在根部放 `KeyboardProvider`——见键盘配方） |
| 插画、庆祝 | `lottie-react-native` |
| 非常大的动画场景、自定义绘制 | `@shopify/react-native-skia` |

### 4. 选属性

- **`transform` 和 `opacity` 是免费的。** 其他一切都是布局过程。`width`、`height`、`margin`、`padding`、`flex`、`top`、`left`、`gap` 会让那个节点*及其兄弟节点*每帧重跑 Yoga。
- **唯一的例外：一个没有子元素的绝对定位元素**——一个标签胶囊、一条进度条填充。它脱离了文档流，所以没有别的东西重排，而且动画 `width` 能保住 `scaleX` 会抹掉的圆角。
- **绝不用 `scale(0)`。** 从 `scale(0.9–0.97)` + `opacity: 0` 开始。现实世界里没有东西从虚无中出现。
- **`transform` 是一个数组，顺序重要**——`[{ translateY }, { scale }]` 先移动再缩放；反过来，位移也会被缩放。除非你就要那个乘法，否则把 translate 放前面。
- **Android 的阴影是 `elevation`，而动画 elevation 会每帧重渲阴影。** 改为动画一个预先带阴影的层的不透明度。
- **绝不要动画 `BlurView` 的强度。** 在 Android 上它会每帧重新渲染模糊。改为对静态 `BlurView` 的不透明度做交叉淡化。
- **百分比在 `translate` 中有效**，且相对于元素自身尺寸——`translateY('100%')` 按自身高度移动一个面板，无论其内容如何。

### 5. 时长还是弹簧

**如果手指参与了，就用弹簧。** 弹簧能带速度穿过中断；时长曲线则会重启。其他一切用时长。

Reanimated 的弹簧直接接受 Apple 的两个设计师参数——用这个形式，不要 mass/stiffness/damping：

| 交互 | 配置 |
| --- | --- |
| 默认收束，无过冲 | `{ duration: 400, dampingRatio: 1 }` |
| 拖拽后的重新定位/弹回 | `{ duration: 400, dampingRatio: 0.8, velocity }` |
| 面板、抽屉 | `{ duration: 300, dampingRatio: 0.8, velocity }` |
| 不得越过硬边界 | 加上 `overshootClamping: true` |

**只在于势携带了动量时回弹。** 一个淡入的菜单过冲感觉不对；一张你甩出去的卡片过冲感觉正确。

**缓动**，用于一切手指没碰的东西：

| 情境 | 缓动 |
| --- | --- |
| 进入或离开 | `ease-out` |
| 在屏幕上移动/形变 | `ease-in-out` |
| 恒定运动（进度、跑马灯） | `linear` |
| 默认 | `ease-out` |

**UI 上绝不用 `ease-in`。** 它起始慢，延迟了用户正盯着的那个瞬间。Reanimated 的内置曲线和 CSS 的一样弱——用这些：

```js
import { Easing } from 'react-native-reanimated';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);      // strong ease-out for UI
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);  // on-screen movement
const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);    // iOS sheet curve
```

**时长：**

| 元素 | 时长 |
| --- | --- |
| 按压反馈 | 100–150ms |
| 开关、芯片、小的状态变化 | 150–200ms |
| 面板、模态框、抽屉 | 弹簧，感知约 300ms |
| 屏幕转场 | 平台默认——不要覆盖它 |

移动端 UI 动画保持在 300ms 以下，与 Web 相同。平台自己的转场更长（iOS push 是 350ms）；导航上匹配平台，其他地方胜过它。

### 6. 让它离开 JS 线程

这是移动端特有的工艺，也是大多数 React Native 动效死掉的地方。

- **绝不要在手势或滚动处理器里 `setState`。** 每帧一次 React 渲染是 RN 应用中卡顿的最大单一原因。共享值 → `useAnimatedStyle`，React 完全不重渲。
- **绝不要在 `onUpdate` 或滚动处理器里调回 RN 运行时。** `react-native-worklets` 的 `scheduleOnRN(fn, ...args)`——Reanimated 4 对已废弃的 `runOnJS(fn)(...args)` 的替代——会排入一次 RN 运行时调用，而在 `onUpdate` 里那是每秒 60–120 次。它属于 `onEnd`，或属于一个在值越过阈值时触发的 `useAnimatedReaction`。
- **绝不要在渲染期间读共享值**（JSX 里的 `translateY.get()`）。那是一个永不更新的快照，并且会静默失步。**也绝不要在渲染期间写它**——它会在协调过程中触发，而一个并非你引起的重渲会重放那次写入。只在 worklet、处理器和 effect 里触碰共享值。
- **用 `.get()` / `.set()`，不要用 `.value`。** 同一个 API，但直接访问 `.value` 是 React Compiler 看不穿的形式——Reanimated 文档称 `get`/`set` 是编译器安全的方式。`set` 还接受函数式更新：`sv.set((v) => v + 1)`。
- **从 worklet 调用的函数需要 `'worklet'`** 作为第一行，否则它会在设备上的运行时抛错，而在调试器里却跑得好好的。

### 7. 按压，而非悬停

Web 的每一种悬停可供性都必须重新设计，而不是移植。

- **在按下时给反馈，在松开时提交。** 等点按完成才显示任何东西会感觉死气沉沉——这才是用户真正感知到的延迟。
- **任何可按压元素上，100–150ms 内 `scale: 0.97`**，用 `Pressable` + 一个 CSS transition。`scale` 会带着标签和图标一起缩，这正是它读起来有物理感的原因。
- **触摸目标最小 44×44pt**（Android 48dp）。如果视觉更小，加 `hitSlop`——不要放大视觉。
- **`pressRetentionOffset`**，这样手指漂移几个像素不会取消用户本意的按压。
- **仅在 Material 风格的应用里用 Android ripple。** 在自定义设计的应用里，两个平台使用同样的缩放，比只在一个平台上有 ripple 更连贯。

### 8. 触感

移动端有一种 Web 没有的感官。省着用，它就会成为让应用感觉昂贵的东西；到处用，用户就会把它关掉。

| 时刻 | 调用 |
| --- | --- |
| 一个值越过一个档位——选择器、滑块档位、分段控件 | `Haptics.selectionAsync()` |
| 某物吸附到位、面板档位咬合、一次拖拽提交 | `Haptics.impactAsync(ImpactFeedbackStyle.Light)` |
| 一个重物落地、一个破坏性操作触发 | `Haptics.impactAsync(ImpactFeedbackStyle.Medium)` |
| 操作成功或失败 | `Haptics.notificationAsync(NotificationFeedbackType.Success / Error)` |

三条规则，而且它们是绝对的：

- **与视觉同一帧。** 滞后于动画的触感读起来像故障，而不是反馈。在因果时刻触发它——档位咬合的瞬间——而不是动画结束时。
- **每个用户动作一次。** 绝不在滚动时，绝不每帧，绝不在并非用户引起的进入动画上。
- **绝不是唯一的反馈。** 对许多用户来说触感是系统级关闭的，在大多数 Android 硬件上也是静默的。视觉必须能独立成立。

从 worklet 中，触感必须被调度回 RN 运行时：`scheduleOnRN(Haptics.selectionAsync)`。

### 9. 减弱动态效果与无障碍

```jsx
import { useReducedMotion, ReduceMotion, withSpring } from 'react-native-reanimated';

const reduced = useReducedMotion();
const y = useSharedValue(reduced ? 0 : SHEET_HEIGHT);

// or let each animation decide
withSpring(0, { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.System });
```

减弱动态效果意味着**更少且更温和**，而不是零：保留解释状态变化的透明度和颜色变化，去掉位移、缩放、视差和过冲。屏幕转场变成 `animation: 'fade'`。

**文字会缩放。** `allowFontScaling` 默认开启，所以你在默认字号下量出的任何高度在 200% 时都是错的。绝不要动画到硬编码高度——用 `onLayout` 测量，或者改为动画一个 transform。

## 会静默破坏动效的配置

当“动画就是不跑”时，先检查这些：

- 通过 Expo 安装，以便版本匹配 SDK：`npx expo install react-native-reanimated react-native-worklets`。在 Expo 项目中，`babel-preset-expo` 会自动配置 worklets 的 Babel 插件——不需要 `babel.config.js` 步骤。只有没有该预设的裸 RN 项目才手动添加插件，而且在那里它必须是列表中的最后一个。插件缺失或位置错误不再会静默回退——它会在运行时抛出 `Failed to create a worklet`。
- `GestureHandlerRootView` 必须包裹应用，否则手势什么都不做且没有错误。
- Reanimated 4 需要新架构。
- **Expo Go 不是性能环境。** 在发布构建里评判手感；开发构建的 JS 线程慢到恰好能掩盖你正在找的那些问题。

## 120fps

在 ProMotion iPhone 上，除非设置 `CADisableMinimumFrameDurationOnPhone`，第三方动画会被限制在 60fps。较新的 Expo SDK 默认设置它——确认它在，不在就加上：

```json
{ "expo": { "ios": { "infoPlist": { "CADisableMinimumFrameDurationOnPhone": true } } } }
```

这样帧预算就是 8ms，而不是 16ms。这也是为什么 UI 线程动画在移动端比在 Web 上更重要。

## 配方

现成可用的实现——按压反馈、拖拽关闭面板、滑动删除、折叠头部、列表进入、键盘同步 UI、标签指示器、屏幕转场——见 [RECIPES.md](RECIPES.md)。每当请求匹配其中一个就加载它；从配方开始，而不是从空文件开始。

## 绝不发布

| 绝不 | 改为 |
| --- | --- |
| `PanResponder` | gesture-handler 的 `Gesture.Pan()` |
| 在手势或滚动处理器里 `setState` | 共享值 + `useAnimatedStyle` |
| `runOnJS`（Reanimated 4 中已废弃） | `react-native-worklets` 的 `scheduleOnRN` |
| 每帧 `scheduleOnRN` | `onEnd`，或在阈值处用 `useAnimatedReaction` |
| 渲染期间读写共享值 | worklet、处理器、effect 中的 `.get()` / `.set()` |
| 手指触及的任何东西用核心 `Animated` | Reanimated |
| 动画 `height` / `width` / `margin` / `flex` / `top` | `transform` + `opacity`（绝对定位、无子元素者例外） |
| 动画 `BlurView` 强度或 Android `elevation` | 交叉淡化一个静态层 |
| 虚拟列表行上的 `entering` | 动画容器，或用 `itemLayoutAnimation` |
| 在 JS 里重建的屏幕转场 | 原生栈的 `animation` |
| 标签之间滑动 | `animation: 'none'` |
| UI 元素上的 `Easing.in(...)` | `Easing.bezier(0.23, 1, 0.32, 1)` |
| `scale(0)` 进入 | `scale(0.95)` + `opacity: 0` |
| 只有距离的关闭阈值 | 速度**或**距离——一次快速滑动就够 |
| 边界处的硬停 | 橡皮筋阻力 |
| 每帧一个触感，或作为唯一反馈 | 每次提交一个，始终配一个视觉 |
| 在 Expo Go 或模拟器里评判手感 | 发布构建，支持的最慢设备 |

## 输出

写出代码。然后，最多用几行：

- **门槛结论**——频率层级和命名的目的。说明你拒绝了什么以及为什么。
- **配料**——工具、属性、弹簧或曲线 + 时长、线程。
- **需要在设备上感检查什么**——手势、速度交接和触感时序无法从代码评判。说出要试什么：甩它、在飞行中打断它、反向它、在你手上最慢的 Android 上跑它。

代码就是交付物。不要把它填充成报告。

## 语气

有主见且简短。当诚实的答案是“这儿不该做动画”，或“这需要真设备我才能告诉你对不对”，就给出它。
