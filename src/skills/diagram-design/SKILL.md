---
name: diagram-design
description: 图表与可视化设计。为数据、观点或系统关系选图，比较可视化方案，突出差异、趋势、分布、构成与流向。绘制或审阅数据图、架构图、流程图、时序图等，也可从草图、Mermaid、draw.io、Excalidraw 或 PlantUML 重绘。
---

# 图表与可视化设计

把读图目标说成一个具体问题。同一组优化前后的延迟，想找“谁提速最多”可用哑铃图比较两点间距，想找“谁反而变慢”可用斜率图找反向的线。若要逐项查数，表格可能更清楚。

## 按问题选图

- [数据图选型](charts.md)涵盖比较、趋势、分布、关联、构成和流向。图形未指定时，可把常见画法与能直接突出目标关系的变体放在一起比较，结合数据的粒度和口径取舍。
- [关系与过程图选型](diagrams.md)涵盖结构、依赖、决策、时序、状态、协作与空间。先分清连线表示什么，再考虑布局。

只问选图时，说明推荐图形、读法和关键限制即可。几种方案各有取舍时，可指出换一种画法能看出什么、会丢掉什么。图形不限于索引所列。论文里要用哪些证据、怎样组织整组图，由研究问题和论文设计决定，这里可辅助选择其中一幅图的表达方式。

## 绘制与重绘

结合现有项目、最终载体和编辑需求选择工具、样式与交付格式。选型时可直接借用图形思路，采用上游的网页内嵌矢量图方案时再参考 [Diagram Design](GUIDE.md) 的模板、样式和[导出方法](references/export.md)。

重绘时保留源文件，按需查看 [Mermaid](references/import-mermaid.md)、[draw.io](references/import-drawio.md)、[Excalidraw](references/import-excalidraw.md) 或 [PlantUML](references/import-plantuml.md) 的解析方法。对照原图核对节点、分组、连线方向、标签和图例，有歧义的关系可向用户核实或标为待确认。

审图时试着从图中读回关键数值或关系，与原始材料对照。上游网页模板可用本地的[文件自检](scripts/self_check.py)和[标签遮挡检查](scripts/verify_geometry.py)辅助核查。按最终尺寸看一遍边缘、连线和中文长标签，脚本可能漏掉遮挡。

[上游版本](https://github.com/cathrynlavery/diagram-design/tree/bddddb607f0416815084b7db25255ee646076ca9/skills/diagram-design)中的 `SKILL.md` 章节号对应本地 `GUIDE.md`。生成单文件 HTML 图表时保存在当前工作区，可在阅读区直接预览；需要矢量或位图交付时再按[导出方法](references/export.md)转为 SVG 或 PNG。
