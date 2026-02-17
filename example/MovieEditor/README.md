# Movie Editor - Browser-based Video Editor

A powerful video editor that runs entirely in the browser using FFmpeg.wasm, OPFS, and WebCodecs.

## Features

- **Timeline Editing**: Multi-track video and audio editing with drag-and-drop.
- **Screen Recording**: Record your screen and camera directly into the timeline.
- **Client-side Export**: Export projects to MP4 video files without server-side processing.
- **Local File System**: Uses OPFS (Origin Private File System) for efficient file storage.
- **Text & Overlays**: Add text, arrows, and shapes to your videos.

## Getting Started

### Prerequisites

- Node.js (v18 or later recommended)
- Google Chrome or Edge (browsers with full OPFS and SharedArrayBuffer support)

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. **Setup Fonts** (Required for text overlay):

This project uses Japanese fonts for text overlays. You must download the font file separately as it is not included in the repository due to size.

```bash
npm run setup-fonts
```

This command downloads `NotoSansJP-Regular.otf` to `public/fonts/`.

### Running Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## Notes

- **SharedArrayBuffer**: This app uses `SharedArrayBuffer` for FFmpeg.wasm. The dev server is configured to send the necessary COOP/COEP headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`).
- **Exporting**: Video export is CPU intensive. Please be patient while exporting.
