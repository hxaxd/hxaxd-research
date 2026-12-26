import { createServer, ServerResponse } from 'node:http';
import { appendFileSync } from 'node:fs';
import next from 'next';
import { listenOnLoopback } from './loopback.mjs';

const [dir, upstream] = process.argv.slice(2);
if (upstream) {
  const fetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!url.hostname.endsWith('.example') && !['auth.openai.com', 'api.openai.com', 'api.deepseek.com'].includes(url.hostname))
      return fetch(input, init);
    const target = new URL(upstream);
    target.searchParams.set('url', url.href);
    return fetch(target, new Request(input, init));
  };
}
const dev = process.env.NODE_ENV === 'development';
const app = next({ dev, dir, hostname: '127.0.0.1', turbo: dev });
await app.prepare();
const log = process.env.WORKBENCH_TEST_REQUESTS;
class RecordedResponse extends ServerResponse {
  writeHead(status, ...args) {
    const path = this.req.url.split('?')[0];
    if (path.startsWith('/api/') && status >= 200 && status < 300)
      appendFileSync(log, this.req.method + ' ' + path + '\n');
    return super.writeHead(status, ...args);
  }
}
const server = createServer({ ServerResponse: log ? RecordedResponse : ServerResponse }, app.getRequestHandler());
process.on('message', command => { if (command === 'disconnect') server.closeAllConnections(); });
process.send(await listenOnLoopback(server));
