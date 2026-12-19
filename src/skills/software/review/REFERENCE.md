---
name: review
description: 为代码审查中已定位的问题撰写行内评论或逐条反馈。
---

# 逐行审查评论

评论语言、语气、标记和详略沿用目标项目的审查惯例。缺少惯例时，按作者理解和处理这条发现所需的信息选择写法。

## 让作者能定位、判断和处理问题

- **定位。** 行内评论已有代码位置，直接说问题即可。脱离代码单独汇总时，可用 `L<line>` 或 `<file>:L<line>`，配合准确的函数名、变量名或表达式。
- **判断。** 说清什么条件下会出现什么后果。需要区分处理优先级时，可用 `bug` 表示已确认的缺陷，`risk` 表示有具体触发条件的风险，`nit` 表示可选改进。缺少决定结论的事实时，直接问清那一点。
- **处理。** 给出能解决问题的改动方向。需要解释取舍时，说明建议为什么有效。示例里的空值检查、拆分和重试都取决于实际调用链和项目契约。

一行能说清的评论可以只写一行。涉及安全影响、架构分歧或读者不熟悉的背景时，展开必要的依据和推理。省去客套开场、重复称赞和对代码的逐字复述。

## 示例

❌ "I noticed that on line 42 you're not checking if the user object is null before accessing the email property. This could potentially cause a crash if the user is not found in the database. You might want to add a null check here."

✅ `L42: 🔴 bug: user can be null after .find(). Add guard before .email.`

（中文：第 42 行——bug：`.find()` 之后 user 可能为 null。在 `.email` 前加保护。）

❌ "It looks like this function is doing a lot of things and might benefit from being broken up into smaller functions for readability."

✅ `L88-140: 🔵 nit: 50-line fn does 4 things. Extract validate/normalize/persist.`

（中文：第 88-140 行——nit：50 行的函数做了 4 件事。抽出 validate/normalize/persist。）

❌ "Have you considered what happens if the API returns a 429? I think we should probably handle that case."

✅ `L23: 🟡 risk: no retry on 429. Wrap in withBackoff(3).`

（中文：第 23 行——risk：429 没有重试。用 withBackoff(3) 包起来。）

## 边界

本手册只约定逐行评论的写法。审查范围、验证方式和后续修复按当前任务要求执行。
