import { useState } from 'react';
import { Box, IconButton, Menu, MenuItem, Paper, Typography } from '@mui/material';
import { DownloadRounded, MoreHorizRounded, PlayArrowRounded } from '@mui/icons-material';
import { formatDuration, textDirection } from '../utils';

export default function VideoCard({ video, subscriptions = [], onFollow, onPlay, onDownload, onChannel, onPlaylist, progress = 0, watched = false }) {
  const [anchor, setAnchor] = useState(null);
  const following = subscriptions.some((item) => item.id === video.channelId);
  const ageDays = video.timestamp ? Math.max(0, Math.floor((Date.now() / 1000 - Number(video.timestamp)) / 86400)) : null;
  const ageLabel = ageDays == null ? '' : ageDays < 1 ? 'Today' : ageDays < 7 ? `${ageDays}d ago` : ageDays < 30 ? `${Math.floor(ageDays / 7)}w ago` : `${Math.floor(ageDays / 30)}mo ago`;
  const action = (callback) => () => { const trigger = anchor; setAnchor(null); callback(trigger); };
  return <Paper className={`video-card ${watched ? 'is-watched' : ''}`} elevation={0}>
    <Box className="video-thumb-frame">
      <Box component="button" className="thumb-wrap" onClick={() => onPlay(video)} aria-label={`Play ${video.title}`}>
        <img src={video.thumbnail || `/api/thumbnail/${video.id}`} alt="" loading="lazy" />
        <Box className="play-bubble"><PlayArrowRounded /></Box>
      </Box>
      {video.duration != null && <span className="duration">{formatDuration(video.duration)}</span>}
      {progress > 0 && <span className="video-progress" style={{ '--video-progress': `${Math.min(100, Math.max(0, progress * 100))}%` }} />}
      <div className="video-hover-actions">
        <IconButton onClick={(event) => onDownload(video, event.currentTarget)} aria-label={`Download ${video.title}`}><DownloadRounded /></IconButton>
      </div>
    </Box>
    <Box className="video-copy">
      <Typography className="video-title" dir={textDirection(video.title)}>{video.title}</Typography>
      <div className="video-meta-row"><div className="video-meta"><button dir={textDirection(video.channel)} className="channel-link" onClick={() => video.channelId && onChannel(video.channelId)}>{video.channel || 'YouTube'}</button>{ageLabel && <span> · {ageLabel}</span>}</div><IconButton className="video-more" aria-label={`More options for ${video.title}`} onClick={(event) => setAnchor(event.currentTarget)}><MoreHorizRounded /></IconButton></div>
    </Box>
    <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} PaperProps={{ className: 'download-menu' }}>
      <MenuItem onClick={action((trigger) => onPlaylist(video, trigger))}>Add to video playlist</MenuItem>
      <MenuItem onClick={action((trigger) => onDownload(video, trigger))}><DownloadRounded fontSize="small" sx={{ mr: 1 }} />Download</MenuItem>
      {video.channelId && <MenuItem onClick={action(() => onFollow(video))}>{following ? 'Unfollow' : 'Follow'} {video.channel}</MenuItem>}
    </Menu>
  </Paper>;
}
