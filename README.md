# YTgrab

YTgrab is a self-hosted web application for browsing YouTube videos, listening to music, and managing downloads. It runs an Express server and a React client, with an optional Telegram bot.

<p>
  <img src="docs/assets/ytgrab-music-desktop.png" alt="YTgrab music library on desktop" width="720">
  <img src="docs/assets/ytgrab-player-mobile.png" alt="YTgrab music player on mobile" width="195">
</p>

The music library and player on desktop and mobile. The Watch section shares the navigation and keeps its own video playback controls.

## Features

- Search and watch videos, follow channels, and organize video playlists.
- Search the music catalog, save songs and albums, follow artists, and manage playlists and a playback queue. Selecting a song puts it first in the queue; related tracks fill an otherwise empty queue.
- View synchronized lyrics when available, with a fallback to YouTube captions.
- Download media to the server and play compatible saved files directly.
- Check CPU, memory, storage, and job activity from Settings.
- Use the optional Telegram bot to search and request downloads.

## Requirements

- Node.js 20.19 or later and npm.
- A current `yt-dlp` installation and FFmpeg on the server's `PATH`.
- A JavaScript runtime supported by `yt-dlp` for YouTube extraction. With Node.js below 22, install a supported Deno runtime as well.

YouTube may challenge requests from hosting providers. Depending on the server and current YouTube requirements, `yt-dlp` may need exported cookies or a PO-token provider. Verify access with `yt-dlp` on the server if search or playback fails.

## Installation

```bash
npm install
cp .env.example .env
```

Set a strong `YTGRAB_PASSWORD` and the desired `PORT` in `.env`, then build and start the web server:

```bash
npm run build
npm run start:web
```

Open `http://localhost:3000`, or use the port configured in `.env`. For access over the internet, put the application behind an HTTPS reverse proxy and restrict access appropriately. The application uses a shared password; treat its session and any exported YouTube cookies as secrets.

To run the optional Telegram bot, set `YTGRAB_URL`, `TELEGRAM_BOT_TOKEN`, and `ALLOWED_USER_IDS` in `.env`. Run `npm run start:bot` alongside the web server, or use `npm start` to build and start both processes.

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | Port used by the web server. |
| `YTGRAB_PASSWORD` | Shared password for the web application and bot API session. |
| `YTGRAB_URL` | Web server URL used by the Telegram bot. |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token. |
| `ALLOWED_USER_IDS` | Comma-separated numeric Telegram user IDs. |
| `YT_DLP_COOKIES` | Optional path to a Netscape-format cookie file. |
| `YT_DLP_USER_AGENT` | Optional User-Agent associated with the exported cookies. |
| `YT_DLP_PROXY` | Optional outbound proxy for `yt-dlp`. |
| `YT_DLP_PLAYER_CLIENT` | Optional YouTube player client override. |
| `YTGRAB_STREAM_CACHE_GB` | Temporary stream-cache cleanup target in GiB; defaults to 8. |

See [.env.example](.env.example) for the configuration template. Keep `.env` and cookie files private.

## Data and playback

`data/` contains libraries, playlists, subscriptions, history, preferences, and the temporary stream cache. `downloads/` contains saved media. Back up both directories before upgrading or moving an installation.

Compatible saved audio is served through an authenticated route. Music searches use catalog metadata; playback resolves a matching YouTube source and prepares audio with `yt-dlp` and FFmpeg. The next queued track is prepared while the current track plays. Watch videos use video playback only. Temporary stream entries are subject to cache cleanup; permanent downloads are managed separately. The music queue and playback position are stored in the browser and restored without autoplay.

System Health is available in Settings. It reports sampled CPU usage, memory, filesystem capacity, storage estimates, and active jobs. Metrics refresh while the panel is visible; directory scans are cached and bounded. On Linux, memory usage uses `MemAvailable` where available. Host figures and available cgroup limits are shown separately when supported.

## Development and updates

```bash
npm run dev        # API and Vite development server
npm test           # Node.js test suite
npm run build      # Production frontend
```

For an update, back up `data/` and `downloads/`, update the code, run `npm install` and `npm run build`, then restart the web server and bot if used. Deploy the frontend and backend from the same revision.

## License

[MIT](LICENSE)
