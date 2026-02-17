export interface Clip {
  id: string
  trackId: string
  type: 'video' | 'audio' | 'text' | 'arrow' | 'rect'
  startTime: number
  duration: number
  sourceOffset: number
  sourceFileId: string
}

export interface Track {
  id: string
  type: 'video' | 'audio' | 'overlay'
  name: string
  clips: ClipData[]
  muted: boolean
  visible: boolean
}

export type ClipData = {
  id: string
  trackId: string
  type: 'video' | 'audio' | 'text' | 'arrow' | 'rect'
  startTime: number
  duration: number
  sourceOffset: number
  sourceFileId: string
}
