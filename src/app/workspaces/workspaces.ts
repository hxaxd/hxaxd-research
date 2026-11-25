import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { ApiError, isApiError } from '@/shared/http/api-error';

import { createWorkspaceSchema, type Workspace } from './schema';

type WorkspaceIdentity = Pick<Workspace, 'id' | 'name'>;

function workspaceDetails(file: string, identity: WorkspaceIdentity): Workspace {
  const { birthtime, mtime } = statSync(file);
  return { ...identity, createdAt: birthtime.toISOString(), updatedAt: mtime.toISOString() };
}

function parseIdentity(text: string, id: string): WorkspaceIdentity {
  try {
    const identity = createWorkspaceSchema.parse(JSON.parse(text));
    if (identity.id !== id) throw new Error(t('errors.workspaceId'));
    return identity;
  } catch (error) {
    throw new ApiError(
      422,
      'workspace_config_invalid',
      t('errors.workspaceConfig', {value0: id, value1: (error as Error).message}),
    );
  }
}

export function getWorkspace(root: string, id: string): Workspace {
  const file = path.join(root, id, 'workspace.json');
  try {
    return workspaceDetails(file, parseIdentity(readFileSync(file, 'utf8'), id));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new ApiError(404, 'not_found', t('errors.workspaceConfigMissing'));
    throw error;
  }
}

function saveWorkspace(root: string, identity: WorkspaceIdentity) {
  const file = path.join(root, identity.id, 'workspace.json');
  writeFileSync(file, `${JSON.stringify(identity, null, 2)}\n`);
  return workspaceDetails(file, identity);
}

export function getWorkspaceContext(root: string, id: string) {
  const workspace = getWorkspace(root, id);
  return {
    workspace: { id: workspace.id, name: workspace.name, root: '.' },
    paths: {
      metadata: 'workspace.json',
      description:
        '材料直接以文件系统为准，工作区可包含任意文件与子目录。原生工具接受绝对路径或相对默认工作目录的路径，实际权限由运行账号决定。',
    },
  };
}

export function listWorkspaces(root: string, issues: string[] = []) {
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(entry => {
      try {
        return [getWorkspace(root, entry.name)];
      } catch (error) {
        if (!isApiError(error)) throw error;
        if (error.code === 'not_found') return [];
        if (error.code !== 'workspace_config_invalid') throw error;
        issues.push(error.message);
        return [];
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createWorkspace(root: string, input: WorkspaceIdentity) {
  try {
    mkdirSync(path.join(root, input.id));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw new ApiError(409, 'conflict', t('errors.workspaceExists'));
    throw error;
  }
  return saveWorkspace(root, input);
}

export function renameWorkspace(root: string, id: string, name: string) {
  getWorkspace(root, id);
  return saveWorkspace(root, { id, name });
}
