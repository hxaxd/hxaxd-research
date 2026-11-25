import { randomInt } from 'node:crypto';
import { once } from 'node:events';

// Browsers and fetch block some ports the OS can assign.
export async function listenOnLoopback(server) {
  for (let attempt = 1; ; attempt++) {
    const port = randomInt(49152, 65536);
    try {
      server.listen(port, '127.0.0.1');
      await once(server, 'listening');
      return `http://127.0.0.1:${port}`;
    } catch (error) {
      if (!['EADDRINUSE', 'EACCES'].includes(error.code) || attempt >= 32) throw error;
    }
  }
}
