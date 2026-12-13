const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const registerMusicRoutes = require('../server/routes/music');
const deezer = require('../server/music-deezer');
const { readSavedSession } = require('../client/src/music/playback-state.mjs');

const sample = { id: 2801558052, title: 'BIRDS OF A FEATHER', duration: 210, isrc: 'USUM72401994',
  artist: { id: 9635624, name: 'Billie Eilish' },
  album: { id: 586786102, title: 'HIT ME HARD AND SOFT', cover_big: 'https://cdn-images.dzcdn.net/images/cover/test/500x500.jpg' } };

test('Deezer metadata keeps catalog identity and prefers the matching recording', () => {
  const song = deezer.track(sample, (url) => `/api/image?url=${encodeURIComponent(url)}`);
  assert.equal(song.id, 'dz-track-2801558052');
  assert.equal(song.artistId, 'dz-artist-9635624');
  assert.equal(deezer.parseDeezerId(song.id, 'track'), '2801558052');
  assert.ok(deezer.matchScore(song, { title: 'BIRDS OF A FEATHER', artist: 'Billie Eilish - Topic', duration: 211 }) >
    deezer.matchScore(song, { title: 'BIRDS OF A FEATHER (Live Cover)', artist: 'Other Artist', duration: 240 }));
});

test('a saved Deezer queue restores without autoplay state', () => {
  const song = deezer.track(sample, (url) => url);
  const saved = readSavedSession({ getItem: () => JSON.stringify({ current: song, queue: [song], elapsed: 12, playing: true }) });
  assert.equal(saved.current.id, song.id);
  assert.equal(saved.queue.length, 1);
  assert.equal('playing' in saved, false);
});

test('music search returns Deezer results without waiting for yt-dlp', async () => {
  const app = express();
  let youtubeCalls = 0;
  registerMusicRoutes({ app, expensiveLimiter: (_req, _res, next) => next(),
    runYtDlp: async () => { youtubeCalls += 1; throw new Error('YouTube should not be searched'); },
    isValidVideoId: (id) => /^[A-Za-z0-9_-]{11}$/.test(id || ''),
    proxiedImageUrl: (url) => `/api/image?url=${encodeURIComponent(url)}`,
    pickChannelImage: () => '', readJsonFile: () => ({}), writeJsonFile: () => {},
    MUSIC_LIBRARY_FILE: '', axios: { get: async () => ({ data: { data: [sample] } }) } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/music/search?q=billie%20eilish&type=songs`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.provider, 'deezer');
    assert.equal(data.items[0].title, 'BIRDS OF A FEATHER');
    assert.equal(youtubeCalls, 0);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('a Deezer track resolves to a matching YouTube recording on selection', async () => {
  const app = express();
  registerMusicRoutes({ app, expensiveLimiter: (_req, _res, next) => next(),
    runYtDlp: async () => JSON.stringify({ entries: [
      { id: 'aaaaaaaaaaa', title: 'BIRDS OF A FEATHER (Live Cover)', channel: 'Other Artist', duration: 240 },
      { id: 'bbbbbbbbbbb', title: 'Billie Eilish - BIRDS OF A FEATHER', channel: 'Billie Eilish - Topic', duration: 210 }
    ] }),
    isValidVideoId: (id) => /^[A-Za-z0-9_-]{11}$/.test(id || ''),
    proxiedImageUrl: (url) => url, pickChannelImage: () => '',
    readJsonFile: () => ({}), writeJsonFile: () => {}, MUSIC_LIBRARY_FILE: '',
    axios: { get: async () => ({ data: sample }) } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/music/resolve/dz-track-2801558052`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { videoId: 'bbbbbbbbbbb' });
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
