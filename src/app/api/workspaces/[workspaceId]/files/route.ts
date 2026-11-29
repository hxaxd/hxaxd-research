import { text as t } from '@/app/i18n/server.mjs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { handleApiRequest, parseInput, parseJsonInput, validatedIds } from '@/app/api/handle-request';
import {
  createMaterialSchema,
  fileListQuerySchema,
  folderMarkerFile,
  folderMarkerRequestSchema,
  type FolderMarker,
} from '@/app/files/schema';
import { findMainPdf } from '@/app/files/server/main-pdf';
import { resolveMaterialPath } from '@/app/files/server/paths';
import { checkTextContent } from '@/app/files/server/read-file';
import { getWorkspace } from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';
import { ApiError } from '@/shared/http/api-error';

import { listMaterials } from './list-materials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ workspaceId: string }> };

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(app.config.workspaceDir, workspaceId);
    const query = parseInput(fileListQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    return listMaterials(app.config.workspaceDir, workspaceId, query, request.signal);
  });
}

export function PATCH(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(app.config.workspaceDir, workspaceId);
    const input = parseJsonInput(folderMarkerRequestSchema, await request.text());
    const { relative, absolute: directory } = await resolveMaterialPath(app.config.workspaceDir, workspaceId, input.path, { mutable: true });
    if (!(await stat(directory)).isDirectory()) throw new ApiError(400, 'invalid_input', t('errors.folderRequired'));
    const { absolute: target } = await resolveMaterialPath(app.config.workspaceDir, workspaceId, `${relative}/${folderMarkerFile}`, { mutable: true, allowMissing: true });
    if (!input.type) {
      await rm(target, { force: true });
      return Response.json({ path: relative });
    }
    const main = await findMainPdf(directory, request.signal);
    if (!main) throw new ApiError(400, 'invalid_input', t('errors.paperPdfMissing'));
    let existing: unknown;
    try {
      existing = JSON.parse(await readFile(target, 'utf8'));
    } catch (error) {
      if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const document = {
      title: path.parse(main).name,
      ...(existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}),
      type: input.type,
      main,
    };
    await writeFile(target, `${JSON.stringify(document, null, 2)}\n`);
    const marker: FolderMarker = { type: input.type, main: `${relative}/${main}`,
      ...(typeof document.title === 'string' && { title: document.title }) };
    return Response.json({ path: relative, marker });
  });
}

export function POST(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    const { workspaceId } = await validatedIds(context);
    getWorkspace(app.config.workspaceDir, workspaceId);
    const input = parseJsonInput(createMaterialSchema, await request.text());
    const { relative: safe, absolute: target } = await resolveMaterialPath(app.config.workspaceDir, workspaceId, input.path, { allowMissing: true, mutable: true });
    try {
      if (input.kind === 'directory') await mkdir(target);
      else {
        checkTextContent(input.content, app.config.files.textBytes);
        await writeFile(target, input.content, { encoding: 'utf8', flag: 'wx' });
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EEXIST') throw new ApiError(409, 'conflict', t('errors.pathExists'));
      if (code === 'ENOENT') throw new ApiError(404, 'directory_missing', t('errors.parentMissing'));
      throw error;
    }
    return Response.json({ path: safe, ...(input.kind === 'file' && { kind: 'file', mtimeMs: (await stat(target)).mtimeMs }) }, { status: 201 });
  });
}
