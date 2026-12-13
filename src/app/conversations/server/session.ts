import 'server-only';

import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs';
import path from 'node:path';

import {
  createAgentSession,
  DefaultResourceLoader,
  type ModelRuntime,
  type SessionManager,
  type Skill,
  SettingsManager,
  type CreateAgentSessionOptions,
} from '@earendil-works/pi-coding-agent';

import type { AppConfig } from '@/app/config.mjs';
import type { ReaderController } from '@/app/reader/server/reader';

import { readPdfPagesTool } from './tools/read-pdf';
import { workspaceContextTool } from './tools/workspace-context';
import { openDocumentTool } from './tools/open-document';
import { askUserTool } from './tools/ask-user';
import { subagentTool } from './tools/subagent';
import { nativeWebSearchExtension, type NativeWebSearchEvent } from './native-web-search';
import type { UserQuestion } from '../schema';

export type ModelSelection = {
  runtime: ModelRuntime;
  model: NonNullable<CreateAgentSessionOptions['model']>;
};

export type WorkspaceAgentsFile = { path: string; content: string };

export function readSessionPrompts(templateDir: string) {
  const read = (file: string) => readFileSync(path.join(templateDir, 'app/conversations/prompts', file), 'utf8').trimEnd();
  return { assistant: read('assistant.md'), subagent: read('subagent.md') };
}

export function readWorkspaceAgentsFile(root: string, workspaceId: string): WorkspaceAgentsFile | null {
  const filePath = path.join(root, workspaceId, 'AGENTS.md');
  let fd: number;
  try {
    fd = openSync(filePath, 'r');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'EISDIR') return null;
    throw error;
  }
  try {
    if (!fstatSync(fd).isFile()) return null;
    const content = readFileSync(fd, 'utf8');
    return content.trim() ? { path: filePath, content } : null;
  } finally {
    closeSync(fd);
  }
}

export async function createPiSession(
  config: AppConfig,
  { runtime, model }: ModelSelection,
  workspaceId: string,
  id: string,
  reader: ReaderController,
  context: { prompts: ReturnType<typeof readSessionPrompts>; additionalPrompt: string; agentsFiles: WorkspaceAgentsFile[]; skills: Skill[] },
  ask: (question: UserQuestion, signal?: AbortSignal) => Promise<string | null>,
  onSearchEvent: (event: NativeWebSearchEvent) => void,
  manager: SessionManager,
) {
  const cwd = path.join(config.workspaceDir, workspaceId);
  const sharedTools = [workspaceContextTool(config, workspaceId), readPdfPagesTool(cwd, config.files)];
  async function createResources(systemPrompt: string, additionalPrompt = '', onSearch?: (event: NativeWebSearchEvent) => void) {
    const settingsManager = SettingsManager.inMemory({ retry: { enabled: config.agent.retryEnabled, maxRetries: config.agent.maxRetries } });
    const resourceLoader = new DefaultResourceLoader({
      cwd,
      agentDir: config.piDir,
      settingsManager,
      noExtensions: true,
      extensionFactories: [nativeWebSearchExtension(onSearch)],
      noSkills: true,
      skillsOverride: () => ({ skills: context.skills, diagnostics: [] }),
      noPromptTemplates: true,
      noThemes: true,
      noContextFiles: true,
      agentsFilesOverride: () => ({ agentsFiles: context.agentsFiles }),
      appendSystemPrompt: [],
      appendSystemPromptOverride: () => (additionalPrompt.trim() ? [additionalPrompt] : []),
      systemPrompt,
    });
    await resourceLoader.reload();
    return { settingsManager, resourceLoader };
  }
  const tools = [
    ...sharedTools,
    openDocumentTool(config.workspaceDir, workspaceId, id, reader),
    askUserTool(ask),
    subagentTool({
      agentDir: config.piDir,
      modelRuntime: runtime,
      customTools: sharedTools,
      createResources: onChildSearch => createResources(context.prompts.subagent, context.additionalPrompt, onChildSearch),
    }),
  ];
  const resources = await createResources(context.prompts.assistant, context.additionalPrompt, onSearchEvent);
  return (
    await createAgentSession({
      cwd,
      agentDir: config.piDir,
      modelRuntime: runtime,
      model,
      sessionManager: manager,
      ...resources,
      tools: [
        'read',
        'write',
        'edit',
        process.platform === 'win32' ? 'powershell' : 'bash',
        ...tools.map((tool) => tool.name),
      ],
      customTools: tools,
    })
  ).session;
}
