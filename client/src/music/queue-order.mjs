export function orderedQueue(song, source = []) {
  if (!song?.id) return [];
  const seen = new Set();
  const unique = source.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const index = unique.findIndex((item) => item.id === song.id);
  if (index < 0) return [song, ...unique];
  return [song, ...unique.slice(index + 1), ...unique.slice(0, index)];
}

export function appendRelated(queue, related, currentId, limit = 12) {
  if (queue.length !== 1 || queue[0]?.id !== currentId) return queue;
  const seen = new Set(queue.map((item) => item.id));
  const next = [...queue];
  for (const song of related) {
    if (!song?.id || seen.has(song.id)) continue;
    next.push(song);
    seen.add(song.id);
    if (next.length >= limit) break;
  }
  return next;
}
