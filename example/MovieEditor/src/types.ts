// ============================================================
// Project
// ============================================================

export interface Project {
    id: string;
    name: string;
    createdAt: number;
    updatedAt: number;
    mediaFiles: MediaFileInfo[];
}

export interface MediaFileInfo {
    id: string;
    name: string;
    type: 'video' | 'audio';
    durationSec: number;
    width?: number;
    height?: number;
    sizeBytes: number;
}

// ============================================================
// Timeline & Tracks
// ============================================================

export interface EditData {
    projectId: string;
    timeline: Timeline;
}

export interface Timeline {
    totalDuration: number;
    tracks: Track[];
    fps: number;
}

export interface Track {
    id: string;
    type: TrackType;
    name: string;
    clips: Clip[];
    muted: boolean;
    visible: boolean;
}

export type TrackType = 'video' | 'audio' | 'overlay';

export interface Clip {
    id: string;
    trackId: string;
    type: ClipType;
    startTime: number;        // position on timeline (seconds)
    duration: number;          // display duration (seconds)
    sourceOffset: number;      // offset in source media (seconds)
    sourceFileId: string;      // OPFS file reference
    cutRegions: CutRegion[];   // non-destructive cut regions
    properties: ClipProperties;
}

export type ClipType = 'video' | 'audio' | 'text' | 'arrow' | 'rect';

export interface CutRegion {
    id: string;
    start: number;  // relative to source (seconds)
    end: number;    // relative to source (seconds)
}

// ============================================================
// Clip properties
// ============================================================

export interface ClipProperties {
    // Text
    text?: string;
    fontSize?: number;
    fontColor?: string;
    fontFamily?: string;
    // Arrow
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
    arrowColor?: string;
    arrowWidth?: number;
    // Rectangle
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    strokeColor?: string;
    strokeWidth?: number;
    fillColor?: string;
    // Common overlay positioning
    posX?: number;
    posY?: number;
}

// ============================================================
// Events
// ============================================================

export type TimelineEventType =
    | 'trackAdded'
    | 'trackRemoved'
    | 'trackUpdated'
    | 'clipAdded'
    | 'clipRemoved'
    | 'clipUpdated'
    | 'cutRegionAdded'
    | 'cutRegionRemoved'
    | 'currentTimeChanged'
    | 'zoomChanged'
    | 'durationChanged'
    | 'playStateChanged'
    | 'selectionChanged';

export interface TimelineEvent {
    type: TimelineEventType;
    data?: unknown;
}

// ============================================================
// App State
// ============================================================

export type AppScreen = 'project-list' | 'editor';

export interface AppState {
    currentScreen: AppScreen;
    currentProjectId: string | null;
}
