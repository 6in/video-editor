# Current System Functional Specification

## 1. System Overview
This is a browser-based video editing application (Movie Editor) built with **Vite**, **TypeScript**, and **Vanilla JS**.
It uses **FFmpeg.wasm** for media processing and **OPFS (Origin Private File System)** for efficient file handling.

## 2. Architecture

### 2.1 Core Components
- **Main Entry (`main.ts`)**: Initializes the application, handles project list vs editor switching.
- **Timeline State (`TimelineState.ts`)**: Manages the data model (`Project`, `Timeline`, `Track`, `Clip`) and emits events.
- **Timeline UI (`TimelineUI.ts`)**: Handles rendering of the timeline using DOM manipulation and Canvas (for the ruler). Manages user interactions (drag & drop, selection, playback).
- **File Management**: Uses `FileHandle` and OPFS to store raw media files.

### 2.2 Data Model (`types.ts`)
- **Project**: Root entity.
- **Timeline**: Contains a list of `Track`s and global settings (FPS).
- **Track**: Can be of type `video`, `audio`, or `overlay`. Contains a list of `Clip`s.
- **Clip**: Represents a media segment or overlay object.
    - Properties: `startTime`, `duration`, `sourceOffset` (for media), `cutRegions`.
    - Types: `video`, `audio`, `text`, `arrow`, `rect`.

## 3. Key Features

### 3.1 Media Management
- Import video/audio files.
- Files are saved to OPFS.
- Thumbnails are generated for video.

### 3.2 Timeline Operations
- **Tracks**:
    - Fixed structure: Base Video/Audio track + 3 Overlay tracks.
    - Track visibility toggling.
    - Mute functionality.
- **Clips**:
    - **Placement**: Drag and drop from media library to timeline (Basic implementation).
    - **Selection**: Click to select.
    - **Movement**:
        - Dragging horizontally to change time.
        - **Keyboard Track Switching**: `ArrowUp` / `ArrowDown` to move selected clip between compatible tracks.
    - **Trimming**: Drag edges to trim start/end.
    - **Split**: `Cmd+B` to split selected clip at playhead.
    - **Delete**: `Backspace` / `Delete` to remove selected clip.

### 3.3 Overlays
- **Text**: Editable text content, font size, color.
- **Shapes**: Rectangle (Stroke/Fill), Arrow.
- **Positioning**: X/Y coordinates on the preview canvas.

### 3.4 Preview & Playback
- HTML5 Video element used for preview.
- Syncs with timeline `currentTime`.
- **Canvas Overlay**: Renders overlay objects (Text, Shapes) on top of video.

### 3.5 Export
- Uses `FFmpeg.wasm`.
- Renders the timeline to a single MP4 file.
- Handles overlay rendering by drawing to canvas and capturing stream/frames (Implementation in progress/partial).

## 4. Known Issues (Current Status)
- **Drag & Drop**: Vanilla JS implementation is fragile.
    - Moving clips often causes full timeline re-renders (mitigated by debounce, but still heavy).
    - Selection loss on complex interactions.
    - "Flashing" during UI updates.
- **Keyboard Navigation**:
    - Moving clips between tracks sometimes fails on first keypress (Race condition suspected).
- **State/UI Sync**: Manual event listeners in `TimelineUI` make code hard to maintain and prone to bugs where UI state deviates from `TimelineState`.

## 5. Technology Stack
- **Build Tool**: Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS (via `index.css` & PostCSS)
- **Media Engine**: FFmpeg.wasm (v0.12)
- **Icons**: Lucide
