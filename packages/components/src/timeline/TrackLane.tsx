import { clsx } from 'clsx'
import type { Clip as ClipType } from './types'
import { Clip } from './Clip'

export interface TrackLaneProps {
  trackId: string
  clips: ClipType[]
  zoom: number
  duration: number
  selectedClipId?: string | null
  onClipClick?: (clipId: string) => void
  onClipDragStart?: (clipId: string, e: React.MouseEvent) => void
  onClipTrimStart?: (clipId: string, e: React.MouseEvent) => void
  onClipTrimEnd?: (clipId: string, e: React.MouseEvent) => void
  className?: string
}

export function TrackLane({
  clips,
  zoom,
  duration,
  selectedClipId,
  onClipClick,
  onClipDragStart,
  onClipTrimStart,
  onClipTrimEnd,
  className,
}: TrackLaneProps) {
  return (
    <div
      className={clsx('relative h-12 bg-gray-900 border-b border-gray-800', className)}
      style={{ width: duration * zoom }}
    >
      {clips.map((clip) => (
        <Clip
          key={clip.id}
          id={clip.id}
          type={clip.type}
          startTime={clip.startTime}
          duration={clip.duration}
          zoom={zoom}
          isSelected={clip.id === selectedClipId}
          onClick={() => onClipClick?.(clip.id)}
          onDragStart={(e) => onClipDragStart?.(clip.id, e)}
          onTrimStart={(e) => onClipTrimStart?.(clip.id, e)}
          onTrimEnd={(e) => onClipTrimEnd?.(clip.id, e)}
        />
      ))}
    </div>
  )
}
