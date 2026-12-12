# Unified media redesign

Watch and Music now share one shell, navigation, and Search entry point. Desktop has a sidebar and persistent player; mobile has a compact Watch/Music switch and a floating navigation dock. Search groups video and music results behind one field and includes filters for videos, songs, artists, albums, saved playlists, and podcasts.

Music Home uses quick picks and horizontally scrolling listening cards. Watch cards emphasize thumbnails, show saved progress, and move secondary actions to hover or a menu. The video page has a responsive player layout, an Up next column, quality controls, saved resume position, and a Listen action. Listen and Add to queue on Watch cards use the persistent audio player and its saved queue. The original video HLS path, download handlers, subscriptions, and authentication remain in place.

## Verification

- `npm test`: 11 passing tests.
- `npm run build`: passed after the shell, player, search, and Watch phases.
- Earlier desktop and mobile captures remain in `artifacts/ux-review/` and `docs/assets/`.

## Open visual review

The browser access host was unavailable during this work. A local headless Edge capture was also rejected by automatic approval review when launching the browser process. Fresh after screenshots and a rendered comparison at 1440 × 900 and 390 × 844 could not be completed. Capture those views before treating the mockup match as final.

## Remaining integration

Video playback now selects its item in the saved media queue; switching to Listen keeps that queue and resume position. Videos can be saved to Music playlists alongside songs. The video surface still uses its existing HLS player, and older video playlists remain separate for compatibility. Migrating those older playlists into the shared library needs another pass with migration and end-to-end playback checks.
