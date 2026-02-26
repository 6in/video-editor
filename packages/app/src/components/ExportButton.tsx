import { useState, useRef } from 'react'
import { Loader2, Film, Image, X } from 'lucide-react'
import { loadFFmpeg } from '@/lib/ffmpeg'
import { exportVideo, exportGif, type ExportProgress, type OverlayTiming } from '@/lib/export'
import type { Overlay } from '@/components/OverlayEditor/types'
import type { CutRegion } from '@/lib/cut-regions'
import type { CropRegion } from '@/types'

const SCALE_OPTIONS = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2 },
]

export interface ExportButtonProps {
  videoBlob: Blob | null
  overlays: Overlay[]
  overlayTimings?: OverlayTiming[]
  cutRegions?: CutRegion[]
  videoWidth: number
  videoHeight: number
  duration: number
  cropRegion?: CropRegion | null
  onExportComplete?: (blob: Blob, type: 'mp4' | 'gif') => void
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function ExportButton({
  videoBlob,
  overlays,
  overlayTimings,
  cutRegions,
  videoWidth,
  videoHeight,
  duration,
  cropRegion,
  onExportComplete,
}: ExportButtonProps) {
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [exportType, setExportType] = useState<'mp4' | 'gif' | null>(null)
  const [scale, setScale] = useState(1)
  const exportedBlobRef = useRef<Blob | null>(null)
  const exportedFileNameRef = useRef<string>('')
  const abortControllerRef = useRef<AbortController | null>(null)
  const isExporting = progress !== null && progress.phase !== 'complete' && progress.phase !== 'error'
  const isDisabled = !videoBlob || isExporting

  const handleExport = async (type: 'mp4' | 'gif') => {
    if (!videoBlob || isExporting) return

    exportedBlobRef.current = null
    exportedFileNameRef.current = ''

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      setExportType(type)
      setProgress({ phase: 'loading', progress: 5, message: 'FFmpegを読み込んでいます...' })

      const ffmpeg = await loadFFmpeg({
        onLog: (msg) => console.log('[FFmpeg]', msg),
      })

      setProgress({ phase: 'loading', progress: 10, message: '動画を処理中...' })

      let blob: Blob
      if (type === 'mp4') {
        blob = await exportVideo(ffmpeg, {
          videoBlob,
          overlays,
          overlayTimings,
          cutRegions,
          videoWidth,
          videoHeight,
          duration,
          cropRegion,
          scale,
          signal: controller.signal,
          onProgress: setProgress,
        })
      } else {
        blob = await exportGif(ffmpeg, {
          videoBlob,
          overlays,
          overlayTimings,
          cutRegions,
          videoWidth,
          videoHeight,
          duration,
          fps: 10,
          cropRegion,
          scale,
          signal: controller.signal,
          onProgress: setProgress,
        })
      }

      const ext = type === 'mp4' ? 'mp4' : 'gif'
      const timestamp = Date.now()
      exportedBlobRef.current = blob
      exportedFileNameRef.current = `export-${timestamp}.${ext}`
      triggerDownload(blob, exportedFileNameRef.current)
      resetProgress()

      onExportComplete?.(blob, type)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        resetProgress()
        return
      }
      console.error('Export failed:', error)
      setProgress({
        phase: 'error',
        progress: 0,
        message: `エキスポートに失敗しました: ${error}`,
      })
    } finally {
      abortControllerRef.current = null
    }
  }

  const handleCancel = () => {
    abortControllerRef.current?.abort()
  }

  const resetProgress = () => {
    exportedBlobRef.current = null
    exportedFileNameRef.current = ''
    setProgress(null)
    setExportType(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <select
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          disabled={isExporting}
          className="px-2 py-2 rounded-lg bg-gray-700 text-gray-200 text-sm border border-gray-600 disabled:opacity-50"
        >
          {SCALE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          onClick={() => handleExport('mp4')}
          disabled={isDisabled}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors
            ${isDisabled
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-green-600 text-white hover:bg-green-700'}
          `}
        >
          {isExporting && exportType === 'mp4' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              エンコード中...
            </>
          ) : (
            <>
              <Film className="w-4 h-4" />
              MP4出力
            </>
          )}
        </button>

        <button
          onClick={() => handleExport('gif')}
          disabled={isDisabled}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors
            ${isDisabled
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-purple-600 text-white hover:bg-purple-700'}
          `}
        >
          {isExporting && exportType === 'gif' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              生成中...
            </>
          ) : (
            <>
              <Image className="w-4 h-4" />
              GIF出力
            </>
          )}
        </button>
      </div>

      {progress && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
          <div
            className={`
              w-96 text-sm px-6 py-5 rounded-xl bg-gray-800 border border-gray-600 shadow-2xl
              ${progress.phase === 'error' ? 'border-red-500/50' : ''}
            `}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`text-base font-medium ${
                progress.phase === 'error' ? 'text-red-300' : 'text-gray-200'
              }`}>{progress.message}</span>
              {progress.phase !== 'error' && (
                <span className="font-mono text-gray-400">{progress.progress}%</span>
              )}
            </div>

            {(progress.phase === 'loading' || progress.phase === 'processing') && (
              <>
                <div className="w-full bg-gray-600 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      exportType === 'gif' ? 'bg-purple-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${progress.progress}%` }}
                  />
                </div>
                <div className="flex justify-end mt-3">
                  <button
                    onClick={handleCancel}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    キャンセル
                  </button>
                </div>
              </>
            )}

            {progress.phase === 'error' && (
              <button
                onClick={resetProgress}
                className="mt-3 px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-sm"
              >
                閉じる
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
