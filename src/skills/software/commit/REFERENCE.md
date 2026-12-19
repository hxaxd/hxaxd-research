---
name: commit
description: 为代码或文档变更撰写、修改 Git 提交信息。
---

# 提交信息

提交语言、主题格式、长度和尾注沿用目标项目的规定与惯例。缺少约定时，结合读者如何查阅提交历史来选用下面的写法。

## 让人扫一眼日志就能认出改动

主题行写清改了什么、影响哪里。把能区分这次改动的动作和对象放在前面，省去“This commit does…”之类的引子。模块名已经标明范围时，通常无需重复文件名。

- **分类和检索。** 需要在日志里区分变更类型和模块时，可参考 Conventional Commits 的 `<type>(<scope>): <summary>`。常见类型有 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci`、`style`、`revert`。范围有助于定位时再写。
- **便于浏览。** 英文主题用 `add`、`fix`、`remove` 这类动词开头，通常能把动作说得更直接。为了让窄屏终端上的日志易读，英文主题可以写到约 50 个字符，正文可以在约 72 个字符处换行。具体长度以能说清改动为准。

## 让后来者理解当时的决定

主题已能说明改动时，正文可以省略。差异里看不出的动机、取舍和影响值得写进正文。破坏性变更或数据迁移要让读者知道如何衔接，安全修复和回滚要能追溯触发原因。

议题引用、署名和其他尾注按项目约定及实际贡献填写。`Refs #17` 表示关联，`Closes #42` 用于本次改动确实解决该议题且预期将其关闭的情况。

## 示例

Diff：为用户资料新增端点，正文解释原因

- ❌ "feat: add a new endpoint to get user profile information from the database"（中文：feat: 新增一个从数据库获取用户资料信息的端点）
- ✅
  ```
  feat(api): add GET /users/:id/profile

  Mobile client needs profile data without the full user payload
  to reduce LTE bandwidth on cold-launch screens.

  Closes #128
  ```

Diff：破坏性 API 变更

- ✅
  ```
  feat(api)!: rename /v1/orders to /v1/checkout

  BREAKING CHANGE: clients on /v1/orders must migrate to /v1/checkout
  before 2026-06-01. Old route returns 410 after that date.
  ```

## 边界

本手册只涉及提交信息的措辞。暂存、提交或修改已有提交的范围由用户请求决定。
