import { statSync, watch } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';

import { handleApiRequest, validatedIds } from '@/app/api/handle-request';
import { getWorkspace } from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';
import { eventStream } from '@/shared/http/event-stream';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Subscriber = { send: (data: { paths: string[] }) => void; error: (error: unknown) => void };
const ignored = new Set(['.pi', '.git', 'node_modules', '.venv', '__pycache__']);
const watches = new Map<string, { subscribers: Set<Subscriber>; close: () => void }>();

function subscribeFiles(workspaceId: string, directory: string, batchMs: number, subscriber: Subscriber) {
  let shared = watches.get(workspaceId);
  if (!shared) {
    const subscribers = new Set<Subscriber>();
    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let rootCheck: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const root = statSync(directory, { bigint: true });
    const watcher = watch(directory, { recursive: true }, (event, filename) => {
      if (closed) return;
      let name = filename?.toString() ?? '';
      if (path.isAbsolute(name)) {
        name = path.relative(path.toNamespacedPath(directory), path.toNamespacedPath(name));
        // On Windows a removed or moved root can repeatedly emit rename instead of error.
        if (!name && event === 'rename') {
          fail(new Error('Workspace watch root moved or removed'));
          return;
        }
        if (name === '..' || name.startsWith(`..${path.sep}`) || path.isAbsolute(name)) name = '';
      }
      name = name.replaceAll('\\', '/');
      if (name.split('/').some(part => ignored.has(part))) return;
      pending.add(name);
      timer ??= setTimeout(() => {
        timer = undefined;
        const data = { paths: [...pending] };
        pending.clear();
        for (const output of [...subscribers]) output.send(data);
      }, batchMs);
    });
    const entry = { subscribers, close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      clearTimeout(rootCheck);
      if (watches.get(workspaceId) === entry) watches.delete(workspaceId);
      watcher.close();
    } };
    function fail(error: Error) {
      const targets = [...subscribers];
      subscribers.clear();
      entry.close();
      for (const output of targets) {
        try { output.error(error); } catch {}
      }
    }
    // The recursive watcher can silently follow a renamed directory on Windows.
    // Check identity, not just existence: the original path may already be reused.
    async function checkRoot() {
      try {
        const current = await stat(directory, { bigint: true, throwIfNoEntry: false });
        if (closed) return;
        if (!current?.isDirectory() || current.dev !== root.dev || current.ino !== root.ino) {
          fail(new Error('Workspace watch root moved or removed'));
          return;
        }
        rootCheck = setTimeout(() => void checkRoot(), 500);
      } catch (error) {
        if (!closed) fail(error as Error);
      }
    }
    watcher.on('error', fail);
    rootCheck = setTimeout(() => void checkRoot(), 500);
    watches.set(workspaceId, entry);
    shared = entry;
  }
  const { subscribers, close } = shared;
  subscribers.add(subscriber);
  return () => {
    if (subscribers.delete(subscriber) && !subscribers.size) close();
  };
}

export function GET(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  return handleApiRequest(request, async () => {
    const { workspaceId } = await validatedIds(context);
    const app = getAppRuntime();
    getWorkspace(app.config.workspaceDir, workspaceId);
    return eventStream(request, app.config.events.heartbeatMs, (output) => {
      const unsubscribeFiles = subscribeFiles(workspaceId, path.join(app.config.workspaceDir, workspaceId), app.config.events.fileBatchMs, output);
      const unsubscribe = app.reader.subscribe(workspaceId, (document) => output.send(document, 'reader'));
      const unsubscribeConversations = app.sessions.subscribeWorkspace(workspaceId, event => output.send(event, 'conversation'));
      output.send({ activities: app.sessions.workspaceActivities(workspaceId) }, 'conversation');
      return { dispose() { unsubscribeConversations(); unsubscribe(); unsubscribeFiles(); } };
    });
  });
}
