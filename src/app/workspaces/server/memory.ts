import 'server-only';

import { closeSync, fstatSync, openSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { WorkspaceMemory } from '../memory';

function memoryPath(root: string, workspaceId: string) {
  return path.join(root, workspaceId, '.pi', 'memory.md');
}

export function readWorkspaceMemory(root: string, workspaceId: string): WorkspaceMemory {
  let file: number;
  try {
    file = openSync(memoryPath(root, workspaceId), 'r');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { memory: '', updatedAt: null };
    throw error;
  }
  try {
    return { memory: readFileSync(file, 'utf8'), updatedAt: fstatSync(file).mtime.toISOString() };
  } finally {
    closeSync(file);
  }
}

export function clearWorkspaceMemory(root: string, workspaceId: string): WorkspaceMemory {
  rmSync(memoryPath(root, workspaceId), { force: true });
  return { memory: '', updatedAt: null };
}
