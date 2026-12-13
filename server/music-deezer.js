const DEEZER_ID = /^dz-(track|artist|album)-(\d{1,20})$/;

function parseDeezerId(value, kind) {
  const match = DEEZER_ID.exec(String(value || ''));
  return match && (!kind || match[1] === kind) ? match[2] : null;
}

function image(url, proxy) {
  return typeof url === 'string' && url.startsWith('https://cdn-images.dzcdn.net/images/') ? proxy(url) : '';
}

function track(entry, proxy) {
  if (!Number.isSafeInteger(Number(entry?.id)) || Number(entry?.id) <= 0 || !entry?.title || !entry?.artist?.name) return null;
  return {
    id: `dz-track-${entry.id}`, title: String(entry.title).slice(0, 200),
    artist: String(entry.artist.name).slice(0, 120), artistId: Number.isSafeInteger(Number(entry.artist.id)) && Number(entry.artist.id) > 0 ? `dz-artist-${entry.artist.id}` : '',
    album: String(entry.album?.title || '').slice(0, 160),
    albumId: entry.album?.id ? `dz-album-${entry.album.id}` : '',
    year: Number(String(entry.album?.release_date || '').slice(0, 4)) || null,
    duration: Number(entry.duration) || null,
    thumbnail: image(entry.album?.cover_big || entry.album?.cover_medium, proxy),
    catalog: 'deezer', catalogUrl: `https://www.deezer.com/track/${entry.id}`,
    isrc: String(entry.isrc || '').slice(0, 20)
  };
}

function artist(entry, proxy) {
  if (!Number.isSafeInteger(Number(entry?.id)) || Number(entry?.id) <= 0 || !entry?.name) return null;
  return {
    id: `dz-artist-${entry.id}`, name: String(entry.name).slice(0, 120),
    image: image(entry.picture_big || entry.picture_medium, proxy), catalog: 'deezer'
  };
}

function album(entry, proxy) {
  if (!Number.isSafeInteger(Number(entry?.id)) || Number(entry?.id) <= 0 || !entry?.title) return null;
  return {
    id: `dz-album-${entry.id}`, title: String(entry.title).slice(0, 200),
    artist: String(entry.artist?.name || '').slice(0, 120),
    thumbnail: image(entry.cover_big || entry.cover_medium, proxy),
    year: Number(String(entry.release_date || '').slice(0, 4)) || null,
    catalog: 'deezer'
  };
}

function matchScore(song, candidate) {
  const normalize = (value) => String(value || '').toLocaleLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const title = normalize(song.title);
  const candidateTitle = normalize(candidate.title);
  const artist = normalize(song.artist);
  const candidateArtist = normalize(candidate.artist);
  let score = candidateTitle === title ? 100 : candidateTitle.includes(title) || title.includes(candidateTitle) ? 55 : 0;
  if (candidateArtist === artist) score += 45;
  else if (candidateArtist.includes(artist) || artist.includes(candidateArtist)) score += 25;
  if (song.duration && candidate.duration) score += Math.max(-35, 18 - Math.abs(song.duration - candidate.duration) * 2);
  if (/\b(live|cover|karaoke|remix|sped up|slowed)\b/i.test(candidate.title) && !/\b(live|cover|karaoke|remix|sped up|slowed)\b/i.test(song.title)) score -= 45;
  return score;
}

module.exports = { parseDeezerId, track, artist, album, matchScore };
