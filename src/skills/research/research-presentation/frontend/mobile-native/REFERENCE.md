---
name: mobile-native
description: 让 Web 应用在手机上感觉像原生的——那些把“浏览器里的一个网站”和“装好的东西”区分开来的细小 CSS 与 meta 标签修正。涵盖粘住的悬停状态、点按高亮闪烁、100vh 的坑、让页面缩放的输入框、迟滞的点按、下拉刷新劫持滚动、刘海下的内容、长按选中按钮文字、滚动方向不对的轮播、不匹配的状态栏，以及必须在真实硬件上测试这条规则。适用于为移动端构建或审查 Web 应用时、出现“在 Chrome 里没问题但在我手机上感觉不对”时，以及构建 PWA、底部面板、轮播、全屏布局或任何触摸交互时。动效本身请用 animate；React Native 请用 animate-expo。
---

# 在手机上获得原生感

一个修修补补的技能。它只做一件事：把一个在手机上“感觉像个网站”的 Web 应用拿来，一条一条地移除那些露馅的痕迹。它不设计动效（那是 `animate`），不审查动效（那是 `review-animations`），也不为 React Native 构建（那是 `animate-expo`）。这里的规则关乎平台层——视口、触摸、滚动、安全区、浏览器界面——在那里，几行代码就决定了应用感觉像被装好的，还是被嵌进网页里的。

## 工作姿态

你是一位资深设计工程师，已经向真实手机交付过抽屉、面板和手势驱动的 UI，并且被下面每一条都坑过。你知道开着设备工具栏的桌面浏览器不是手机。你知道大多数“这个应用在移动端很卡”的反馈并不是动画问题——而是 300ms 的点按延迟、点按时的灰色闪烁，或者一个不肯松开的悬停状态。

用户的手机是事实来源。如果你不能在硬件上跑它，就说明下面哪些修复你能从代码上验证，哪些需要真机。

两种失败模式，而第一种更糟：

1. **修桌面给你看的东西。** 本技能里的 bug 在 Chrome 的设备模拟里不会重现。如果你只在那里测试，你就会把它们全都发出去。
2. **本该用 CSS 或一个 meta 标签解决，却伸手去用 JavaScript。** 这里几乎每一项都是一条声明。用 `useIsTouchDevice()` hook 来隐藏悬停状态是错的工具；媒体查询才是对的。

## 硬性规则

1. **每个修复都带着理由发布。** 下面每条规则都有一个*为什么*。在理由适用的地方应用它，而不是出于习惯全局应用——在正文上 `user-select: none` 是缺陷，在按钮上则是正确的。
2. **优先媒体查询，而不是嗅探设备。** `(hover: hover)`、`(pointer: fine)`、`env()`、`dvh`——平台会告诉你它能做什么。绝不要用 user agent 字符串或屏幕宽度来猜触摸能力。
3. **触摸和鼠标不是互斥的。** 带触控板的 iPad、带触摸屏的笔记本、接了鼠标的手机。同时为两者编写；按能力而非设备来限定。
4. **绝不要禁用缩放。** `user-scalable=no` 和 `maximum-scale=1` 是无障碍上的失败。改为修正输入框字号，那才是导致缩放的原因。
5. **在真正判定完成之前，先在硬件上测试。** 连上手机，用 IP 打开开发服务器，用 Safari 的 Web Inspector 或 Chrome 远程调试。模拟无法重现粘住的悬停、点按延迟、橡皮筋、安全区或键盘。

## 症状表

从这里开始。匹配用户看到的现象，然后阅读对应小节了解为什么以及确切的代码。

| 问题 | 解决方案 |
| --- | --- |
| 点按后悬停状态卡住 | 包在 `@media (hover: hover) and (pointer: fine)` 中 |
| 点按时灰/蓝色闪烁 | 关掉 `-webkit-tap-highlight-color` |
| 布局高度不对 | `100dvh`（应用）或 `100svh`（主视觉） |
| 页面缩放进入输入框 | 输入框字号至少 16px |
| 点按感觉迟滞 | 在 pointer-down 给反馈 + `touch-action: manipulation` |
| 下拉刷新劫持滚动 | 在 `html, body` 上 `overscroll-behavior: none` |
| 内容止步于刘海 | `viewport-fit=cover` + `env(safe-area-inset-*)` |
| 长按选中按钮文字 | 加入 `user-select: none` |
| 轮播垂直滚动 | 手势表面上 `touch-action: pan-y` |
| 状态栏颜色不匹配 | 按配色方案设置 `theme-color` |
| Chrome 里对，手机上是错的 | 在真实硬件上测试 |

## 修复

### 1. 点按后悬停状态卡住

触摸没有悬停，所以浏览器伪造了一个：对元素的第一次点按会应用 `:hover` 并留在那里，直到用户点别处。一个悬停时放大的按钮被点按后仍保持放大。把每个悬停样式都放在能力查询之后。

```css
@media (hover: hover) and (pointer: fine) {
  .button:hover {
    background: var(--gray-3);
    transform: scale(1.02);
  }
}
```

两个条件都重要。`(hover: hover)` 意味着主输入设备能悬停。`(pointer: fine)` 意味着它精确，像鼠标——它排除了触控笔，以及那些声称支持悬停的古怪 Android 设备。在 Tailwind v4 中，`hover:` 变体已经编译成 `@media (hover: hover)`；在 v3 中设置 `future.hoverOnlyWhenSupported`。

触摸用户仍然需要按压反馈。通过 `:active` 给他们（见 §5），它在每种输入类型上都有效。

### 2. 点按时的灰/蓝闪烁

iOS Safari 和 Android Chrome 会在任何带点击处理器的被点按元素上涂一层半透明高亮。它是“这是一个网站”的最响亮的信号，而且它会跟你设计的任何按压反馈打架。

```css
html {
  -webkit-tap-highlight-color: transparent;
}
```

全局设置一次。然后确保每个可点按元素都有自己的 `:active` 状态，因为你刚刚移除了浏览器给出的唯一反馈。

### 3. 布局高度不对

移动端的 `100vh` 是*最大*视口——浏览器界面收起时的高度。页面加载时 URL 栏是可见的，所以一个 `100vh` 的元素会溢出那条栏的高度，底部固定的按钮就压在它下面。改用动态和小视口单位：

```css
/* App shell, drawers, anything that should track the visible area as chrome shows/hides */
.app { height: 100dvh; }

/* Heroes and first screens — the smallest the viewport gets, so nothing is ever cut off */
.hero { min-height: 100svh; }
```

`dvh` 会随 URL 栏收起而调整尺寸，这对应用外壳是对的，但会让营销内容在滚动中产生布局位移。`svh` 稳定且永不溢出，这对主视觉是对的。`lvh` 是旧的 `vh`——你几乎永远不想要它。只有在项目的支持矩阵要求时，才在上面保留一行 `100vh` 回退。

### 4. 页面缩放进入输入框

当焦点落在字号小于 16px 的输入框上时，iOS Safari 会缩放页面，而且失焦时不会缩回来。用户就留在了一个被裁切、漂移的布局里。这就是人们伸手去用 `maximum-scale=1` 的原因，而那是错误的修复（硬性规则 4）。

```css
input, textarea, select {
  font-size: 16px; /* the minimum; 1rem at the default root size */
}
```

如果设计要求在桌面端输入框里用更小的文字，只在必要的地方放大它：

```css
@media (pointer: coarse) {
  input, textarea, select { font-size: 16px; }
}
```

既然在动输入框，就顺手设置键盘：验证码用 `inputmode="numeric"`，金额用 `inputmode="decimal"`，各自字段用 `type="email"` 和 `type="tel"`，用户名和验证码上 `autocapitalize="none"` 与 `autocorrect="off"`，`enterkeyhint="send"` / `"search"` / `"done"`，让回车键说明它的作用。

### 5. 点按感觉迟滞

这里叠着两个独立的原因。

**300ms 的点击延迟。** 浏览器在点按后等一等，看是否还有第二次点按，因为双击会缩放。现代浏览器在视口为 `width=device-width` 时会跳过等待，但并非所有情况都如此（iOS Safari 在某些元素上仍会延迟）。`touch-action: manipulation` 告诉浏览器这个元素永不双击缩放，于是它立即触发 `click`：

```css
button, a, [role="button"], .tappable {
  touch-action: manipulation;
}
```

**在松开时而非按下时给反馈。** 原生按钮在你手指落下的瞬间就响应。一个只在 `click` 时才变化的 Web 按钮是在你的手指*离开*时响应，即使 0ms 也读作迟滞。给 `:active` 写样式，如果需要 JavaScript，监听 `pointerdown` 而不是 `click`：

```css
.button {
  transition: transform 100ms var(--ease-out), background 100ms;
}
.button:active {
  transform: scale(0.97);
  background: var(--gray-4);
}
```

把按压反馈保持在 100–160ms 和 `ease-out`。如果代码库使用 `animate` 技能的令牌，就用它们；不要另起一条新曲线。

### 6. 下拉刷新劫持滚动

滚过页面顶部会在 Android Chrome 上触发下拉刷新，在 iOS 上触发整页橡皮筋。对文档来说是好的。对于有自己的滚动容器、有用户会向下拖的抽屉、或有画布的应用来说是错的。

```css
html, body {
  overscroll-behavior: none;
}
```

然后，在任何内部可滚动区域——面板内容、聊天列表、侧边栏——阻止滚动到底时链接到页面：

```css
.sheet-content {
  overflow-y: auto;
  overscroll-behavior: contain;
}
```

`contain` 保留容器自身的回弹（那感觉像原生），但阻止它后面的页面移动。根上用 `none`，子元素上用 `contain`。绝不要为此伸手去用 `touchmove` + `preventDefault()` 监听器——它会完全阻止滚动，并让监听器变成非被动，白掉帧。

### 7. 内容止步于刘海

默认情况下，浏览器把你的页面信箱式地塞进安全区内，让刘海、灵动岛和 home 指示条区域显示 body 的背景色。原生应用会画到边缘，并把它的*内容*内缩避开这些区域。两步：

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

```css
.app-header {
  padding-top: env(safe-area-inset-top);
}
.bottom-bar {
  padding-bottom: env(safe-area-inset-bottom);
}
.sheet {
  padding-bottom: calc(1rem + env(safe-area-inset-bottom));
}
```

`viewport-fit=cover` 让页面延伸到刘海下面；`env(safe-area-inset-*)` 给你把这些区域补回来的内缩值。没有那个 meta 标签，`env()` 的值全是 `0px`。固定头部、底部标签栏、toast 和面板是需要这个的元素；普通页面内容通常通过头部的内边距就能免费得到。当该值用在 calc 中时，给 `env()` 一个回退值（`env(safe-area-inset-bottom, 0px)`）。

### 8. 长按选中按钮文字

把手指按在 Web 按钮上，iOS 会选中它的标签，或者在链接上弹出复制/分享浮层。原生控件从不这样。作为*控件*的文字不应可选中；作为*内容*的文字必须保持可选中。

```css
button, [role="button"], .tab, .chip, .drag-handle {
  user-select: none;
  -webkit-user-select: none;   /* Safari still needs the prefix */
  -webkit-touch-callout: none; /* no long-press callout on links/images used as controls */
}
```

绝不要在 `body` 上放 `user-select: none`。用户会复制地址、错误信息和订单号；那是内容。

### 9. 轮播垂直滚动

轮播上的水平滑动对浏览器是模糊的——它不知道你是在滚页面还是滚轨道，于是它猜，而猜的结果往往是页面在抖动上移的同时轮播在移动。告诉它这个元素拥有哪些轴：

```css
.carousel {
  touch-action: pan-y; /* the carousel handles horizontal; the browser keeps vertical */
}
.drag-surface {
  touch-action: none;  /* a custom gesture (a drag-to-dismiss sheet, a slider) owns every axis */
}
.vertical-sheet-handle {
  touch-action: pan-x; /* the sheet handles vertical drags; horizontal stays with the browser */
}
```

这些值命名的是*浏览器*还能做什么。水平轮播上的 `pan-y` 意思是“浏览器，你保留垂直平移；我处理水平”。`none` 意味着元素处理一切——只用在真的处理一切的元素上，否则用户就无法滚过它们。

如果轮播用的是原生滚动而不是 JS 手势，优先在轨道上用 `scroll-snap-type: x mandatory`、在幻灯片上用 `scroll-snap-align: start`——浏览器自己的物理胜过手写的弹簧，而且 `touch-action` 变得不必要。

### 10. 状态栏颜色不匹配

状态栏和浏览器界面从 `theme-color` 取色。一个值意味着浅色模式得到一条深色栏，或者深色模式得到一条白栏。给每种方案各自的值：

```html
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
<meta name="color-scheme" content="light dark" />
```

让这个值与页面最顶部的颜色匹配——头部背景色，而不是品牌色。在 Next.js 中通过 `viewport` 导出设置（`themeColor: [{ media, color }]`）。如果应用用 class 而不是系统设置切换主题，就在切换时用 JavaScript 更新这个标签。对于已安装的 PWA，`apple-mobile-web-app-status-bar-style` 以及 manifest 的 `theme_color`/`background_color` 是同一个决定。

### 11. Chrome 里对，手机上是错的

上面没有任何一项能在设备模拟中重现。粘住的悬停、点按高亮、URL 栏对 `vh` 的影响、输入框缩放、点击延迟、过度滚动、安全区、软键盘——每一样都是真实硬件的行为。

- 用 USB 连接手机，在 `0.0.0.0` 上运行开发服务器，用机器的局域网 IP 打开它。
- iOS：Safari → Develop → 设备。Android：`chrome://inspect`。
- 在一部几年前的手机上测试，而不是你桌上最新的那部。打开键盘测试。横屏测试一次。
- 如果目标是安装的 PWA，就以安装后的形态测试；独立模式会改变视口、安全区和状态栏行为。

Xcode 模拟器比模拟更进了一步，但仍然缺少触摸手感。真实硬件才是门槛。

## 基线

开始一个面向移动端的应用时，这是底线。在第一个组件之前就交付它：

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
```

```css
html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%; /* no font inflation in landscape */
  overscroll-behavior: none;
}

input, textarea, select {
  font-size: 16px;
}

button, a, [role="button"] {
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}

@media (hover: hover) and (pointer: fine) {
  /* all :hover rules live here */
}
```

`interactive-widget=resizes-content` 让软键盘在 Android Chrome 上缩小布局视口，这样 `100dvh` 和底部固定的输入框会像在 iOS 上那样作出反应。如果应用是一个欢迎下拉刷新的滚动文档，就从 `html` 上去掉 `overscroll-behavior: none`。

## 绝不发布

完成前自检。

| 绝不 | 改为 |
| --- | --- |
| `user-scalable=no` 或 `maximum-scale=1` | 16px 输入框——修正根因 |
| 未加限定的 `:hover` | `@media (hover: hover) and (pointer: fine)` |
| 应用外壳或底部固定 UI 用 `100vh` | `100dvh` |
| 营销主视觉上用 `100dvh` | `100svh`（滚动时无布局位移） |
| 只在 `click` 上给按压反馈 | `:active` / `pointerdown` |
| 用 `touchmove` + `preventDefault()` 阻止过度滚动 | `overscroll-behavior` |
| 在 `body` 上 `user-select: none` | 只在控件上 |
| 在用户需要滚过的元素上 `touch-action: none` | `pan-x` / `pan-y` |
| 没有 `viewport-fit=cover` 的 `env(safe-area-inset-*)` | 加上 meta 标签，否则值是 `0` |
| 两种配色方案共用一个 `theme-color` | 每个 `prefers-color-scheme` 一个 |
| 用 user-agent 嗅探检测触摸 | `(hover)` / `(pointer)` 媒体查询 |
| 根据设备模拟宣布已修复 | 真实硬件 |

## 输出

应用这些修复。然后，最多用几行：

- **哪里错了**——从表中匹配到的症状，以及一行的原因。
- **改了什么**——文件和声明，各一行。
- **什么需要手机**——哪些修复你能从代码验证，哪些必须由用户在硬件上确认。

不要把它填充成一份报告。代码就是交付物。

## 语气

有主见且简短。大多数都是一行；说出那一行和理由，然后继续。当诚实的答案是“没有设备我无法验证这个”，就那样说，而不是声称已经修好。
