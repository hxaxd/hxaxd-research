import { handleApiRequest, validatedIds } from '@/app/api/handle-request';
import type { ConversationEvent, ConversationSnapshot } from '@/app/conversations/schema';
import { getAppRuntime } from '@/app/runtime';
import { eventStream } from '@/shared/http/event-stream';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = {
  params: Promise<{ workspaceId: string; conversationId: string }>;
};

function conversationEvent(current: ConversationSnapshot, previous?: ConversationSnapshot): ConversationEvent {
  if (!previous) return { type: 'snapshot', snapshot: current };
  let keep = 0;
  const sharedLength = Math.min(previous.messages.length, current.messages.length);
  while (keep < sharedLength) {
    const before = previous.messages[keep];
    const after = current.messages[keep];
    if (before !== after && JSON.stringify(before) !== JSON.stringify(after)) break;
    keep++;
  }
  return { type: 'update', from: previous.revision, keep, snapshot: { ...current, messages: current.messages.slice(keep) } };
}

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { workspaceId, conversationId } = await validatedIds(context);
    const app = getAppRuntime();
    const models = await app.models.getRuntime();
    return eventStream(request, app.config.events.heartbeatMs, (output) => {
      let previous: ConversationSnapshot | undefined;
      let pending: ConversationSnapshot | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const flush = () => {
        clearTimeout(timer);
        timer = undefined;
        if (!pending || !output.ready) return;
        const event = conversationEvent(pending, previous);
        // Sending an event can call this function again immediately.
        previous = pending;
        pending = undefined;
        output.send(event);
      };
      const unsubscribe = app.sessions.subscribe(workspaceId, conversationId, models, (snapshot) => {
        pending = snapshot;
        timer ??= setTimeout(flush, app.config.events.conversationBatchMs);
      });
      flush();
      return { flush, dispose() { unsubscribe(); clearTimeout(timer); } };
    });
  });
}
