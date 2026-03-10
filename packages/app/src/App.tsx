import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useProjectStore } from './stores/projectStore'
import { useTimelineStore } from './stores/timelineStore'
import { ProjectList } from './components/ProjectList'
import { CanvasPreview } from './components/CanvasPreview'
import { OverlayEditor } from './components/OverlayEditor'
import { ExportButton } from './components/ExportButton'
import { Timeline } from '@movie-editor/components'
import { videoManager } from './lib/video-manager'
import { Recorder, type RecordingResult, type AudioDevice, formatRecordTime } from './lib/recorder'
import {
  loadEditData, saveEditData, saveRecordingBlob, loadRecordingBlob
} from './lib/storage/project-store'
import { round6 } from './lib/coordinates'
import { Dialog } from './components/Dialog'
import { PropertyEditor } from './components/PropertyEditor'
import { useDialog } from './hooks/useDialog'
import type { OverlayTiming } from './lib/export'
import type { Overlay } from './components/OverlayEditor/types'
import type { OverlayData, ClipProperties, CropRegion } from './types'
import type { Track, ClipData } from '@movie-editor/components'
import {
  ArrowLeft, Save, Video, Circle, Trash2, Scissors, Crop,
  Play, Pause, ChevronsLeft, ChevronsRight, GripHorizontal, Mic,
  Loader2, Undo2, Redo2,
} from 'lucide-react'
import type { CutRegion } from './lib/cut-regions'
import { extractWaveformPeaks } from './lib/audio-waveform'
import { useCommandStore } from './stores/commandStore'
import {
  MoveClipCommand, TrimClipCommand, RemoveClipCommand,
  AddOverlayCommand, RemoveOverlayCommand, UpdateOverlayCommand,
} from './lib/commands'

const MIN_TIMELINE_HEIGHT = 150
const MAX_TIMELINE_HEIGHT = 500
const DEFAULT_TIMELINE_HEIGHT = 420

const TRACK_ORDER: Record<string, number> = { cut: 0, video: 1, audio: 2, overlay: 3 }

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function Editor() {
  const { currentProject, closeProject, deleteProject } = useProjectStore()
  const { showAlert, dialogProps } = useDialog()
  const {
    timeline, 
    currentTime, 
    isPlaying, 
    selectedClipId,
    setCurrentTime, 
    setIsPlaying,
    togglePlaying,
    selectClip,
    addTrack,
    addClip,
    updateClip,
    moveClip,
    removeClip,
    getTracks,
    getClip,
    resetTimeline,
  } = useTimelineStore()
  
  const [recording, setRecording] = useState<RecordingResult | null>(null)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Overlay[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cropRegion, setCropRegion] = useState<CropRegion | null>(null)
  const [cropMode, setCropMode] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isRecording, setIsRecording] = useState(false)
  const [isRecordingPreparing, setIsRecordingPreparing] = useState(false)
  const [nativeVideoWidth, setNativeVideoWidth] = useState(640)
  const [nativeVideoHeight, setNativeVideoHeight] = useState(360)
  const [timelineHeight, setTimelineHeight] = useState(DEFAULT_TIMELINE_HEIGHT)
  const loadedProjectIdRef = useRef<string | null>(null)
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([])
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState<string>('')
  const [recordingStream, setRecordingStream] = useState<MediaStream | null>(null)
  const commandExecute = useCommandStore(s => s.execute)
  const commandRecord = useCommandStore(s => s.record)
  const commandUndo = useCommandStore(s => s.undo)
  const commandRedo = useCommandStore(s => s.redo)
  const commandClear = useCommandStore(s => s.clear)
  const canUndo = useCommandStore(s => s.canUndo)
  const canRedo = useCommandStore(s => s.canRedo)
  const historyLength = useCommandStore(s => s.historyLength)
  const currentIndex = useCommandStore(s => s.currentIndex)
  const [recordingTime, setRecordingTime] = useState(0)
  const [recorder] = useState(() => new Recorder({
    onStateChange: (state) => {
      if (state === 'recording') {
        setIsRecordingPreparing(false)
      } else {
        setRecordingStream(null)
        setRecordingTime(0)
      }
      setIsRecording(state === 'recording')
    },
    onTimeUpdate: setRecordingTime,
    onError: (error) => {
      console.error('🔴 Recording error:', error.message)
      setIsRecordingPreparing(false)
      if (error.message.includes('display-surface') || error.message.includes('Permission')) {
        setRecordingStream(null)
        setIsRecording(false)
      }
    },
  }))

  const autoSaveReady = useRef(false)
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [previewContainerEl, setPreviewContainerEl] = useState<HTMLDivElement | null>(null)
  const [containerSize, setContainerSize] = useState({ width: 640, height: 360 })

  useEffect(() => {
    if (!previewContainerEl) return
    let rafId = 0
    const observer = new ResizeObserver((entries) => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const entry = entries[0]
        if (entry) {
          setContainerSize({
            width: Math.floor(entry.contentRect.width),
            height: Math.floor(entry.contentRect.height),
          })
        }
      })
    })
    observer.observe(previewContainerEl)
    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [previewContainerEl])

  const aspectRatio = nativeVideoWidth / nativeVideoHeight
  const fitWidth = Math.min(containerSize.width, containerSize.height * aspectRatio)
  const fitHeight = fitWidth / aspectRatio
  const width = Math.floor(fitWidth)
  const height = Math.floor(fitHeight)

  const fps = 30
  const [zoom, setZoom] = useState(50)

  const loadProjectData = useCallback(async () => {
    if (!currentProject) return
    if (loadedProjectIdRef.current === currentProject.id) return
    
    loadedProjectIdRef.current = currentProject.id
    setIsLoading(true)
    resetTimeline()
    try {
      const editData = await loadEditData(currentProject.id)
      
      // Overlay restoration is deferred until after video loads (for coordinate migration)
      let pendingOverlays = editData.overlays as Overlay[] | null
      if (!pendingOverlays || pendingOverlays.length === 0) {
        pendingOverlays = null
      }
      
      if (editData.timeline.tracks.length > 0) {
        
        // First, add all tracks
        editData.timeline.tracks.forEach(track => {
          addTrack({
            type: track.type,
            name: track.name,
            muted: track.muted,
            visible: track.visible,
            clips: [],
          })
        })
        
        // Then add all clips to the restored tracks
        // Wait a bit for tracks to be fully created
        setTimeout(() => {
          const currentTracks = getTracks()
          editData.timeline.tracks.forEach((originalTrack) => {
            const currentTrack = currentTracks.find(t => t.name === originalTrack.name)
            if (currentTrack) {
              originalTrack.clips.forEach(clip => {
                
                // Add clip with the current track's ID
                addClip(currentTrack.id, {
                  trackId: currentTrack.id,
                  type: clip.type,
                  startTime: clip.startTime,
                  duration: clip.duration,
                  sourceOffset: clip.sourceOffset,
                  sourceFileId: clip.sourceFileId,
                  cutRegions: clip.cutRegions || [],
                  properties: clip.properties || {},
                })
              })
            }
          })
          
          // Migration: add Cut track if missing
          const tracksAfterClips = getTracks()
          if (!tracksAfterClips.some(t => t.type === 'cut')) {
            addTrack({ type: 'cut', name: 'Cut', muted: false, visible: true, clips: [] })
          }

        }, 100)
      } else {
        addTrack({ type: 'cut', name: 'Cut', muted: false, visible: true, clips: [] })
        addTrack({ type: 'video', name: 'Video', muted: false, visible: true, clips: [] })
        addTrack({ type: 'audio', name: 'Audio', muted: false, visible: true, clips: [] })
        addTrack({ type: 'overlay', name: 'Overlay 1', muted: false, visible: true, clips: [] })
        addTrack({ type: 'overlay', name: 'Overlay 2', muted: false, visible: true, clips: [] })
        addTrack({ type: 'overlay', name: 'Overlay 3', muted: false, visible: true, clips: [] })
        addTrack({ type: 'overlay', name: 'Overlay 4', muted: false, visible: true, clips: [] })
      }
      
      const blob = await loadRecordingBlob(currentProject.id)
      if (blob) {
        const id = `project-${currentProject.id}-recording`
        await videoManager.loadVideo(id, blob)
        const loadedVideo = videoManager.getVideo(id)
        if (loadedVideo) {
          setNativeVideoWidth(loadedVideo.videoWidth)
          setNativeVideoHeight(loadedVideo.videoHeight)

          // Migrate old overlays to ratio coordinate space
          if (pendingOverlays && editData.overlayCoordSpace !== 'ratio') {
            const vw = loadedVideo.videoWidth
            const vh = loadedVideo.videoHeight

            if (editData.overlayCoordSpace === 'video') {
              // video pixel → ratio
              pendingOverlays = pendingOverlays.map(o => ({
                ...o,
                x: round6(o.x / vw),
                y: round6(o.y / vh),
                width: round6(o.width / vw),
                height: round6(o.height / vh),
                properties: {
                  ...o.properties,
                  ...(o.properties.fontSize != null && { fontSize: round6(o.properties.fontSize / vw) }),
                  ...(o.properties.strokeWidth != null && { strokeWidth: round6(o.properties.strokeWidth / vw) }),
                  ...(o.properties.arrowWidth != null && { arrowWidth: round6(o.properties.arrowWidth / vw) }),
                  ...(o.properties.borderRadius != null && { borderRadius: round6(o.properties.borderRadius / vw) }),
                  ...(o.properties.x1 != null && { x1: round6(o.properties.x1 / vw) }),
                  ...(o.properties.y1 != null && { y1: round6(o.properties.y1 / vh) }),
                  ...(o.properties.x2 != null && { x2: round6(o.properties.x2 / vw) }),
                  ...(o.properties.y2 != null && { y2: round6(o.properties.y2 / vh) }),
                },
              })) as Overlay[]
            } else {
              // display pixel (640x360) → ratio
              pendingOverlays = pendingOverlays.map(o => ({
                ...o,
                x: round6(o.x / width),
                y: round6(o.y / height),
                width: round6(o.width / width),
                height: round6(o.height / height),
                properties: {
                  ...o.properties,
                  ...(o.properties.fontSize != null && { fontSize: round6(o.properties.fontSize / width) }),
                  ...(o.properties.strokeWidth != null && { strokeWidth: round6(o.properties.strokeWidth / width) }),
                  ...(o.properties.arrowWidth != null && { arrowWidth: round6(o.properties.arrowWidth / width) }),
                  ...(o.properties.borderRadius != null && { borderRadius: round6(o.properties.borderRadius / width) }),
                  ...(o.properties.x1 != null && { x1: round6(o.properties.x1 / width) }),
                  ...(o.properties.y1 != null && { y1: round6(o.properties.y1 / height) }),
                  ...(o.properties.x2 != null && { x2: round6(o.properties.x2 / width) }),
                  ...(o.properties.y2 != null && { y2: round6(o.properties.y2 / height) }),
                },
              })) as Overlay[]
            }
          }
        }

        // Restore overlays (migrated or as-is)
        if (pendingOverlays) {
          setOverlays(pendingOverlays)
        }

        // Restore crop region
        if (editData.cropRegion) {
          setCropRegion(editData.cropRegion)
        }

        setVideoId(id)
        setRecording({ blob, duration: editData.videoDuration || 0 })

        // Migration: add audio clip if audio track has no clips
        const finalTracks2 = getTracks()
        const audioTrack = finalTracks2.find(t => t.type === 'audio')
        if (audioTrack && audioTrack.clips.length === 0) {
          const videoTrack = finalTracks2.find(t => t.type === 'video')
          const videoClip = videoTrack?.clips[0]
          if (videoClip) {
            let waveformPeaks: number[] = []
            try {
              waveformPeaks = await extractWaveformPeaks(blob)
            } catch {
              // Waveform extraction is optional
            }
            addClip(audioTrack.id, {
              trackId: audioTrack.id,
              type: 'audio',
              startTime: 0,
              duration: videoClip.duration,
              sourceOffset: 0,
              sourceFileId: videoClip.sourceFileId,
              cutRegions: [],
              properties: { waveformPeaks },
            })
          }
        }
      } else {
        // No video - restore overlays as-is (they'll be in display space = video space since defaults match)
        if (pendingOverlays) {
          setOverlays(pendingOverlays)
        }
      }
    } catch (error) {
      console.error('Failed to load project data:', error)
    } finally {
      commandClear()
      setIsLoading(false)
    }
  }, [currentProject, addTrack, addClip, resetTimeline, commandClear, getTracks, height, width])

useEffect(() => {
    Recorder.getAudioDevices().then(devices => {
      setAudioDevices(devices)
    })
  }, [])

  useEffect(() => {
    loadProjectData()
  }, [loadProjectData])


  // Enable auto-save once initial load settles
  useEffect(() => {
    if (isLoading || !videoId) {
      autoSaveReady.current = false
      return
    }
    // Wait for timeline population (clips are added via setTimeout in loadProjectData)
    const id = setTimeout(() => { autoSaveReady.current = true }, 500)
    return () => clearTimeout(id)
  }, [isLoading, videoId])

  // Auto-save when command history changes (execute/record/undo/redo)
  useEffect(() => {
    if (!autoSaveReady.current || !currentProject || !videoId) return

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = setTimeout(async () => {
      try {
        const currentTimeline = getTracks()
        const overlayData: OverlayData[] = overlays.map(o => ({
          id: o.id,
          type: o.type as 'rect' | 'arrow' | 'text',
          x: o.x, y: o.y, width: o.width, height: o.height,
          properties: o.properties,
        }))
        await saveEditData(currentProject.id, {
          projectId: currentProject.id,
          timeline: { totalDuration: timeline.totalDuration, tracks: currentTimeline, fps: timeline.fps },
          overlays: overlayData,
          videoDuration: recording?.duration,
          overlayCoordSpace: 'ratio' as const,
          cropRegion: cropRegion,
        })
      } catch (err) {
        console.error('❌ Auto-save failed:', err)
      }
    }, 2000)

    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- autosave triggers only on history/project changes, not on data content
  }, [historyLength, currentIndex, currentProject, videoId])

  const handleOverlayUpdate = (id: string, updates: Partial<Overlay>) => {
    setOverlays(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o))
  }

  const findClipBySourceFileId = (sourceFileId: string): ClipData | undefined => {
    for (const track of getTracks()) {
      const clip = track.clips.find(c => c.sourceFileId === sourceFileId)
      if (clip) return clip as ClipData
    }
    return undefined
  }

  const addOverlay = (type: 'rect' | 'arrow' | 'text') => {
    // All values as ratios (0-1). Randomize position slightly.
    const rx = round6(0.15 + Math.random() * 0.3)
    const ry = round6(0.15 + Math.random() * 0.3)
    const rw = round6(0.23)
    const rh = round6(0.22)

    const newOverlay: Overlay = {
      id: `${type}-${Date.now()}`,
      type,
      x: rx,
      y: ry,
      width: rw,
      height: rh,
      properties: type === 'rect'
        ? { strokeColor: '#ff0000', strokeWidth: 0.005, borderRadius: 0.012 }
        : type === 'arrow'
        ? { x1: 0, y1: 0, x2: rw, y2: rh, arrowColor: '#dc2626', arrowWidth: 0.012, arrowStrokeColor: '#ffffff', arrowStrokeWidth: 0.009 }
        : { text: 'テキスト', fontSize: 0.04, fontColor: '#dc2626', textStrokeColor: '#ffffff', textStrokeWidth: 0.009 },
    }

    // Find available overlay track (prefer last track = Overlay 4)
    const tracks = getTracks()
    const overlayTracks = tracks.filter(t => t.type === 'overlay')
    const overlayTrack = [...overlayTracks].reverse().find(t => t.clips.length === 0)
      || overlayTracks.at(-1)
    if (!overlayTrack) return

    const clipDuration = Math.min(5, recording?.duration || 5)
    const clipData: Omit<ClipData, 'id'> = {
      trackId: overlayTrack.id,
      type: type,
      startTime: currentTime,
      duration: clipDuration,
      sourceOffset: 0,
      sourceFileId: newOverlay.id,
      cutRegions: [],
      properties: {},
    }

    commandExecute(new AddOverlayCommand(
      newOverlay, clipData, overlayTrack.id,
      setOverlays, addClip, removeClip, findClipBySourceFileId,
    ))
  }

  const deleteSelectedOverlay = () => {
    if (!selectedId) return
    const overlay = overlays.find(o => o.id === selectedId)
    if (!overlay) return

    const clipSnapshot = findClipBySourceFileId(selectedId)
    commandExecute(new RemoveOverlayCommand(
      { ...overlay },
      clipSnapshot ? { ...clipSnapshot } : null,
      setOverlays, addClip, removeClip,
    ))
    setSelectedId(null)
  }

  const deleteSelected = () => {
    if (selectedId) {
      deleteSelectedOverlay()
    } else if (selectedClipId) {
      const clip = getClip(selectedClipId)
      if (clip && clip.type === 'cut') {
        commandExecute(new RemoveClipCommand(
          { ...clip } as ClipData,
          addClip as (trackId: string, clip: Omit<ClipData, 'id'>) => void,
          removeClip,
        ))
        selectClip(null)
      }
    }
  }

  const handleOverlayDragEnd = (id: string, before: Partial<Overlay>) => {
    const current = overlays.find(o => o.id === id)
    if (!current) return
    const newState: Partial<Overlay> = {
      x: current.x, y: current.y,
      width: current.width, height: current.height,
    }
    if (before.properties) {
      newState.properties = { ...current.properties }
    }
    // Don't execute — state is already applied. Register for undo only.
    commandRecord(new UpdateOverlayCommand(id, before, newState, setOverlays))
  }

  const handlePropertyCommit = (id: string, oldProperties: ClipProperties, newProperties: ClipProperties) => {
    commandRecord(new UpdateOverlayCommand(
      id,
      { properties: oldProperties },
      { properties: newProperties },
      setOverlays,
    ))
  }

  const handleSave = async () => {
    if (!currentProject) return
    
    setIsSaving(true)
    try {
      // Get current timeline data first
      const currentTimeline = getTracks()
      
      const overlayData: OverlayData[] = overlays.map(o => ({
        id: o.id,
        type: o.type as 'rect' | 'arrow' | 'text',
        x: o.x,
        y: o.y,
        width: o.width,
        height: o.height,
        properties: o.properties,
      }))
      
      const editData = {
        projectId: currentProject.id,
        timeline: {
          totalDuration: timeline.totalDuration,
          tracks: currentTimeline,
          fps: timeline.fps,
        },
        overlays: overlayData,
        videoDuration: recording?.duration,
        overlayCoordSpace: 'ratio' as const,
        cropRegion: cropRegion,
      }
      
      
      await saveEditData(currentProject.id, editData)

      if (recording?.blob) {
        await saveRecordingBlob(currentProject.id, recording.blob)
      }
    } catch (error) {
      console.error('Failed to save project:', error)
      showAlert('エラー', '保存に失敗しました')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRewindToStart = () => {
    setCurrentTime(0)
    setIsPlaying(false)
  }

  const handlePrevFrame = () => {
    setCurrentTime(Math.max(0, currentTime - 1/fps))
  }

  const handleNextFrame = () => {
    setCurrentTime(currentTime + 1/fps)
  }

  const handleTogglePlay = () => {
    togglePlaying()
  }

  const handleStartRecording = async () => {
    try {
      setIsRecordingPreparing(true)

      // Recorderがすべての処理を行う（画面共有と音声の取得）
      await recorder.start(selectedAudioDeviceId || null)
      setRecordingStream((await recorder.getStream()) || null)
      setIsRecordingPreparing(false)
    } catch (error) {
      console.error('🔴 Recording failed:', error)
      setIsRecordingPreparing(false)
      setRecordingStream(null)
      setIsRecording(false)
      setRecordingTime(0)

      if (error instanceof Error && error.name === 'NotAllowedError') {
        showAlert('エラー', '画面共有が許可されていません')
      } else {
        showAlert('エラー', '録画の開始に失敗しました')
      }
    }
  }

  const handleStopRecording = async () => {
    if (!currentProject) return
    
    
    try {
      const result = await recorder.stop()
      
      setRecording(result)
      
      const id = `project-${currentProject.id}-recording`
      
      await videoManager.loadVideo(id, result.blob)

      // Delay setting videoId to let the video element fully prepare for rendering
      await new Promise(resolve => setTimeout(resolve, 300))

      // Get native video dimensions before setting videoId
      const video = videoManager.getVideo(id)
      if (video) {
        setNativeVideoWidth(video.videoWidth)
        setNativeVideoHeight(video.videoHeight)
      }

      setVideoId(id)

      // Check loaded video
      
      const tracks = getTracks()
      
      const videoTrack = tracks.find(t => t.type === 'video')
      if (videoTrack) {
        addClip(videoTrack.id, {
          trackId: videoTrack.id,
          type: 'video',
          startTime: 0,
          duration: result.duration,
          sourceOffset: 0,
          sourceFileId: id,
          cutRegions: [],
          properties: {},
        })
      }

      // Auto-create audio clip with waveform
      const audioTrack = tracks.find(t => t.type === 'audio')
      if (audioTrack) {
        let waveformPeaks: number[] = []
        try {
          waveformPeaks = await extractWaveformPeaks(result.blob)
        } catch {
          // Waveform extraction is optional
        }
        addClip(audioTrack.id, {
          trackId: audioTrack.id,
          type: 'audio',
          startTime: 0,
          duration: result.duration,
          sourceOffset: 0,
          sourceFileId: id,
          cutRegions: [],
          properties: { waveformPeaks },
        })
      }

      commandClear()

      // Save project immediately after recording
      try {
        await saveRecordingBlob(currentProject.id, result.blob)
        const currentTimeline = getTracks()
        const overlayData: OverlayData[] = overlays.map(o => ({
          id: o.id,
          type: o.type as 'rect' | 'arrow' | 'text',
          x: o.x,
          y: o.y,
          width: o.width,
          height: o.height,
          properties: o.properties,
        }))
        await saveEditData(currentProject.id, {
          projectId: currentProject.id,
          timeline: {
            totalDuration: timeline.totalDuration,
            tracks: currentTimeline,
            fps: timeline.fps,
          },
          overlays: overlayData,
          videoDuration: result.duration,
          overlayCoordSpace: 'ratio' as const,
          cropRegion: cropRegion,
        })
      } catch (saveError) {
        console.error('Failed to save after recording:', saveError)
      }
    } catch (error) {
      console.error('Failed to handle recording:', error)
      showAlert('エラー', '録画の処理に失敗しました')
    }
  }

  const handleTimelineResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    
    const startY = e.clientY
    const startHeight = timelineHeight
    
    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = startY - moveEvent.clientY
      const newHeight = Math.min(MAX_TIMELINE_HEIGHT, Math.max(MIN_TIMELINE_HEIGHT, startHeight + deltaY))
      setTimelineHeight(newHeight)
    }
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
    
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [timelineHeight])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      // Undo: Cmd+Z (Mac) / Ctrl+Z
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault()
        commandUndo()
        return
      }
      // Redo: Cmd+Shift+Z (Mac) / Ctrl+Shift+Z or Ctrl+Y
      if ((e.metaKey || e.ctrlKey) && ((e.shiftKey && e.code === 'KeyZ') || e.code === 'KeyY')) {
        e.preventDefault()
        commandRedo()
        return
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault()
          togglePlaying()
          break
        case 'Delete':
        case 'Backspace':
          e.preventDefault()
          deleteSelected()
          break
        case 'ArrowLeft':
          e.preventDefault()
          { const t = useTimelineStore.getState().currentTime; setCurrentTime(Math.max(0, t - 1/fps)) }
          break
        case 'ArrowRight':
          e.preventDefault()
          { const t = useTimelineStore.getState().currentTime; setCurrentTime(t + 1/fps) }
          break
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Zustand actions are stable refs; only re-bind on selectedId/fps change
  }, [selectedId, fps])

  // Map each overlay ID to its overlay track index (lower = bottom, higher = top)
  const overlayTrackOrder = useMemo(() => {
    const order = new Map<string, number>()
    const tracks = getTracks()
    let idx = 0
    for (const track of tracks) {
      if (track.type !== 'overlay') continue
      for (const clip of track.clips) {
        order.set(clip.sourceFileId, idx)
      }
      idx++
    }
    return order
    // eslint-disable-next-line react-hooks/exhaustive-deps -- timeline.tracks triggers re-computation when tracks change
  }, [getTracks, timeline.tracks])

  // Overlays sorted by track position for consistent z-order rendering
  const sortedOverlays = useMemo(() =>
    [...overlays].sort((a, b) =>
      (overlayTrackOrder.get(a.id) ?? 0) - (overlayTrackOrder.get(b.id) ?? 0)
    ),
    [overlays, overlayTrackOrder]
  )

  // Filter overlays by currentTime: only show overlays whose timeline clip is active
  const visibleOverlays = useMemo(() => {
    const tracks = getTracks()
    const activeOverlayIds = new Set<string>()
    for (const track of tracks) {
      if (track.type !== 'overlay') continue
      for (const clip of track.clips) {
        if (currentTime >= clip.startTime && currentTime < clip.startTime + clip.duration) {
          activeOverlayIds.add(clip.sourceFileId)
        }
      }
    }
    return sortedOverlays.filter(o => activeOverlayIds.has(o.id))
  }, [sortedOverlays, currentTime, getTracks])

  const selectedOverlay = useMemo(
    () => selectedId ? overlays.find(o => o.id === selectedId) ?? null : null,
    [overlays, selectedId]
  )

  // Compute overlay timings for export (maps each overlay to its clip's time range)
  const overlayTimings = useMemo((): OverlayTiming[] => {
    const tracks = getTracks()
    const timings: OverlayTiming[] = []
    for (const track of tracks) {
      if (track.type !== 'overlay') continue
      for (const clip of track.clips) {
        timings.push({
          overlayId: clip.sourceFileId,
          startTime: clip.startTime,
          endTime: clip.startTime + clip.duration,
        })
      }
    }
    return timings
    // eslint-disable-next-line react-hooks/exhaustive-deps -- timeline.tracks triggers re-computation when tracks change
  }, [getTracks, timeline.tracks])

  // Derive cut regions from Cut track clips
  const cutRegions: CutRegion[] = useMemo(() => {
    const tracks = getTracks()
    const cutTrack = tracks.find(t => t.type === 'cut')
    if (!cutTrack) return []
    return cutTrack.clips.map(c => ({ start: c.startTime, end: c.startTime + c.duration }))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- timeline.tracks triggers re-computation when tracks change
  }, [getTracks, timeline.tracks])

  const addCutRegion = () => {
    const tracks = getTracks()
    const cutTrack = tracks.find(t => t.type === 'cut')
    if (!cutTrack) return
    const maxDuration = recording?.duration || 10
    const clipDuration = Math.min(2, maxDuration - currentTime)
    if (clipDuration <= 0) return
    const trackId = cutTrack.id
    const existingIds = new Set(cutTrack.clips.map(c => c.id))
    addClip(trackId, {
      trackId,
      type: 'cut',
      startTime: currentTime,
      duration: clipDuration,
      sourceOffset: 0,
      sourceFileId: '',
      cutRegions: [],
      properties: {},
    })
    // Find the newly created clip and record for undo
    const updatedTrack = getTracks().find(t => t.id === trackId)
    const newClip = updatedTrack?.clips.find(c => !existingIds.has(c.id))
    if (newClip) {
      const snapshot = { ...newClip, properties: newClip.properties || {} }
      commandRecord({
        description: 'Add cut region',
        execute() { addClip(trackId, snapshot) },
        undo() { removeClip(snapshot.id) },
        redo() { addClip(trackId, snapshot) },
      })
    }
  }

  // Sort tracks: cut first, then video, audio, overlay
  const timelineTracks: Track[] = useMemo(() =>
    [...timeline.tracks]
      .sort((a, b) => (TRACK_ORDER[a.type] ?? 9) - (TRACK_ORDER[b.type] ?? 9))
      .map(track => ({
        id: track.id,
        type: track.type,
        name: track.name,
        muted: track.muted,
        visible: track.visible,
        clips: track.clips.map(clip => ({
          id: clip.id,
          trackId: clip.trackId,
          type: clip.type,
          startTime: clip.startTime,
          duration: clip.duration,
          sourceOffset: clip.sourceOffset,
          sourceFileId: clip.sourceFileId,
          properties: clip.properties,
        })) as ClipData[],
      })),
    [timeline.tracks]
  )

  const duration = useMemo(() => {
    const clipEnds = timeline.tracks.flatMap(t =>
      t.clips.map(c => c.startTime + c.duration)
    )
    return Math.max(timeline.totalDuration, recording?.duration || 0, ...clipEnds)
  }, [timeline.tracks, timeline.totalDuration, recording?.duration])

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <span className="text-gray-400">読み込み中...</span>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900 overflow-hidden">
      <header className="h-14 bg-gray-800 border-b border-gray-700 flex items-center px-4 gap-4 flex-shrink-0">
        <button
          onClick={closeProject}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          一覧
        </button>
        <h1 className="text-lg font-semibold text-blue-400">{currentProject?.name}</h1>
        <div className="flex-1" />
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
        >
          <Save className="w-4 h-4" />
          {isSaving ? '保存中...' : '保存'}
        </button>
        {isRecording && (
          <button
            onClick={handleStopRecording}
            className="flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-sm animate-pulse"
          >
            <Circle className="w-4 h-4 fill-current" />
            {formatRecordTime(recordingTime)}
          </button>
        )}
      </header>

      {/* Recording Setup Modal - shown for new projects before recording starts */}
      {!videoId && !isRecording && !isRecordingPreparing && !recordingStream && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center">
          <div className="w-96 bg-gray-800 border border-gray-600 rounded-xl shadow-2xl p-6">
            <h3 className="text-lg font-semibold text-white mb-5">録画設定</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Mic className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <select
                  value={selectedAudioDeviceId}
                  onChange={(e) => setSelectedAudioDeviceId(e.target.value)}
                  className="flex-1 bg-gray-700 text-gray-300 text-sm px-3 py-2 rounded-lg border border-gray-600 focus:border-blue-500 outline-none"
                >
                  <option value="">音声なし</option>
                  {audioDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={async () => {
                    if (currentProject) {
                      await deleteProject(currentProject.id)
                      closeProject()
                    }
                  }}
                  className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm font-medium"
                >
                  キャンセル
                </button>
                <button
                  onClick={handleStartRecording}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                >
                  <Circle className="w-4 h-4" />
                  録画開始
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 bg-black relative overflow-hidden flex flex-col min-h-0">
<div ref={setPreviewContainerEl} className="flex-1 flex items-center justify-center overflow-hidden">
          {(() => {
            if (videoId || recordingStream) {
              return (
                <div className="relative" style={{ width, height }}>
                  {videoId ? (
                    <>
                      <CanvasPreview
                        videoId={videoId}
                        currentTime={currentTime}
                        isPlaying={isPlaying}
                        width={width}
                        height={height}
                        cutRegions={cutRegions}
                        onTimeUpdate={setCurrentTime}
                        onEnded={() => {
                          setCurrentTime(0)
                          setIsPlaying(false)
                        }}
                      />
                    </>
                  ) : recordingStream ? (
                    <div className="relative" style={{ width, height }}>
                      <video
                        ref={(video) => {
                          if (video && recordingStream && video.srcObject !== recordingStream) {
                            video.srcObject = recordingStream
                            video.play().catch(console.error)
                          }
                        }}
                        autoPlay
                        muted
                        playsInline
                        width={width}
                        height={height}
                        className="bg-black rounded-lg"
                      />
                      <div className="absolute top-4 left-4 bg-red-600 text-white px-3 py-1 rounded text-sm animate-pulse">
                        録画中 {formatRecordTime(recordingTime)}
                      </div>
                    </div>
                  ) : null}
                  
                  {videoId && (
                    <OverlayEditor
                      overlays={visibleOverlays}
                      selectedId={selectedId}
                      width={width}
                      height={height}
                      videoWidth={nativeVideoWidth}
                      videoHeight={nativeVideoHeight}
                      onSelect={setSelectedId}
                      onUpdate={handleOverlayUpdate}
                      onDragEnd={handleOverlayDragEnd}
                      cropRegion={cropRegion}
                      cropMode={cropMode}
                      onCropUpdate={setCropRegion}
                    />
                  )}
                </div>
              )
            }
            if (isRecordingPreparing) {
              return (
                <div className="text-gray-300 text-center">
                  <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin opacity-70" />
                  <p className="text-lg">録画準備中...</p>
                </div>
              )
            }
            return (
              <div className="text-gray-500 text-center">
                <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p>録画を開始してください</p>
              </div>
            )
          })()}
          {selectedOverlay && (
            <PropertyEditor
              overlay={selectedOverlay}
              onUpdate={handleOverlayUpdate}
              onCommit={handlePropertyCommit}
            />
          )}
        </div>

          <div className="h-10 border-t border-gray-700 bg-gray-800 flex items-center justify-center gap-2 flex-shrink-0">
            <button
              onClick={handleRewindToStart}
              className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded text-white"
              title="先頭に戻る"
            >
              <ChevronsLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handlePrevFrame}
              className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded text-white"
              title="前フレーム"
            >
              <ChevronsRight className="w-5 h-5 rotate-180" />
            </button>
            <button
              onClick={handleTogglePlay}
              className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded text-white"
              title="再生/停止"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
            </button>
            <button
              onClick={handleNextFrame}
              className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded text-white"
              title="次フレーム"
            >
              <ChevronsRight className="w-5 h-5" />
            </button>
            <span className="text-white text-sm ml-4 font-mono">
              {formatTime(currentTime)}
            </span>
          </div>
        </div>

        <div className="h-14 bg-gray-800 border-y border-gray-700 flex items-center px-4 gap-2 flex-shrink-0">
          <button
            onClick={commandUndo}
            disabled={!canUndo}
            className="flex items-center gap-1 px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm disabled:opacity-30 disabled:cursor-not-allowed"
            title="元に戻す (⌘Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={commandRedo}
            disabled={!canRedo}
            className="flex items-center gap-1 px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm disabled:opacity-30 disabled:cursor-not-allowed"
            title="やり直す (⌘⇧Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-6 bg-gray-600 mx-2" />
          <button
            onClick={() => addOverlay('text')}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
          >
            T テキスト
          </button>
          <button
            onClick={() => addOverlay('arrow')}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
          >
            ↗ 矢印
          </button>
          <button
            onClick={() => addOverlay('rect')}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
          >
            □ 矩形
          </button>
          <div className="w-px h-6 bg-gray-600 mx-2" />
          <button
            onClick={addCutRegion}
            className="flex items-center gap-1 px-3 py-1.5 bg-red-900/50 hover:bg-red-800/60 text-red-300 rounded text-sm"
          >
            <Scissors className="w-4 h-4" />
            カット
          </button>
          <button
            onClick={() => {
              if (cropRegion) {
                setCropRegion(null)
                setCropMode(false)
              } else {
                setCropRegion({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 })
                setCropMode(true)
              }
            }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded text-sm ${
              cropRegion
                ? 'bg-amber-700/60 hover:bg-amber-600/60 text-amber-200'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
            }`}
          >
            <Crop className="w-4 h-4" />
            クロップ
          </button>
          {cropRegion && (
            <button
              onClick={() => setCropMode(!cropMode)}
              className={`px-3 py-1.5 rounded text-sm ${
                cropMode
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
              }`}
            >
              範囲調整
            </button>
          )}
          <div className="w-px h-6 bg-gray-600 mx-2" />
          <button
            onClick={deleteSelected}
            disabled={!selectedId && !(selectedClipId && getClip(selectedClipId)?.type === 'cut')}
            className="px-3 py-1.5 bg-gray-700 hover:bg-red-900/50 text-red-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4 inline mr-1" />
            削除
          </button>
          <div className="flex-1" />
          {recording?.blob && (
            <ExportButton
              videoBlob={recording?.blob || null}
              overlays={sortedOverlays}
              overlayTimings={overlayTimings}
              cutRegions={cutRegions}
              videoWidth={nativeVideoWidth}
              videoHeight={nativeVideoHeight}
              duration={recording?.duration || 0}
              cropRegion={cropRegion}
            />
          )}
        </div>
      </div>

      <div
        className="h-6 bg-gray-700 flex items-center transition-colors cursor-row-resize hover:bg-gray-600"
        onMouseDown={handleTimelineResizeStart}
      >
        <div className="flex-1 h-full flex items-center justify-center">
          <GripHorizontal className="w-6 h-4 text-gray-400" />
        </div>
      </div>

      <div style={{ height: timelineHeight }} className="flex-shrink-0">
        <Timeline
          tracks={timelineTracks}
          duration={duration || 10}
          currentTime={currentTime}
          zoom={zoom}
          isPlaying={isPlaying}
          selectedClipId={selectedClipId}
          onClipSelect={(clipId) => {
            selectClip(clipId)
            // Sync overlay selection: find the overlay linked to this clip
            if (clipId) {
              const allTracks = getTracks()
              for (const track of allTracks) {
                const clip = track.clips.find(c => c.id === clipId)
                if (clip && track.type === 'overlay') {
                  setSelectedId(clip.sourceFileId)
                  return
                }
              }
            }
            setSelectedId(null)
          }}
          onTimeChange={setCurrentTime}
          onClipMove={(clipId, newStartTime, newTrackId) => {
            const clip = getClip(clipId)
            if (!clip) return
            if (newTrackId && clip.trackId !== newTrackId) {
              const oldTrackId = clip.trackId
              const oldStartTime = clip.startTime
              moveClip(clipId, newTrackId, newStartTime)
              commandRecord({
                description: 'Move clip to track',
                execute() {},
                undo() { moveClip(clipId, oldTrackId, oldStartTime) },
                redo() { moveClip(clipId, newTrackId, newStartTime) },
              })
              return
            }
            const oldStartTime = clip.startTime
            updateClip(clipId, { startTime: newStartTime })
            commandRecord(new MoveClipCommand(clipId, oldStartTime, newStartTime, updateClip))
          }}
          onClipTrim={(clipId, newStartTime, newDuration) => {
            const clip = getClip(clipId)
            if (!clip) return
            const oldStartTime = clip.startTime
            const oldDuration = clip.duration
            updateClip(clipId, { startTime: newStartTime, duration: newDuration })
            commandRecord(new TrimClipCommand(clipId, oldStartTime, oldDuration, newStartTime, newDuration, updateClip))
          }}
          onZoomChange={setZoom}
        />
      </div>
      <Dialog {...dialogProps} />
    </div>
  )
}

function App() {
  const { screen, loadProjects } = useProjectStore()

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  if (screen === 'project-list') {
    return <ProjectList />
  }

  return <Editor />
}

export default App
