import { clsx } from 'clsx'
import { useRef, useEffect, useState } from 'react'
import { TimeRuler } from '@movie-editor/components'
import type { Track, ClipData } from '@movie-editor/components/timeline/types'

export interface TimelineProps {
  tracks: ClipData[][]
  duration: number
  currentTime: number
  zoom: number
  isPlaying: boolean
  onTimeChange?: (time: number) => void
  onPlayPause?: () => void
  onClipSelect?: (clipId: string) => void
  onClipUpdate?: (clipId: string, updates: Partial<ClipData>) => void
  onClipDrop?: (sourceClip: ClipData, targetTrackId: string, targetTime: number) => void
  className?: string
}

export function Timeline({
  tracks,
  duration,
  currentTime,
  zoom,
  isPlaying,
      onPlayPause,
      onClipSelect,
      onClipUpdate,
      onClipDrop,
    },
  }: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStartX, setDragStartX] = useState(0)
  const [dragStartTime, setDragStartTime] = useState(0)

  const handleWheel = (e: React.WheelEvent) => {
    if (e.altKey) {
      e.preventDefault()
      // TODO: Implement zoom in store
    } else if (e.ctrlKey || e.metaKey) {
      // Vertical scroll with Ctrl/Cmd+Wheel
      e.preventDefault()
    }
  }

  const handlePlayheadDragStart = (e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
    setDragStartX(e.clientX)
    setDragStartTime(currentTime)
  }

  const handlePlayheadDragMove = (_e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return

    const deltaX = _e.clientX - dragStartX
    const deltaTime = deltaX / zoom
    const newTime = Math.max(0, Math.min(duration, dragStartTime + deltaTime))
    onTimeChange?.(newTime)
  }

  const handlePlayheadDragEnd = () => {
    setIsDragging(false)
  }

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handlePlayheadDragMove)
      document.addEventListener('mouseup', handlePlayheadDragEnd)
      return () => {
        document.removeEventListener('mousemove', handlePlayheadDragMove)
        document.removeEventListener('mouseup', handlePlayheadDragEnd)
      }
    }
  }, [isDragging, dragStartX, dragStartTime, zoom, duration, onTimeChange])

  const handleScroll = () => {
    if (containerRef.current) {
      setScrollLeft(containerRef.current.scrollLeft)
    }
  }

  useEffect(() => {
    const container = containerRef.current
    if (container) {
      container.addEventListener('scroll', handleScroll)
      return () => container.removeEventListener('scroll', handleScroll)
    }
  }, [])

      <div className="flex flex-col h-full bg-gray-900">
      {/* Time Ruler */}
      <div className="relative flex-shrink-0">
        <TimeRuler duration={duration} zoom={zoom} scrollLeft={scrollLeft} />
      </div>

      {/* Controls */}
      <div className="flex-shrink-0 h-12 bg-gray-800 border-b border-gray-700 flex items-center justify-center gap-2">
        <button onClick={onPlayPause} className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors">
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <span className="text-sm text-gray-400">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      {/* Tracks */}
      <div className="flex-1 relative overflow-auto">
        <div
          className="absolute top-0 left-0"
          style={{ width: duration * zoom }}
        >
          {tracks.map((track) => (
            <div key={track.id} className="relative h-12">
              {/* Track Header */}
              <div className="absolute left-0 top-0 w-32 h-full bg-gray-800 border-r border-gray-700 flex items-center px-2">
                <div
                  className={clsx(
                    'w-2 h-2 rounded-full mr-2',
                    track.type === 'video' && 'bg-blue-500',
                    track.type === 'audio' && 'bg-green-500',
                    track.type === 'overlay' && 'bg-purple-500'
                  )}
                />
                <span className="text-sm text-gray-300 truncate">{track.name}</span>
                <div className="flex items-center gap-2 ml-auto">
                  {/* Mute button for audio tracks */}
                  {track.type === 'audio' && (
                    <button className="p-1 rounded hover:bg-gray-700">
                      M
                    </button>
                  )}
                  {/* Visibility toggle for non-audio tracks */}
                  {track.type !== 'audio' && (
                    <button className="p-1 rounded hover:bg-gray-700">
                      V
                    </button>
                  )}
                </div>
              </div>

              {/* Track Lane */}
              <div
                className={clsx(
                  'absolute top-0 bottom-0 bg-gray-900 border-b border-gray-800',
                  track.muted && 'opacity-50'
                )}
                style={{
                  left: 128,
                  right: 0,
                }}
              >
                {/* Clips placeholder */}
                <div className="absolute inset-0 flex items-center justify-center text-gray-500">
                  <span className="text-xs">Clips here</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}