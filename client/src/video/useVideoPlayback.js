import { useDestination } from '../navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '../utils';
import { retryBusyStream } from './retryBusyStream.mjs';

export default function useVideoPlayback(authenticated, onWatched) {
  const [player, play, closePlayer] = useDestination('video');
  const [playerStatus, setPlayerStatus] = useState(null);
  const [playerQuality, setPlayerQuality] = useState('720');
  const playerRequestRef = useRef(0);
  const playerAbortRef = useRef(null);
  const playerTimeoutRef = useRef(null);
  const watchedRef = useRef(false);

  useEffect(() => () => {
    playerAbortRef.current?.abort();
    clearTimeout(playerTimeoutRef.current);
  }, []);

  const pollStream = (videoId, quality, requestId, deadline) => {
    const check = async () => {
      if (playerRequestRef.current !== requestId) return;
      if (Date.now() > deadline) { clearTimeout(playerTimeoutRef.current); setPlayerStatus({ id: videoId, status: 'error', error: 'Video preparation took too long. Try again.' }); return; }
      try {
        const state = await api(`/api/stream/${videoId}/status?quality=${quality}`, { signal: playerAbortRef.current?.signal });
        if (playerRequestRef.current !== requestId) return;
        setPlayerStatus({ id: videoId, ...state });
        if (!['done', 'error'].includes(state.status)) setTimeout(check, 1500);
        else clearTimeout(playerTimeoutRef.current);
      } catch (error) {
        if (playerRequestRef.current !== requestId) return;
        clearTimeout(playerTimeoutRef.current);
        setPlayerStatus({ id: videoId, status: 'error', error: error.name === 'AbortError' ? 'Video preparation took too long. Try again.' : error.message });
      }
    };
    setTimeout(check, 800);
  };

  const preparePlayback = async (video, quality) => {
    const requestId = ++playerRequestRef.current;
    playerAbortRef.current?.abort();
    clearTimeout(playerTimeoutRef.current);
    const controller = new AbortController();
    playerAbortRef.current = controller;
    const busyDeadline = Date.now() + 5 * 60_000;
    playerTimeoutRef.current = setTimeout(() => controller.abort(), 5 * 60_000);
    setPlayerStatus({ id: video.id, status: 'starting', progress: 0 });
    try {
      const state = await retryBusyStream(
        () => api(`/api/stream/${video.id}/prepare?quality=${quality}`, { method: 'POST', signal: controller.signal }),
        { signal: controller.signal, deadline: busyDeadline,
          onWaiting: () => { if (playerRequestRef.current === requestId) setPlayerStatus({ id: video.id, status: 'waiting' }); } }
      );
      if (playerRequestRef.current !== requestId) return;
      setPlayerStatus({ id: video.id, ...state });
      clearTimeout(playerTimeoutRef.current);
      if (!['done', 'error'].includes(state.status)) {
        const deadline = Date.now() + 90_000;
        playerTimeoutRef.current = setTimeout(() => controller.abort(), 90_000);
        pollStream(video.id, quality, requestId, deadline);
      }
    } catch (error) {
      if (playerRequestRef.current !== requestId) return;
      clearTimeout(playerTimeoutRef.current);
      setPlayerStatus({ id: video.id, status: 'error', error: error.name === 'AbortError' ? 'Video preparation took too long. Try again.' : error.message });
    }
  };

  useEffect(() => {
    if (!authenticated || !player) return;
    setPlayerQuality('720');
    watchedRef.current = false;
    preparePlayback(player, '720');
    return () => {
      ++playerRequestRef.current;
      playerAbortRef.current?.abort();
      clearTimeout(playerTimeoutRef.current);
      setPlayerStatus(null);
    };
  }, [authenticated, player?.id]);

  const recordPlayback = () => {
    if (watchedRef.current || !player) return;
    watchedRef.current = true;
    onWatched(player);
  };

  return { player, playerStatus, playerQuality, setPlayerQuality, preparePlayback, play, recordPlayback, closePlayer };
}
