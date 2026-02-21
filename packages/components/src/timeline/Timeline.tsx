import { clsx } from 'clsx'
import { useRef, useState, useEffect, useCallback } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { TimeRuler } from './TimeRuler'
import { WaveformCanvas } from './WaveformCanvas'
import type { Track, ClipData } from './types'

type DragMode = 'move' | 'trim-start' | 'trim-end'

const SNAP_THRESHOLD_PX = 8

export interface TimelineProps {
  tracks: Track[]
  duration: number
  currentTime: number
  zoom: number
  isPlaying: boolean
  selectedClipId?: string | null
  snapEnabled?: boolean
  onPlayPause?: () => void
  onClipSelect?: (clipId: string | null) => void
  onTimeChange?: (time: number) => void
  onClipMove?: (clipId: string, newStartTime: number, newTrackId?: string) => void
  onClipTrim?: (clipId: string, newStartTime: number, newDuration: number) => void
  onZoomChange?: (zoom: number) => void
}

export function Timeline({
  tracks,
  duration,
  currentTime,
  zoom,
  isPlaying,
  selectedClipId,
  snapEnabled = true,
  onPlayPause,
  onClipSelect,
  onTimeChange,
  onClipMove,
  onClipTrim,
  onZoomChange,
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
  const [snapLine, setSnapLine] = useState<number | null>(null)
  const [isDraggingPlayhead, setIsDraggingPlayhead] = useState(false)

  const dragStateRef = useRef(dragState)
  dragStateRef.current = dragState

  const handleScroll = () => {
    if (containerRef.current) {
      setScrollLeft(containerRef.current.scrollLeft)
    }
  }

  const getAllowedTrackType = (clipType: ClipData['type']): Track['type'] => {
    if (clipType === 'video') return 'video'
    if (clipType === 'audio') return 'audio'
    if (clipType === 'cut') return 'cut'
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

  const getSnapPoints = useCallback((excludeClipId: string): number[] => {
    const points: number[] = []
    
    tracks.forEach(track => {
      track.clips.forEach(clip => {
        if (clip.id === excludeClipId) return
        points.push(clip.startTime)
        points.push(clip.startTime + clip.duration)
      })
    })
    
    points.push(currentTime)
    
    return points
  }, [tracks, currentTime])

  const snapToNearest = useCallback((time: number, excludeClipId: string): { snapped: boolean; time: number } => {
    if (!snapEnabled) return { snapped: false, time }
    
    const threshold = SNAP_THRESHOLD_PX / zoom
    const snapPoints = getSnapPoints(excludeClipId)
    
    let nearestPoint: number | null = null
    let minDistance = Infinity
    
    for (const point of snapPoints) {
      const distance = Math.abs(time - point)
      if (distance < threshold && distance < minDistance) {
        minDistance = distance
        nearestPoint = point
      }
    }
    
    if (nearestPoint !== null) {
      return { snapped: true, time: nearestPoint }
    }
    
    return { snapped: false, time }
  }, [snapEnabled, getSnapPoints, zoom])

  const handleClipMouseDown = (e: React.MouseEvent, clip: ClipData, mode: DragMode = 'move') => {
    e.stopPropagation()
    e.preventDefault()
    onClipSelect?.(clip.id)
    onTimeChange?.(clip.startTime)

    // Video and Audio clips are locked - no drag/trim
    if (clip.type === 'video' || clip.type === 'audio') return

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
    setSnapLine(null)
  }

  useEffect(() => {
    if (!dragState) return

    const handleMouseMove = (e: MouseEvent) => {
      const state = dragStateRef.current
      if (!state) return
      
      const deltaX = e.clientX - state.startX
      const deltaTime = deltaX / zoom

      if (state.mode === 'move') {
        let newStartTime = Math.max(0, state.originalStartTime + deltaTime)
        const newTrackId = getTrackAtY(e.clientY, state.clipType) || state.currentTrackId
        
        const snap = snapToNearest(newStartTime, state.clipId)
        newStartTime = snap.time
        setSnapLine(snap.snapped ? snap.time : null)
        
        setDragState(prev => prev ? { 
          ...prev, 
          currentStartTime: newStartTime,
          currentTrackId: newTrackId,
        } : null)
      } else if (state.mode === 'trim-start') {
        let newStartTime = Math.max(0, state.originalStartTime + deltaTime)
        const maxStartTime = state.originalStartTime + state.originalDuration - 0.5
        
        const snap = snapToNearest(newStartTime, state.clipId)
        newStartTime = Math.min(snap.time, maxStartTime)
        setSnapLine(snap.snapped ? snap.time : null)
        
        const newDuration = state.originalDuration - (newStartTime - state.originalStartTime)
        
        setDragState(prev => prev ? {
          ...prev,
          currentStartTime: newStartTime,
          currentDuration: newDuration,
        } : null)
      } else if (state.mode === 'trim-end') {
        let newDuration = state.originalDuration + deltaTime
        const endTime = state.originalStartTime + newDuration
        const snap = snapToNearest(endTime, state.clipId)
        if (snap.snapped) {
          newDuration = snap.time - state.originalStartTime
          setSnapLine(snap.time)
        } else {
          setSnapLine(null)
        }
        newDuration = Math.max(0.5, newDuration)
        
        setDragState(prev => prev ? {
          ...prev,
          currentDuration: newDuration,
        } : null)
      }
    }

    const handleMouseUp = () => {
      const state = dragStateRef.current
      if (!state) {
        setDragState(null)
        setSnapLine(null)
        return
      }

      if (state.mode === 'move') {
        const newStartTime = state.currentStartTime
        const newTrackId = state.currentTrackId
        
        const hasMoved = Math.abs(newStartTime - state.originalStartTime) > 0.05
        const trackChanged = newTrackId !== state.originalTrackId
        
        if (hasMoved || trackChanged) {
          onClipMove?.(state.clipId, newStartTime, newTrackId)
        }
        onTimeChange?.(newStartTime)
      } else {
        const timeChanged = state.currentStartTime !== state.originalStartTime ||
          state.currentDuration !== state.originalDuration
        
        if (timeChanged) {
          onClipTrim?.(state.clipId, state.currentStartTime, state.currentDuration)
        }
      }
      setDragState(null)
      setSnapLine(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragState, zoom, onClipMove, onClipTrim, getTrackAtY, snapToNearest])

  const handleTrackClick = () => {
    if (!dragState) {
      onClipSelect?.(null)
    }
  }

  const calcTimeFromX = useCallback((clientX: number) => {
    if (!containerRef.current) return 0
    const rect = containerRef.current.getBoundingClientRect()
    const x = clientX - rect.left + containerRef.current.scrollLeft - 128
    return Math.max(0, Math.min(duration, x / zoom))
  }, [duration, zoom])

  const handlePlayheadMouseDown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    setIsDraggingPlayhead(true)
  }, [])

  useEffect(() => {
    if (!isDraggingPlayhead) return

    const handleMouseMove = (e: MouseEvent) => {
      onTimeChange?.(calcTimeFromX(e.clientX))
    }
    const handleMouseUp = () => {
      setIsDraggingPlayhead(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDraggingPlayhead, calcTimeFromX, onTimeChange])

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

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaY > 0 ? -5 : 5
    const newZoom = Math.max(10, Math.min(200, zoom + delta))
    if (newZoom !== zoom) onZoomChange?.(newZoom)
  }, [zoom, onZoomChange])

  return (
    <div className="flex flex-col h-full bg-gray-900 select-none">
      <div className="h-12 bg-gray-800 flex items-center border-b border-gray-700 px-4">
        {onPlayPause && (
          <button
            onClick={onPlayPause}
            className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
        )}
        <span className="text-sm text-gray-400 mx-auto">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        {onZoomChange && (
          <div className="flex items-center gap-1.5">
            <ZoomOut className="w-3.5 h-3.5 text-gray-400" />
            <input
              type="range"
              min={10}
              max={200}
              step={5}
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-24 h-1 accent-blue-500 cursor-pointer"
            />
            <ZoomIn className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-xs text-gray-400 w-8 text-right">{zoom}%</span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto" ref={containerRef} onScroll={handleScroll} onWheel={handleWheel}>
        <div className="relative" style={{ width: Math.max(duration * zoom + 128, 800), minWidth: '100%' }}>
          <div className="flex h-6 border-b border-gray-700 sticky top-0 z-20 bg-gray-800">
            <div className="w-32 flex-shrink-0 border-r border-gray-700 sticky left-0 z-30 bg-gray-800" />
            <div
              className="flex-1 cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const x = e.clientX - rect.left
                const time = Math.max(0, Math.min(duration, x / zoom))
                onTimeChange?.(time)
              }}
            >
              <TimeRuler duration={duration} zoom={zoom} />
            </div>
          </div>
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
                <div className="w-32 flex-shrink-0 bg-gray-800 border-r border-gray-700 flex items-center px-2 sticky left-0 z-30">
                  <div
                    className={clsx(
                      'w-2 h-2 rounded-full mr-2',
                      track.type === 'video' && 'bg-blue-500',
                      track.type === 'audio' && 'bg-green-500',
                      track.type === 'overlay' && 'bg-purple-500',
                      track.type === 'cut' && 'bg-red-500'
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
                    const isSelected = clip.id === selectedClipId
                    const isCut = clip.type === 'cut'
                    const isLocked = clip.type === 'video' || clip.type === 'audio'

                    return (
                      <div
                        key={clip.id}
                        className={clsx(
                          'absolute top-1 bottom-1 rounded group',
                          isLocked ? 'cursor-default' : isDragging ? 'cursor-grabbing' : 'cursor-grab',
                          isDragging ? '' : 'transition-all',
                          isSelected && 'ring-2 ring-yellow-400 shadow-sm shadow-yellow-400/20',
                          isDragging && !isTrimming && 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/30 z-10',
                          isTrimming && 'ring-2 ring-cyan-400 shadow-lg shadow-cyan-400/30 z-10',
                          isOnDifferentTrack && 'ring-blue-400 shadow-blue-400/30'
                        )}
                        style={{
                          left: display.startTime * zoom,
                          width: display.duration * zoom,
                          backgroundColor: getClipColor(clip.type),
                          ...(isCut ? {
                            backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(0,0,0,0.25) 4px, rgba(0,0,0,0.25) 8px)',
                            opacity: 0.85,
                          } : {}),
                        }}
                        onMouseDown={(e) => handleClipMouseDown(e, clip, 'move')}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isLocked && (
                          <div
                            className={clsx(
                              'absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-l',
                              isSelected ? 'bg-white/20' : 'hover:bg-white/30'
                            )}
                            onMouseDown={(e) => handleClipMouseDown(e, clip, 'trim-start')}
                          />
                        )}

                        {clip.type === 'audio' && clip.properties?.waveformPeaks && clip.properties.waveformPeaks.length > 0 && (
                          <WaveformCanvas
                            peaks={clip.properties.waveformPeaks}
                            width={display.duration * zoom}
                            height={38}
                          />
                        )}

                        <span className="text-xs text-white px-2 truncate block leading-10 pointer-events-none relative z-10 drop-shadow-md">
                          {isLocked && <span className="mr-1">&#x1f512;</span>}{isCut ? '✂ Cut' : clip.type}
                        </span>

                        {!isLocked && (
                          <div
                            className={clsx(
                              'absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r',
                              isSelected ? 'bg-white/20' : 'hover:bg-white/30'
                            )}
                            onMouseDown={(e) => handleClipMouseDown(e, clip, 'trim-end')}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}

          {/* Snap line */}
          {snapLine !== null && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-green-400 pointer-events-none z-20"
              style={{ left: 128 + snapLine * zoom }}
            />
          )}

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none z-20"
            style={{ left: 128 + currentTime * zoom }}
          >
            <div
              className={clsx(
                'absolute -top-1 -left-[5px] w-3 h-3 bg-red-500 rounded-sm pointer-events-auto',
                isDraggingPlayhead ? 'cursor-grabbing' : 'cursor-grab'
              )}
              onMouseDown={handlePlayheadMouseDown}
            />
          </div>
        </div>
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
    cut: '#ef4444',
  }
  return colors[type] || '#6b7280'
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}