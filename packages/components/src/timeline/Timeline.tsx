import { clsx } from 'clsx'
import { useRef, useState, useEffect } from 'react'
import { TimeRuler } from './TimeRuler'
import type { Track, ClipData } from './types'

export interface TimelineProps {
  tracks: Track[]
  duration: number
  currentTime: number
  zoom: number
  isPlaying: boolean
  selectedClipId?: string | null
  onPlayPause?: () => void
  onClipSelect?: (clipId: string | null) => void
  onClipMove?: (clipId: string, newStartTime: number) => void
}

export function Timeline({
  tracks,
  duration,
  currentTime,
  zoom,
  isPlaying,
  selectedClipId,
  onPlayPause,
  onClipSelect,
  onClipMove,
}: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [dragState, setDragState] = useState<{
    clipId: string
    startX: number
    originalStartTime: number
    currentStartTime: number
  } | null>(null)

  const handleScroll = () => {
    if (containerRef.current) {
      setScrollLeft(containerRef.current.scrollLeft)
    }
  }

  const handleClipMouseDown = (e: React.MouseEvent, clip: ClipData) => {
    e.stopPropagation()
    e.preventDefault()
    onClipSelect?.(clip.id)
    
    setDragState({
      clipId: clip.id,
      startX: e.clientX,
      originalStartTime: clip.startTime,
      currentStartTime: clip.startTime,
    })
  }

  useEffect(() => {
    if (!dragState) return

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - dragState.startX
      const deltaTime = deltaX / zoom
      const newStartTime = Math.max(0, dragState.originalStartTime + deltaTime)
      
      setDragState(prev => prev ? { ...prev, currentStartTime: newStartTime } : null)
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (dragState) {
        const deltaX = e.clientX - dragState.startX
        const deltaTime = deltaX / zoom
        const newStartTime = Math.max(0, dragState.originalStartTime + deltaTime)
        
        if (Math.abs(deltaTime) > 0.05) {
          onClipMove?.(dragState.clipId, newStartTime)
        }
      }
      setDragState(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragState, zoom, onClipMove])

  const handleTrackClick = () => {
    if (!dragState) {
      onClipSelect?.(null)
    }
  }

  const getClipDisplayTime = (clip: ClipData) => {
    if (dragState?.clipId === clip.id) {
      return dragState.currentStartTime
    }
    return clip.startTime
  }

  return (
    <div className="flex flex-col h-full bg-gray-900 select-none">
      <TimeRuler duration={duration} zoom={zoom} scrollLeft={scrollLeft} />

      <div className="h-12 bg-gray-800 flex items-center justify-center gap-2 border-b border-gray-700">
        <button
          onClick={onPlayPause}
          className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <span className="text-sm text-gray-400">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      <div className="flex-1 overflow-auto relative" ref={containerRef} onScroll={handleScroll}>
        <div style={{ width: Math.max(duration * zoom, 800), minWidth: '100%' }}>
          {tracks.map((track) => (
            <div key={track.id} className="flex h-12 border-b border-gray-800" onClick={handleTrackClick}>
              <div className="w-32 flex-shrink-0 bg-gray-800 border-r border-gray-700 flex items-center px-2">
                <div
                  className={clsx(
                    'w-2 h-2 rounded-full mr-2',
                    track.type === 'video' && 'bg-blue-500',
                    track.type === 'audio' && 'bg-green-500',
                    track.type === 'overlay' && 'bg-purple-500'
                  )}
                />
                <span className="text-sm text-gray-300 truncate">{track.name}</span>
              </div>

              <div className="flex-1 relative">
                {track.clips.map((clip) => {
                  const displayTime = getClipDisplayTime(clip)
                  const isDragging = dragState?.clipId === clip.id
                  
                  return (
                    <div
                      key={clip.id}
                      className={clsx(
                        'absolute top-1 bottom-1 rounded cursor-grab active:cursor-grabbing transition-shadow',
                        clip.id === selectedClipId && 'ring-2 ring-white',
                        isDragging && 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/30 z-10'
                      )}
                      style={{
                        left: displayTime * zoom,
                        width: clip.duration * zoom,
                        backgroundColor: getClipColor(clip.type),
                      }}
                      onMouseDown={(e) => handleClipMouseDown(e, clip)}
                    >
                      <span className="text-xs text-white px-1 truncate block leading-10 pointer-events-none">
                        {clip.type}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <div
          className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none"
          style={{ left: 128 + currentTime * zoom - scrollLeft }}
        />
      </div>
    </div>
  )
}

function getClipColor(type: string): string {
  const colors: Record<string, string> = {
    video: '#2563eb',
    audio: '#16a34a',
    text: '#9333ea',
    arrow: '#dc2626',
    rect: '#ca8a04',
  }
  return colors[type] || '#6b7280'
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}