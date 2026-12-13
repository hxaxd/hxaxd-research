export const skillCommandPrefix = '/skill:';

export type SkillCommand = {
  name: string;
  description: string;
};

export const skillSearchTerms = new Map([
  ['research', [
    '科研 查新 选题 方法迁移 论文写作 优秀论文 最佳论文 配图 科研绘图 博导 科研工具',
    '论文评审 审稿 轻量评审 快速审稿 论文核查 代码核查 基金评审 预分析计划 审稿回复',
  ].join(' ')],
  ['browser-use', '浏览器 网页自动化'],
  ['document-workbench', '办公 文档 表格 幻灯片 演示文稿 答辩 pptx docx xlsx'],
].map(([name, terms]) => [skillCommandPrefix + name, terms]));
