function waitForRetry(delay, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, delay);
    function abort() {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function retryBusyStream(request, { signal, onWaiting, deadline, retryDelay = 2500 }) {
  for (;;) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    try { return await request(); }
    catch (error) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (error.status !== 429 || Date.now() >= deadline) throw error;
      onWaiting?.();
      await waitForRetry(Math.min(retryDelay, Math.max(0, deadline - Date.now())), signal);
    }
  }
}
