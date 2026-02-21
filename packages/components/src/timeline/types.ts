export interface Track {
  id: string
  type: 'video' | 'audio' | 'overlay' | 'cut'
  name: string
  clips: ClipData[]
  muted: boolean
  visible: boolean
}

export interface ClipData {
  id: string
  trackId: string
  type: 'video' | 'audio' | 'text' | 'arrow' | 'rect' | 'cut'
  startTime: number
  duration: number
  sourceOffset: number
  sourceFileId: string
  cutRegions: Array<{
    id: string
    start: number
    end: number
  }>
  properties?: {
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
    posX?: number
    posY?: number
    waveformPeaks?: number[]
  }
}

export interface CutRegion {
  id: string
  start: number
  end: number
}

export type Clip = ClipData

export interface CutRegion {
  id: string
  start: number
  end: number
}