import { useCallback, useState } from 'react';

import type { Conversation, WorkspaceConversationEvent } from './schema';

type ListState = {
  items: Conversation[];
  unreadIds: ReadonlySet<string>;
  viewedId: string | null;
};

function updateList(current: ListState, event: WorkspaceConversationEvent): ListState {
  const { items, viewedId } = current;
  const unreadIds = new Set(current.unreadIds);

  function track(item: Conversation, previous?: Conversation) {
    const activity = item.activity;
    if (previous && item.id !== viewedId && activity?.finishedAt && activity.finishedAt !== previous.activity?.finishedAt) {
      unreadIds.add(item.id);
    }
    return item;
  }

  if ('conversations' in event) {
    const previous = new Map(items.map(item => [item.id, item]));
    const next = event.conversations.map(item => track(item, previous.get(item.id)));
    const ids = new Set(next.map(item => item.id));
    for (const id of unreadIds) if (!ids.has(id)) unreadIds.delete(id);
    return { items: next, unreadIds, viewedId };
  }
  if ('removed' in event) {
    unreadIds.delete(event.conversationId);
    return { items: items.filter(item => item.id !== event.conversationId), unreadIds, viewedId };
  }
  if ('conversation' in event) {
    const changed = event.conversation;
    const index = items.findIndex(item => item.id === changed.id);
    if (index < 0) return { ...current, items: [changed, ...items] };
    const previous = items[index];
    const item = { ...changed, activity: changed.activity ?? previous.activity };
    return { items: items.with(index, track(item, previous)), unreadIds, viewedId };
  }
  const index = items.findIndex(item => item.id === event.conversationId);
  if (index < 0) return current;
  const previous = items[index];
  const { activity } = event;
  const at = activity.finishedAt ?? activity.startedAt;
  const updatedAt = at && at > previous.updatedAt ? at : previous.updatedAt;
  const item = track({ ...previous, activity, updatedAt }, previous);
  return { items: items.with(index, item), unreadIds, viewedId };
}

export function useConversationList(initial: Conversation[], viewedId: string | null) {
  const [state, setState] = useState<ListState>(() => ({ items: initial, unreadIds: new Set(), viewedId }));
  if (state.viewedId !== viewedId) {
    const unreadIds = new Set(state.unreadIds);
    if (viewedId) unreadIds.delete(viewedId);
    setState({ ...state, unreadIds, viewedId });
  }
  const update = useCallback((event: WorkspaceConversationEvent) => setState(current => updateList(current, event)), []);
  return { conversations: state.items, unreadIds: state.unreadIds, update };
}
