---
name: web-design-guidelines
description: 按 Web Interface Guidelines 审查界面代码：无障碍、焦点、表单、动效、排版、内容处理、图片、性能、导航与状态、触摸交互、安全区、暗色主题、本地化、水合安全。用户要求“审一下我的界面”“查无障碍”“审 UX”“对照最佳实践检查页面”时使用。
metadata:
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web 界面指南

审查文件是否符合 Web Interface Guidelines（Web 界面指南）。规则全文在本目录，不联网获取。

## 工作原理

1. 读取 `references/web-interface-guidelines.md`，其中是完整规则表、反模式清单和输出格式
2. 读取用户指定的文件（或按用户给出的模式匹配；未指定时先问要审哪些文件）
3. 把用户给出的目标代入规则文件里的 `$ARGUMENTS` 位置
4. 对照规则文件中的**全部**规则逐条检查，按它末尾的 Output Format 输出

## 输出

按文件分组，每条一行 `file:line - 问题`，只写问题和位置，不做解释；修复方法不显然时才补一句。前面不要写开场白。
