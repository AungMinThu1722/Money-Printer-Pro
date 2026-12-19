# Money Printer Pro

A dark-mode short-form video remix studio that turns multiple YouTube Shorts links or uploaded videos into freshly shuffled `3–8s` clip cards, pairs them with your narration script via multilingual **Edge TTS**, auto-trims excess cards to match your target duration, mixes background music, burns in animated-style subtitles, and exports `1–4` downloadable MP4 variations with **FFmpeg**.

## Features

- **YouTube Shorts Downloads (`yt-dlp` + fallback)**: Fetches YouTube / YouTube Shorts URLs server-side via `yt-dlp` (with automatic fallback to `@distube/ytdl-core` if `yt-dlp` is not installed).
- **Chunked Local Video Uploads**: Drag-and-drop MP4/MOV/WebM clips uploaded in 3 MB chunks with live percentage progress and UTF-8/emoji filename support.
- **Auto-Split (`3–8s` Cards) & Manual Mix**: Splits videos into randomized short clip cards with thumbnails, lets you lock hooks, reorder or remove cards, and Fisher-Yates shuffles + auto-trims excess cards to fit `15s`, `30s`, `60s`, or `90s` targets.
- **Multilingual Edge TTS**: Preview and synthesize neural voices across English, Burmese (`my-MM`), Thai, Indonesian, Spanish, French, German, Japanese, Korean, Mandarin, Hindi, Arabic, and Portuguese with rate/pitch controls.
- **FFmpeg Rendering Pipeline**: Scales/crops to `9:16`, `16:9`, or `1:1` (`720p HD` / `1080p Full HD`), mixes voiceover with built-in ambient music tracks or custom uploads, burns in styled ASS subtitles (`Heavy`, `Kinetic`, `Minimal`, `Outline`) with multilingual font detection, and renders `1–4` unique shuffled variations per batch.
- **Browser-Only Project History**: Saves drafts, settings, and render history locally in `localStorage`.

## Local Setup

### 1. Install system tools (`yt-dlp` and `ffmpeg`)

- **macOS (Homebrew)**:
  ```bash
  brew install yt-dlp ffmpeg
  ```
- **Ubuntu / Debian**:
  ```bash
  sudo apt-get update && sudo apt-get install -y ffmpeg python3 curl
  sudo curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
  sudo chmod a+rx /usr/local/bin/yt-dlp
  ```
- **Windows (winget)**:
  ```powershell
  winget install yt-dlp.yt-dlp Gyan.FFmpeg
  ```

### 2. Run the app

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 3. Production build

```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

## Docker

```bash
docker build -t money-printer-pro .
docker run -p 3000:3000 money-printer-pro
```
