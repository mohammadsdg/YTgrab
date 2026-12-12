import { useEffect, useRef } from 'react';
import Plyr from 'plyr';
import 'plyr/dist/plyr.css';
import { playedRangeSeconds } from '../media-progress.mjs';

export default function HlsPlayer({ src, onError, onPlayed, onTime, onEnded, resumeAt = 0, audioOnly = false }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !src) return undefined;
    const video = document.createElement(audioOnly ? 'audio' : 'video');
    video.className = 'video-player';
    video.controls = true;
    video.playsInline = true;
    const handleMediaError = () => { if (video.error) onError('This media could not play. Try another quality.'); };
    let recorded = false;
    const handleProgress = () => {
      onTime?.(video.currentTime, video.duration);
      if (recorded || video.paused) return;
      const played = playedRangeSeconds(video.played);
      if (played >= Math.min(10, Math.max(5, (video.duration || 30) / 2))) {
        recorded = true;
        onPlayed?.();
      }
    };
    let startCorrected = false;
    const startAtBeginning = () => {
      if (startCorrected) return;
      try {
        if (!video.seekable.length) return;
        const start = video.seekable.start(0);
        const end = video.seekable.end(video.seekable.length - 1);
        video.currentTime = resumeAt > start && resumeAt < end - 3 ? resumeAt : start;
        startCorrected = true;
      } catch { /* a later readiness event retries */ }
      video.play().catch(() => {});
    };
    video.addEventListener('error', handleMediaError);
    video.addEventListener('timeupdate', handleProgress);
    video.addEventListener('ended', onEnded);
    video.addEventListener('loadedmetadata', startAtBeginning);
    video.addEventListener('loadeddata', startAtBeginning);
    video.addEventListener('canplay', startAtBeginning);
    host.replaceChildren(video);
    let hls;
    let cancelled = false;
    const player = new Plyr(video, {
      controls: ['play-large', 'play', 'progress', 'current-time', 'duration', 'mute', 'volume', 'captions', 'settings', 'fullscreen'],
      settings: ['speed'],
      seekTime: 10
    });

    if (!src.includes('.m3u8') || video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      video.load();
      return () => {
        video.pause();
        video.removeEventListener('error', handleMediaError);
        video.removeEventListener('timeupdate', handleProgress);
        video.removeEventListener('ended', onEnded);
        video.removeEventListener('loadedmetadata', startAtBeginning);
        video.removeEventListener('loadeddata', startAtBeginning);
        video.removeEventListener('canplay', startAtBeginning);
        player.destroy();
        host.replaceChildren();
      };
    }

    import('hls.js').then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        onError('HLS playback is not supported by this browser.');
        return;
      }
      hls = new Hls({ enableWorker: true, lowLatencyMode: false, startPosition: 0 });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        hls.startLoad(0);
        startAtBeginning();
      });
      let recoveries = 0;
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (++recoveries > 2) {
          onError('The video connection failed. Try another quality.');
          hls.destroy();
          return;
        }
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          onError('The video could not play. Try another quality.');
          hls.destroy();
        }
      });
    }).catch(() => onError('Video playback is unavailable in this browser.'));
    return () => {
      cancelled = true;
      if (hls) hls.destroy();
      video.pause();
      video.removeEventListener('error', handleMediaError);
      video.removeEventListener('timeupdate', handleProgress);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('loadedmetadata', startAtBeginning);
      video.removeEventListener('loadeddata', startAtBeginning);
      video.removeEventListener('canplay', startAtBeginning);
      player.destroy();
      host.replaceChildren();
    };
  }, [src, audioOnly]);

  return <div ref={hostRef} className={`player-host ${audioOnly ? 'audio-only' : ''}`} />;
}
