import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';

import { folderMarkerFile, folderMarkerSchema, maxSearchResults, type fileListQuerySchema, type FileEntry, type FolderMarker } from '@/app/files/schema';
import { resolveMaterialPath, resolveWorkspacePath, validateRelativePath } from '@/app/files/server/paths';

async function readFolderMarker(absolute: string, relative: string): Promise<FolderMarker | undefined> {
  let text: string;
  try {
    text = await readFile(path.join(absolute, folderMarkerFile), 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'EISDIR') return undefined;
    throw error;
  }
  try {
    const marker = folderMarkerSchema.parse(JSON.parse(text));
    if (!marker.main) return marker;
    const main = validateRelativePath(marker.main, false);
    return { ...marker, main: `${relative}/${main}` };
  } catch {
    return undefined;
  }
}

export async function listMaterials(workspaceDir: string, workspaceId: string, input: z.infer<typeof fileListQuerySchema>, signal: AbortSignal) {
  const { relative, absolute: directory } = await resolveMaterialPath(workspaceDir, workspaceId, input.path, { allowEmpty: true });
  const query = input.q.toLowerCase();
  const papersOnly = input.view === 'papers';
  const recursive = papersOnly || !!query;
  const result: FileEntry[] = [];
  async function collect(directory: string, relative: string) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (query && result.length >= maxSearchResults) return;
      if (entry.name === '.pi' || (!relative && entry.name === 'workspace.json') || (recursive && entry.isSymbolicLink())) continue;
      const filePath = relative ? `${relative}/${entry.name}` : entry.name;
      try {
        validateRelativePath(entry.name, false);
        signal.throwIfAborted();
        const resolved = entry.isSymbolicLink()
          ? await resolveWorkspacePath(workspaceDir, workspaceId, filePath)
          : path.join(directory, entry.name);
        const kind = entry.isSymbolicLink() ? await stat(resolved) : entry;
        const folder = kind.isDirectory();
        if (!folder && !kind.isFile()) continue;
        const marker = folder ? await readFolderMarker(resolved, filePath) : undefined;
        const isPaper = marker?.type === 'paper';
        const included = papersOnly ? isPaper : !query || !folder || marker !== undefined;
        const match = !query || entry.name.toLowerCase().includes(query) || marker?.title?.toLowerCase().includes(query);
        if (included && match) {
          const info = await stat(resolved);
          result.push({ path: filePath, name: entry.name, kind: folder ? 'directory' : 'file',
            size: info.size, modifiedAt: info.mtime.toISOString(), ...(marker && { marker }) });
        }
        if (recursive && folder && !(papersOnly && isPaper)) await collect(resolved, filePath);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === 'invalid_path' || code === 'file_missing' || code === 'ENOENT') continue;
        throw error;
      }
    }
  }
  await collect(directory, relative);
  return result.sort((a, b) =>
    a.kind === b.kind
      ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
      : a.kind === 'directory' ? -1 : 1,
  );
}
