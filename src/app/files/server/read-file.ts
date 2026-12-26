import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { isUtf8 } from 'node:buffer';
import { readFile, stat } from 'node:fs/promises';

import type { AppConfig } from '@/app/config.mjs';
import { ApiError } from '@/shared/http/api-error';

import { resolveWorkspacePath } from './paths';

export function checkTextContent(text: string, maxBytes: number) {
  if (Buffer.byteLength(text, 'utf8') > maxBytes)
    throw new ApiError(413, 'too_large', t('errors.textSize'));
  if (text.includes('\0')) throw new ApiError(400, 'binary_file', t('errors.binaryFile'));
}

export async function readTextBytes(file: string, size: number, maxBytes: number) {
  if (size > maxBytes) throw new ApiError(413, 'too_large', t('errors.textSize'));
  const bytes = await readFile(file);
  if (bytes.includes(0) || !isUtf8(bytes)) throw new ApiError(400, 'binary_file', t('errors.binaryFile'));
  return bytes;
}

export async function readWorkspaceText(
  config: AppConfig,
  workspaceId: string,
  relative: string,
  full: boolean,
) {
  const file = await resolveWorkspacePath(config.workspaceDir, workspaceId, relative);
  const info = await stat(file);
  if (!info.isFile()) throw new ApiError(400, 'invalid_file', t('errors.textRequired'));
  const bytes = await readTextBytes(file, info.size, config.files.textBytes);
  const truncated = !full && bytes.length > config.files.previewBytes;
  // Streaming decoding leaves an unfinished final UTF-8 sequence buffered.
  const text = truncated
    ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes.subarray(0, config.files.previewBytes), { stream: true })
    : bytes.toString('utf8');
  return {
    path: relative,
    text,
    offset: 0,
    truncated,
    size: bytes.length,
    mtimeMs: info.mtimeMs,
  };
}
