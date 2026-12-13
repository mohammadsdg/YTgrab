import test from 'node:test';
import assert from 'node:assert/strict';
import { appendRelated, orderedQueue } from '../client/src/music/queue-order.mjs';

const songs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

test('a selected song starts a deduplicated queue in source order', () => {
  assert.deepEqual(orderedQueue(songs[1], [...songs, songs[1]]).map((song) => song.id), ['b', 'c', 'a']);
  assert.deepEqual(orderedQueue({ id: 'x' }, songs).map((song) => song.id), ['x', 'a', 'b', 'c']);
});

test('related tracks fill only the untouched single-song queue', () => {
  assert.deepEqual(appendRelated([songs[0]], [songs[0], songs[1], songs[2]], 'a').map((song) => song.id), ['a', 'b', 'c']);
  assert.deepEqual(appendRelated([songs[0], songs[1]], songs, 'a'), [songs[0], songs[1]]);
  assert.deepEqual(appendRelated([songs[0]], songs, 'b'), [songs[0]]);
});
