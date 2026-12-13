import 'server-only';

import { parseSkillBlock, type AgentSessionEvent, type SessionMessageEntry } from '@earendil-works/pi-coding-agent';

import type { ChatMessage, ConversationQuote } from '../schema';
import { questionSchema } from '../schema';
import { skillCommandPrefix } from '@/app/skills/commands';
import type { NativeWebSearchEvent } from './native-web-search';

type PiMessage = SessionMessageEntry['message'];

function questionOf(details: unknown) {
  const result = questionSchema.safeParse((details as { question?: unknown } | undefined)?.question);
  return result.success ? result.data : undefined;
}

function branchesOf(details: unknown): ChatMessage['branches'] {
  const tasks = (details as { tasks?: unknown } | undefined)?.tasks;
  if (!Array.isArray(tasks)) return undefined;
  return tasks.flatMap((task): NonNullable<ChatMessage['branches']> => {
    if (!task || typeof task.label !== 'string') return [];
    switch (task.status) {
      case 'pending': return [{ label: task.label, status: 'queued' }];
      case 'running': return [{ label: task.label, status: 'running' }];
      case 'completed': return [{ label: task.label, status: 'done' }];
      case 'aborted':
      case 'failed': return [{ label: task.label, status: 'error' }];
      default: return [];
    }
  });
}

function textOf(
  content: Extract<PiMessage, { role: 'user' | 'assistant' | 'toolResult' }>['content'],
): string {
  if (typeof content === 'string') return content;
  return content.filter(item => item.type === 'text').map(item => item.text).join('\n');
}

function argsOf(value: unknown): Pick<ChatMessage, 'args'> {
  return value && typeof value === 'object' && !Array.isArray(value) ? { args: value as Record<string, unknown> } : {};
}

export function toolCallArgs(value: PiMessage): [string, Record<string, unknown>][] {
  if (value.role !== 'assistant') return [];
  return value.content.flatMap(item => item.type === 'toolCall' ? [[item.id, item.arguments] as [string, Record<string, unknown>]] : []);
}

export function mapPiMessage(id: string, value: PiMessage, imageBase: string, args?: Map<string, Record<string, unknown>>): ChatMessage | null {
  if (value.role === 'user' || value.role === 'assistant') {
    const content = textOf(value.content);
    const skill = value.role === 'user' ? parseSkillBlock(content) : null;
    const text = skill ? `${skillCommandPrefix}${skill.name}${skill.userMessage ? ` ${skill.userMessage}` : ''}` : content;
    const images = typeof value.content === 'string' ? [] : value.content
      .filter(item => item.type === 'image')
      .map((_, index) => ({ url: `${imageBase}?message=${value.timestamp}&index=${index}` }));
    return { id, role: value.role, text, ...(images.length ? { images } : {}) };
  }
  if (value.role === 'toolResult')
    return {
      id: `tool:${value.toolCallId}`,
      role: 'tool',
      text: textOf(value.content),
      toolName: value.toolName,
      ...argsOf(args?.get(value.toolCallId)),
      isError: value.isError,
      question: questionOf(value.details),
      branches: value.toolName === 'subagent' ? branchesOf(value.details) : undefined,
    };
  return null;
}

export function mapPiEvent(
  event: AgentSessionEvent,
  messages: ChatMessage[],
  liveId: string,
  imageBase: string,
  quotes?: ConversationQuote[],
  attachments?: string[],
): ChatMessage[] {
  if (
    event.type === 'message_start' ||
    event.type === 'message_update' ||
    event.type === 'message_end'
  ) {
    const message = mapPiMessage(liveId, event.message, imageBase);
    if (!message) return messages;
    if (message.role === 'user') {
      if (quotes?.length) message.quotes = quotes;
      if (attachments?.length) message.attachments = attachments;
    }
    const index = messages.findIndex((item) => item.id === message.id);
    const previous = messages[index];
    if (message.role === 'tool' && previous?.role === 'tool' && previous.args) message.args = previous.args;
    return index < 0
      ? [...messages, message]
      : messages.map((item, i) => (i === index ? message : item));
  }
  if (event.type === 'tool_execution_start')
    return [
      ...messages.filter((message) => message.id !== `tool:${event.toolCallId}`),
      { id: `tool:${event.toolCallId}`, role: 'tool', toolName: event.toolName, pending: true, text: '', ...argsOf(event.args) },
    ];
  if (event.type === 'tool_execution_end')
    return messages.map((message) =>
      message.id === `tool:${event.toolCallId}`
        ? { ...message, pending: false, text: textOf(event.result.content), isError: event.isError, question: questionOf(event.result.details),
          branches: message.toolName === 'subagent' ? branchesOf(event.result.details) ?? message.branches : undefined }
        : message,
    );
  if (event.type === 'tool_execution_update') {
    const partialText = event.partialResult?.content ? textOf(event.partialResult.content) : '';
    return messages.map(message => message.id === `tool:${event.toolCallId}`
      ? { ...message, ...(partialText ? { text: partialText } : {}), question: questionOf(event.partialResult?.details),
        branches: message.toolName === 'subagent' ? branchesOf(event.partialResult?.details) ?? message.branches : undefined }
      : message);
  }
  return messages;
}

export function mapNativeWebSearchEvent(event: NativeWebSearchEvent, messages: ChatMessage[]): ChatMessage[] {
  const id = `tool:${event.id}`;
  const args = event.query ? { query: event.query } : undefined;
  const text = event.queries?.length ? event.queries.join('\n') : event.query ?? '';
  const index = messages.findIndex(message => message.id === id);
  if (event.type === 'start') {
    const next: ChatMessage = { id, role: 'tool', toolName: 'web_search', pending: true, text: '', ...(args ? { args } : {}) };
    return index < 0 ? [...messages, next] : messages.map((item, i) => (i === index ? { ...item, ...next } : item));
  }
  const next: ChatMessage = {
    id, role: 'tool', toolName: 'web_search', pending: false, text, isError: Boolean(event.failed), ...(args ? { args } : {}),
  };
  return index < 0 ? [...messages, next] : messages.map((item, i) => (i === index ? { ...item, ...next, args: args ?? item.args } : item));
}
