---
name: writing-guidelines
description: 按 Writing Guidelines 审查英文技术文档与散文：内容类型与标题、语气、禁用词、精简、AI 生成痕迹、标题层级、结构、列表、代码块、占位符、标点排版。用户要求“审我的文档”“检查写作风格”“审散文语气”“对照写作手册检查这页”时使用。
license: MIT
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# 写作指南

审查文件是否符合 Writing Guidelines（写作指南）。规则全文在本目录，不联网获取。

## 工作原理

1. 读取 `references/writing-guidelines.md`，其中是完整规则表、反模式清单和输出格式
2. 读取用户指定的文件（或按用户给出的模式匹配；未指定时先问要审哪些文件）
3. 把用户给出的目标代入规则文件里的 `$ARGUMENTS` 位置
4. 对照规则文件中的**全部**规则逐条检查，按它末尾的 Output Format 输出

## 输出

按文件分组，每条一行 `file:line - 问题`，只写问题和位置，不做解释；修复方法不显然时才补一句。前面不要写开场白。
