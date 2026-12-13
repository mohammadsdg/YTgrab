import { useState } from 'react';
import { Box, Button, CircularProgress, Dialog, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import { ArrowBackRounded, DownloadRounded, HeadphonesRounded, MoreHorizRounded, PlaylistAddRounded } from '@mui/icons-material';
import HlsPlayer from './HlsPlayer';
import { formatDuration, textDirection } from '../utils';

export default function PlaybackDialog({ player, closePlayer, playerQuality, setPlayerQuality, preparePlayback, playerStatus, setNotice, chooseVideoPlaylist, onPlayed, onListen, onDownload, onFollow, following, upNext = [], onPlayNext, onTime, onEnded, resumeAt = 0 }) {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const listen = () => { onListen?.(player); closePlayer(); };
  const save = () => { window.ytgrabPendingPlaylist = player; window.dispatchEvent(new CustomEvent('ytgrab:media-playlist', { detail: player })); };
  const selectQuality = (quality) => { setPlayerQuality(quality); preparePlayback(player, quality); setMenuAnchor(null); };
  return <Dialog open={Boolean(player)} onClose={closePlayer} fullWidth maxWidth="xl" PaperProps={{ className: 'player-dialog unified-video-page' }}>
    {player && <div className="video-page-shell">
      <header className="video-page-header"><IconButton aria-label="Close video" onClick={closePlayer}><ArrowBackRounded /></IconButton><div className="video-mode-switch" role="group" aria-label="Playback mode"><button className="active" aria-pressed="true">Video</button><button onClick={listen} aria-pressed="false">Audio</button></div></header>
      <div className="video-page-grid">
        <main className="video-page-main">
          <div className="video-page-screen">
            {playerStatus?.id === player.id && playerStatus.status === 'done'
              ? <HlsPlayer src={`${playerStatus.url}?v=1`} audioOnly={playerQuality === 'audio'} resumeAt={resumeAt} onTime={onTime} onEnded={onEnded} onPlayed={onPlayed} onError={(detail) => setNotice(`Playback failed: ${detail}`)} />
              : <Box className="player-preparing">{playerStatus?.status !== 'error' && <CircularProgress />}<Typography fontWeight={700}>{playerStatus?.status === 'waiting' ? 'Waiting for an available stream…' : playerStatus?.status === 'converting' ? 'Making it browser-friendly…' : playerStatus?.status === 'error' ? 'Could not prepare this video' : `Preparing video${playerStatus?.progress ? ` · ${Math.round(playerStatus.progress)}%` : '…'}`}</Typography>{playerStatus?.error && <Typography color="error" variant="body2">{playerStatus.error}</Typography>}</Box>}
          </div>
          <h1 className="video-page-title" dir={textDirection(player.title)}>{player.title}</h1>
          <div className="video-page-info"><div className="video-page-channel"><span className="video-channel-avatar">{(player.channel || 'Y')[0]}</span><div><strong dir={textDirection(player.channel)}>{player.channel || 'YouTube'}</strong></div>{player.channelId && <Button variant="outlined" onClick={() => onFollow?.(player)}>{following ? 'Following' : 'Follow'}</Button>}</div><div className="video-page-actions"><Button variant="contained" startIcon={<HeadphonesRounded />} onClick={listen}>Listen</Button><IconButton aria-label="Add to playlist" onClick={save}><PlaylistAddRounded /></IconButton><IconButton aria-label="More video options" onClick={(event) => setMenuAnchor(event.currentTarget)}><MoreHorizRounded /></IconButton></div></div>
        </main>
        <aside className="video-up-next"><h2>Up next</h2>{upNext.filter((item) => item.id !== player.id).slice(0, 8).map((video) => <button key={video.id} className="video-next-item" onClick={() => onPlayNext?.(video)}><span className="video-next-thumb"><img src={video.thumbnail || `/api/thumbnail/${video.id}`} alt="" />{video.duration != null && <small>{formatDuration(video.duration)}</small>}</span><span className="video-next-copy"><strong dir={textDirection(video.title)}>{video.title}</strong><small dir={textDirection(video.channel)}>{video.channel || 'YouTube'}</small></span></button>)}</aside>
      </div>
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)} PaperProps={{ className: 'download-menu' }}>
        <MenuItem onClick={() => { const trigger = menuAnchor; setMenuAnchor(null); chooseVideoPlaylist(player, trigger); }}>Add to video playlist</MenuItem>
        <MenuItem onClick={() => { const trigger = menuAnchor; setMenuAnchor(null); onDownload?.(player, trigger); }}><DownloadRounded fontSize="small" sx={{ mr: 1 }} />Download</MenuItem>
        {['480','720','1080'].map((quality) => <MenuItem key={quality} selected={quality === playerQuality} onClick={() => selectQuality(quality)}>{quality}p</MenuItem>)}
      </Menu>
    </div>}
  </Dialog>;
}
