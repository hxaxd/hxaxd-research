import type { EditorGroupId } from '@/app/reader/editor-layout';
import type { Conversation } from '@/app/conversations/schema';
import { readingFromQuery } from '@/app/reader/workspace-link';
import type { ReadingContext } from '@/app/files/schema';

export type Pane = 'conversation' | 'materials' | 'reader';

export function resolveConversationId(conversations: Conversation[], requested: string | null): string | null {
  return conversations.find(item => item.id === requested)?.id ?? conversations.at(0)?.id ?? null;
}

export function readWorkbenchLocation(query: URLSearchParams) {
  const reading = readingFromQuery(query);
  const requested = query.get('pane');
  const pane: Pane = requested === 'conversation' || requested === 'materials' ? requested : reading ? 'reader' : 'conversation';
  return { reading, pane, conversation: query.get('conversation') };
}

export function writeWorkbenchLocation(change: { reading?: ReadingContext | null; pane?: Pane; conversation?: string | null; editorGroup?: EditorGroupId }, push = false) {
  const url = new URL(window.location.href);
  const query = url.searchParams;
  const pane = change.pane ?? readWorkbenchLocation(query).pane;
  if (change.reading !== undefined) {
    const reading = change.reading;
    if (reading) query.set('file', reading.path);
    else query.delete('file');
    if (reading?.page) query.set('page', String(reading.page));
    else query.delete('page');
    if (reading?.mode === 'source') query.set('mode', 'source');
    else query.delete('mode');
  }
  if (change.conversation === null) query.delete('conversation');
  else if (change.conversation !== undefined) query.set('conversation', change.conversation);
  if (pane === (query.has('file') ? 'reader' : 'conversation')) query.delete('pane');
  else query.set('pane', pane);
  const groupChanged = change.editorGroup !== undefined && change.editorGroup !== window.history.state?.editorGroup;
  if (url.href !== window.location.href || groupChanged) {
    // Preserve our group hint along with the current URL; Next.js adds its own router state.
    const state = { editorGroup: change.editorGroup ?? window.history.state?.editorGroup };
    if (push) window.history.pushState(state, '', url);
    else window.history.replaceState(state, '', url);
  }
  rememberWorkspace();
}

export function rememberWorkspace() {
  document.cookie = `research-last-workspace=${encodeURIComponent(window.location.pathname + window.location.search)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
