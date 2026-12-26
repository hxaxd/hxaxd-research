import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { arrayBuffer } from 'node:stream/consumers';
import { onTestFinished } from 'vitest';
import { listenOnLoopback } from './loopback.mjs';
import { startWorkbenchServer } from './workbench-server.mjs';

type Respond = (request: Request) => Response | null | Promise<Response | null>;

export async function providerWorkbench(settings = {}, environment = {}) {
  const requests: Request[] = [];
  let handlerError: unknown;
  const upstream: { respond: Respond } = {
    respond(request) { throw new Error('Unexpected provider request: ' + request.url); },
  };
  const provider = createServer(async (incoming, outgoing) => {
    const controller = new AbortController();
    outgoing.on('close', () => { if (!outgoing.writableFinished) controller.abort(); });
    const url = new URL(incoming.url!, origin).searchParams.get('url')!;
    const request = new Request(url, {
      method: incoming.method, headers: incoming.headers as Record<string, string>,
      body: incoming.method === 'GET' ? undefined : await arrayBuffer(incoming),
      signal: controller.signal,
    });
    requests.push(request);
    try {
      const response = await upstream.respond(request);
      if (!response) return outgoing.destroy();
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      handlerError = error;
      outgoing.destroy();
    }
  });
  const origin = await listenOnLoopback(provider);
  onTestFinished(() => {
    provider.close();
    provider.closeAllConnections();
    if (handlerError) throw handlerError;
  });
  const server = await startWorkbenchServer(settings, { upstream: origin, environment });
  onTestFinished(server.close);
  const piDir = path.join(server.dataDir, 'pi');
  await mkdir(piDir, { recursive: true });
  return { api: server.api, restart: server.restart, createWorkspace: server.createWorkspace,
    dataDir: server.dataDir, piDir, upstream, requests };
}

export type ProviderWorkbench = Awaited<ReturnType<typeof providerWorkbench>>;

export function holdProviderRequest(app: ProviderWorkbench) {
  const started = Promise.withResolvers<AbortSignal>();
  app.upstream.respond = ({ signal }) => {
    started.resolve(signal);
    return new Promise(resolve => signal.addEventListener('abort', () => resolve(null), { once: true }));
  };
  return started.promise;
}
