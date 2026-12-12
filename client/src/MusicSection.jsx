import { useDestination } from './navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AddRounded, ArrowBackRounded, EditRounded, FavoriteRounded, HeadphonesRounded,
  LibraryMusicRounded, PlayArrowRounded, SearchRounded, ShuffleRounded
} from '@mui/icons-material';
import {
  Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, InputAdornment, Menu, MenuItem, Paper, TextField, Typography
} from '@mui/material';
import MusicPlayer from './music/MusicPlayer';
import SongRow, { time } from './music/MusicSongRow';
import useMusicPlayback from './music/useMusicPlayback';
import useArtworkPalette from './music/useArtworkPalette';
import VideoCard from './components/VideoCard';
import { cleanTrack } from './music/metadata.mjs';

const emptyLibrary = { liked: [], artists: [], albums: [], playlists: [], recent: [] };
const moods = [
  ['Late night', 'late night R&B'], ['Focus', 'instrumental focus'],
  ['Persian', 'Persian music'], ['Electronic', 'electronic music'],
  ['Acoustic', 'acoustic songs']
];

export default function MusicSection({ api, active, files = [], subscriptions = [], onVideoFollow, onVideoPlay, onVideoDownload, onVideoChannel, onVideoPlaylist, onOpenDownloads, onDownload, onNotice, onPlayerArtist }) {
  const [destination, openDestination, goBack] = useDestination('musicView');
  const view = destination?.view || 'home';
  const selectedList = destination?.list;
  const setView = next => {
    if (view !== next || selectedList) openDestination({ view: next });
  };
  const setSelectedList = list => list ? openDestination({ view: 'library', list }) : goBack();
  const [library, setLibrary] = useState(emptyLibrary);
  const libraryRef = useRef(emptyLibrary);
  const serverLibraryRef = useRef(emptyLibrary);
  const libraryRevisionRef = useRef(0);
  const pendingSavesRef = useRef(0);
  const saveChainRef = useRef(Promise.resolve());
  const [loaded, setLoaded] = useState(false);
  const [homeLoaded, setHomeLoaded] = useState(false);
  const [homeLoading, setHomeLoading] = useState(false);
  const [homeSongs, setHomeSongs] = useState([]);
  const [query, setQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState('all');
  const [searchCursor, setSearchCursor] = useState(-1);
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ytgrab_music_searches') || '[]').slice(0, 8); }
    catch { return []; }
  });
  const [results, setResults] = useState({ videos: [], songs: [], artists: [], albums: [] });
  const [searching, setSearching] = useState(false);
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  const searchRequestRef = useRef(0);
  const searchAbortRef = useRef(null);
  const searchCacheRef = useRef(new Map());
  const lastSearchedRef = useRef('');
  const [artistPage, setArtistPage] = useState(null);
  const [artistReleases, setArtistReleases] = useState(null);
  const [artistLoading, setArtistLoading] = useState(false);
  const artistRequestRef = useRef(0);
  const [albumPage, setAlbumPage] = useState(null);
  const [albumLoading, setAlbumLoading] = useState(false);
  const albumRequestRef = useRef(0);
  const [playlistOpen, openCreate, closeCreate] = useDestination('createPlaylist');
  const [playlistName, setPlaylistName] = useState('');
  const [playlistPickerSong, openPicker, closePicker] = useDestination('playlistPicker');
  const setPlaylistPickerSong = song => song ? openPicker(song) : closePicker();
  const [renameOpen, openRename, closeRename] = useDestination('renamePlaylist');
  const setRenameOpen = value => value ? openRename(true) : closeRename();
  const [renameName, setRenameName] = useState('');
  const [menu, setMenu] = useState(null);
  useEffect(() => {
    if (loaded) return;
    api('/api/music/library').then(({ library: saved, revision }) => {
      const next = { ...emptyLibrary, ...saved, liked: (saved?.liked || []).map(cleanTrack), recent: (saved?.recent || []).map(cleanTrack), playlists: (saved?.playlists || []).map((list) => ({ ...list, tracks: (list.tracks || []).map(cleanTrack) })) };
      libraryRef.current = next;
      serverLibraryRef.current = next;
      libraryRevisionRef.current = revision || 0;
      setLibrary(next);
      setLoaded(true);
    }).catch((error) => { onNotice(error.message); setLoaded(true); });
  }, [loaded]);

  useEffect(() => {
    if (!active || !loaded || homeLoaded || library.recent.length || library.liked.length) return;
    setHomeLoaded(true);
    setHomeLoading(true);
    api('/api/music/search?q=music&type=songs')
      .then((data) => setHomeSongs((data.items || []).map(cleanTrack)))
      .catch((error) => onNotice(error.message))
      .finally(() => setHomeLoading(false));
  }, [active, loaded, homeLoaded]);

  const updateLibrary = (change) => {
    const next = change(libraryRef.current);
    libraryRef.current = next;
    setLibrary(next);
    pendingSavesRef.current += 1;
    saveChainRef.current = saveChainRef.current.catch(() => {}).then(async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = change(serverLibraryRef.current);
        const response = await fetch('/api/music/library', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ library: candidate, revision: libraryRevisionRef.current })
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) window.dispatchEvent(new Event('ytgrab:unauthorized'));
        if (response.status === 409) {
          serverLibraryRef.current = { ...emptyLibrary, ...data.library };
          libraryRevisionRef.current = data.revision;
          continue;
        }
        if (!response.ok) throw new Error(data.error || 'Could not save music library.');
        serverLibraryRef.current = { ...emptyLibrary, ...data.library };
        libraryRevisionRef.current = data.revision;
        return;
      }
      throw new Error('Library changed repeatedly. Please try again.');
    }).catch((error) => onNotice(`Could not save music library: ${error.message}`))
      .finally(() => {
        pendingSavesRef.current -= 1;
        if (pendingSavesRef.current === 0) {
          libraryRef.current = serverLibraryRef.current;
          setLibrary(serverLibraryRef.current);
        }
      });
  };

  const search = async (term = query) => {
    const value = term.trim();
    if (!value) { searchAbortRef.current?.abort(); setSearching(false); return; }
    lastSearchedRef.current = value.toLowerCase();
    setQuery(value);
    setView('search');
    const request = ++searchRequestRef.current;
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const cached = searchCacheRef.current.get(value.toLowerCase());
    setResults(cached || { videos: [], songs: [], artists: [], albums: [] });
    setSearchUnavailable(false);
    setSearching(true);
    const next = { videos: [], songs: [], artists: [], albums: [] };
    const attempts = await Promise.allSettled(['videos', 'songs', 'artists', 'albums'].map((type) =>
      api(type === 'videos' ? `/api/search?q=${encodeURIComponent(value)}&page=1` : `/api/music/search?q=${encodeURIComponent(value)}&type=${type}`, { signal: controller.signal }).then((data) => {
        next[type] = type === 'videos' ? data.results || [] : type === 'songs' ? (data.items || []).map(cleanTrack) : data.items || [];
        if (request === searchRequestRef.current) setResults({ ...next });
        return data;
      })
    ));
    if (request !== searchRequestRef.current) return;
    if (attempts.every((item) => item.status === 'rejected')) onNotice('Music search is unavailable. Try again.');
    else {
      setResults(next);
      setSearchUnavailable(attempts.some((item) => item.status === 'fulfilled' && item.value.unavailable));
      searchCacheRef.current.set(value.toLowerCase(), next);
      if (searchCacheRef.current.size > 12) searchCacheRef.current.delete(searchCacheRef.current.keys().next().value);
      setRecentSearches((old) => {
        const updated = [value, ...old.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(0, 8);
        localStorage.setItem('ytgrab_music_searches', JSON.stringify(updated));
        return updated;
      });
    }
    setSearching(false);
  };

  useEffect(() => {
    if (!active || view !== 'search' || !query.trim() || query.trim().toLowerCase() === lastSearchedRef.current) return undefined;
    const timer = setTimeout(() => search(query), 250);
    return () => clearTimeout(timer);
  }, [query, view, active]);

  const openArtist = (id, name = '') => id && openDestination({ view: 'artist', id, name });
  const openAlbum = album => openDestination({ view: 'album', album });

  const loadArtist = async (id, fallbackName) => {
    if (!id) return;
    const request = ++artistRequestRef.current;
    setArtistPage({ artist: { id, name: fallbackName || 'Artist', image: `/api/channel-avatar/${id}` }, songs: [] });
    setArtistReleases(null);
    setArtistLoading(true);
    try { const data = await api(`/api/music/artists/${encodeURIComponent(id)}`); if (request === artistRequestRef.current) setArtistPage({ ...data, songs: (data.songs || []).map(cleanTrack) }); }
    catch (error) { if (request === artistRequestRef.current) onNotice(error.message); }
    finally { if (request === artistRequestRef.current) setArtistLoading(false); }
    api(`/api/music/artists/${encodeURIComponent(id)}/releases`)
      .then((data) => { if (request === artistRequestRef.current) setArtistReleases(data); }).catch(() => {});
  };

  const loadAlbum = async (album) => {
    const request = ++albumRequestRef.current;
    setAlbumPage({ album, songs: [] });
    setAlbumLoading(true);
    try {
      const data = await api(`/api/music/albums/${encodeURIComponent(album.id)}`);
      if (request === albumRequestRef.current) setAlbumPage({ ...data, songs: data.songs.map((song) => cleanTrack({ ...song, album: song.album || data.album.title })) });
    }
    catch (error) { if (request === albumRequestRef.current) onNotice(error.message); }
    finally { if (request === albumRequestRef.current) setAlbumLoading(false); }
  };

  useEffect(() => {
    if (view === 'artist') loadArtist(destination.id, destination.name);
    if (view === 'album') loadAlbum(destination.album);
    return () => { ++artistRequestRef.current; ++albumRequestRef.current; };
  }, [view, destination?.id, destination?.album?.id]);

  const toggleFollow = (artist) => updateLibrary((old) => ({ ...old,
    artists: old.artists.some((item) => item.id === artist.id)
      ? old.artists.filter((item) => item.id !== artist.id)
      : [artist, ...old.artists]
  }));

  const toggleLike = (song) => {
    const alreadyLiked = libraryRef.current.liked.some((item) => item.id === song.id);
    updateLibrary((old) => ({ ...old,
      liked: old.liked.some((item) => item.id === song.id)
        ? old.liked.filter((item) => item.id !== song.id)
        : [song, ...old.liked]
    }));
    onNotice(alreadyLiked ? 'Removed from liked songs.' : 'Added to liked songs.');
  };

  const toggleSaveAlbum = (album) => updateLibrary((old) => ({ ...old,
    albums: old.albums.some((item) => item.id === album.id)
      ? old.albums.filter((item) => item.id !== album.id)
      : [album, ...old.albums]
  }));

  const {
    queue, current, streamState, playing, setPlaying, onAudioTimeUpdate, onAudioPlay, onAudioPause, onAudioWaiting, onAudioError, elapsed, setElapsed,
    duration, setDuration, shuffle, repeat, rate, setRate,
    volume, setVolume, muted, setMuted, sleep, lyrics, lyricsLoading, lyricsOffsets,
    setLyricsOffsets, audioRef, prepare, playSong, playCollection, toggleShuffle, cycleRepeat,
    playQueue, step, moveQueue, removeQueue, addToQueue, selectVideo, syncVideoTime, clearUpcoming, showLyrics, seek, closePlayer,
    setSleepTimer, cancelPreparation
  } = useMusicPlayback({ api, active, onNotice, onToggleLike: toggleLike, onPlayed: (song) => updateLibrary((old) => ({
    ...old, recent: [song, ...old.recent.filter((item) => item.id !== song.id)].slice(0, 100)
  })) });
  useEffect(() => {
    const asTrack = (video) => video && ({ ...video, artist: video.artist || video.channel || video.uploader, thumbnail: video.thumbnail || `/api/thumbnail/${video.id}` });
    const playVideoAudio = (event) => { const track = asTrack(event.detail); if (track?.id) { window.ytgrabPendingAudio = null; playSong(track, [track]); } };
    const queueVideoAudio = (event) => { const track = asTrack(event.detail); if (track?.id) { window.ytgrabPendingQueue = null; addToQueue(track); onNotice('Added to queue.'); } };
    const selectVideoItem = (event) => { const track = asTrack(event.detail); if (track?.id) { window.ytgrabPendingVideo = null; selectVideo(track); } };
    const updateVideoTime = (event) => syncVideoTime(event.detail?.position, event.detail?.duration);
    const advanceQueue = () => step(1, true);
    const openMediaPlaylist = (event) => { const track = asTrack(event.detail); if (track?.id && loaded) { window.ytgrabPendingPlaylist = null; setPlaylistPickerSong(track); } };
    window.addEventListener('ytgrab:audio-play', playVideoAudio);
    window.addEventListener('ytgrab:audio-queue', queueVideoAudio);
    window.addEventListener('ytgrab:video-select', selectVideoItem);
    window.addEventListener('ytgrab:video-time', updateVideoTime);
    window.addEventListener('ytgrab:queue-next', advanceQueue);
    window.addEventListener('ytgrab:media-playlist', openMediaPlaylist);
    if (window.ytgrabPendingAudio) playVideoAudio({ detail: window.ytgrabPendingAudio });
    if (window.ytgrabPendingVideo) selectVideoItem({ detail: window.ytgrabPendingVideo });
    if (window.ytgrabPendingQueue) queueVideoAudio({ detail: window.ytgrabPendingQueue });
    if (window.ytgrabPendingPlaylist) openMediaPlaylist({ detail: window.ytgrabPendingPlaylist });
    return () => { window.removeEventListener('ytgrab:audio-play', playVideoAudio); window.removeEventListener('ytgrab:audio-queue', queueVideoAudio); window.removeEventListener('ytgrab:video-select', selectVideoItem); window.removeEventListener('ytgrab:video-time', updateVideoTime); window.removeEventListener('ytgrab:queue-next', advanceQueue); window.removeEventListener('ytgrab:media-playlist', openMediaPlaylist); };
  }, [playSong, addToQueue, selectVideo, syncVideoTime, step, onNotice, loaded]);
  const artworkPalette = useArtworkPalette(current);
  const [ambientLayers, setAmbientLayers] = useState([artworkPalette, artworkPalette]);
  const [ambientIndex, setAmbientIndex] = useState(0);
  useEffect(() => {
    setAmbientLayers((layers) => layers.map((colors, index) => index === 1 - ambientIndex ? artworkPalette : colors));
    setAmbientIndex(1 - ambientIndex);
  }, [artworkPalette]);

  const createPlaylist = () => {
    const name = playlistName.trim();
    if (!name) return;
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const song = playlistOpen?.song;
    updateLibrary((old) => ({ ...old, playlists: [...old.playlists, { id, name, tracks: song ? [song] : [] }] }));
    setPlaylistName(''); closeCreate();
  };

  const addToPlaylist = (id, song) => {
    if (libraryRef.current.playlists.find((list) => list.id === id)?.tracks.some((item) => item.id === song.id)) {
      setMenu(null); onNotice('Already in this playlist.'); return;
    }
    updateLibrary((old) => ({ ...old, playlists: old.playlists.map((list) => list.id === id && !list.tracks.some((item) => item.id === song.id)
      ? { ...list, tracks: [...list.tracks, song] } : list) }));
    setMenu(null);
    onNotice('Added to playlist.');
  };

  const removeFromPlaylist = (id, song) => {
    updateLibrary((old) => ({ ...old, playlists: old.playlists.map((list) => list.id === id
      ? { ...list, tracks: list.tracks.filter((item) => item.id !== song.id) } : list) }));
    setMenu(null);
  };

  const deletePlaylist = (id) => {
    if (!window.confirm('Delete this playlist?')) return;
    updateLibrary((old) => ({ ...old, playlists: old.playlists.filter((list) => list.id !== id) }));
    setSelectedList(null);
  };

  const renamePlaylist = () => {
    const name = renameName.trim();
    if (!name || !selectedList || selectedList === 'liked') return;
    updateLibrary((old) => ({ ...old, playlists: old.playlists.map((list) => list.id === selectedList ? { ...list, name } : list) }));
    setRenameOpen(false);
  };

  const movePlaylistTrack = (from, to) => {
    const movingId = libraryRef.current.playlists.find((list) => list.id === selectedList)?.tracks[from]?.id;
    const afterId = libraryRef.current.playlists.find((list) => list.id === selectedList)?.tracks[to]?.id;
    if (!movingId || !afterId) return;
    updateLibrary((old) => ({ ...old, playlists: old.playlists.map((list) => {
      if (list.id !== selectedList) return list;
      const tracks = [...list.tracks];
      const fromIndex = tracks.findIndex((item) => item.id === movingId);
      const targetIndex = tracks.findIndex((item) => item.id === afterId);
      if (fromIndex < 0 || targetIndex < 0) return list;
      const [moving] = tracks.splice(fromIndex, 1);
      tracks.splice(targetIndex, 0, moving);
      return { ...list, tracks };
    }) }));
  };


  const currentList = selectedList === 'liked' ? library.liked : selectedList === 'recent' ? library.recent : library.playlists.find((list) => list.id === selectedList)?.tracks || [];
  const personalMix = [...new Map([...library.liked, ...library.recent].map((song) => [song.id, song])).values()];
  const continueSongs = [...new Map([...library.recent, ...homeSongs].map((song) => [song.id, song])).values()].slice(0, 8);
  const quickPickSongs = personalMix.length ? personalMix : homeSongs;
  const matchingPlaylists = library.playlists.filter((list) => list.name.toLowerCase().includes(query.trim().toLowerCase()));
  const searchSongs = searchFilter === 'all' || searchFilter === 'songs' ? results.songs : [];
  const searchVideos = searchFilter === 'all' || searchFilter === 'videos' ? results.videos || [] : searchFilter === 'podcasts' ? (results.videos || []).filter((item) => /podcast|radio|episode/i.test(`${item.title} ${item.channel}`)) : [];
  const searchArtists = searchFilter === 'all' || searchFilter === 'artists' ? results.artists : [];
  const searchAlbums = searchFilter === 'all' || searchFilter === 'albums' ? results.albums : [];
  const searchPlaylists = searchFilter === 'all' || searchFilter === 'playlists' ? matchingPlaylists : [];
  const recentAudioDownloads = files.filter((file) => file.quality === 'audio' || /\.(m4a|mp3|aac|opus|ogg)$/i.test(file.name)).slice(0, 6);
  const row = (song, index, source, reorder = false) => <SongRow key={song.id} {...{ song, index, current, playing }}
    liked={library.liked.some((item) => item.id === song.id)} onPlay={(item) => playSong(item, source)}
    onArtist={openArtist} onLike={toggleLike} onDownload={onDownload}
    onMenu={(item, anchor) => setMenu({ song: item, anchor })}
    onMove={reorder ? movePlaylistTrack : undefined} count={source.length} />;

  return <Box className="music-section">
    <div className="music-ambient" aria-hidden="true">{ambientLayers.map((colors, index) => <div key={index} className={`music-ambient-layer ${ambientIndex === index ? 'active' : ''}`}>{colors.map((color, at) => <span key={at} className="music-ambient-blob" style={{ '--blob-color': color }} />)}</div>)}</div>
    <Box className="music-navigation"><Box className="music-subnav">
      {[['home', 'Listen'], ['library', 'Your library']].map(([id, label]) => <button key={id} className={view === id ? 'active' : ''} onClick={() => { setView(id); }}>{label}</button>)}
    </Box><button className={`music-search-trigger ${view === 'search' ? 'active' : ''}`} onClick={() => setView('search')} aria-label="Search music"><SearchRounded fontSize="small" /><span>Search music</span></button></Box>

    {view === 'home' && <>
      <h1 className="music-home-greeting">{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}</h1>
      {!!quickPickSongs.length && <section className="music-quick-picks"><h2>Quick picks</h2><div>{quickPickSongs.slice(0, 6).map((song) => <button key={song.id} onClick={() => playSong(song, quickPickSongs)}><img src={song.thumbnail || `/api/thumbnail/${song.id}`} alt="" /><span dir="auto">{song.title}</span><PlayArrowRounded /></button>)}</div></section>}
      {!!continueSongs.length && <section className="music-continue-row"><h2>Continue listening</h2><div className="music-continue-scroller">{continueSongs.map((song) => <button key={song.id} onClick={() => playSong(song, continueSongs)}><img src={song.thumbnail || `/api/thumbnail/${song.id}`} alt="" /><strong dir="auto">{song.title}</strong><span dir="auto">{song.artist}</span></button>)}</div></section>}
      {!!library.recent.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>Recently played</Typography><Box className="music-song-list">{library.recent.slice(0, 6).map((song, index) => row(song, index, library.recent))}</Box></Box>}

      {!!library.liked.length && <Box className="music-block"><Box className="music-section-line"><Typography variant="h5" fontWeight={700}>Liked songs</Typography><Button onClick={() => { setSelectedList('liked'); }}>See all</Button></Box><Box className="music-art-grid">{library.liked.slice(0, 6).map((song) => <button key={song.id} className="music-art-card" onClick={() => playSong(song, library.liked)}><img src={song.thumbnail} alt="" /><strong dir="auto">{song.title}</strong><span dir="auto">{song.artist}</span></button>)}</Box></Box>}
      {!!library.playlists.length && <Box className="music-block"><Box className="music-section-line"><Typography variant="h5" fontWeight={700}>Your playlists</Typography><Button onClick={() => setView('library')}>See all</Button></Box><Box className="music-home-playlists">{library.playlists.slice(0, 6).map((list) => <button key={list.id} onClick={() => { setSelectedList(list.id); }}>{list.tracks[0]?.thumbnail ? <img src={list.tracks[0].thumbnail} alt="" /> : <LibraryMusicRounded />}<span><strong dir="auto">{list.name}</strong><small>{list.tracks.length} songs</small></span></button>)}</Box></Box>}
      {!!recentAudioDownloads.length && <Box className="music-block"><Box className="music-section-line"><Typography variant="h5" fontWeight={700}>Recent downloads</Typography><Button onClick={onOpenDownloads}>See all</Button></Box><Box className="music-downloads-row">{recentAudioDownloads.map((file) => <button key={file.name} onClick={onOpenDownloads}>{file.thumbnail ? <img src={file.thumbnail} alt="" /> : <LibraryMusicRounded />}<strong dir="auto">{file.title || file.name}</strong><span dir="auto">{file.channel || 'Saved music'}</span></button>)}</Box></Box>}
      {!!library.albums.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>Saved albums</Typography><Box className="music-art-grid">{library.albums.slice(0, 6).map((album) => <button key={album.id} className="music-art-card" onClick={() => openAlbum(album)}>{album.thumbnail ? <img src={album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<strong dir="auto">{album.title}</strong><span dir="auto">{album.artist}</span></button>)}</Box></Box>}
      {!!library.artists.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>Artists you follow</Typography><Box className="music-artists">{library.artists.map((artist) => <button key={artist.id} onClick={() => openArtist(artist.id, artist.name)}><Avatar src={artist.image} /><span dir="auto">{artist.name}</span></button>)}</Box></Box>}
      <Box className="music-block"><Typography variant="h5" fontWeight={700}>Explore a sound</Typography><Box className="music-moods">{moods.map(([name, term]) => <button key={name} onClick={() => search(term)}>{name}<SearchRounded fontSize="small" /></button>)}</Box></Box>
      {!library.recent.length && !library.liked.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>From the catalog</Typography>{homeSongs.length ? <Box className="music-song-list">{homeSongs.slice(0, 12).map((song, index) => row(song, index, homeSongs))}</Box> : <Box className="music-loading">{homeLoading ? <CircularProgress size={24} /> : 'Search for music to fill this space.'}</Box>}</Box>}
    </>}

    {view === 'search' && <Box className="music-block music-search-view">
      <Typography variant="h5" fontWeight={700}>Search music</Typography>
      <TextField autoFocus fullWidth value={query} onChange={(event) => { const value = event.target.value; searchAbortRef.current?.abort(); ++searchRequestRef.current; lastSearchedRef.current = ''; setSearching(false); setSearchCursor(-1); setResults({ videos: [], songs: [], artists: [], albums: [] }); setSearchUnavailable(false); setQuery(value); }} onKeyDown={(event) => { if (['ArrowDown', 'ArrowUp'].includes(event.key) && results.songs.length) { event.preventDefault(); setSearchCursor((index) => Math.max(-1, Math.min(results.songs.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))); } else if (event.key === 'Enter') { if (searchCursor >= 0 && results.songs[searchCursor]) playSong(results.songs[searchCursor], results.songs); else search(); } }} placeholder="Videos, songs, artists, albums" inputProps={{ dir: 'auto', 'aria-label': 'Search media' }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded /></InputAdornment> }} />
      <Box className="music-search-filters" role="group" aria-label="Filter results">{[['all','All'],['videos','Videos'],['songs','Songs'],['artists','Artists'],['albums','Albums'],['playlists','Playlists'],['podcasts','Podcasts']].map(([id,label]) => <button key={id} className={searchFilter === id ? 'active' : ''} aria-pressed={searchFilter === id} onClick={() => setSearchFilter(id)}>{label}</button>)}</Box>
      {!query && !!recentSearches.length && <Box className="music-recent-searches"><Typography variant="subtitle2">Recent searches</Typography>{recentSearches.map((term) => <button key={term} onClick={() => search(term)}>{term}</button>)}<button className="clear" onClick={() => { setRecentSearches([]); localStorage.removeItem('ytgrab_music_searches'); }}>Clear</button></Box>}
      {searching && <Box className="music-search-skeletons" aria-label="Searching music" aria-busy="true"><span /><span /><span /></Box>}
      {!searching && searchUnavailable && <Typography color="text.secondary" variant="body2">Some catalog results are unavailable from YouTube Music right now.</Typography>}
      <>
        {searchFilter === 'all' && !!results.songs.length && <Box className="music-top-result"><Typography variant="h6">Top result</Typography><button onClick={() => playSong(results.songs[0], results.songs)}><img src={results.songs[0].thumbnail} alt="" /><span><strong dir="auto">{results.songs[0].title}</strong><small dir="auto">{results.songs[0].artist}</small></span><PlayArrowRounded /></button></Box>}
        {!!searchVideos.length && <><Typography variant="h6" fontWeight={700}>{searchFilter === 'podcasts' ? 'Podcasts' : 'Videos'}</Typography><Box className="video-grid">{searchVideos.map((video) => <VideoCard key={video.id} video={video} subscriptions={subscriptions} onFollow={onVideoFollow} onPlay={onVideoPlay} onDownload={onVideoDownload} onChannel={onVideoChannel} onPlaylist={onVideoPlaylist} />)}</Box></>}
        {!!searchSongs.length && <><Typography variant="h6" fontWeight={700}>Songs</Typography><Box className="music-song-list">{searchSongs.map((song, index) => <Box key={song.id} className={searchCursor === index ? 'music-search-cursor' : ''}>{row(song, index, results.songs)}</Box>)}</Box></>}
        {!!searchArtists.length && <><Typography variant="h6" fontWeight={700}>Artists</Typography><Box className="music-artists">{searchArtists.map((artist) => <button key={artist.id} onClick={() => openArtist(artist.id, artist.name)}><Avatar src={artist.image} /><span dir="auto">{artist.name}</span></button>)}</Box></>}
        {!!searchAlbums.length && <><Typography variant="h6" fontWeight={700}>Albums</Typography><Box className="music-art-grid">{searchAlbums.map((album) => <button key={album.id} className="music-art-card" onClick={() => openAlbum(album)}>{album.thumbnail ? <img src={album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<strong dir="auto">{album.title}</strong><span dir="auto">{album.artist}</span></button>)}</Box></>}
        {!!query.trim() && !!searchPlaylists.length && <><Typography variant="h6" fontWeight={700}>Your playlists</Typography><Box className="music-home-playlists">{searchPlaylists.map((list) => <button key={list.id} onClick={() => setSelectedList(list.id)}>{list.tracks[0]?.thumbnail ? <img src={list.tracks[0].thumbnail} alt="" /> : <LibraryMusicRounded />}<span><strong dir="auto">{list.name}</strong><small>{list.tracks.length} songs</small></span></button>)}</Box></>}
        {!searching && !searchVideos.length && !searchArtists.length && !searchAlbums.length && !searchSongs.length && (!query.trim() || !searchPlaylists.length) && <Box className="music-empty"><SearchRounded /><Typography>{query.trim() ? 'No results found. Try a different name or spelling.' : 'Search videos, songs, artists, albums, and your playlists.'}</Typography></Box>}
      </>
    </Box>}

    {view === 'artist' && artistPage && <>
      <Button startIcon={<ArrowBackRounded />} className="back-button" onClick={goBack}>Back</Button>
      <Paper className="music-artist-hero" elevation={0} style={artistPage.artist.banner ? { '--artist-background': `linear-gradient(90deg, rgba(16,12,22,.94), rgba(16,12,22,.7)), url("${artistPage.artist.banner}")` } : undefined}><Avatar src={artistPage.artist.image}>{artistPage.artist.name[0]}</Avatar><Box><Typography variant="overline" color="primary">ARTIST</Typography><Typography variant="h3" fontWeight={800} dir="auto">{artistPage.artist.name}</Typography>{artistPage.artist.followers != null && <Typography color="text.secondary">{artistPage.artist.followers.toLocaleString()} followers</Typography>}</Box><Box className="music-collection-actions"><Button variant={library.artists.some((item) => item.id === artistPage.artist.id) ? 'outlined' : 'contained'} onClick={() => toggleFollow(artistPage.artist)}>{library.artists.some((item) => item.id === artistPage.artist.id) ? 'Following' : 'Follow artist'}</Button><Button disabled={!artistPage.songs.length} startIcon={<PlayArrowRounded />} onClick={() => playCollection(artistPage.songs)}>Play</Button><Button className="music-artist-shuffle" aria-label="Shuffle artist songs" disabled={!artistPage.songs.length} startIcon={<ShuffleRounded />} onClick={() => playCollection(artistPage.songs, true)}>Shuffle</Button></Box></Paper>
      {artistPage.artist.description && <Typography className="music-artist-description" dir="auto">{artistPage.artist.description}</Typography>}
      {!!artistReleases?.albums?.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>Albums</Typography><Box className="music-art-grid">{artistReleases.albums.map((album) => <button key={album.id} className="music-art-card" onClick={() => openAlbum(album)}>{album.thumbnail ? <img src={album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<strong dir="auto">{album.title}</strong><span>{album.year || ''}</span></button>)}</Box></Box>}
      {!!artistReleases?.singles?.length && <Box className="music-block"><Typography variant="h5" fontWeight={700}>Singles & EPs</Typography><Box className="music-art-grid">{artistReleases.singles.map((album) => <button key={album.id} className="music-art-card" onClick={() => openAlbum(album)}>{album.thumbnail ? <img src={album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<strong dir="auto">{album.title}</strong><span>{album.year || ''}</span></button>)}</Box></Box>}
      <Box className="music-block"><Typography variant="h5" fontWeight={700}>Songs</Typography>{artistLoading ? <Box className="music-loading"><CircularProgress /></Box> : artistPage.songs.length ? <Box className="music-song-list">{artistPage.songs.map((song, index) => row(song, index, artistPage.songs))}</Box> : <Box className="music-empty">No songs were available for this artist.</Box>}</Box>
    </>}

    {view === 'album' && albumPage && <>
      <Button startIcon={<ArrowBackRounded />} className="back-button" onClick={goBack}>Back</Button>
      <Paper className="music-artist-hero music-album-hero" elevation={0}>{albumPage.album.thumbnail ? <img src={albumPage.album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<Box><Typography variant="overline" color="primary">ALBUM</Typography><Typography variant="h3" fontWeight={800} dir="auto">{albumPage.album.title}</Typography><Box className="music-album-metadata"><button className="music-album-artist-link" dir="auto" disabled={!albumPage.songs[0]?.artistId} onClick={() => openArtist(albumPage.songs[0].artistId, albumPage.album.artist)}>{albumPage.album.artist}</button><Typography color="text.secondary" dir="auto">{albumPage.album.year ? `${albumPage.album.year} · ` : ''}{albumPage.songs.length} songs {albumPage.songs.some((song) => song.duration) ? `· ${time(albumPage.songs.reduce((sum, song) => sum + (song.duration || 0), 0))}` : ''}</Typography></Box><Box className="music-collection-actions"><Button variant="contained" disabled={!albumPage.songs.length} startIcon={<PlayArrowRounded />} onClick={() => playCollection(albumPage.songs)}>Play album</Button><Button variant="outlined" disabled={!albumPage.songs.length} startIcon={<ShuffleRounded />} onClick={() => playCollection(albumPage.songs, true)}>Shuffle</Button><Button onClick={() => toggleSaveAlbum(albumPage.album)}>{library.albums.some((item) => item.id === albumPage.album.id) ? 'Saved' : 'Save album'}</Button></Box></Box></Paper>
      <Box className="music-block"><Typography variant="h5" fontWeight={700}>Tracks</Typography>{albumLoading ? <Box className="music-loading"><CircularProgress /></Box> : albumPage.songs.length ? <Box className="music-song-list">{albumPage.songs.map((song, index) => row(song, index, albumPage.songs))}</Box> : <Box className="music-empty">No tracks were available for this album.</Box>}</Box>
    </>}

    {view === 'library' && <Box className="music-block">
      <Box className="music-library-heading">
        <Box><Typography variant="h5" fontWeight={700}>Your library</Typography><Typography color="text.secondary">Liked songs, followed artists, and playlists.</Typography></Box>
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => openCreate({})}>New playlist</Button>
      </Box>
      {!selectedList && <>
        <Box className="music-library-grid">
          <button onClick={() => setSelectedList('liked')}><FavoriteRounded /><strong>Liked songs</strong><small>{library.liked.length} songs</small></button>
          <button onClick={() => setSelectedList('recent')}><HeadphonesRounded /><strong>Recently played</strong><small>{library.recent.length} songs</small></button>
          {library.playlists.map((list) => <button key={list.id} onClick={() => setSelectedList(list.id)}>
            {list.tracks[0]?.thumbnail ? <img src={list.tracks[0].thumbnail} alt="" /> : <LibraryMusicRounded />}
            <strong dir="auto">{list.name}</strong><small>{list.tracks.length} songs</small>
          </button>)}
        </Box>
        {!!library.artists.length && <><Typography variant="h6" fontWeight={700}>Following</Typography><Box className="music-artists">{library.artists.map((artist) => <button key={artist.id} onClick={() => openArtist(artist.id, artist.name)}><Avatar src={artist.image} /><span dir="auto">{artist.name}</span></button>)}</Box></>}
        {!!library.albums.length && <><Typography variant="h6" fontWeight={700}>Saved albums</Typography><Box className="music-art-grid">{library.albums.map((album) => <button key={album.id} className="music-art-card" onClick={() => openAlbum(album)}>{album.thumbnail ? <img src={album.thumbnail} alt="" /> : <Box className="music-album-placeholder"><LibraryMusicRounded /></Box>}<strong dir="auto">{album.title}</strong><span dir="auto">{album.artist}</span></button>)}</Box></>}
      </>}
      {selectedList && <>
        <Button startIcon={<ArrowBackRounded />} className="back-button" onClick={goBack}>Back</Button>
        <Box className="music-library-heading music-playlist-title">
          <Box><Typography variant="h5" fontWeight={800} dir="auto">{selectedList === 'liked' ? 'Liked songs' : selectedList === 'recent' ? 'Recently played' : library.playlists.find((list) => list.id === selectedList)?.name}</Typography><Typography color="text.secondary">{currentList.length} songs{selectedList === 'recent' ? ' · latest first' : ' · your order'}</Typography></Box>
          <Box className="music-playlist-actions">
            <Button variant="contained" startIcon={<PlayArrowRounded />} disabled={!currentList.length} onClick={() => playCollection(currentList)}>Play</Button>
            <Button variant="outlined" startIcon={<ShuffleRounded />} disabled={!currentList.length} onClick={() => playCollection(currentList, true)}>Shuffle</Button>
            {selectedList === 'recent' && <Button color="error" disabled={!library.recent.length} onClick={() => { if (window.confirm('Clear your listening history?')) updateLibrary((old) => ({ ...old, recent: [] })); }}>Clear history</Button>}
            {selectedList !== 'liked' && selectedList !== 'recent' && <><IconButton aria-label="Rename playlist" title="Rename playlist" onClick={() => { setRenameName(library.playlists.find((list) => list.id === selectedList)?.name || ''); setRenameOpen(true); }}><EditRounded /></IconButton><Button color="error" onClick={() => deletePlaylist(selectedList)}>Delete</Button></>}
          </Box>
        </Box>
        {currentList.length ? <Box className="music-song-list">{currentList.map((song, index) => row(song, index, currentList, selectedList !== 'liked' && selectedList !== 'recent'))}</Box> : <Box className="music-empty">No songs here yet. Find one and add it.</Box>}
      </>}
    </Box>}

    {createPortal(<MusicPlayer
      current={current} artworkGlow={artworkPalette[0]} queue={queue} audioRef={audioRef} streamState={streamState} playing={playing}
      elapsed={elapsed} duration={duration} shuffle={shuffle} repeat={repeat} rate={rate} volume={volume} muted={muted} sleep={sleep}
      lyrics={lyrics} lyricsLoading={lyricsLoading} lyricsOffset={lyricsOffsets[current?.id] || 0}
      liked={Boolean(current && library.liked.some((item) => item.id === current.id))}
      onTimeUpdate={onAudioTimeUpdate}
      onEnded={() => step(1, true)} onPlay={onAudioPlay} onPause={onAudioPause} onWaiting={onAudioWaiting} onError={onAudioError}
      onToggle={() => streamState === 'preparing' ? cancelPreparation() : (streamState === 'error' || streamState === 'idle') && current ? prepare(current) : setPlaying((value) => !value)} onNext={() => step(1)} onPrevious={() => step(-1)} onSeek={seek}
      onShuffle={toggleShuffle} onRepeat={cycleRepeat}
      onRate={setRate} onVolume={(value) => { setVolume(value); setMuted(false); }} onMute={() => setMuted((value) => !value)} onSleep={setSleepTimer}
      onLyrics={showLyrics} onLyricsOffset={(value) => current && setLyricsOffsets((old) => ({ ...old, [current.id]: Math.max(-60, Math.min(60, value)) }))}
      onLike={() => current && toggleLike(current)} onDownload={onDownload} onArtist={onPlayerArtist} onAddPlaylist={() => setPlaylistPickerSong(current)}
      onPlayQueue={playQueue} onMoveQueue={moveQueue} onRemoveQueue={removeQueue} onClearUpcoming={clearUpcoming} onClose={closePlayer}
    />, document.body)}

    <Menu anchorEl={menu?.anchor || null} open={Boolean(menu)} onClose={() => setMenu(null)}>
      <MenuItem onClick={() => { toggleLike(menu.song); setMenu(null); }}>{library.liked.some((item) => item.id === menu?.song.id) ? 'Remove from liked songs' : 'Save to liked songs'}</MenuItem>
      <MenuItem onClick={() => { addToQueue(menu.song, true); setMenu(null); onNotice('Playing next.'); }}>Play next</MenuItem>
      <MenuItem onClick={() => { addToQueue(menu.song); setMenu(null); onNotice('Added to queue.'); }}>Add to queue</MenuItem>
      <MenuItem onClick={() => { onDownload(menu.song); setMenu(null); }}>Download best audio</MenuItem>
      {view === 'library' && selectedList && !['liked', 'recent'].includes(selectedList) && <MenuItem onClick={() => removeFromPlaylist(selectedList, menu.song)}>Remove from this playlist</MenuItem>}
      {library.playlists.map((list) => <MenuItem key={list.id} onClick={() => addToPlaylist(list.id, menu.song)}>Add to {list.name}</MenuItem>)}
      <MenuItem onClick={() => { openCreate({ song: menu.song }); setMenu(null); }}>New playlist with this song</MenuItem>
    </Menu>
    <Dialog open={Boolean(playlistOpen)} onClose={closeCreate} fullWidth maxWidth="xs"><DialogTitle>New playlist</DialogTitle><DialogContent><TextField autoFocus fullWidth label="Playlist name" value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && createPlaylist()} inputProps={{ maxLength: 100 }} /></DialogContent><DialogActions><Button className="return-control" onClick={closeCreate}>Cancel</Button><Button variant="contained" onClick={createPlaylist}>Create</Button></DialogActions></Dialog>
    <Dialog open={Boolean(playlistPickerSong)} onClose={() => setPlaylistPickerSong(null)} fullWidth maxWidth="xs"><DialogTitle>Add to playlist</DialogTitle><DialogContent className="music-playlist-picker">{library.playlists.map((list) => <Button key={list.id} onClick={() => { addToPlaylist(list.id, playlistPickerSong); setPlaylistPickerSong(null); }}>{list.name}</Button>)}<Button startIcon={<AddRounded />} onClick={() => openCreate({ song: playlistPickerSong })}>New playlist</Button></DialogContent></Dialog>
    <Dialog open={Boolean(renameOpen)} onClose={() => setRenameOpen(false)} fullWidth maxWidth="xs"><DialogTitle>Rename playlist</DialogTitle><DialogContent><TextField autoFocus fullWidth label="Playlist name" value={renameName} onChange={(event) => setRenameName(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && renamePlaylist()} inputProps={{ maxLength: 100 }} /></DialogContent><DialogActions><Button className="return-control" onClick={() => setRenameOpen(false)}>Cancel</Button><Button variant="contained" onClick={renamePlaylist}>Save</Button></DialogActions></Dialog>

  </Box>;
}
