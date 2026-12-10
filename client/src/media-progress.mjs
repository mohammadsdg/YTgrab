export function playedDelta(previous, current, paused) {
  const delta = current - previous;
  return !paused && delta > 0 && delta < 2.5 ? delta : 0;
}

export function playedRangeSeconds(ranges) {
  let seconds = 0;
  for (let index = 0; index < ranges.length; index++) seconds += Math.max(0, ranges.end(index) - ranges.start(index));
  return seconds;
}
