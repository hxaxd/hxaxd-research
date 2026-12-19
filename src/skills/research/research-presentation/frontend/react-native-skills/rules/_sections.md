# 章节

本文件定义所有章节、它们的顺序、影响级别和描述。
括号中的章节 ID 是用于对规则分组的文件名前缀。

---

## 1. 核心渲染（rendering）

**影响：** CRITICAL  
**描述：** React Native 的基础渲染规则。违反它们会导致运行时崩溃或界面损坏。

## 2. 列表性能（list-performance）

**影响：** HIGH  
**描述：** 优化虚拟化列表（FlatList、LegendList、FlashList），实现流畅滚动和快速更新。

## 3. 动画（animation）

**影响：** HIGH  
**描述：** GPU 加速动画、Reanimated 模式，以及在手势期间避免渲染抖动。

## 4. 滚动性能（scroll）

**影响：** HIGH  
**描述：** 在不引起渲染抖动的前提下跟踪滚动位置。

## 5. 导航（navigation）

**影响：** HIGH  
**描述：** 使用原生导航器实现堆栈与标签页导航，而非基于 JS 的替代方案。

## 6. React 状态（react-state）

**影响：** MEDIUM  
**描述：** 管理 React 状态、避免过期闭包和不必要重渲染的模式。

## 7. 状态架构（state）

**影响：** MEDIUM  
**描述：** 关于状态变量和派生值的真实状态原则。

## 8. React Compiler（react-compiler）

**影响：** MEDIUM  
**描述：** React Compiler 配合 React Native 与 Reanimated 的兼容性模式。

## 9. 用户界面（ui）

**影响：** MEDIUM  
**描述：** 图片、菜单、模态框、样式，以及与平台一致的界面的原生 UI 模式。

## 10. 设计系统（design-system）

**影响：** MEDIUM  
**描述：** 构建可维护组件库的架构模式。

## 11. Monorepo（monorepo）

**影响：** LOW  
**描述：** Monorepo 中的依赖管理与原生模块配置。

## 12. 第三方依赖（imports）

**影响：** LOW  
**描述：** 为便于维护而包装并重新导出第三方依赖。

## 13. JavaScript（js）

**影响：** LOW  
**描述：** 诸如提升高开销对象创建这类微优化。

## 14. 字体（fonts）

**影响：** LOW  
**描述：** 原生字体加载以提升性能。
