# React Migration Requirements & Design

## 1. Goal
Refactor the UI layer of the Movie Editor from Vanilla JS to React.js to improve rendering performance, stability of complex interactions (like drag & drop), and maintainability.

## 2. Requirements Definition

### 2.1 Functional Requirements (Parity)
- All existing features must be preserved:
    - Main Project List / Editor View switching.
    - Timeline rendering (Tracks, Clips, Playhead).
    - File import & management (OPFS).
    - Playback (Video Element + Overlay Canvas).
    - Export (FFmpeg.wasm).

### 2.2 Non-Functional Requirements
- **Performance**: Eliminate "flashing" or full re-renders during drag/drop.
- **Maintainability**: Separate UI logic from data logic using React components and hooks.
- **Stability**: Robust state synchronization between `TimelineState` (Store) and UI.

## 3. Basic Design

### 3.1 Architecture Overview
- **Store**: Maintain `TimelineState.ts` as the single source of truth but wrap it in a React Context or Zustand store to provide reactive updates to components.
- **Views**:
    - `App.tsx`: Main router/switcher.
    - `Editor.tsx`: Main editor layout.
    - `Timeline.tsx`: Container for tracks.
    - `Track.tsx`: Renders a single track.
    - `Clip.tsx`: Renders a single clip.
    - `Preview.tsx`: Handles video playback and canvas overlay.

### 3.2 Key Libraries
- **React**: Core UI library.
- **dnd-kit** (or **react-draggable** / **react-beautiful-dnd**):
    - **Selection**: `dnd-kit` is modern, modular, and supports virtual lists if needed.
    - Use for Drag & Drop of clips between tracks and for resizing/trimming.
- **lucide-react**: Icons.
- **Tailwind CSS**: Continue using for styling.

### 3.3 State Management Strategy
- **`TimelineContext`**:
    - Wraps the existing `TimelineState` instance.
    - Subscribes to `TimelineState` events (`clipAdded`, `timeUpdated`, etc.) and forces React updates where necessary (or uses `useSyncExternalStore`).
    - Exposes actions: `addClip`, `moveClip`, `selectClip`.

### 3.4 Component Hierarchy
```
App
├── ProjectList
└── Editor
    ├── Header (Export, Home)
    ├── MainArea
    │   ├── Sidebar (Media Library)
    │   ├── PreviewArea
    │   │   ├── VideoPlayer (HTMLVideoElement)
    │   │   └── OverlayCanvas (HTMLCanvasElement)
    │   └── PropertiesPanel (Selected Clip Context)
    └── TimelineArea
        ├── TimeRuler
        ├── TrackList
        │   ├── TrackHeader (Mute, Visible)
        │   └── TrackLane
        │       └── Clip (Draggable)
        └── Playhead
```

### 3.5 Migration Phases

#### Phase 1: Setup & Shell
1.  Install React, React DOM, types.
2.  Configure Vite for React (plugin-react).
3.  Create `App.tsx` and move the "Project Selection" vs "Editor" logic to React state.

#### Phase 2: Timeline Componentization
1.  Create `Timeline` component.
2.  Implement `Track` and `Clip` components.
3.  Connect to `TimelineState` to render read-only data first.

#### Phase 3: Interaction & DnD
1.  Implement `dnd-kit` for clip dragging.
2.  Replace the Vanilla JS drag logic in `TimelineUI`.
3.  Implement Selection and Resizing logic.

#### Phase 4: Preview & Overlay
1.  Port the preview logic (`updatePreview`, `renderOverlay`) to a `Preview` component using `useRef` for Video/Canvas.
2.  Ensure sync with `TimelineContext`.

#### Phase 5: Cleanup
1.  Remove `TimelineUI.ts` (the class).
2.  Refactor `main.ts` to simply mount the React root.

## 4. Specific Considerations
- **Event Listeners**: The `TimelineState` emits standard events. React components should subscribe in `useEffect` or via `useSyncExternalStore`.
- **Canvas Overlay**: The overlay drawing logic (arrows, text) can remain as imperative code (helper functions) called by the `Preview` component's render loop, or be converted to a retained-mode canvas library (like `react-konva`) if complex interactivity (drag on preview) is desired later. For now, keeping the drawing functions is fine.
