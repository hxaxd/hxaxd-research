import { useState, useSyncExternalStore } from 'react';

import type { ImageClip } from '@/app/files/schema';
import type { ConversationQuote } from '../schema';

type Draft = { text: string; clips: ImageClip[]; quotes: ConversationQuote[] };
const emptyDraft: Draft = { text: '', clips: [], quotes: [] };

function createDrafts() {
  const drafts = new Map<string, Draft>();
  const listeners = new Set<() => void>();
  const get = (id: string) => drafts.get(id) ?? emptyDraft;
  return {
    get,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    update(id: string, change: (draft: Draft) => Draft) {
      drafts.set(id, change(get(id)));
      for (const listener of listeners) listener();
    },
  };
}

export function useConversationDrafts(id: string | null) {
  const [drafts] = useState(createDrafts);
  const draft = useSyncExternalStore(drafts.subscribe, () => id ? drafts.get(id) : emptyDraft, () => emptyDraft);
  return { draft, updateDraft: drafts.update };
}
