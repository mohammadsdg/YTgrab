const suffixes = [
  /\s*[([]\s*official\s+(?:music\s+)?video\s*[)\]]/gi,
  /\s*[([]\s*(?:lyrics?|audio)\s*[)\]]/gi,
  /\s*[([]\s*(?:hd|4k)\s*[)\]]/gi,
  /\s+\b(?:hd|4k)\b\s*$/gi
];

export function cleanArtist(value) {
  return String(value || '').replace(/\s+-\s+Topic\s*$/i, '').trim();
}

export function cleanTitle(value, artist) {
  let title = String(value || '').trim();
  const name = cleanArtist(artist);
  if (name && title.toLocaleLowerCase().startsWith(`${name.toLocaleLowerCase()} - `)) title = title.slice(name.length + 3);
  for (const suffix of suffixes) title = title.replace(suffix, '');
  return title.replace(/\s{2,}/g, ' ').replace(/[\s\-–|]+$/g, '').trim() || String(value || '').trim();
}

export function cleanTrack(track) {
  if (!track) return track;
  const artist = cleanArtist([track.artist, track.uploader, track.channel].find((value) => value && value !== 'Unknown artist')) || 'Unknown artist';
  return { ...track, artist, title: cleanTitle(track.title, artist) };
}

export function trackDuration(track, media) {
  return Number.isFinite(media?.duration) && media.duration > 0 ? media.duration : Number(track?.duration) || 0;
}
