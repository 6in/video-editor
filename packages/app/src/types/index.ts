export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  mediaFiles: MediaFileInfo[]
}

export interface MediaFileInfo {
  id: string
  name: string
  type: 'video' | 'audio'
  durationSec: number
  width?: number
  height?: number
  sizeBytes: number
}

export interface CropRegion {
  x: number
  y: number
  width: number
  height: number
}

export interface EditData {
  projectId: string
  timeline: Timeline
  overlays: OverlayData[]
  videoFileName?: string
  videoDuration?: number
  overlayCoordSpace?: 'video' | 'display' | 'ratio'
  cropRegion?: CropRegion | null
}

export interface OverlayData {
  id: string
  type: 'rect' | 'arrow' | 'text'
  x: number
  y: number
  width: number
  height: number
  properties: ClipProperties
}

export interface Timeline {
  totalDuration: number
  tracks: Track[]
  fps: number
}

export interface Track {
  id: string
  type: TrackType
  name: string
  clips: Clip[]
  muted: boolean
  visible: boolean
}

export type TrackType = 'video' | 'audio' | 'overlay' | 'cut'

export interface Clip {
  id: string
  trackId: string
  type: ClipType
  startTime: number
  duration: number
  sourceOffset: number
  sourceFileId: string
  cutRegions: CutRegion[]
  properties: ClipProperties
}

export type ClipType = 'video' | 'audio' | 'text' | 'arrow' | 'rect' | 'cut'

export interface CutRegion {
  id: string
  start: number
  end: number
}

export interface ClipProperties {
  text?: string
  fontSize?: number
  fontColor?: string
  fontFamily?: string
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  arrowColor?: string
  arrowWidth?: number
  arrowStrokeColor?: string
  arrowStrokeWidth?: number
  x?: number
  y?: number
  width?: number
  height?: number
  textStrokeColor?: string
  textStrokeWidth?: number
  strokeColor?: string
  strokeWidth?: number
  fillColor?: string
  borderRadius?: number
  posX?: number
  posY?: number
  waveformPeaks?: number[]
}

export type AppScreen = 'project-list' | 'editor'

export interface ExportProgress {
  phase: 'loading' | 'processing' | 'complete' | 'error'
  progress: number
  message: string
}
