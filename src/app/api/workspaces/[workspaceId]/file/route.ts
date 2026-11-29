import { readFile, rename, rm, mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { text as t } from '@/app/i18n/server.mjs';
import { handleApiRequest, parseInput, parseJsonInput, validatedIds } from '@/app/api/handle-request';
import { materialPathSchema, moveMaterialSchema, saveTextSchema } from '@/app/files/schema';
import { resolveMaterialPath } from '@/app/files/server/paths';
import { checkTextContent, decodeTextFile } from '@/app/files/server/read-file';
import { ApiError } from '@/shared/http/api-error';
import { serveWorkspaceFile } from '../serve-file';
import { getWorkspace } from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ workspaceId: string }> };

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(app.config.workspaceDir, workspaceId);
    return serveWorkspaceFile(request, app.config, workspaceId);
  });
}

export function PUT(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { config } = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(config.workspaceDir, workspaceId);
    const { path: value, text, expectedMtimeMs, force } = parseJsonInput(saveTextSchema, await request.text());
    const { relative, absolute, canonical } = await resolveMaterialPath(config.workspaceDir, workspaceId, value, { mutable: true });
    const info = await stat(absolute);
    if (!info.isFile()) throw new ApiError(400, 'invalid_file', t('errors.textRequired'));
    checkTextContent(text, config.files.textBytes);
    if (!force && expectedMtimeMs !== undefined && Math.abs(info.mtimeMs - expectedMtimeMs) > 1)
      throw new ApiError(409, 'file_changed', t('errors.fileChanged'));
    const nonText = /\.(?:pdf|png|jpe?g|gif|webp|svg|bmp|avif|ico|tiff?)$/i;
    if (nonText.test(relative) || nonText.test(canonical))
      throw new ApiError(400, 'binary_file', t('errors.binaryFile'));
    if (info.size > Math.min(config.files.previewBytes, config.files.textBytes))
      throw new ApiError(413, 'too_large', t('errors.textSize'));
    decodeTextFile(await readFile(absolute));
    await writeFile(absolute, text, 'utf8');
    const next = await stat(absolute);
    return { path: relative, size: next.size, mtimeMs: next.mtimeMs };
  });
}

export function PATCH(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { config } = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(config.workspaceDir, workspaceId);
    const input = parseJsonInput(moveMaterialSchema, await request.text());
    const from = await resolveMaterialPath(config.workspaceDir, workspaceId, input.path, { mutable: true });
    const dest = await resolveMaterialPath(config.workspaceDir, workspaceId, input.to, { allowMissing: true, mutable: true });
    const result = { path: from.relative, to: dest.relative };
    if (from.relative === dest.relative) return result;
    if (dest.relative.toLowerCase().startsWith(`${from.relative.toLowerCase()}/`) ||
      dest.canonical.toLowerCase().startsWith(`${from.canonical.toLowerCase()}${path.sep}`))
      throw new ApiError(400, 'invalid_path', t('errors.moveIntoSelf'));
    try {
      await stat(dest.absolute);
      if (from.relative.toLowerCase() !== dest.relative.toLowerCase() || from.canonical !== dest.canonical)
        throw new ApiError(409, 'conflict', t('errors.pathExists'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    await mkdir(path.dirname(dest.absolute), { recursive: true });
    await rename(from.absolute, dest.absolute);
    return result;
  });
}

export function DELETE(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { config } = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(config.workspaceDir, workspaceId);
    const input = parseInput(materialPathSchema, { path: new URL(request.url).searchParams.get('path') });
    const { relative, absolute } = await resolveMaterialPath(config.workspaceDir, workspaceId, input.path, { mutable: true });
    await rm(absolute, { recursive: true });
    return { path: relative };
  });
}
