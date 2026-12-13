import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { stat } from 'node:fs/promises';
import { defineTool } from '@earendil-works/pi-coding-agent';
import { Type } from 'typebox';

import { resolveWorkspacePath } from '@/app/files/server/paths';
import type { ReaderController } from '@/app/reader/server/reader';
import { ApiError } from '@/shared/http/api-error';

export function openDocumentTool(root: string, workspaceId: string, conversationId: string, reader: ReaderController) {
  return defineTool({
    name: 'open_document',
    label: t('tools.openDocument'),
    description: '切换用户当前的阅读位置。仅在用户本轮明确要求在阅读区打开文件、切换预览模式或跳页时调用。普通问答和交付文件使用后台读取与工作区链接。path 是已存在的工作区文件相对路径。Markdown、HTML、CSV 和 TSV 可选择源码或预览，PDF 可指定页码。pane 默认为 active；用户要求并排打开时使用 beside。HTML 脚本需要用户在阅读器中确认运行，操作见 document-workbench 技能。',
    parameters: Type.Object({
      path: Type.String(),
      mode: Type.Optional(Type.Union([Type.Literal('source'), Type.Literal('preview')])),
      page: Type.Optional(Type.Integer({ minimum: 1 })),
      pane: Type.Optional(Type.Union([Type.Literal('active'), Type.Literal('beside')])),
    }),
    async execute(callId, args, signal) {
      signal?.throwIfAborted();
      const relative = args.path.replaceAll('\\', '/');
      const file = await resolveWorkspacePath(root, workspaceId, relative);
      if (!(await stat(file)).isFile()) throw new ApiError(400, 'invalid_file', t('errors.fileRequired'));
      const result = { ...args, path: relative };
      reader.open(workspaceId, { ...result, id: callId, conversationId });
      return { content: [{ type: 'text', text: t('tools.documentRequested', {value0: relative}) }], details: result };
    },
  });
}
