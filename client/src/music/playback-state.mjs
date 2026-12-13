export function readSavedSession(storage) {
  try {
    const data = JSON.parse(storage.getItem('ytgrab_music_session') || '{}');
    const validTrackId = (id) => /^[A-Za-z0-9_-]{11}$/.test(id || '') || /^dz-track-\d{1,20}$/.test(id || '');
    if (!validTrackId(data.current?.id) || !Array.isArray(data.queue)) return {};
    const queue = data.queue.filter((item) => validTrackId(item?.id)).slice(0, 500);
    if (!queue.some((item) => item.id === data.current.id)) return {};
    return {
      current: data.current, queue,
      elapsed: Number.isFinite(data.elapsed) ? Math.max(0, Math.min(data.elapsed, Number.isFinite(data.current.duration) ? Math.max(0, data.current.duration - 1) : 24 * 60 * 60)) : 0,
      shuffle: Boolean(data.shuffle), repeat: ['off', 'all', 'one'].includes(data.repeat) ? data.repeat : 'off'
    };
  } catch { return {}; }
}

