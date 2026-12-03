import { useState } from 'react';

import type { Conversation, ConversationActivity, WorkspaceConversationEvent } from '@/app/conversations/schema';

const idle = { state: 'idle' } as const;
const terminal = (activity: ConversationActivity) => activity.state === 'completed' || activity.state === 'failed';

export function useConversationActivities(initial: Conversation[], viewedId: string | null) {
  const [activities, setActivities] = useState(() => new Map(initial.flatMap(({ id, activity }) => activity ? [[id, activity]] : [])));
  const [unreadIds, setUnread] = useState<ReadonlySet<string>>(() => new Set());
  const [previousView, setPreviousView] = useState(viewedId);
  const [lastFinished] = useState(() => new Map(initial.map(({ id, activity }) => [id, activity?.finishedAt])));
  if (previousView !== viewedId) {
    setPreviousView(viewedId);
    if (viewedId && unreadIds.has(viewedId)) setUnread(without(viewedId));
  }

  function without(id: string) {
    return (current: ReadonlySet<string>) => current.has(id) ? new Set([...current].filter(item => item !== id)) : current;
  }
  function update(event: WorkspaceConversationEvent) {
    if ('activities' in event) {
      setActivities(new Map(event.activities.map(({ conversationId, activity }) => [conversationId, activity])));
      // An initial snapshot establishes the baseline. On reconnect, only a newer
      // terminal timestamp for a previously known task represents a missed finish.
      for (const { conversationId, activity } of event.activities) {
        if (terminal(activity) && lastFinished.has(conversationId)) markFinished(conversationId, activity);
        lastFinished.set(conversationId, activity.finishedAt ?? lastFinished.get(conversationId));
      }
      return;
    }
    const { conversationId } = event;
    if ('removed' in event) {
      setActivities(current => new Map([...current].filter(([id]) => id !== conversationId)));
      setUnread(without(conversationId));
      lastFinished.delete(conversationId);
      return;
    }
    setActivities(current => new Map(current).set(conversationId, event.activity));
    if (terminal(event.activity)) markFinished(conversationId, event.activity);
  }
  function markFinished(id: string, activity: ConversationActivity) {
    if (!activity.finishedAt || activity.finishedAt === lastFinished.get(id)) return;
    lastFinished.set(id, activity.finishedAt);
    if (id !== viewedId) setUnread(current => new Set(current).add(id));
  }

  return {
    activityFor: (id: string) => activities.get(id) ?? idle,
    unreadIds,
    update,
  };
}
