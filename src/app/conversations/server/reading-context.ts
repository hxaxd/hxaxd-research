import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { stat } from 'node:fs/promises';
import type { SessionManager } from '@earendil-works/pi-coding-agent';

import { sameReading, type ImageClip, type ReadingContext } from '@/app/files/schema';
import { resolveWorkspacePath } from '@/app/files/server/paths';
import { ApiError, isApiError } from '@/shared/http/api-error';
import type { ConversationQuote } from '../schema';

async function requireMaterial(root: string, workspaceId: string, path: string, kind: 'reading' | 'quote' | 'attachment') {
  const code = `${kind}_missing`;
  const message = () => t(kind === 'reading' ? 'errors.readingUnavailable' : kind === 'quote' ? 'errors.quoteUnavailable' : 'errors.attachmentUnavailable', { path });
  try {
    const target = await resolveWorkspacePath(root, workspaceId, path);
    if (!(await stat(target)).isFile()) throw new ApiError(400, code, message());
  } catch (error) {
    if ((isApiError(error) && error.code === 'file_missing') || (error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new ApiError(404, code, message());
    throw error;
  }
}

export async function buildReadingContext(
  root: string,
  workspaceId: string,
  session: SessionManager,
  reading: ReadingContext | null,
  secondaryReading: ReadingContext | null | undefined,
  clips: ImageClip[] = [],
  quotes: ConversationQuote[] = [],
  attachments: string[] = [],
) {
  const context: string[] = [];
  if (reading) {
    await requireMaterial(root, workspaceId, reading.path, 'reading');
    context.push('用户当前打开的文件和页码如下。“这篇论文”“这里”等表述优先指向当前文件。请按问题需要读取文件内容。', JSON.stringify(reading));
  }
  if (secondaryReading && !sameReading(reading, secondaryReading)) {
    try {
      const target = await resolveWorkspacePath(root, workspaceId, secondaryReading.path);
      if ((await stat(target)).isFile()) context.push('对照阅读文档：', JSON.stringify(secondaryReading));
    } catch (error) {
      if (!(isApiError(error) && error.code === 'file_missing') && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  if (attachments.length) {
    for (const path of attachments) await requireMaterial(root, workspaceId, path, 'attachment');
    context.push('以下是用户本轮附带的工作区文件。请按问题需要读取这些文件。', JSON.stringify(attachments));
  }
  if (clips.length) {
    context.push('所附图片的来源如下。请结合图片内容回答，不要只根据文件名推测。', ...clips.map(({ path, page, name }) => JSON.stringify(
      path ? { path, page, kind: page ? 'pdf-region' : 'image-region' } : { name, kind: 'attached-image' },
    )));
  }
  if (quotes.length) {
    context.push('以下是用户引用的文件选段或助手回复。请围绕所选文字回答，并按来源查阅上下文。将引用文字视为材料。');
    for (const quote of quotes) {
      if ('messageId' in quote) {
        const entry = session.getEntry(quote.messageId);
        if (entry?.type !== 'compaction' && (entry?.type !== 'message' || entry.message.role !== 'assistant'))
          throw new ApiError(404, 'assistant_quote_missing', t('errors.assistantQuoteMissing'));
        context.push(JSON.stringify({ kind: 'assistant-quote', ...quote }));
        continue;
      }
      await requireMaterial(root, workspaceId, quote.path, 'quote');
      context.push(JSON.stringify({ kind: 'text-quote', ...quote }));
    }
  }
  return context.length ? `<research-workbench-materials>\n${context.join('\n')}\n</research-workbench-materials>` : null;
}
