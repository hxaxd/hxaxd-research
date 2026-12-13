export function connectEvents(url: string, listen: (stream: EventSource) => void) {
  let stream: EventSource;
  let retry: ReturnType<typeof setTimeout> | undefined;
  function open() {
    stream = new EventSource(url);
    stream.addEventListener('error', () => {
      // A temporary HTTP error during restart can disable the browser's own retries.
      if (stream.readyState === EventSource.CLOSED) retry = setTimeout(open, 3000);
    });
    listen(stream);
  }
  open();
  return () => {
    clearTimeout(retry);
    stream.close();
  };
}
