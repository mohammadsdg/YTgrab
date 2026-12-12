const test = require('node:test');
const assert = require('node:assert/strict');

test('music metadata removes provider labels and matching artist prefixes', async () => {
  const { cleanArtist, cleanTitle } = await import('../client/src/music/metadata.mjs');
  assert.equal(cleanArtist('Mira - Topic'), 'Mira');
  assert.equal(cleanTitle('Mira - Soft Light (Official Music Video) [Lyrics] HD', 'Mira'), 'Soft Light');
  assert.equal(cleanTitle('Another Artist - Soft Light (Audio)', 'Mira'), 'Another Artist - Soft Light');
  assert.equal(cleanTitle('Soft Light [Official Video] 4K', 'Mira'), 'Soft Light');
});

test('music metadata uses uploader when artist is missing and media duration when available', async () => {
  const { cleanTrack, trackDuration } = await import('../client/src/music/metadata.mjs');
  assert.equal(cleanTrack({ title: 'Soft Light (Audio)', artist: 'Unknown artist', channel: 'Mira - Topic' }).artist, 'Mira');
  assert.equal(trackDuration({ duration: 200 }, { duration: 197.5 }), 197.5);
  assert.equal(trackDuration({ duration: 200 }, { duration: NaN }), 200);
});
