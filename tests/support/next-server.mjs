import { createServer } from 'node:http';
import next from 'next';
import { listenOnLoopback } from './loopback.mjs';

const [dir] = process.argv.slice(2);
const app = next({ dev: true, dir, hostname: '127.0.0.1', turbo: true });
await app.prepare();
const server = createServer(app.getRequestHandler());
process.on('message', command => { if (command === 'disconnect') server.closeAllConnections(); });
process.send(await listenOnLoopback(server));
