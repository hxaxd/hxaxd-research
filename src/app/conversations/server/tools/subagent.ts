import 'server-only';

import {
  createAgentSession, defineTool, SessionManager, type AgentSession, type CreateAgentSessionOptions, type ToolDefinition,
} from '@earendil-works/pi-coding-agent';
import { Type } from 'typebox';
import { text as t } from '@/app/i18n/server.mjs';
import type { NativeWebSearchEvent } from '../native-web-search';

const MAX_CONCURRENCY = 4;
const MAX_OUTPUT_LENGTH = 24_000;

type TaskState = {
  label: string;
  mode: 'read' | 'work';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
  detail?: string;
  output?: string;
  error?: string;
};

const statusKeys = {
  pending: 'tools.subagentQueued',
  running: 'tools.pending',
  completed: 'tools.subagentCompleted',
  failed: 'common.failed',
  aborted: 'tools.subagentAborted',
} as const;

function truncate(text: string, limit: number) {
  if (text.length <= limit) return text;
  return text.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, '') + '…';
}

function formatProgress(states: TaskState[]) {
  return states.map(({ label, mode, status, detail }) =>
    `${label} (${mode}) — ${t(statusKeys[status])}${detail ? ` · ${detail}` : ''}`).join('\n');
}

export function subagentTool({ agentDir, modelRuntime, customTools, createResources }: {
  agentDir: string;
  modelRuntime: NonNullable<CreateAgentSessionOptions['modelRuntime']>;
  customTools: ToolDefinition[];
  createResources: (onSearchEvent?: (event: NativeWebSearchEvent) => void) => Promise<Pick<CreateAgentSessionOptions, 'settingsManager' | 'resourceLoader'>>;
}) {
  return defineTool({
    name: 'subagent',
    label: t('tools.subagent'),
    description: '委派 1–6 个独立子任务并行执行（最多 4 并发），完成后汇总返回每条任务的状态与结果。子助手共享工作区、模型与云端搜索能力，但看不到当前对话历史，请在 task 中写明背景与目标；子助手不能直接操作阅读区、向用户提问或再派子任务。默认 read 模式可读取文件、PDF 与工作区上下文及云端搜索，不能修改文件或执行命令；需要写文件、下载材料或运行命令时用 work 模式。简单单步操作请直接完成。',
    parameters: Type.Object({
      tasks: Type.Array(Type.Object({
        label: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
        task: Type.String({ minLength: 1, maxLength: 16000 }),
        mode: Type.Optional(Type.Union([Type.Literal('read'), Type.Literal('work')])),
      }), { minItems: 1, maxItems: 6 }),
    }),
    executionMode: 'sequential',
    async execute(_id, { tasks }, signal, onUpdate, { cwd, model, thinkingLevel }) {
      signal?.throwIfAborted();
      if (!model) throw new Error(t('errors.modelFailed'));
      const states: TaskState[] = tasks.map(({ label, mode }, index) => ({
        label: label?.trim().replace(/\s+/g, ' ') || t('tools.subagentTask', { index: index + 1 }),
        mode: mode ?? 'read',
        status: 'pending',
      }));
      const active = new Set<AgentSession>();
      const abortChildren = () => {
        for (const child of active) void child.abort().catch(() => {});
      };
      const publish = () => onUpdate?.({
        content: [{ type: 'text', text: formatProgress(states) }],
        details: { tasks: states.map(state => ({ ...state })) },
      });

      async function runTask(index: number) {
        const state = states[index];
        let child: AgentSession | undefined;
        try {
          state.status = 'running';
          publish();
          const resources = await createResources(event => {
            if (signal?.aborted) return;
            state.detail = t(event.type === 'start' ? 'tools.subagentToolStarted' : 'tools.subagentToolFinished', { name: 'web_search' });
            publish();
          });
          signal?.throwIfAborted();
          const tools = ['read', ...customTools.map(tool => tool.name)];
          if (state.mode === 'work') tools.push('write', 'edit', process.platform === 'win32' ? 'powershell' : 'bash');
          ({ session: child } = await createAgentSession({
            ...resources, cwd, agentDir, modelRuntime, model, thinkingLevel, tools, customTools,
            sessionManager: SessionManager.inMemory(cwd),
          }));
          active.add(child);
          signal?.throwIfAborted();
          const session = child;
          session.subscribe(event => {
            // An abort during prompt preflight may precede the low-level run's abort controller.
            if (event.type === 'agent_start' && signal?.aborted) void session.abort().catch(() => {});
            if (event.type === 'tool_execution_start' || event.type === 'tool_execution_end') {
              state.detail = t(event.type === 'tool_execution_start' ? 'tools.subagentToolStarted' : 'tools.subagentToolFinished', { name: event.toolName });
              publish();
            }
          });
          await session.prompt(tasks[index].task, { expandPromptTemplates: false });
          signal?.throwIfAborted();
          const last = session.messages.findLast(message => message.role === 'assistant');
          if (last?.stopReason === 'aborted') state.status = 'aborted';
          else {
            if (!last || last.stopReason === 'error') throw new Error(last?.errorMessage || t('errors.modelFailed'));
            state.status = 'completed';
            state.output = truncate(session.getLastAssistantText()?.trim() || t('tools.noOutput'), MAX_OUTPUT_LENGTH);
          }
        } catch (error) {
          state.status = signal?.aborted ? 'aborted' : 'failed';
          if (state.status === 'failed') state.error = truncate(error instanceof Error ? error.message : String(error), MAX_OUTPUT_LENGTH);
        } finally {
          if (child) {
            active.delete(child);
            child.dispose();
          }
          const summary = state.output || state.error;
          state.detail = summary && truncate(summary.split('\n', 1)[0], 160) || undefined;
          publish();
        }
      }

      let next = 0;
      async function worker() {
        while (!signal?.aborted && next < tasks.length) await runTask(next++);
      }
      signal?.addEventListener('abort', abortChildren, { once: true });
      try {
        await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, tasks.length) }, worker));
      } finally {
        signal?.removeEventListener('abort', abortChildren);
      }
      for (const state of states) if (state.status === 'pending') state.status = 'aborted';
      const text = states.map(({ label, mode, status, output, error }) =>
        [`### ${label} (${mode}) — ${t(statusKeys[status])}`, output || error].filter(Boolean).join('\n\n')).join('\n\n');
      return { content: [{ type: 'text', text }], details: { tasks: states } };
    },
  });
}
