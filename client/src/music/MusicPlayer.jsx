import { useDestination } from '../navigation';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  Box, Button, CircularProgress, Dialog, IconButton, Menu, MenuItem, Slider, Tooltip, Typography, useMediaQuery
} from '@mui/material';
import {
  ArrowDownwardRounded, ArrowUpwardRounded, BedtimeRounded, CloseRounded, DownloadRounded,
  FavoriteBorderRounded, FavoriteRounded, GraphicEqRounded, HomeRounded, KeyboardArrowDownRounded,
  LyricsRounded, MoreHorizRounded, PauseRounded, PlayArrowRounded, PlaylistAddRounded, PlaylistPlayRounded,
  RepeatOneRounded, RepeatRounded, ShuffleRounded, SkipNextRounded, SkipPreviousRounded,
  VolumeOffRounded, VolumeUpRounded
} from '@mui/icons-material';
import './music-player.css';
import './music-player-redesign.css';

const rates = [0.75, 1, 1.25, 1.5, 1.75, 2];

function clock(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
}

function LyricsPanel({ lyrics, loading, elapsed, offset, onOffset, onSeek }) {
  const activeLine = lyrics?.lines?.length
    ? lyrics.lines.findLastIndex((line) => line.time <= elapsed - offset) : -1;
  const activeRef = useRef(null);
  const scrollRef = useRef(null);
  const manualUntilRef = useRef(0);
  const [manual, setManual] = useState(false);
  const scrollToCurrent = () => {
    const container = scrollRef.current;
    const line = activeRef.current;
    if (!container || !line) return;
    container.scrollTo({ top: line.offsetTop - container.clientHeight / 2 + line.clientHeight / 2, behavior: 'smooth' });
  };
  useEffect(() => {
    if (Date.now() >= manualUntilRef.current) { setManual(false); scrollToCurrent(); }
  }, [activeLine]);

  const pauseFollowing = () => {
    manualUntilRef.current = Date.now() + 10_000;
    setManual(true);
  };

  if (loading) return <Box className="np-empty"><CircularProgress size={25} /><span>Finding lyrics…</span></Box>;
  if (!lyrics?.available) return <Box className="np-empty"><LyricsRounded /><span>{lyrics?.error || 'Lyrics are not available for this song.'}</span></Box>;
  return <Box className="np-lyrics-wrap">
    <Box className="np-panel-top"><span>{lyrics.source}{lyrics.language ? ` · ${lyrics.language}` : ''}</span>
      {manual && !!lyrics.lines?.length && <button className="np-follow" onClick={() => { manualUntilRef.current = 0; setManual(false); scrollToCurrent(); }}>Current line</button>}
      {!!lyrics.lines?.length && <Box className="np-offset"><button onClick={() => onOffset(offset - 0.5)} aria-label="Show lyrics earlier">−</button><span>{offset ? `${offset > 0 ? '+' : ''}${offset.toFixed(1)}s` : 'Sync'}</span><button onClick={() => onOffset(offset + 0.5)} aria-label="Show lyrics later">+</button></Box>}
    </Box>
    {lyrics.lines?.length ? <Box className="np-lyrics-timed" ref={scrollRef} onWheel={pauseFollowing} onTouchMove={pauseFollowing}>
      {lyrics.lines.map((line, index) => <button key={`${line.time}-${index}`} ref={index === activeLine ? activeRef : undefined}
        className={index === activeLine ? 'active' : ''} dir="auto" onClick={() => { pauseFollowing(); onSeek(Math.max(0, line.time + offset)); }}>{line.text}</button>)}
    </Box> : <Typography className="np-lyrics-plain" dir="auto">{lyrics.text}</Typography>}
  </Box>;
}

export default function MusicPlayer({ current, artworkGlow, queue, audioRef, streamState, playing, elapsed, duration,
  shuffle, repeat, rate, volume, muted, sleep, lyrics, lyricsLoading, lyricsOffset, liked,
  onTimeUpdate, onEnded, onPlay, onPause, onWaiting, onError, onToggle, onNext, onPrevious, onSeek, onShuffle,
  onRepeat, onRate, onVolume, onMute, onSleep, onLyrics, onLyricsOffset, onLike, onDownload,
  onArtist, onAddPlaylist, onPlayQueue, onMoveQueue, onRemoveQueue, onClearUpcoming, onClose }) {
  const [sheet, showSheet, backSheet] = useDestination('musicSheet');
  const [sidePanel, showSide, backSide] = useDestination('musicSide');
  const expanded = Boolean(sheet);
  const panel = sheet === 'track' ? '' : sheet;
  const visiblePanel = panel || 'lyrics';
  const setPanel = name => name ? showSheet(name, Boolean(panel)) : backSheet();
  const [seekDraft, setSeekDraft] = useState(null);
  const touchStart = useRef(null);
  const dragIndex = useRef(null);
  const currentIndex = queue.findIndex((song) => song.id === current?.id);
  const [speedAnchor, setSpeedAnchor] = useState(null);
  const [sleepAnchor, setSleepAnchor] = useState(null);
  const [moreAnchor, setMoreAnchor] = useState(null);
  const mobile = useMediaQuery('(max-width:900px)');

  useEffect(() => {
    if (((expanded && visiblePanel === 'lyrics') || sidePanel === 'lyrics') && current) onLyrics();
  }, [expanded, visiblePanel, sidePanel, current?.id]);

  useEffect(() => {
    if (!(sidePanel && !expanded)) return;
    const dismiss = event => {
      if (event.key === 'Escape' && !document.fullscreenElement && !document.querySelector('.MuiModal-root')) backSide();
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [sidePanel && !expanded]);

  const openPanel = name => {
    if (expanded || window.matchMedia('(max-width: 760px)').matches) {
      if (!expanded) showSheet('track');
      showSheet(name, Boolean(panel));
    } else if (sidePanel === name) backSide();
    else showSide(name, Boolean(sidePanel));
    setMoreAnchor(null);
  };
  const seek = (_event, value) => { onSeek(Number(value)); setSeekDraft(null); };
  const status = streamState === 'preparing' ? 'Preparing audio…' : streamState === 'buffering' ? 'Buffering…' : streamState === 'error' ? 'Playback unavailable' : playing ? 'Playing' : 'Paused';
  const playButton = <IconButton className="np-play" onClick={onToggle} aria-label={streamState === 'preparing' ? 'Cancel preparation' : playing ? 'Pause' : 'Play'}>
    {streamState === 'preparing' ? <CircularProgress size={22} /> : playing ? <PauseRounded /> : <PlayArrowRounded />}
  </IconButton>;

  return <>
    <audio ref={audioRef} onTimeUpdate={onTimeUpdate} onLoadedMetadata={onTimeUpdate} onEnded={onEnded} onPlaying={onPlay} onPause={onPause} onWaiting={onWaiting} onError={onError} />
    {current && <>
      <Box className="music-player" role="region" aria-label="Music player">
        <Box className="music-player-progress"><span style={{ width: `${duration ? Math.min(100, elapsed / duration * 100) : 0}%` }} /></Box>
        <button className="music-player-identity" onClick={() => showSheet('track')} aria-label="Open now playing">
          <img key={current.id} src={current.thumbnail || `/api/thumbnail/${current.id}`} alt="" />
          <span><strong dir="auto">{current.title}</strong><small dir="auto">{['preparing', 'buffering', 'error'].includes(streamState) ? status : current.artist}</small></span>
        </button>
        <Box className="music-player-primary">
          <Tooltip title="Previous"><IconButton onClick={onPrevious} aria-label="Previous song"><SkipPreviousRounded /></IconButton></Tooltip>
          {playButton}
          <Tooltip title="Next"><IconButton onClick={onNext} aria-label="Next song"><SkipNextRounded /></IconButton></Tooltip>
        </Box>
        <Box className="music-player-timeline"><span>{clock(elapsed)}</span><Slider min={0} max={Math.max(duration, 1)} value={Math.min(seekDraft ?? elapsed, Math.max(duration, 1))} valueLabelDisplay="auto" valueLabelFormat={clock} onChange={(_event, value) => setSeekDraft(Number(value))} onChangeCommitted={seek} aria-label="Seek song" /><span>{clock(duration)}</span></Box>
        <Box className="music-player-extra">
          <Tooltip title="Lyrics"><IconButton onClick={() => openPanel('lyrics')} aria-label="Open lyrics"><LyricsRounded /></IconButton></Tooltip>
          <Tooltip title="Up next"><IconButton onClick={() => openPanel('queue')} aria-label="Open queue"><PlaylistPlayRounded /></IconButton></Tooltip>
          <Box className="music-player-volume"><IconButton onClick={onMute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeOffRounded /> : <VolumeUpRounded />}</IconButton><Slider min={0} max={1} step={0.01} value={muted ? 0 : volume} onChange={(_event, value) => onVolume(Number(value))} aria-label="Volume" /></Box>
          <Tooltip title="More controls"><IconButton onClick={(event) => setMoreAnchor(event.currentTarget)} aria-label="More music controls"><MoreHorizRounded /></IconButton></Tooltip>
        </Box>
        <Tooltip title="Stop music and close player"><IconButton className="music-player-close" onClick={() => {
          if (expanded) showSheet(null, true);
          if (sidePanel) showSide(null, true);
          setMoreAnchor(null);
          onClose();
        }} aria-label="Stop music and close player"><CloseRounded fontSize="small" /></IconButton></Tooltip>
      </Box>

      {sidePanel && <aside className="music-side-panel" aria-label="Music panel"><div className="music-side-title"><strong>{sidePanel === 'queue' ? 'Up next' : sidePanel === 'lyrics' ? 'Lyrics' : 'Track details'}</strong><IconButton className="return-control" aria-label="Close music panel" onClick={backSide}><CloseRounded /></IconButton></div>            <Box className="np-side"><Box className="np-tabs" role="tablist" aria-label="Now playing panels">{[['lyrics', 'Lyrics', LyricsRounded], ['queue', 'Up next', PlaylistPlayRounded], ['details', 'Details', GraphicEqRounded]].map(([id, label, Icon]) => <button key={id} role="tab" aria-selected={sidePanel === id} className={sidePanel === id ? 'active' : ''} onClick={() => showSide(id, true)}><Icon fontSize="small" />{label}</button>)}</Box>
              <Box className="np-panel" role="tabpanel">
                {sidePanel === 'lyrics' && <LyricsPanel lyrics={lyrics} loading={lyricsLoading} elapsed={elapsed} offset={lyricsOffset} onOffset={onLyricsOffset} onSeek={onSeek} />}
                {sidePanel === 'queue' && <Box className="np-queue"><Box className="np-panel-top"><span>{queue.length} songs in queue</span><button className="np-follow" onClick={onClearUpcoming}>Clear upcoming</button></Box>{queue.map((song, index) => <Fragment key={`${song.id}-${index}`}>{(index === 0 || index === currentIndex || index === currentIndex + 1) && <div className="np-queue-label">{index < currentIndex ? 'Played' : index === currentIndex ? 'Playing now' : 'Up next'}</div>}<Box className={`np-queue-row ${song.id === current.id ? 'current' : ''}`} draggable onDragStart={() => { dragIndex.current = index; }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (dragIndex.current != null) onMoveQueue(dragIndex.current, index); dragIndex.current = null; }} onDragEnd={() => { dragIndex.current = null; }}><button onClick={() => onPlayQueue(index)}><img src={song.thumbnail || `/api/thumbnail/${song.id}`} alt="" /><span><strong dir="auto">{song.title}</strong><small dir="auto">{song.artist}</small></span></button><IconButton size="small" disabled={index === 0} onClick={() => onMoveQueue(index, index - 1)} aria-label={`Move ${song.title} up`}><ArrowUpwardRounded fontSize="small" /></IconButton><IconButton size="small" disabled={index === queue.length - 1} onClick={() => onMoveQueue(index, index + 1)} aria-label={`Move ${song.title} down`}><ArrowDownwardRounded fontSize="small" /></IconButton><IconButton size="small" onClick={() => onRemoveQueue(index)} aria-label={`Remove ${song.title} from queue`}><CloseRounded fontSize="small" /></IconButton></Box></Fragment>)}</Box>}
                {sidePanel === 'details' && <Box className="np-details"><Typography variant="h6" fontWeight={700}>Track details</Typography>{[['Title', current.title], ['Artist', current.artist], ['Album', current.album], ['Year', current.year], ['Length', clock(duration || current.duration)], ['Playback', 'AAC · HLS stream'], ['Catalog', current.catalog === 'deezer' ? 'Deezer' : 'YouTube Music']].filter(([, value]) => value).map(([label, value]) => <Box key={label}><span>{label}</span><strong dir="auto">{value}</strong></Box>)}<Button href={current.catalogUrl || `https://music.youtube.com/watch?v=${current.videoId || current.id}`} target="_blank" rel="noreferrer">Open catalog</Button></Box>}
              </Box>
            </Box></aside>}

      <Dialog open={expanded} onClose={backSheet} fullScreen PaperProps={{ className: 'now-playing', style: { '--art-glow': artworkGlow } }}>
        <Box className="np-backdrop" style={{ backgroundImage: `linear-gradient(120deg, rgba(9,7,17,.86), rgba(9,7,17,.97)), url("${current.thumbnail || `/api/thumbnail/${current.id}`}")` }} />
        <Box className="np-shell">
          <Box className="np-header" onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientY; }} onTouchEnd={(event) => { if (touchStart.current != null && event.changedTouches[0]?.clientY - touchStart.current > 75) { backSheet(); } touchStart.current = null; }}><IconButton className="return-control" aria-label={panel ? 'Back to now playing' : 'Close now playing'} onClick={backSheet}><KeyboardArrowDownRounded /></IconButton>
            <span>{panel === 'queue' ? 'Up next' : panel === 'lyrics' ? 'Lyrics' : panel === 'details' ? 'Track details' : 'Now playing'}</span>
            <IconButton aria-label="Track options" onClick={(event) => setMoreAnchor(event.currentTarget)}><MoreHorizRounded /></IconButton></Box>
          <Box className={`np-main ${panel === 'details' ? 'np-main-details' : ''}`}>
            <Box className="np-art-column">
              <img key={current.id} className="np-art" src={current.thumbnail || `/api/thumbnail/${current.id}`} alt="Album artwork" />
              <Box className="np-track"><Box><Typography variant="h4" fontWeight={800} dir="auto">{current.title}</Typography><button dir="auto" onClick={() => onArtist(current.artistId, current.artist)} disabled={!current.artistId}>{current.artist}</button></Box><IconButton onClick={onLike} color={liked ? 'primary' : 'default'} aria-label={liked ? 'Unlike song' : 'Like song'}>{liked ? <FavoriteRounded /> : <FavoriteBorderRounded />}</IconButton></Box>
              <Box className="np-seek"><Slider min={0} max={Math.max(duration, 1)} value={Math.min(seekDraft ?? elapsed, Math.max(duration, 1))} valueLabelDisplay="auto" valueLabelFormat={clock} onChange={(_event, value) => setSeekDraft(Number(value))} onChangeCommitted={seek} aria-label="Seek song" /><Box><span>{clock(elapsed)}</span><span>{clock(duration)}</span></Box></Box>
              <Box className="np-controls"><IconButton className={shuffle ? 'selected' : ''} onClick={onShuffle} aria-label="Shuffle" aria-pressed={shuffle}><ShuffleRounded /></IconButton><IconButton onClick={onPrevious} aria-label="Previous song"><SkipPreviousRounded /></IconButton>{playButton}<IconButton onClick={onNext} aria-label="Next song"><SkipNextRounded /></IconButton><IconButton className={repeat !== 'off' ? 'selected' : ''} onClick={onRepeat} aria-label="Repeat" aria-pressed={repeat !== 'off'}>{repeat === 'one' ? <RepeatOneRounded /> : <RepeatRounded />}</IconButton></Box>
              <Box className="np-secondary"><Box className="np-volume"><IconButton onClick={onMute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeOffRounded /> : <VolumeUpRounded />}</IconButton><Slider min={0} max={1} step={0.01} value={muted ? 0 : volume} onChange={(_event, value) => onVolume(Number(value))} aria-label="Volume" /></Box></Box>
              {(sleep || ['preparing', 'buffering', 'error'].includes(streamState)) && <Typography className="np-status" variant="caption">{status}{sleep ? ` · Sleep ${sleep === 'track' ? 'after this song' : 'timer on'}` : ''}</Typography>}
            </Box>
            <Box className={`np-mobile-panel ${panel ? 'np-panel-open' : ''}`}>
              {panel === 'queue' && <Box className="np-queue-mini"><img src={current.thumbnail || `/api/thumbnail/${current.id}`} alt="" /><span><strong dir="auto">{current.title}</strong><small dir="auto">{current.artist}</small></span><IconButton onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <PauseRounded /> : <PlayArrowRounded />}</IconButton><IconButton onClick={onNext} aria-label="Next song"><SkipNextRounded /></IconButton></Box>}
              <Box className="np-side"><Box className="np-tabs" role="tablist" aria-label="Now playing panels">{[['lyrics', 'Lyrics', LyricsRounded], ['queue', 'Up next', PlaylistPlayRounded], ['details', 'Details', GraphicEqRounded]].map(([id, label, Icon]) => <button key={id} role="tab" aria-selected={visiblePanel === id} className={visiblePanel === id ? 'active' : ''} onClick={() => setPanel(id)}><Icon fontSize="small" />{label}</button>)}</Box>
              <Box className="np-panel" role="tabpanel">
                {visiblePanel === 'lyrics' && <LyricsPanel lyrics={lyrics} loading={lyricsLoading} elapsed={elapsed} offset={lyricsOffset} onOffset={onLyricsOffset} onSeek={onSeek} />}
                {visiblePanel === 'queue' && <Box className="np-queue"><Box className="np-panel-top"><span>{queue.length} songs in queue</span><button className="np-follow" onClick={onClearUpcoming}>Clear upcoming</button></Box>{queue.map((song, index) => <Fragment key={`${song.id}-${index}`}>{(index === 0 || index === currentIndex || index === currentIndex + 1) && <div className="np-queue-label">{index < currentIndex ? 'Played' : index === currentIndex ? 'Playing now' : 'Up next'}</div>}<Box className={`np-queue-row ${song.id === current.id ? 'current' : ''}`} draggable onDragStart={() => { dragIndex.current = index; }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (dragIndex.current != null) onMoveQueue(dragIndex.current, index); dragIndex.current = null; }} onDragEnd={() => { dragIndex.current = null; }}><button onClick={() => onPlayQueue(index)}><img src={song.thumbnail || `/api/thumbnail/${song.id}`} alt="" /><span><strong dir="auto">{song.title}</strong><small dir="auto">{song.artist}</small></span></button><IconButton size="small" disabled={index === 0} onClick={() => onMoveQueue(index, index - 1)} aria-label={`Move ${song.title} up`}><ArrowUpwardRounded fontSize="small" /></IconButton><IconButton size="small" disabled={index === queue.length - 1} onClick={() => onMoveQueue(index, index + 1)} aria-label={`Move ${song.title} down`}><ArrowDownwardRounded fontSize="small" /></IconButton><IconButton size="small" onClick={() => onRemoveQueue(index)} aria-label={`Remove ${song.title} from queue`}><CloseRounded fontSize="small" /></IconButton></Box></Fragment>)}</Box>}
                {visiblePanel === 'details' && <Box className="np-details"><Typography variant="h6" fontWeight={700}>Track details</Typography>{[['Title', current.title], ['Artist', current.artist], ['Album', current.album], ['Year', current.year], ['Length', clock(duration || current.duration)], ['Playback', 'AAC · HLS stream'], ['Catalog', current.catalog === 'deezer' ? 'Deezer' : 'YouTube Music']].filter(([, value]) => value).map(([label, value]) => <Box key={label}><span>{label}</span><strong dir="auto">{value}</strong></Box>)}<Button href={current.catalogUrl || `https://music.youtube.com/watch?v=${current.videoId || current.id}`} target="_blank" rel="noreferrer">Open catalog</Button></Box>}
              </Box>
            </Box></Box>
          </Box>
          <nav className="np-dock" aria-label="Music player navigation">
            <IconButton aria-label="Return to music" onClick={() => panel ? window.history.go(-2) : backSheet()}><HomeRounded /></IconButton>
            <IconButton aria-label="Up next" aria-pressed={panel === 'queue'} onClick={() => setPanel(panel === 'queue' ? '' : 'queue')}><PlaylistPlayRounded /></IconButton>
            <button className="np-dock-art" aria-label="Now playing" aria-current={!panel ? 'page' : undefined} onClick={() => panel && setPanel('')}><img src={current.thumbnail || `/api/thumbnail/${current.id}`} alt="" /></button>
            <IconButton aria-label="Lyrics" aria-pressed={panel === 'lyrics'} onClick={() => setPanel(panel === 'lyrics' ? '' : 'lyrics')}><GraphicEqRounded /></IconButton>
            <IconButton aria-label="More music options" onClick={(event) => setMoreAnchor(event.currentTarget)}><MoreHorizRounded /></IconButton>
          </nav>
        </Box>
      </Dialog>

      <Menu anchorEl={moreAnchor} open={!mobile && Boolean(moreAnchor)} onClose={() => setMoreAnchor(null)}><MenuItem onClick={() => { setSleepAnchor(moreAnchor); setMoreAnchor(null); }}>Sleep timer</MenuItem><MenuItem onClick={() => { setSpeedAnchor(moreAnchor); setMoreAnchor(null); }}>Playback speed</MenuItem><MenuItem onClick={() => { setMoreAnchor(null); onAddPlaylist(); }}>Add to playlist</MenuItem><MenuItem onClick={() => { setMoreAnchor(null); onDownload(current); }}>Download audio</MenuItem></Menu>
      <Dialog open={mobile && Boolean(moreAnchor)} onClose={() => setMoreAnchor(null)} PaperProps={{ className: 'music-track-sheet' }} aria-label="Track options"><Box className="music-track-sheet-handle" /><Box className="music-track-sheet-identity"><img src={current.thumbnail || `/api/thumbnail/${current.id}`} alt="" /><span><strong dir="auto">{current.title}</strong><small dir="auto">{current.artist}</small></span></Box><button onClick={() => { setMoreAnchor(null); onLike(); }}>{liked ? 'Unlike song' : 'Like song'}</button><button onClick={() => { setMoreAnchor(null); onAddPlaylist(); }}>Add to playlist</button><button onClick={() => { setSleepAnchor(moreAnchor); setMoreAnchor(null); }}>Sleep timer</button><button onClick={() => { setSpeedAnchor(moreAnchor); setMoreAnchor(null); }}>Playback speed</button><button onClick={() => { setMoreAnchor(null); onDownload(current); }}>Download audio</button>{current.artistId && <button onClick={() => { setMoreAnchor(null); onArtist(current.artistId, current.artist); }}>Go to artist</button>}</Dialog>
      <Menu anchorEl={speedAnchor} open={Boolean(speedAnchor)} onClose={() => setSpeedAnchor(null)}>{rates.map((value) => <MenuItem key={value} selected={rate === value} onClick={() => { onRate(value); setSpeedAnchor(null); }}>{value}×</MenuItem>)}</Menu>
      <Menu anchorEl={sleepAnchor} open={Boolean(sleepAnchor)} onClose={() => setSleepAnchor(null)}>{[[0, 'Off'], [15, '15 minutes'], [30, '30 minutes'], [60, '60 minutes'], ['track', 'After this song']].map(([value, label]) => <MenuItem key={value} onClick={() => { onSleep(value); setSleepAnchor(null); }}>{label}</MenuItem>)}</Menu>
    </>}
  </>;
}
