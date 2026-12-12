import { useEffect, useState } from 'react';

const paletteCache = new Map();
const fallback = ['#553383', '#26205b', '#783771'];

function colorFromPixels(data) {
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 16) {
    const alpha = data[i + 3];
    if (alpha < 200) continue;
    const rgb = [data[i], data[i + 1], data[i + 2]];
    const bright = (rgb[0] + rgb[1] + rgb[2]) / 3;
    if (bright < 25 || bright > 230) continue;
    const key = rgb.map((value) => Math.round(value / 48) * 48).join(',');
    const entry = buckets.get(key) || { count: 0, rgb: [0, 0, 0] };
    entry.count++;
    rgb.forEach((value, at) => { entry.rgb[at] += value; });
    buckets.set(key, entry);
  }
  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
  const colors = sorted.slice(0, 3).map(({ rgb, count }) => {
    const values = rgb.map((value) => Math.round(value / count));
    return `rgb(${values.join(' ')})`;
  });
  return [...colors, ...fallback].slice(0, 3);
}

export default function useArtworkPalette(track) {
  const [palette, setPalette] = useState(fallback);
  useEffect(() => {
    if (!track?.thumbnail) { setPalette(fallback); return; }
    if (paletteCache.has(track.id)) { setPalette(paletteCache.get(track.id)); return; }
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 24;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 24);
        const colors = colorFromPixels(context.getImageData(0, 0, 24, 24).data);
        paletteCache.set(track.id, colors);
        if (!cancelled) setPalette(colors);
      } catch { if (!cancelled) setPalette(fallback); }
    };
    image.onerror = () => { if (!cancelled) setPalette(fallback); };
    image.src = track.thumbnail;
    return () => { cancelled = true; image.onload = null; image.onerror = null; };
  }, [track?.id, track?.thumbnail]);
  return palette;
}
