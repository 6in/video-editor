import { clsx } from 'clsx'
import { useRef, useState, useEffect, useCallback } from 'react'
import { TimeRuler } from './TimeRuler'
import type { Track, ClipData } from './types'

type DragMode = 'move' | 'trim-start' | 'trim-end'

export interface TimelineProps {
  tracks: Track[]
  duration: number
  currentTime: number
  zoom: number
  isPlaying: boolean
  selectedClipId?: string | null
  onPlayPause?: () => void
  onClipSelect?: (clipId: string | null) => void
  onClipMove?: (clipId: string, newStartTime: number, newTrackId?: string) => void
  onClipTrim?: (clipId: string, newStartTime: number, newDuration: number) => void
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
  onClipTrim,
}: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const trackRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const [scrollLeft, setScrollLeft] = useState(0)
  const [dragState, setDragState] = useState<{
    mode: DragMode
    clipId: string
    clipType: ClipData['type']
    originalTrackId: string
    startX: number
    originalStartTime: number
    originalDuration: number
    currentStartTime: number
    currentDuration: number
    currentTrackId: string
  } | null>(null)

  const handleScroll = () => {
    if (containerRef.current) {
      setScrollLeft(containerRef.current.scrollLeft)
    }
  }

  const getAllowedTrackType = (clipType: ClipData['type']): Track['type'] => {
    if (clipType === 'video') return 'video'
    if (clipType === 'audio') return 'audio'
    return 'overlay'
  }

  const getTrackAtY = useCallback((y: number, clipType: ClipData['type']): string | null => {
    const allowedTrackType = getAllowedTrackType(clipType)
    
    for (const [trackId, element] of trackRefs.current) {
      const rect = element.getBoundingClientRect()
      if (y >= rect.top && y <= rect.bottom) {
        const track = tracks.find(t => t.id === trackId)
        if (track && track.type === allowedTrackType) {
          return trackId
        }
      }
    }
    return null
  }, [tracks])

  const handleClipMouseDown = (e: React.MouseEvent, clip: ClipData, mode: DragMode = 'move') => {
    e.stopPropagation()
    e.preventDefault()
    onClipSelect?.(clip.id)
    
    setDragState({
      mode,
      clipId: clip.id,
      clipType: clip.type,
      originalTrackId: clip.trackId,
      startX: e.clientX,
      originalStartTime: clip.startTime,
      originalDuration: clip.duration,
      currentStartTime: clip.startTime,
      currentDuration: clip.duration,
      currentTrackId: clip.trackId,
    })
  }

  useEffect(() => {
    if (!dragState) return

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - dragState.startX
      const deltaTime = deltaX / zoom

      if (dragState.mode === 'move') {
        const newStartTime = Math.max(0, dragState.originalStartTime + deltaTime)
        const newTrackId = getTrackAtY(e.clientY, dragState.clipType) || dragState.currentTrackId
        
        setDragState(prev => prev ? { 
          ...prev, 
          currentStartTime: newStartTime,
          currentTrackId: newTrackId,
        } : null)
      } else if (dragState.mode === 'trim-start') {
        const newStartTime = Math.max(0, dragState.originalStartTime + deltaTime)
        const maxStartTime = dragState.originalStartTime + dragState.originalDuration - 0.5
        const clampedStartTime = Math.min(newStartTime, maxStartTime)
        const newDuration = dragState.originalDuration - (clampedStartTime - dragState.originalStartTime)
        
        setDragState(prev => prev ? {
          ...prev,
          currentStartTime: clampedStartTime,
          currentDuration: newDuration,
        } : null)
      } else if (dragState.mode === 'trim-end') {
        const newDuration = Math.max(0.5, dragState.originalDuration - deltaTime)
        
        setDragState(prev => prev ? {
          ...prev,
          currentDuration: newDuration,
        } : null)
      }
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (dragState) {
        const deltaX = e.clientX - dragState.startX
        const deltaTime = deltaX / zoom

        if (dragState.mode === 'move') {
          const newStartTime = Math.max(0, dragState.originalStartTime + deltaTime)
          const newTrackId = getTrackAtY(e.clientY, dragState.clipType) || dragState.originalTrackId
          
          const hasMoved = Math.abs(deltaTime) > 0.05
          const trackChanged = newTrackId !== dragState.originalTrackId
          
          if (hasMoved || trackChanged) {
            onClipMove?.(dragState.clipId, newStartTime, newTrackId)
          }
        } else {
          const timeChanged = dragState.currentStartTime !== dragState.originalStartTime ||
            dragState.currentDuration !== dragState.originalDuration
          
          if (timeChanged) {
            onClipTrim?.(dragState.clipId, dragState.currentStartTime, dragState.currentDuration)
          }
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
  }, [dragState, zoom, onClipMove, onClipTrim, getTrackAtY])

  const handleTrackClick = () => {
    if (!dragState) {
      onClipSelect?.(null)
    }
  }

  const getClipDisplay = (clip: ClipData) => {
    if (dragState?.clipId === clip.id) {
      return {
        startTime: dragState.currentStartTime,
        duration: dragState.currentDuration,
        trackId: dragState.currentTrackId,
      }
    }
    return {
      startTime: clip.startTime,
      duration: clip.duration,
      trackId: clip.trackId,
    }
  }

  const isClipVisible = (clip: ClipData) => {
    if (!dragState) return true
    if (dragState.clipId === clip.id) return true
    if (dragState.currentTrackId === clip.trackId && clip.trackId !== dragState.originalTrackId) {
      return true
    }
    return true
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
          {tracks.map((track) => {
            const isDropTarget = dragState && 
              dragState.currentTrackId === track.id && 
              dragState.originalTrackId !== track.id
            
            return (
              <div 
                key={track.id} 
                className={clsx(
                  'flex h-12 border-b border-gray-800',
                  isDropTarget && 'bg-blue-900/30'
                )}
                onClick={handleTrackClick}
                ref={(el) => {
                  if (el) trackRefs.current.set(track.id, el)
                }}
              >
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
                  {track.clips.filter(isClipVisible).map((clip) => {
                    const display = getClipDisplay(clip)
                    const isDragging = dragState?.clipId === clip.id
                    const isOnDifferentTrack = isDragging && dragState.currentTrackId !== dragState.originalTrackId
                    const isTrimming = isDragging && dragState.mode !== 'move'
                    
                    return (
                      <div
                        key={clip.id}
                        className={clsx(
                          'absolute top-1 bottom-1 rounded group',
                          isDragging ? 'cursor-grabbing' : 'cursor-grab',
                          'transition-shadow',
                          clip.id === selectedClipId && !isDragging && 'ring-2 ring-white',
                          isDragging && !isTrimming && 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/30 z-10',
                          isTrimming && 'ring-2 ring-cyan-400 shadow-lg shadow-cyan-400/30 z-10',
                          isOnDifferentTrack && 'ring-blue-400 shadow-blue-400/30'
                        )}
                        style={{
                          left: display.startTime * zoom,
                          width: display.duration * zoom,
                          backgroundColor: getClipColor(clip.type),
                        }}
                        onMouseDown={(e) => handleClipMouseDown(e, clip, 'move')}
                      >
                        {/* Trim start handle */}
                        <div
                          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-l"
                          onMouseDown={(e) => handleClipMouseDown(e, clip, 'trim-start')}
                        />
                        
                        {/* Clip content */}
                        <span className="text-xs text-white px-2 truncate block leading-10 pointer-events-none">
                          {clip.type}
                        </span>
                        
                        {/* Trim end handle */}
                        <div
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r"
                          onMouseDown={(e) => handleClipMouseDown(e, clip, 'trim-end')}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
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