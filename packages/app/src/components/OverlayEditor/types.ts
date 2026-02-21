import type { ClipProperties, ClipType, CropRegion } from '@/types'

export interface Overlay {
  id: string
  type: ClipType
  x: number
  y: number
  width: number
  height: number
  properties: ClipProperties
}

export interface OverlayEditorProps {
  overlays: Overlay[]
  selectedId: string | null
  width: number
  height: number
  videoWidth: number
  videoHeight: number
  onSelect: (id: string | null) => void
  onUpdate: (id: string, updates: Partial<Overlay>) => void
  onDragEnd?: (id: string, before: Partial<Overlay>) => void
  onDoubleClick?: (id: string) => void
  cropRegion?: CropRegion | null
  cropMode?: boolean
  onCropUpdate?: (region: CropRegion) => void
}

export interface HandlePosition {
  x: number
  y: number
  cursor: string
  type: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'arrow-start' | 'arrow-end'
}
