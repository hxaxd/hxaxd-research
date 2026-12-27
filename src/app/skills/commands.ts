export const skillCommandPrefix = '/skill:';

export type SkillCommand = {
  name: string;
  description: string;
};

export const skillSearchTerms = new Map([
  ['research', [
    '科研 查新 选题 方法迁移 论文写作 优秀论文 范例学习 配图 科研绘图 科研工具',
    '论文预写 机制验证 方法设计 实验设计 正式实验 消融实验 评测基准 OpenReview',
    '科研数据库 数据集 数据分析 统计推断 统计功效 研究直觉 研究背景 读论文 评测设计 K-Dense',
    '论文评审 审稿 轻量评审 轻量初审 快速审稿 论文核查 一致性检查 代码核查 论文与代码核对',
    '审稿回复 回复信 论文修订 复审 文献筛选 纳排标准 系统综述',
    '论文形态审查 形态评审 论文格式检查 投稿前检查 引用数量 参考文献数量 内容评审 review',
  ].join(' ')],
  ['exploration-and-optimization', '探索与优化 小实验 试跑 假设图 调优 迭代优化 选赛 跟榜'],
  ['writing', '讲清楚 没看懂 写作 改写 润色 交流型 HTML 解释复杂内容 写报告 去AI味'],
  ['paper-discovery', '找论文 搜论文 下载论文 论文下载 引文追踪 引文管理 参考文献 题录 bibtex doi arxiv openalex crossref pubmed semantic scholar'],
  ['browser-use', '浏览器 网页自动化'],
  ['document-workbench', '办公 文档 表格 幻灯片 演示文稿 答辩 pptx docx xlsx'],
].map(([name, terms]) => [skillCommandPrefix + name, terms]));
