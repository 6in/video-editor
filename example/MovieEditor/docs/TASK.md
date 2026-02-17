# Movie Editor - Task Tracker

## Planning
- [x] Research technologies (ffmpeg.wasm, OPFS, MediaRecorder)
- [x] Create implementation plan
- [x] User review & approval

## Phase 1: Project Foundation
- [x] Initialize Vite project with TypeScript
- [x] Install dependencies (ffmpeg.wasm, etc.)
- [x] Set up project structure and design system (CSS)
- [x] Configure dev server with COOP/COEP headers

## Phase 2: OPFS Storage Layer
- [x] Implement OPFS file manager utility
- [x] Project CRUD operations
- [x] Video file storage/retrieval
- [x] Edit data (JSON) persistence

## Phase 3: Screen Recording
- [x] getUserMedia / getDisplayMedia integration
- [x] MediaRecorder with WebM output
- [x] Recording UI (start/stop/pause)
- [x] Save recording to OPFS

## Phase 4: Timeline & Track System
- [x] Data model for timeline, tracks, clips
- [x] Timeline UI component (horizontal scrollable)
- [x] Track rendering (video, audio, overlay tracks)
- [/] Clip selection, drag, resize
- [/] Cut region management (non-destructive)

## Phase 5: Canvas Preview
- [x] Canvas-based video frame rendering
- [x] Playhead position sync with timeline
- [x] Frame-by-frame navigation controls
- [x] Play/pause with requestAnimationFrame loop

## Phase 6: Overlay Elements
- [x] Text overlay (position, duration, style)
- [x] Arrow overlay (start/end points, duration)
- [x] Rectangle overlay (position, size, duration)
- [/] Overlay property editor panel
- [x] Canvas rendering of overlays

## Phase 7: FFmpeg Export
- [x] FFmpeg.wasm initialization
- [x] Build FFmpeg filter graph from edit data
- [x] Refine visual styles (Aspect ratio fixed, font loading fixed)

## Phase 10: Timeline Usability Improvements (Priority)
- [x] **Navigation & Zoom**
    - [x] Mouse Wheel: Horizontal Scroll (or Shift+Wheel)
    - [x] Alt + Wheel: Cursor-centric Zoom (Max Zoom increased to 500)
    - [x] Ctrl + Wheel: Vertical Scroll
    - [x] Fit to Screen (Initial load & Resize)
- [/] **Snapping System**
    - [x] Magnetic alignment to Clip Edges
    - [x] Magnetic alignment to Playhead
    - [x] Visual Guide (Blue line)
- [x] **Clip Trimming (Resize)**
    - [x] Edge detection (Cursor change)
    - [x] Trim Start (Left edge)
    - [x] Trim End (Right edge)
    - [x] Snapping support
- [ ] **Track Headers**
    - [ ] Implement V1/A1 Headers
    - [ ] Lock / Visibility Toggles
- [ ] **Advanced Editing Logic**
    - [ ] Linked Selection (V+A)
    - [ ] Marquee Selection (DragBox)
    - [ ] Ripple Delete (Shift+Delete)
    - [ ] Ripple Trim (Shift+Drag Edge)

## Phase 12: Overlay Direct Manipulation (Canvas)
- [/] **Canvas Interaction**
    - [x] Select Overlay (Text/Arrow/Rect) by clicking on Canvas
    - [x] Drag to Move (Position)
    - [x] Resize Handles (Scale)
    - [x] Drag Arrow Start/End Points
- [/] **Property Editing**
    - [x] Double-click Text to Edit content
    - [x] Properties Panel (Color, Font, Size) - Fixed persistence

## Phase 11: Advanced Timeline Features (Slide Analysis)
- [ ] Linked Selection (V+A)
- [ ] Marquee Selection (Drag to select multiple)
- [ ] Snapping System (Magnetic alignment)
- [x] Burn in overlay elements
- [x] Export to MP4 with progress indicator

## Phase 8: Polish & Integration
- [x] Project manager screen (list, create, delete)
- [x] Video import from file
- [x] Tailwind CSS migration
- [x] Custom modal dialogs (replacing system prompts/alerts)
- [x] Chrome recording fix (disabled screen audio, added stop button)
- [x] Recording stop button with auto-save to timeline
- [x] Error handling and edge cases
- [/] Responsive layout adjustments
- [x] UI Improvements (Selection, Split, Delete, Track Visibility)
- [/] Responsive layout adjustments
- [ ] Final testing
- [x] Documentation
    - [x] README.md created
    - [x] PMI Reflection Document created (`docs/furikaeri/fix-export-issues-pmi.md`)
    - [x] Slash Command `/furikaeri` created

## UI Polish
- [x] **Improve Arrow Rendering**
    - [x] Implement "swept-back" arrowhead style.
    - [x] Add subtle drop shadow for better visibility on video.

## UI Layout Restructuring
- [x] **Stacked Layout Implementation**
    - [x] Remove Source/Effects and Project/Assets panels.
    - [x] Create Flex Column layout (Preview -> Toolbar -> Timeline).
- [x] **Horizontal Property Toolbar**
    - [x] Refactor PropertyPanel to use horizontal flex layout.
    - [x] Compact input styles.
    - [x] Consolidate with main Toolbar.

## Multiple Overlay Tracks & Drag/Drop
- [ ] **Timeline State Updates**
    - [ ] Initialize 4 Overlay Tracks (`Overlay 1` - `4`).
    - [ ] Implement `moveClipToTrack` logic.
- [ ] **Timeline UI Updates**
    - [/] Implement Shift+Drag for track switching. (ABANDONED by user request - moved to Keyboard controls)
    - [x] track Y-position detection (gated by Shift).
    - [x] Fix overlay compatibility check (allow text/image on all overlay tracks).
    - [x] Increase track header width to 180px.
    - [x] **[NEW] Keyboard Track Switching**
        - [x] Implement Arrow Up/Down handlers to move selected clip between Overlay tracks.
        - [x] Fix selection loss and timeline flashing during keyboard move (Debounce Render).
    - [ ] **[BUG] Keyboard Track Switching Flake**
        - [x] Reproduce "Two presses required" issue.
        - [-] Diagnose root cause (Race condition? Focus? State?).
        - [-] Fix and Verify.
- [x] **Documentation for Handover**
    - [x] Create Current System Functional Specification (`docs/current_system_spec.md`).
    - [x] Create React Migration Requirements & Design (`docs/react_migration_plan.md`).
    - [ ] Update `handleAddOverlay` to target top-most or first available track.
- [ ] **Verification**
    - [ ] Verify tracks are created.
    - [ ] Verify dragging clips between tracks works.
    - [ ] Verify default add position.
