# Expo 动画配方

针对 React Native 应用中最常出现的场景、可直接构建的实现。从配方开始，然后调整。

---

## 配方假定的环境设置

```bash
npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler expo-haptics
```

（`react-native-keyboard-controller` 只用于键盘配方。）用 `expo install`，而不是 `npm install` —— 它会解析与 SDK 匹配的版本。worklets 的 Babel 插件由 `babel-preset-expo` 自动配置。

`GestureHandlerRootView` 包裹应用一次 —— 在 Expo Router 中就是根 `_layout`：

```jsx
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack />
    </GestureHandlerRootView>
  );
}
```

下面每个配方共用的导入和常量：

```js
import { useState, useEffect, useMemo } from 'react';
import Animated, {
  useSharedValue, useAnimatedStyle, useAnimatedScrollHandler, useAnimatedReaction,
  withSpring, withTiming, interpolate, Extrapolation, Easing,
  FadeInDown, FadeOutDown, LinearTransition,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);      // strong ease-out for UI
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);  // on-screen movement
const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);    // iOS sheet curve
```

三条约定，在这里一次讲清，而不是在每个配方里重复：

- **共享值用 `.get()` / `.set()` 读写**，这是 Reanimated 文档为支持 React Compiler 推荐的写法。`.value` 仍然可用，但编译器看不穿它。
- **用 `scheduleOnRN(fn, ...args)` 取代已弃用的 `runOnJS(fn)(...args)`**，用于从 worklet 回调 React Native 运行时。
- **手势包在 `useMemo` 中。** 每次渲染都重建手势可能会重新附加识别器，并丢掉正在进行的拖拽。

**Gesture Handler v3：** Expo 安装的是 v2，这些配方使用它的 `Gesture.Pan()` 构建器。如果项目已经在 v3 上，该构建器属于遗留 API —— 每个手势都是一个接收单个配置对象的 hook，`onStart` → `onActivate`、`onEnd` → `onDeactivate`，`success` 标志被 `event.canceled` 取代（取反）。hook 自行管理标识，因此去掉 `useMemo`：

```jsx
const pan = usePanGesture({
  activeOffsetY: [-10, 10],
  onActivate: () => { context.set(translateY.get()); },
  onUpdate: (e) => { translateY.set(context.get() + e.translationY); },
  onDeactivate: (e) => { /* settle with withSpring as below */ },
});
```

---

## 你到处都需要的两个 worklet

动量投影决定*一次快速滑动本来会滑向哪里*，所以快速短划会确认提交，而缓慢长拖不会。橡皮筋让边界产生阻力，而不是硬停。

```js
// Where the finger would come to rest if it kept decelerating.
// Apple's exponential-decay form — not the v²/2a from physics class.
function project(velocity, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// The further past the edge, the less the element follows.
function rubberband(overshoot, dimension, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
```

---

## 按压反馈

应用中的每个可按压元素。它之所以能通过频率门槛，仅仅因为它几乎不可察觉：120ms 和 3% 缩放是这种被频繁触摸的东西的上限 —— 更长或更大的效果属于更少见的时刻，依据 REFERENCE.md 的第 1 步。不需要手势、不需要共享值 —— 一个 CSS transition 就是全部实现。

```jsx
import Animated from 'react-native-reanimated';
import { Pressable, StyleSheet } from 'react-native';

function PressableScale({ onPress, children }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={12}
      pressRetentionOffset={16}
    >
      <Animated.View style={[styles.box, pressed && styles.pressed]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
```

这里用 `setState` 没问题 —— 每次按压触发两次，而不是每帧。`hitSlop` 让小图标达到 44pt 的触控目标而不必变大；`pressRetentionOffset` 防止手指轻微漂移就取消按压。

---

## 可拖拽关闭的底部面板

在写这个之前：如果这个面板本身就是独立的目的地，请使用 `presentation: 'formSheet'`（见**界面转场**），免费获得平台真实的表单面板。只有当面板必须存在于既有界面内部时，才构建这个。

```jsx
const translateY = useSharedValue(0);
const context = useSharedValue(0);

const pan = useMemo(() => Gesture.Pan()
  .activeOffsetY([-10, 10])   // let a horizontal swipe win; require intent before committing
  .onStart(() => {
    context.set(translateY.get());   // start from the current on-screen value, not from 0
  })
  .onUpdate((e) => {
    const next = context.get() + e.translationY;
    // downward is free; upward past the top resists
    translateY.set(next >= 0 ? next : rubberband(next, HEIGHT));
  })
  .onEnd((e) => {
    const projected = translateY.get() + project(e.velocityY);
    if (projected > HEIGHT * 0.4) {
      translateY.set(withSpring(HEIGHT, {
        duration: 300, dampingRatio: 1, velocity: e.velocityY, overshootClamping: true,
      }, (finished) => { if (finished) scheduleOnRN(onClose); }));
    } else {
      translateY.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityY }));
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);   // it snapped home
    }
  }), [onClose]);

const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.get() }] }));
```

让它区别于糟糕拖拽的四个细节：

- **`onStart` 捕获当前值。** 否则在动画中途抓住面板会让它瞬移 —— 动画必须从眼睛最后看到的位置继续。
- **速度决定，而非距离。** `project()` 意味着向下快速一划即便只有几像素也能关闭。要求 40% 行程会让面板感觉沉重。
- **速度被交给弹簧**，所以手指松开与动画继续之间没有接缝。这一个细节最能区分“流畅”与“还行”。
- **关闭时使用 `overshootClamping`** —— 否则面板会弹过屏幕底部并闪出一条空隙。

背景由同一个值派生，因此始终同步且零成本：

```jsx
const backdropStyle = useAnimatedStyle(() => ({
  opacity: interpolate(translateY.get(), [0, HEIGHT], [1, 0], Extrapolation.CLAMP),
}));
```

---

## 滑动删除行

在写这个之前：gesture-handler 自带 [`ReanimatedSwipeable`](https://docs.swmansion.com/react-native-gesture-handler/docs/components/reanimated_swipeable/)，它已在 UI 线程上实现了滑动显示操作 —— 阈值、越界、打开/关闭方法。当行是显示操作按钮时就用它。只有当交互性质不同时（例如这里的带动量投影的滑动提交），才自己构建手势。

```jsx
const x = useSharedValue(0);
const context = useSharedValue(0);

const pan = useMemo(() => Gesture.Pan()
  .activeOffsetX([-10, 10])   // must declare the axis, or it fights the vertical scroll
  .onStart(() => { context.set(x.get()); })   // grab mid-spring continues from where the row is, not from 0
  .onUpdate((e) => { x.set(Math.min(0, context.get() + e.translationX)); })
  .onEnd((e) => {
    const projected = x.get() + project(e.velocityX);
    if (projected < -SWIPE_THRESHOLD) {
      x.set(withTiming(-WIDTH, { duration: 200, easing: EASE_OUT }, (f) => {
        if (f) scheduleOnRN(onDelete, id);
      }));
    } else {
      x.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityX }));
    }
  }), [onDelete, id]);
```

填补被删除行留下的空隙是列表的职责，而不是行的：

```jsx
const ROW_CLOSE = LinearTransition.duration(200);   // module scope — builders rebuilt in render cost every re-render

<Animated.FlatList data={items} itemLayoutAnimation={ROW_CLOSE} ... />
```

`activeOffsetX` 是移动端特有的部分。滚动视图内未声明轴向的 pan 处理器会偷走垂直滚动，列表会以一种看起来像滚动 bug、实际是手势 bug 的方式出问题。

---

## 滚动时折叠页头

```jsx
const scrollY = useSharedValue(0);
const onScroll = useAnimatedScrollHandler((e) => { scrollY.set(e.contentOffset.y); });

const titleStyle = useAnimatedStyle(() => ({
  opacity: interpolate(scrollY.get(), [0, 60], [1, 0], Extrapolation.CLAMP),
  transform: [{ translateY: interpolate(scrollY.get(), [0, 60], [0, -12], Extrapolation.CLAMP) }],
}));

<Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16}>
```

**绝不要通过动画页头的 `height` 来折叠它。** 那会在每个滚动帧对页头及其下方所有内容执行布局计算 —— 这是最能保证卡顿的一种动画，因为它和滚动本身竞争。给容器固定高度，平移其中的内容，并用 `overflow: 'hidden'` 裁剪。

`Extrapolation.CLAMP` 不是可选项：没有它，滚过 60 之后仍会把不透明度推向负值，页头会在长列表底部以反色重新出现。

---

## 列表入场

```jsx
// The Reanimated docs recommend building layout animations outside components,
// or in useMemo — an inline chain in JSX rebuilds the builder on every render.
// A per-index delay can't live at module scope, so the row memoizes its own:
function Row({ item, index }) {
  const entering = useMemo(() => FadeInDown.duration(250).delay(index * 40), [index]);
  return <Animated.View entering={entering}>{/* ... */}</Animated.View>;
}

{items.map((item, i) => <Row key={item.id} item={item} index={i} />)}
```

错峰 30–80ms。更长会显得慢，更短会读作同时出现。

**绝不要把 `entering` 放在 `FlatList`、`FlashList` 或任何虚拟化列表的行上。** 行会被回收，所以每当一行滚回视图，动画就会重新触发 —— 用户滚动时列表看起来在闪烁。在挂载时对列表容器做一次动画，或仅用 `itemLayoutAnimation` 处理重排。

入场动画是给用户主动要求并正在等待的内容用的。他们整天滚过的列表应该早就在那里了。

---

## 与键盘同步的 UI

需要它自己的模块和一次性 provider（[Expo 键盘指南](https://docs.expo.dev/guides/keyboard-handling/)）：

```bash
npx expo install react-native-keyboard-controller
```

```jsx
import { KeyboardProvider } from 'react-native-keyboard-controller';

// Root _layout, next to GestureHandlerRootView — hooks below do nothing without it.
<KeyboardProvider>
  <Stack />
</KeyboardProvider>
```

```jsx
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';

const { height } = useReanimatedKeyboardAnimation();   // 0 → -keyboardHeight, on the UI thread
const footerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: height.get() }] }));
```

绝不要用 `Keyboard.addListener` 加一个定时动画来构建这个。键盘遵循系统私有的曲线，事件在 JS 线程上到达时键盘已经开始移动，你选的任何时长都会明显滞后或超前于它。UI 必须逐帧由键盘的实际位置驱动。

---

## 标签 / 分段指示器

测量一次，然后动画 transform。

```jsx
const [layouts, setLayouts] = useState({});   // measured with onLayout, not per frame
const x = useSharedValue(0);
const w = useSharedValue(0);

useEffect(() => {
  const l = layouts[active];
  if (!l) return;
  x.set(withTiming(l.x, { duration: 250, easing: EASE_IN_OUT }));
  w.set(withTiming(l.width, { duration: 250, easing: EASE_IN_OUT }));
}, [active, layouts]);

const pillStyle = useAnimatedStyle(() => ({
  transform: [{ translateX: x.get() }],
  width: w.get(),
}));
```

这是被认可的 `width` 动画：胶囊是绝对定位且无子节点，所以不会引起其他任何东西重新布局，而且它的圆角得以保留 —— `scaleX` 会把圆角拉成椭圆。

用 `ease-in-out`，因为胶囊是在屏幕上移动，而不是进入或离开。在按压时触发 `Haptics.selectionAsync()`，而不是在胶囊落位时。

---

## 界面转场（Expo Router）

配置原生栈。绝不要在 JS 中重建界面转场：原生的那个运行在平台侧，保留交互式返回手势，并与设备上其他所有应用保持一致。

```jsx
<Stack screenOptions={{ animation: reduced ? 'fade' : 'default' }}>
  <Stack.Screen name="settings" options={{ animation: 'slide_from_right', animationMatchesGesture: true }} />
  <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
  <Stack.Screen name="filter" options={{
    presentation: 'formSheet',
    sheetAllowedDetents: 'fitToContents',
    sheetGrabberVisible: true,
  }} />
</Stack>
```

| 导航 | 选项 |
| --- | --- |
| 深入层级 | `animation: 'default'` —— 平台的原生推入，未作修改 |
| 用户可放弃的自包含任务 | `presentation: 'modal'` |
| 短暂打断：选择器、筛选、分享 | `presentation: 'formSheet'` 加 detents |
| 标签页之间 | `animation: 'none'` |
| 减少动效 | `animation: 'fade'` |

`animationMatchesGesture: true` 让 iOS 的返回滑动在手指下反向播放你的转场，而不是默认的推入。每当你设置了自定义 `animation` 时都要设置它，否则往返回拖拽看起来会像另一个应用。

`formSheet` 在两个平台上都是原生的，但两者并不相同 —— [Expo 模态文档](https://docs.expo.dev/router/advanced/modals/#form-sheet-presentation)有完整列表：

- **Android 最多支持三级 detent。** 更长的 `sheetAllowedDetents` 数组在 iOS 上有效，在 Android 上会被静默截断 —— 按三级来设计。
- **`sheetGrabberVisible` 仅限 iOS。** Android 不显示抓手；不要把它当作“这可拖拽”的唯一提示。
- **Android 的 form sheet 不能承载原生页头或嵌套栈。** 保持面板内容为单个界面；如果它需要自己的导航，改用 `presentation: 'modal'`。
- **`fitToContents` 需要明确尺寸的内容。** `flex: 1` 的根节点没有内在高度可适配 —— 给内容设定尺寸，否则 detent 会不正确。

---

## Toast

```jsx
// Module scope — layout-animation builders live outside the component.
const TOAST_ENTER = FadeInDown.duration(300).easing(EASE_OUT);
const TOAST_EXIT = FadeOutDown.duration(250).easing(EASE_OUT);

<Animated.View
  entering={TOAST_ENTER}
  exiting={TOAST_EXIT}
  style={{ position: 'absolute', bottom: insets.bottom + 16, left: 16, right: 16 }}
/>
```

- **300ms 的上限在这里同样成立。** Toast 不是例外 —— 它是不请自来的，所以要说的话，它应该比用户主动要求的动效更快更安静。
- **以进入的方式退出。** 从底部进入却从侧边离开，读起来像两个不相干的元素。
- **退出比进入快约 20%。** 用户已经读完了；到达值得花时间，离开不值得。
- **始终使用安全区域内边距。** `bottom: 16` 的 Toast 在每一代现代 iPhone 上都会压在 Home 指示条下。
- 如果 Toast 会堆叠且列表会重排，加上 `itemLayoutAnimation`，并预期要用肉眼对着重排调不透明度 —— 这一对没有公式。第二天再看一遍。

---

## 在阈值处只触发一次

当某个跨越点很重要时 —— 一个 detent、一次吸附、下拉刷新的触发 —— 不要从 JS 轮询它，也不要每帧 `scheduleOnRN`。

```jsx
const armed = useSharedValue(false);

useAnimatedReaction(
  () => pullDistance.get() > REFRESH_THRESHOLD,
  (isArmed, wasArmed) => {
    if (isArmed !== wasArmed) {
      armed.set(isArmed);
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);
    }
  }
);
```

比较在 UI 线程上每帧运行；JS 调用每次下拉只发生两次。这就是所有“当动画到达 X 时做某事”的模式。
