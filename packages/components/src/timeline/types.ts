export interface Track {
  id: string
  type: 'video' | 'audio' | 'overlay'
  name: string
  clips: ClipData[]
  muted: boolean
  visible: boolean
}

export interface ClipData {
  id: string
  trackId: string
  type: 'video' | 'audio' | 'text' | 'arrow' | 'rect'
  startTime: number
  duration: number
  sourceOffset: number
  sourceFileId: string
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
    x?: number
    y?: number
    width?: number
    height?: number
    strokeColor?: string
    strokeWidth?: number
    fillColor?: string
    posX?: number
    posY?: number
  }

// For backward compatibility
export type Clip = ClipData