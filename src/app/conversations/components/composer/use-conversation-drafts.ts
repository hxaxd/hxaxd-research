import { useCallback, useSyncExternalStore } from 'react';

import type { ImageClip } from '@/app/files/schema';
import type { ConversationQuote } from '../../schema';

import type { PastedText } from './pasted-text';

type Draft = { text: string; clips: ImageClip[]; quotes: ConversationQuote[]; attachments: string[]; pastes: PastedText[] };
const emptyDraft: Draft = { text: '', clips: [], quotes: [], attachments: [], pastes: [] };

export function createConversationDrafts() {
  const drafts = new Map<string, Draft>();
  const listeners = new Set<() => void>();
  const get = (id: string) => drafts.get(id) ?? emptyDraft;
  return {
    get,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    clear(id: string) {
      if (drafts.delete(id)) for (const listener of listeners) listener();
    },
    update(id: string, change: (draft: Draft) => Draft) {
      drafts.set(id, change(get(id)));
      for (const listener of listeners) listener();
    },
  };
}

export type ConversationDrafts = ReturnType<typeof createConversationDrafts>;

export function useConversationDraft(drafts: ConversationDrafts, id: string) {
  const getSnapshot = useCallback(() => drafts.get(id), [drafts, id]);
  return useSyncExternalStore(drafts.subscribe, getSnapshot, () => emptyDraft);
}
