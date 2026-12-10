const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const register = require('../server/routes/health');

test('health reports bounded storage and sampled resources without paths', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ytgrab-health-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const downloads = path.join(root, 'downloads');
  const cache = path.join(root, 'cache');
  fs.mkdirSync(downloads); fs.mkdirSync(cache);
  fs.writeFileSync(path.join(downloads, 'song.mp3'), '12345');
  fs.writeFileSync(path.join(cache, 'segment'), '123');
  fs.writeFileSync(path.join(root, 'settings.json'), '1234');
  let handler;
  register({ app: { get: (_url, callback) => { handler = callback; } }, fs, DOWNLOAD_DIR: downloads, STREAM_DIR: cache, DATA_DIR: root,
    jobs: { a: { status: 'processing' } }, streamJobs: { a: { status: 'converting' } }, MAX_STREAM_CACHE_BYTES: 100 });
  const request = async () => {
    let body;
    await handler({}, { set() {}, json(value) { body = value; }, status() { return this; } });
    return body;
  };
  const first = await request();
  assert.equal(first.cpu.percent, null);
  assert.equal(first.storage.audio, 5);
  assert.equal(first.storage.cache, 3);
  assert.equal(first.storage.appData, 4);
  assert.equal(first.activity.downloads, 1);
  assert.equal(first.activity.streams, 1);
  assert.equal(JSON.stringify(first).includes(root), false);
  await new Promise(resolve => setTimeout(resolve, 30));
  const second = await request();
  assert.ok(second.cpu.percent >= 0 && second.cpu.percent <= 100);
  assert.ok(second.memory.available <= second.memory.total);
  assert.ok(second.disk.downloads.total > 0);
});
