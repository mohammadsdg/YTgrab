const test = require('node:test');
const assert = require('node:assert/strict');
const { artistName, artistsFromVideoSearch } = require('../server/music-search-artists');
const express = require('express');
const registerMusicRoutes = require('../server/routes/music');

test('artist search ignores generic category labels and cleans Topic names', () => {
  assert.equal(artistName({ name: 'Artist', channel: 'Billie Eilish - Topic' }), 'Billie Eilish');
  assert.equal(artistName({ title: 'Artist' }), '');
});

test('video search fallback favors the matching channel and removes duplicates', () => {
  const billieId = 'UC' + 'a'.repeat(22);
  const otherId = 'UC' + 'b'.repeat(22);
  const artists = artistsFromVideoSearch([
    { channel_id: otherId, channel: 'Cover Songs' },
    { channel_id: billieId, channel: 'Billie Eilish' },
    { channel_id: billieId, channel: 'Billie Eilish' },
    { channel_id: 'invalid', channel: 'Billie Eilish' }
  ], 'billie eilish');
  assert.deepEqual(artists.map((artist) => artist.name), ['Billie Eilish', 'Cover Songs']);
});

test('artist search returns the matching channel without generic Artist cards', async () => {
  const app = express();
  const billieId = 'UC' + 'c'.repeat(22);
  let requests = 0;
  registerMusicRoutes({ app, expensiveLimiter: (_req, _res, next) => next(),
    runYtDlp: async () => { requests += 1; return JSON.stringify({ entries: [
      { channel_id: billieId, channel: 'Billie Eilish', title: 'BIRDS OF A FEATHER' },
      { channel_id: billieId, channel: 'Billie Eilish', title: 'bad guy' }
    ] }); },
    isValidVideoId: () => true, proxiedImageUrl: (url) => url,
    pickChannelImage: () => '', readJsonFile: () => ({}), writeJsonFile: () => {},
    MUSIC_LIBRARY_FILE: '', axios: {} });
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/music/search?q=billie%20eilish&type=artists`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.items.map((artist) => artist.name), ['Billie Eilish']);
    assert.equal(requests, 1);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
