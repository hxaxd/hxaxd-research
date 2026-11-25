import { on, once } from 'node:events';
import { EventSource } from 'undici';

export async function subscribe(url: string, event = 'message') {
  const source = new EventSource(url);
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
  const messages = on(source, event, { signal });
  function close() {
    source.close();
    controller.abort();
  }
  try {
    await once(source, 'open', { signal });
    return {
      async read() {
        const { done, value } = await messages.next();
        if (done) throw new Error('Event stream closed');
        return JSON.parse(value[0].data);
      },
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
