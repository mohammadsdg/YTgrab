const artistIdPattern = /^UC[A-Za-z0-9_-]{20,30}$/;
const genericName = /^(artist|artists|channel|music)$/i;

function artistName(entry) {
  return [entry?.name, entry?.channel, entry?.uploader, entry?.title]
    .map((value) => String(value || '').replace(/\s+-\s+Topic$/i, '').trim())
    .find((value) => value && !genericName.test(value)) || '';
}

function artistMatchScore(name, query) {
  const normalize = (value) => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const candidate = normalize(name);
  const wanted = normalize(query);
  if (!candidate || !wanted) return 0;
  if (candidate === wanted) return 3;
  if (candidate.startsWith(wanted)) return 2;
  return candidate.includes(wanted) ? 1 : 0;
}

function artistsFromVideoSearch(entries, query) {
  const artists = (entries || []).map((entry) => {
    const id = entry?.channel_id;
    const name = artistName({ name: entry?.channel, channel: entry?.uploader });
    return artistIdPattern.test(id || '') && name
      ? { id, name, image: `/api/channel-avatar/${id}` }
      : null;
  }).filter(Boolean);
  return [...new Map(artists.map((artist) => [artist.id, artist])).values()]
    .sort((a, b) => artistMatchScore(b.name, query) - artistMatchScore(a.name, query))
    .slice(0, 8);
}

module.exports = { artistName, artistMatchScore, artistsFromVideoSearch };
