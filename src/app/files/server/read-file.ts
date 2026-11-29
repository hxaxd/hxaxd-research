import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { readFile, stat } from 'node:fs/promises';

import type { AppConfig } from '@/app/config.mjs';
import { ApiError } from '@/shared/http/api-error';

import { resolveWorkspacePath } from './paths';

export function checkTextContent(text: string, maxBytes: number) {
  if (Buffer.byteLength(text, 'utf8') > maxBytes)
    throw new ApiError(413, 'too_large', t('errors.textSize'));
  if (text.includes('\0')) throw new ApiError(400, 'binary_file', t('errors.binaryFile'));
}

export function decodeTextFile(bytes: Buffer) {
  if (!bytes.includes(0)) {
    const decoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
    try {
      return decoder.decode(bytes);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ERR_ENCODING_INVALID_ENCODED_DATA') throw error;
    }
  }
  throw new ApiError(400, 'binary_file', t('errors.binaryFile'));
}

export async function readWorkspaceText(
  config: AppConfig,
  workspaceId: string,
  relative: string,
) {
  const file = await resolveWorkspacePath(config.workspaceDir, workspaceId, relative);
  const info = await stat(file);
  if (!info.isFile()) throw new ApiError(400, 'invalid_file', t('errors.textRequired'));
  if (info.size > config.files.textBytes)
    throw new ApiError(413, 'too_large', t('errors.textSize'));
  const bytes = await readFile(file);
  const decoded = decodeTextFile(bytes);
  const truncated = bytes.length > config.files.previewBytes;
  // Streaming decoding leaves an unfinished final UTF-8 sequence buffered.
  const text = truncated
    ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes.subarray(0, config.files.previewBytes), { stream: true })
    : decoded;
  return {
    path: relative,
    text,
    offset: 0,
    truncated,
    size: bytes.length,
    mtimeMs: info.mtimeMs,
  };
}
