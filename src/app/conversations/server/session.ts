import 'server-only';

import { readFileSync } from 'node:fs';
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

import { openConversation } from './conversations';
import { readPdfPagesTool } from './tools/read-pdf';
import { workspaceContextTool } from './tools/workspace-context';
import { openDocumentTool } from './tools/open-document';
import { askUserTool } from './tools/ask-user';
import { webSearchTool } from './tools/web-search';
import { subagentTool } from './tools/subagent';
import type { UserQuestion } from '../schema';

export type ModelSelection = {
  runtime: ModelRuntime;
  model: NonNullable<CreateAgentSessionOptions['model']>;
};

export function readSessionPrompts(templateDir: string) {
  const read = (file: string) => readFileSync(path.join(templateDir, 'app/conversations/prompts', file), 'utf8').trimEnd();
  return { assistant: read('assistant.md'), subagent: read('subagent.md'), memory: read('memory.md') };
}

function workspaceMemoryPrompt(instruction: string, memory: string) {
  const limit = 12_000;
  const excerpt = memory.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');
  const content = excerpt.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return `${instruction}${memory.trim() ? `\n\n<workspace-memory>\n${content}${memory.length > limit ? '\n[记忆已截断；可读取 .pi/memory.md 全文或整理压缩。]' : ''}\n</workspace-memory>` : ''}`;
}

export async function createPiSession(
  config: AppConfig,
  { runtime, model }: ModelSelection,
  workspaceId: string,
  id: string,
  reader: ReaderController,
  context: { prompts: ReturnType<typeof readSessionPrompts>; additionalPrompt: string; memory: string; skills: Skill[] },
  ask: (question: UserQuestion, signal?: AbortSignal) => Promise<string | null>,
  existingManager?: SessionManager,
) {
  const cwd = path.join(config.workspaceDir, workspaceId);
  const sharedTools = [workspaceContextTool(config, workspaceId), readPdfPagesTool(cwd, config.files), webSearchTool(runtime)];
  const memoryPrompt = workspaceMemoryPrompt(context.prompts.memory, context.memory);
  async function createResources(systemPrompt: string, additionalPrompt = '') {
    const settingsManager = SettingsManager.inMemory({ retry: { enabled: config.agent.retryEnabled, maxRetries: config.agent.maxRetries } });
    const resourceLoader = new DefaultResourceLoader({
      cwd,
      agentDir: config.piDir,
      settingsManager,
      noExtensions: true,
      noSkills: true,
      skillsOverride: () => ({ skills: context.skills, diagnostics: [] }),
      noPromptTemplates: true,
      noThemes: true,
      noContextFiles: true,
      appendSystemPrompt: [],
      appendSystemPromptOverride: () => [additionalPrompt, memoryPrompt].filter(prompt => prompt.trim()),
      systemPrompt,
    });
    await resourceLoader.reload();
    return { settingsManager, resourceLoader };
  }
  const tools = [
    ...sharedTools,
    openDocumentTool(config.workspaceDir, workspaceId, id, reader),
    askUserTool(ask),
    subagentTool({ agentDir: config.piDir, modelRuntime: runtime, customTools: sharedTools, createResources: () => createResources(context.prompts.subagent) }),
  ];
  const resources = await createResources(context.prompts.assistant, context.additionalPrompt);
  const manager = existingManager ?? openConversation(config.workspaceDir, workspaceId, id);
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
