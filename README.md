# YTgrab

### Your server. Your YouTube. Your rules.

A self-hosted home for videos, music, and downloads.

Watch your favorite creators, discover music, build playlists, follow artists, and keep your favorite media on your own server — all through a single, modern interface.

No additional subscription. No third-party hosting required. Just you, your server, and the content you enjoy.

[Features](#features) · [Screenshots](#screenshots) · [Getting started](#getting-started) · [Configuration](#configuration)

---

## Meet YTgrab

YTgrab started with a simple idea: enjoying online media shouldn't mean giving up control over your experience.

Instead of juggling a video downloader, a music player, a collection of browser tabs, and a folder full of downloaded files, YTgrab brings everything together.

It runs on your hardware, stores your library on your filesystem, and gives you a dedicated interface for both watching and listening.

## Screenshots

### Watch

Your favorite creators, channels, and videos in one place.

Browse videos, follow channels, organize playlists, and watch directly from your browser.

<p align="center">
  <img src="docs/assets/ytgrab-watch-home-desktop-filmbaz.webp" alt="YTgrab Watch desktop" width="680">
  <img src="docs/assets/ytgrab-watch-home-mobile-filmbaz.webp" alt="YTgrab Watch mobile" width="190">
</p>

<p align="center">
  <img src="docs/assets/ytgrab-video-player-desktop-filmbaz.webp" alt="YTgrab video player" width="1000">
</p>

### Music

A dedicated music experience. Not just videos with the screen turned off.

Discover songs, explore albums, follow artists, create playlists, and listen with synchronized lyrics whenever available.

<p align="center">
  <img src="docs/assets/ytgrab-music-home-desktop-billie.webp" alt="YTgrab Music desktop" width="680">
  <img src="docs/assets/ytgrab-music-home-mobile-billie.webp" alt="YTgrab Music mobile" width="190">
</p>

<p align="center">
  <img src="docs/assets/ytgrab-music-player-desktop.webp" alt="YTgrab music player with lyrics" width="680">
  <img src="docs/assets/ytgrab-music-player-mobile.webp" alt="YTgrab mobile music player" width="190">
</p>

Two experiences. One application. Entirely self-hosted.

---

## Features

### Watch

- Search and browse YouTube videos.
- Follow your favorite channels.
- Create and manage video playlists.
- Watch videos directly in your browser.
- Download videos to your server.

### Listen

- Discover songs, albums, and artists.
- Build your own music library.
- Follow artists and save albums.
- Create and manage music playlists.
- Enjoy synchronized lyrics with a YouTube captions fallback.
- Automatically discover related tracks.
- Resume your playback queue and position.
- Prepare upcoming tracks while listening.

### Download

Your media doesn't have to disappear when you close a tab.

Download content directly to your server, keep permanent copies, and play compatible saved files through YTgrab.

Temporary playback files and permanent downloads are managed separately, so your library remains independent of stream-cache cleanup.

### Telegram

Away from your browser? Use the optional Telegram bot.

Search for content and request downloads directly from Telegram, with access restricted to your authorized accounts.

### System Health

Know what is happening on your server without leaving the application.

- CPU and memory usage
- Filesystem capacity
- Download and cache storage estimates
- Active background jobs
- CPU and memory history

Monitoring is designed to avoid unnecessary polling when the panel isn't visible.

---

## Built for self-hosting

YTgrab is designed for people who enjoy owning their infrastructure.

Whether you're running a homelab, a VPS, or a spare Linux machine, your installation remains under your control.

|                |                                    |
| -------------- | ---------------------------------- |
| Hosting        | Your own server                    |
| Media storage  | Your filesystem                    |
| Authentication | Private, password-protected access |
| Library        | Stored locally on your server      |
| Interface      | Desktop and mobile                 |
| License        | MIT                                |

## Getting started

### Prerequisites

Make sure your server has:

- Node.js 20.19 or newer
- npm
- An up-to-date version of yt-dlp
- FFmpeg
- A JavaScript runtime supported by yt-dlp

Node.js 22 or newer is recommended. If you're using an older Node.js version, install a supported Deno runtime for YouTube extraction.

### 1. Clone the repository

```bash
git clone https://github.com/mohammadsdg/ytgrab.git
cd ytgrab
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure your instance

```bash
cp .env.example .env
```

Open `.env` and configure your password and port:

```env
PORT=3000
YTGRAB_PASSWORD=your-strong-password
```

### 4. Build and start

```bash
npm run build
npm run start:web
```

Open `http://localhost:3000` in your browser, or use your configured server address and port.

That's it. Your own YTgrab instance is running.

For public internet access, use an HTTPS reverse proxy such as Nginx and restrict access appropriately.

## Telegram bot

The Telegram bot is completely optional. You can run YTgrab as a standalone web application without configuring Telegram.

To enable the bot, add the following to your `.env` file:

```env
YTGRAB_URL=http://localhost:3000
TELEGRAM_BOT_TOKEN=your-bot-token
ALLOWED_USER_IDS=your-telegram-user-id
```

Start the bot alongside your running web server:

```bash
npm run start:bot
```

Alternatively, build and launch both services together:

```bash
npm start
```

## Configuration

All configuration is managed through environment variables.

| Variable                 | Description                                        |
| ------------------------ | -------------------------------------------------- |
| `PORT`                   | Web server port.                                   |
| `YTGRAB_PASSWORD`        | Shared application password.                       |
| `YTGRAB_URL`             | Web server URL used by the Telegram bot.           |
| `TELEGRAM_BOT_TOKEN`     | Optional Telegram bot token.                       |
| `ALLOWED_USER_IDS`       | Comma-separated authorized Telegram user IDs.      |
| `YT_DLP_COOKIES`         | Path to a Netscape-format cookie file.             |
| `YT_DLP_USER_AGENT`      | Optional User-Agent for YouTube requests.          |
| `YT_DLP_PROXY`           | Optional outbound proxy for yt-dlp.                |
| `YT_DLP_PLAYER_CLIENT`   | Optional YouTube player client override.           |
| `YTGRAB_STREAM_CACHE_GB` | Stream-cache cleanup target in GiB. Defaults to 8. |

See [.env.example](.env.example) for the configuration template.

Never commit your `.env` file, exported cookies, or authentication credentials.

## How it works

YTgrab combines a React frontend with an Express backend, using yt-dlp and FFmpeg to handle media extraction and processing.

Music searches use catalog metadata. When you select a song, YTgrab resolves a matching YouTube source and prepares it for playback. Upcoming tracks are prepared in advance to reduce waiting between songs.

The Watch and Music interfaces share navigation but maintain independent playback experiences.

### Your data

Your installation uses two primary storage directories:

| Directory    | Contents                                                                               |
| ------------ | -------------------------------------------------------------------------------------- |
| `data/`      | Libraries, playlists, subscriptions, history, preferences, and temporary stream cache. |
| `downloads/` | Permanently saved media.                                                               |

Back up both directories before migrating or upgrading your installation.

Music playback position and queue state are stored in your browser and restored without automatically starting playback.

## Technology

- **React** — Web interface
- **Vite** — Frontend tooling
- **Node.js & Express** — Application server
- **yt-dlp** — Media extraction and downloads
- **FFmpeg** — Media processing
- **Telegram Bot API** — Optional remote access

## Development

Want to explore the code or make YTgrab your own?

```bash
npm install
npm run dev
```

Run the test suite:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

## Updating

Before updating, back up your `data/` and `downloads/` directories.

```bash
git pull
npm install
npm run build
```

Restart the web server and Telegram bot if enabled.

Always deploy the frontend and backend from the same revision.

## Troubleshooting

### YouTube playback or downloads fail

YouTube occasionally changes its extraction requirements and may challenge requests originating from hosting providers.

Make sure yt-dlp is up to date and test extraction directly on your server.

Depending on your hosting environment, you may need exported cookies, a supported JavaScript runtime, or a PO-token provider.

### Is YTgrab a YouTube mirror?

No. YTgrab is a self-hosted media client that relies on external content sources. Its ability to retrieve media depends on source availability and extraction compatibility.

### Is YTgrab intended for public hosting?

YTgrab currently uses shared-password authentication and is primarily intended for personal, private installations.

## Contributing

Bug reports, suggestions, and pull requests are welcome.

If you encounter an issue, include your environment, relevant logs, and steps to reproduce it. Never include passwords, tokens, or exported cookies.

If you find YTgrab useful, consider starring the repository. It helps other self-hosting enthusiasts discover the project.

## License

YTgrab is open-source software released under the [MIT License](LICENSE).

YTgrab is an independent project and is not affiliated with YouTube or Google. Use it responsibly and respect content rights and applicable terms.

---

<p align="center">
  <strong>Your media deserves a home of its own.</strong><br>
  Built for people who would rather host it themselves.
</p>
