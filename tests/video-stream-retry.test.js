const test = require('node:test');
const assert = require('node:assert/strict');

const { retryBusyStream } = require('../client/src/video/retryBusyStream.mjs');

test('video preparation retries a full stream server and then resumes', async () => {
  const controller = new AbortController();
  let requests = 0;
  let waiting = 0;
  const result = await retryBusyStream(() => {
    requests += 1;
    if (requests < 3) throw Object.assign(new Error('The stream server is busy.'), { status: 429 });
    return { status: 'converting' };
  }, { signal: controller.signal, deadline: Date.now() + 1000, retryDelay: 1, onWaiting: () => { waiting += 1; } });
  assert.equal(result.status, 'converting');
  assert.equal(requests, 3);
  assert.equal(waiting, 2);
});

test('closing playback cancels a queued retry', async () => {
  const controller = new AbortController();
  let requests = 0;
  await assert.rejects(retryBusyStream(() => {
    requests += 1;
    throw Object.assign(new Error('Busy'), { status: 429 });
  }, { signal: controller.signal, deadline: Date.now() + 1000, retryDelay: 100,
    onWaiting: () => controller.abort() }), { name: 'AbortError' });
  assert.equal(requests, 1);
});
