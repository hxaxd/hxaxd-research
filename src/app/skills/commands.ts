export const skillCommandPrefix = '/skill:';

export type SkillCommand = {
  name: string;
  description: string;
};

export const skillSearchTerms = new Map([
  ['research', [
    '科研 查新 选题 方法迁移 论文写作 优秀论文 范例学习 配图 科研绘图 科研工具',
    '小实验 探索 假设树 机制验证 方法设计 实验设计 复现排障 科研演示 交互演示 学术海报 Demo OpenReview',
    '科研数据库 数据集 数据分析 统计推断 建模 机器学习 科学计算 仿真 可视化 K-Dense',
    '论文评审 审稿 轻量评审 轻量初审 快速审稿 论文核查 一致性检查 代码核查 论文与代码核对 代码复现',
    '审稿回复 回复信 论文修订 复审 文献筛选 纳排标准 系统综述',
    '论文形态审查 形态评审 论文格式检查 投稿前检查 引用数量 参考文献数量 内容评审 review',
  ].join(' ')],
  ['paper-discovery', '找论文 搜论文 下载论文 论文下载 引文追踪 引文管理 参考文献 题录 bibtex doi arxiv openalex crossref pubmed semantic scholar'],
  ['browser-use', '浏览器 网页自动化'],
  ['document-workbench', '办公 文档 表格 幻灯片 演示文稿 答辩 pptx docx xlsx'],
].map(([name, terms]) => [skillCommandPrefix + name, terms]));
