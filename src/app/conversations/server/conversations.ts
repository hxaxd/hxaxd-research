import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { SessionManager, type SessionInfo } from '@earendil-works/pi-coding-agent';

import { getWorkspace } from '@/app/workspaces/workspaces';
import { ApiError } from '@/shared/http/api-error';

import type { Conversation } from '../schema';

function sessionDirectory(root: string, workspaceId: string) {
  return path.join(root, workspaceId, '.pi', 'sessions');
}

function conversation(info: SessionInfo, workspaceId: string): Conversation {
  return {
    id: info.id,
    workspaceId,
    name: info.name || t('conversations.untitled'),
    createdAt: info.created.toISOString(),
    updatedAt: info.modified.toISOString(),
  };
}

export async function listConversations(root: string, workspaceId: string) {
  getWorkspace(root, workspaceId);
  const sessions = await SessionManager.listAll(sessionDirectory(root, workspaceId));
  return sessions.map((info) => conversation(info, workspaceId));
}

export function openConversation(root: string, workspaceId: string, id: string) {
  getWorkspace(root, workspaceId);
  const cwd = path.join(root, workspaceId);
  const directory = sessionDirectory(root, workspaceId);
  const file = path.join(directory, `${id}.jsonl`);
  if (!existsSync(file)) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
  return SessionManager.open(file, directory, cwd);
}

function getConversation(root: string, workspaceId: string, id: string): Conversation {
  const manager = openConversation(root, workspaceId, id);
  const timestamp = manager.getHeader()!.timestamp;
  const entries = manager.getEntries();
  return {
    id,
    workspaceId,
    name: manager.getSessionName() || t('conversations.untitled'),
    createdAt: timestamp,
    updatedAt: entries.at(-1)?.timestamp ?? timestamp,
  };
}

export function createConversation(
  root: string,
  workspaceId: string,
  input: { id: string; name: string },
) {
  getWorkspace(root, workspaceId);
  const directory = sessionDirectory(root, workspaceId);
  mkdirSync(directory, { recursive: true });
  const file = path.join(directory, `${input.id}.jsonl`);
  const manager = SessionManager.create(path.join(root, workspaceId), directory, { id: input.id });
  manager.appendSessionInfo(input.name);
  // Pi does not save a conversation with no messages.
  try {
    writeFileSync(
      file,
      [manager.getHeader(), ...manager.getEntries()]
        .map((entry) => JSON.stringify(entry))
        .join('\n') + '\n',
      { flag: 'wx' },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw new ApiError(409, 'conflict', t('errors.conversationExists'));
    throw error;
  }
  return getConversation(root, workspaceId, input.id);
}

export function deleteConversation(root: string, workspaceId: string, id: string) {
  getWorkspace(root, workspaceId);
  try {
    unlinkSync(path.join(sessionDirectory(root, workspaceId), `${id}.jsonl`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    throw error;
  }
  return { id };
}

export function renameConversation(
  root: string,
  workspaceId: string,
  id: string,
  name: string,
  manager = openConversation(root, workspaceId, id),
) {
  manager.appendSessionInfo(name);
  return getConversation(root, workspaceId, id);
}
