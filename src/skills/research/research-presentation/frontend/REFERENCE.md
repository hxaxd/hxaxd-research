---
name: frontend
description: 开发或审查网页与移动应用界面，包括页面、组件、样式、前端选库、视觉设计、设计系统、配色、字体、界面动效、手势和手机端交互。也适用于极端数据下的布局问题、无障碍检查、SEO 审计、性能优化，以及 React、Next.js、React Native 和 Expo 开发。
---

# 前端

按用户要的结果确定范围。已有项目优先沿用现成组件、设计变量、依赖和交互习惯。新功能或早期原型可以直接用现有样式，做到层次清楚、内容放得下、目标设备上能操作。

按需查阅手册中的设计判断、技术细节和实例。手册预设的场景、角色分工和操作流程仅供参考。**用户要求和项目约定优先，本入口优先于子手册及其引用的资料。** 先从项目和上下文找答案，只澄清会改变结果的未决问题。

用户只要建议、审查或计划时，默认在对话中交付，保持项目文件不变。用户要求实现或修复时，直接完成范围内的改动并复查。审查时说明发现及其影响，专项检查聚焦相关条目，全面审查再按类别覆盖。方案数量、选择器、数据开关、计划文件和报告格式按交付需要决定。跨应用委派和子智能体调用须经用户明确要求。

手册中的强约束，有些表达了作者长期形成的审美取舍，有些针对作者使用智能体时反复遇到的问题。先理解作者想保留怎样的体验、想避免什么失误，再结合项目惯例和实际效果权衡。若另一种做法同样能避开这些问题，又更符合当前的设计意图，就采用它。

## 视觉设计与检索

需要定视觉方向、从零设计界面、比较方案，或项目缺少本次要用的配色、字体、版式等依据时，**主动检索[设计资料库](design-references/REFERENCE.md)**。已有规范能解决当前问题时直接沿用。需要建立鲜明的视觉风格时，参考[视觉设计](frontend-design/REFERENCE.md)，从产品的真实内容和受众出发。

- 从产品用途出发，搜 `design-references/data/products.csv`，按命中的产品名联查设计建议、配色和风格。
- 已有具体问题，直接查资料库里对应的表。想参考某个产品或设计系统，按名称、类别或视觉特征搜 [设计系统索引](design-references/systems/index.json)，再读选中的规范。
- 比较方案时，参考[原型探索](prototype/REFERENCE.md)。在相同内容和使用场景下比较布局、信息层级或操作方式。需要全尺寸切换预览时可用[选择器](prototype/PICKER.md)。

## 产品界面

文案只承载真实内容和操作所需的信息。省去介绍页面本身或解释功能布局的段落。控件写它做什么，状态和错误写发生了什么、怎么恢复。让分组、层级和操作名称说明下一步。影响决定的条件和后果放在相关控件旁，偶尔才需要的帮助可就地展开。

设计意图、取舍、阶段和占位说明留在对话里，不写进产品文案、组件名或注释。临时说明页、对比页和报告类 HTML 按读者需要组织内容。

## 工程与检查

| 当前问题 | 参考 |
|---|---|
| 选择组件、图表、拖拽、虚拟化、状态或样式等依赖 | [选库](pick-ui-library/REFERENCE.md)，使用 Sonner 时看[通知组件](ask-sonner/REFERENCE.md) |
| React 组件组合、状态与接口 | [组合模式](composition-patterns/REFERENCE.md) |
| React 或 Next.js 请求、渲染、打包和性能 | [工程与性能规则](react-best-practices/REFERENCE.md) |
| React Native 或 Expo 开发 | [原生应用](react-native-skills/REFERENCE.md) |
| 网页在手机上的触控、键盘、视口和安全区 | [移动网页](mobile-native/REFERENCE.md) |
| 长文本、缺字段、空列表或极端数据下的布局 | 按[边界数据目录](break-ui/CATALOG.md)选取输入，在真实容器和目标尺寸下对照[失败特征与修复方法](break-ui/REFERENCE.md#失败特征) |
| 可访问性、焦点、表单、本地化或综合审查 | [界面规则与常见问题](web-design-guidelines/references/web-interface-guidelines.md)，完整审查可参考[网页界面指南](web-design-guidelines/REFERENCE.md) |
| 搜索引擎抓取、收录、渲染、站点地图和结构化数据 | [搜索引擎优化](seo/REFERENCE.md) |

## 界面动效

从用户触发到下一次操作，观察动效传达了什么，连续触发时能否自然中断、反向或接续。

| 当前问题 | 参考 |
|---|---|
| 描述或辨认动效 | [术语](animation-vocabulary/REFERENCE.md) |
| 网页动画、时长、缓动和组件实现 | [网页动效](animate/REFERENCE.md) · [组件配方](animate/RECIPES.md) |
| React Native 或 Expo 动效、手势和掉帧 | [原生动效](animate-expo/REFERENCE.md) · [原生配方](animate-expo/RECIPES.md) |
| 拖拽、弹簧、动量交接、面板和材质层次 | [苹果交互设计](apple-design/REFERENCE.md) |
| React 页面过渡和共享元素 | [视图过渡](react-view-transitions/REFERENCE.md) |
| 网页掉帧、主线程和合成开销 | [动效性能](animation-performance/REFERENCE.md) |
| 判断哪里值得动、哪里影响操作 | [寻找动效机会](find-animation-opportunities/REFERENCE.md#去哪里找) · [精简动效](remove-animations/REFERENCE.md#削减) · [移除风险](remove-animations/REFERENCE.md#移除风险) |
| 评审具体交互或代码改动 | 从[评审标准](review-animations/STANDARDS.md)查参数、原理和实现对照，按[单项评审](review-animations/REFERENCE.md)判断影响 |
| 普查项目或功能中的动效 | 从[审计手册](improve-animations/AUDIT.md)的八类问题定位共性原因，按影响和改动成本排序 |
| 需要交付动效改进计划 | [普查与规划方法](improve-animations/REFERENCE.md) · [方案模板](improve-animations/PLAN-TEMPLATE.md) |
