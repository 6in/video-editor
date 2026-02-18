import { useState, useCallback, useEffect } from 'react'
import { Play, Pause, RotateCcw } from 'lucide-react'
import { ScreenRecorder } from './ScreenRecorder'
import { CanvasPreview } from './CanvasPreview'
import { videoManager } from '@/lib/video-manager'
import { type RecordingResult } from '@/lib/recorder'
import { initStorage } from '@/lib/opfs'

export function RecordAndPreview() {
  const [videoId, setVideoId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    initStorage()
  }, [])

  const handleRecordingComplete = useCallback(async (result: RecordingResult & { fileName: string }) => {
    const id = `recording-${Date.now()}`
    await videoManager.loadVideo(id, result.blob)
    setVideoId(id)
    setDuration(result.duration)
    setCurrentTime(0)
    setIsPlaying(false)
  }, [])

  const handlePlayPause = () => {
    if (!videoId) return
    setIsPlaying(!isPlaying)
  }

  const handleReset = () => {
    setIsPlaying(false)
    setCurrentTime(0)
    if (videoId) {
      videoManager.seek(videoId, 0)
    }
  }

  const handleEnded = () => {
    setIsPlaying(false)
    setCurrentTime(0)
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  return (
    <div className="flex flex-col gap-4 p-4 bg-gray-900 rounded-lg w-fit">
      <h2 className="text-white text-lg font-bold">録画 & プレビュー</h2>
      
      <ScreenRecorder
        projectId="preview-test"
        onRecordingComplete={handleRecordingComplete}
      />

      {videoId && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-sm">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
          
          <CanvasPreview
            videoId={videoId}
            currentTime={currentTime}
            isPlaying={isPlaying}
            width={640}
            height={360}
            onTimeUpdate={setCurrentTime}
            onEnded={handleEnded}
          />
          
          <div className="flex items-center gap-2">
            <button
              onClick={handlePlayPause}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? '一時停止' : '再生'}
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              先頭へ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
