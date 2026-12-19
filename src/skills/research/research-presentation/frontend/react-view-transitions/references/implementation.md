# 实现工作流

在为应用添加 View Transitions 时，请按顺序执行以下步骤。每一步都建立在前一步的基础上。

API 行为请参考官方的 [React `<ViewTransition>` 文档](https://react.dev/reference/react/ViewTransition)和 [Next.js 指南](https://nextjs.org/docs/app/guides/view-transitions)。本文件聚焦于审查顺序、集成决策和验证。

## 第 1 步：审查应用

在编写任何代码之前，先彻底扫描代码库。搜索：

- **每一个 `<Link>` 和 `router.push`** — 这些是你的导航触发器。打开每一个包含它们的文件。
- **每一个 `<Suspense>` 边界** — 每一个都可能是显现动画的候选者。检查它的 fallback 渲染出什么。
- **每一个页面/路由组件** — 全部列出来。每个页面都需要一个 VT 放置决策。
- **常驻元素** — 在导航之间始终留在屏幕上的头部、导航栏、侧边栏、粘性控件。这些需要 `viewTransitionName` 隔离。
- **共享的视觉元素** — 同时出现在源视图和目标视图上的图片、卡片或头像（例如列表中的缩略图和详情页中的同一张图片）。
- **骨架屏与内容的控件配对** — 如果 Suspense fallback 渲染了一个在真实内容中也存在的控件（搜索输入框、标签栏），两者都需要匹配的 `viewTransitionName`。

然后对每一次导航分类，并产出一张导航地图：

```
| Route           | Navigates to         | Direction    | VT pattern            |
|-----------------|----------------------|--------------|-----------------------|
| /               | /detail/[id]         | forward      | directional slide     |
| /detail/[id]    | /                    | back         | directional slide     |
| /detail/[id]    | /detail/[other]      | sequential   | directional slide (ordered prev/next) or key+share crossfade |
| /tab/[a]        | /tab/[b]             | lateral      | key+share crossfade   |
| (Suspense)      | (content loads)      | —            | slide-up reveal       |
```

对于每个共享元素（`name` 属性），记录下每一次能形成配对和不能形成配对的导航——这决定了你是否需要在 `share` 之外再用 `enter`/`exit` 作为回退。

## 第 2 步：添加 CSS 配方

根据审查结果和本技能的指导选择动画模式，然后只从 [css-recipes.md](css-recipes.md) 复制适用的部分。务必包含减少动态效果的规则。只有当审查发现了相应界面时才添加实时根、常驻元素、背景或浮动元素的规则。

在结构可用之后再调整时间。让普通交叉淡化只作用于不透明度；仅在有意为此的情况下把模糊效果限定在特定的共享形变上。

## 第 3 步：隔离常驻元素

对于第 1 步中识别出的每一个常驻元素，添加 `viewTransitionName` 样式，把它从页面内容的过渡快照中拉出来：

```jsx
<header style={{ viewTransitionName: "site-header" }}>...</header>
```

然后添加[常驻元素隔离](css-recipes.md#常驻元素隔离) CSS（防止该元素在页面过渡期间参与动画）。如果该元素使用了 `backdrop-blur` 或 `backdrop-filter`，请改用[背景模糊变通方案](css-recipes.md#背景模糊变通方案)。

如果 Suspense fallback 镜像了某个常驻控件（例如骨架屏搜索输入框），请给真实控件和骨架屏相同的 `viewTransitionName`，让它们就地形变。

## 第 4 步：添加方向性页面过渡

对于第 1 步中识别出的层级式导航，在 `startTransition` 内使用 `addTransitionType` 标记导航方向：

```jsx
startTransition(() => {
  addTransitionType('nav-forward');
  router.push('/detail/1');
});
```

然后用按类型键控的 `<ViewTransition>` 包裹每一个**页面组件**（而不是布局）：

```jsx
<ViewTransition
  enter={{
    "nav-forward": "nav-forward",
    "nav-back": "nav-back",
    default: "none",
  }}
  exit={{
    "nav-forward": "nav-forward",
    "nav-back": "nav-back",
    default: "none",
  }}
  default="none"
>
  <div>...page content...</div>
</ViewTransition>
```

来自[方向性导航](css-recipes.md#方向性导航)的 `nav-forward` 和 `nav-back` CSS 类会产生水平滑动。对于不需要方向性动效的更简单应用，用 `<ViewTransition default="none">` 裸包裹并配合 `enter="fade-in"` / `exit="fade-out"` 也可以。

把这部分抽取成可复用组件，这样每个页面就不必重复冗长的类型映射：

```jsx
export function DirectionalTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }}
      exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
```

如果以后添加新的过渡类型，这里也会成为唯一需要调整的地方。

**规则：**
- 始终把 `enter` 与 `exit` 配对使用——没有退出动画，旧页面会瞬间消失，而新页面才淡入。
- 始终在类型映射对象中加入 `default: "none"`，并在组件上设置 `default="none"`——否则它会在每次过渡时触发。
- 把方向性 `<ViewTransition>` 放在各个页面组件中，而不是布局中。布局会跨导航持续存在，永远不会触发 enter/exit。
- 方向性滑动只用于层级式导航或有序序列（上一个/下一个）。横向/同级导航（标签页之间）应使用裸 `<ViewTransition>`（交叉淡化）或 `default="none"`。

## 第 5 步：添加 Suspense 显现

对于第 1 步中识别出的每一个 `<Suspense>` 边界，用各自独立的 `<ViewTransition>` 分别包裹 fallback 和内容：

```jsx
<Suspense
  fallback={
    <ViewTransition exit="slide-down">
      <Skeleton />
    </ViewTransition>
  }
>
  <ViewTransition enter="slide-up" default="none">
    <AsyncContent />
  </ViewTransition>
</Suspense>
```

此示例使用 `slide-down` / `slide-up` 实现方向性的垂直动效。若想要更简单的显现效果，在 `<Suspense>` 外包一层裸 `<ViewTransition>` 即可零配置获得交叉淡化。请根据主技能中描述的空间含义来选择。

**规则：**
- 在内容的 `<ViewTransition>` 上始终使用 `default="none"`，以防在重新验证或无关过渡时重复播放动画。
- 在 Suspense 的 `<ViewTransition>` 上使用简单的字符串属性（而非类型映射）——Suspense 的解析会作为独立过渡触发，不带类型，因此按类型键控的属性不会匹配。
- fallback/内容的 `share` 配对会在快照之间形变。仅在想获得这种插值、且它不会扭曲布局或几何形状时才使用。
- 如果同一个元素同时出现在 fallback **和**内容中（标题、表头），它在显现时会闪烁——一次不透明度跌落。把它渲染在 `<Suspense>` 边界**之外**（或将其固定），这样它就不会同时存在于两处。见 [Suspense 显现闪烁](patterns.md#suspense-显现闪烁)。

## 第 6 步：添加共享元素过渡

对于第 1 步中识别出的每一个共享视觉元素，在源视图和目标视图上都添加匹配的具名 `<ViewTransition>` 包裹：

```jsx
// On the source view (e.g., list/grid page)
<ViewTransition name={`photo-${photo.id}`} share="morph" default="none">
  <Image src={photo.src} ... />
</ViewTransition>

// On the target view (e.g., detail page) — same name
<ViewTransition name={`photo-${photo.id}`} share="morph">
  <Image src={photo.src} ... />
</ViewTransition>
```

`share="morph"` 类使用[共享元素形变](css-recipes.md#共享元素形变)配方（受控时长 + 动态模糊）。若想要更简单的交叉淡化，请使用 `share="auto"`（浏览器默认）。

当列表项中包含共享元素时，用两层嵌套的 `<ViewTransition>` 组合这两种模式——外层带 key 的 VT 负责列表标识，内层具名 VT 负责跨路由配对。见[组合共享元素与列表标识](../REFERENCE.md#将共享元素与列表身份组合)。

**规则：**
- 名称必须全局唯一——使用 `photo-${id}` 这样的前缀。
- 在列表侧的共享元素上添加 `default="none"`，以防在筛选/搜索更新时逐项交叉淡化。
- 目标元素必须在**导航时刻已存在于 DOM 中**，配对才能形成。如果它位于 Suspense fallback 之后（尚未渲染），就不会形成配对，也就不会形变。只有当目标在快照时已存在时才有效——把它渲染在数据边界之上，或者让它的数据被**缓存/预取**，以便及时解析。

## 第 7 步：验证每一条导航路径

逐行走查第 1 步导航地图中的每一行，并确认：

- 该 VT 在这次导航中挂载/卸载了吗，还是保持挂载（同一路由）？
- 对于具名 VT：是否形成了共享配对？若没有，`enter`/`exit` 是否提供了回退？
- `default="none"` 是否阻止了某个你确实想要的动画？
- 常驻元素是否保持静止（没有随页面内容滑动）？
- Suspense 显现是否与方向性导航独立地播放动画？

如果某条路径没有产生动画或产生了相互竞争的动画，请使用以症状为线索的[排查指南](troubleshooting.md)。

关于 Next.js 特有的实现步骤（`<Link>` 上的 `transitionTypes`、预取行为，以及同路由动态段），见 [nextjs.md](nextjs.md)。
