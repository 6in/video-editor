import { useState, useCallback, useRef, useEffect } from 'react'
import { clsx } from 'clsx'
import { Video, Square, Pause, Play, RotateCcw, Mic } from 'lucide-react'
import { Recorder, formatRecordTime, type RecorderState, type RecordingResult, type AudioDevice } from '@/lib/recorder'
import { saveFile, initStorage } from '@/lib/opfs'

export interface ScreenRecorderProps {
  projectId?: string
  onRecordingComplete?: (result: RecordingResult & { fileName: string }) => void
}

export function ScreenRecorder({ projectId = 'default', onRecordingComplete }: ScreenRecorderProps) {
  const [state, setState] = useState<RecorderState>('idle')
  const [recordTime, setRecordTime] = useState(0)
  const [lastRecording, setLastRecording] = useState<{ url: string; duration: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('')
  const recorderRef = useRef<Recorder | null>(null)

  useEffect(() => {
    const loadDevices = async () => {
      const granted = await Recorder.requestMicPermission()
      if (granted) {
        const devices = await Recorder.getAudioDevices()
        setAudioDevices(devices)
        if (devices.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(devices[0].deviceId)
        }
      }
    }
    loadDevices()
  }, [selectedDeviceId])

  const getRecorder = useCallback(() => {
    if (!recorderRef.current) {
      recorderRef.current = new Recorder({
        onStateChange: setState,
        onTimeUpdate: setRecordTime,
        onError: (err) => setError(err.message),
      })
    }
    return recorderRef.current
  }, [])

  const handleStart = async () => {
    setError(null)
    setLastRecording(null)
    try {
      await getRecorder().start(selectedDeviceId || undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start recording')
    }
  }

  const handlePause = () => {
    getRecorder().pause()
  }

  const handleResume = () => {
    getRecorder().resume()
  }

  const handleStop = async () => {
    try {
      const result = await getRecorder().stop()
      const url = URL.createObjectURL(result.blob)
      setLastRecording({ url, duration: result.duration })
      
      setSaving(true)
      await initStorage()
      const fileName = `recording-${Date.now()}.webm`
      await saveFile(projectId, fileName, result.blob)
      setSaving(false)
      
      onRecordingComplete?.({ ...result, fileName })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop recording')
    }
  }

  const handleCancel = () => {
    getRecorder().cancel()
    setRecordTime(0)
    setError(null)
  }

  const handleClearPreview = () => {
    if (lastRecording) {
      URL.revokeObjectURL(lastRecording.url)
      setLastRecording(null)
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4 bg-gray-800 rounded-lg">
      <div className="flex items-center gap-4">
        {state === 'idle' && (
          <>
            {audioDevices.length > 0 && (
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-gray-400" />
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  className="bg-gray-700 text-white text-sm px-2 py-1 rounded border border-gray-600 focus:outline-none focus:border-blue-500"
                >
                  {audioDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              onClick={handleStart}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <Video className="w-4 h-4" />
              録画開始
            </button>
          </>
        )}
        
        {state === 'recording' && (
            <>
              <button
                onClick={handleStop}
                className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                <Square className="w-4 h-4" />
                停止
              </button>
              <button
                onClick={handlePause}
                className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors"
              >
                <Pause className="w-4 h-4" />
                一時停止
              </button>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                キャンセル
              </button>
            </>
          )}
          
          {state === 'paused' && (
            <>
              <button
                onClick={handleStop}
                className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                <Square className="w-4 h-4" />
                停止
              </button>
              <button
                onClick={handleResume}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <Play className="w-4 h-4" />
                再開
              </button>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                キャンセル
              </button>
            </>
          )}

        {state !== 'idle' && (
          <div className="flex items-center gap-3">
            <span
              className={clsx(
                'w-3 h-3 rounded-full',
                state === 'recording' ? 'bg-red-500 animate-pulse' : 'bg-yellow-500'
              )}
            />
            <span className="text-white font-mono text-lg">
              {formatRecordTime(recordTime)}
            </span>
          </div>
        )}

        {saving && (
          <span className="text-yellow-400 text-sm">保存中...</span>
        )}
      </div>

      {error && (
        <div className="px-3 py-2 bg-red-900/50 text-red-300 rounded text-sm">
          {error}
        </div>
      )}

      {lastRecording && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-sm">
              録画完了 ({lastRecording.duration.toFixed(1)}秒)
            </span>
            <button
              onClick={handleClearPreview}
              className="text-gray-500 hover:text-gray-300 text-sm"
            >
              プレビューを閉じる
            </button>
          </div>
          <video
            src={lastRecording.url}
            controls
            className="w-full max-w-md rounded-lg bg-black"
          />
        </div>
      )}
    </div>
  )
}
