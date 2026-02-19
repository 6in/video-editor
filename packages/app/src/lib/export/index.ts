import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile } from '@ffmpeg/util'
import type { Overlay } from '@/components/OverlayEditor/types'

export interface ExportProgress {
  phase: 'loading' | 'processing' | 'complete' | 'error'
  progress: number
  message: string
}

export interface OverlayTiming {
  overlayId: string
  startTime: number
  endTime: number
}

export interface ExportOptions {
  videoBlob: Blob
  overlays: Overlay[]
  overlayTimings?: OverlayTiming[]
  duration: number
  onProgress: (progress: ExportProgress) => void
}

export async function exportVideo(
  ffmpeg: FFmpeg,
  options: ExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, duration, onProgress } = options

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    // Write input video
    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

    // Load font for text overlays
    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile('/fonts/NotoSans-Regular.ttf')
      await ffmpeg.writeFile('font.ttf', fontData)
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    // Build filter complex
    const filters = buildFilterComplex(overlays, duration, overlayTimings)
    
    onProgress({ phase: 'processing', progress: 20, message: 'エンコード中...' })

    let lastProgress = 20
    ffmpeg.on('progress', ({ progress, time }) => {
      let percent = progress * 100
      if (duration > 0 && (percent < 0 || percent > 100)) {
        const timeSec = time / 1000000
        percent = (timeSec / duration) * 100
      }
      percent = Math.max(0, Math.min(100, percent))
      const adjustedProgress = 20 + percent * 0.75
      if (adjustedProgress > lastProgress) {
        lastProgress = adjustedProgress
        onProgress({
          phase: 'processing',
          progress: Math.round(adjustedProgress),
          message: `エンコード中... ${Math.round(percent)}%`,
        })
      }
    })

    // Execute FFmpeg
    await ffmpeg.exec([
      '-i', 'input.webm',
      '-vf', filters,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-c:a', 'aac',
      '-y',
      'output.mp4',
    ])

    onProgress({ phase: 'processing', progress: 95, message: '完了処理中...' })

    // Read output
    const data = await ffmpeg.readFile('output.mp4') as Uint8Array
    const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' })
    
    onProgress({ phase: 'complete', progress: 100, message: 'エクスポート完了！' })

    return blob
  } catch (error) {
    onProgress({
      phase: 'error',
      progress: 0,
      message: `エクスポートに失敗しました: ${error}`,
    })
    throw error
  }
}

export interface GifExportOptions {
  videoBlob: Blob
  overlays: Overlay[]
  overlayTimings?: OverlayTiming[]
  duration: number
  fps?: number
  scale?: number
  onProgress: (progress: ExportProgress) => void
}

export async function exportGif(
  ffmpeg: FFmpeg,
  options: GifExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, duration, fps = 10, scale = 480, onProgress } = options

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

    // Load font for text overlays
    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile('/fonts/NotoSans-Regular.ttf')
      await ffmpeg.writeFile('font.ttf', fontData)
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    const filters = buildFilterComplex(overlays, duration, overlayTimings)

    onProgress({ phase: 'processing', progress: 20, message: 'パレット生成中...' })

    // Build GIF filter with palette for high quality
    const videoFilter = filters === 'null' 
      ? `fps=${fps},scale=${scale}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`
      : `${filters},fps=${fps},scale=${scale}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`

    let lastProgress = 20
    ffmpeg.on('progress', ({ progress, time }) => {
      let percent = progress * 100
      if (duration > 0 && (percent < 0 || percent > 100)) {
        const timeSec = time / 1000000
        percent = (timeSec / duration) * 100
      }
      percent = Math.max(0, Math.min(100, percent))
      const adjustedProgress = 20 + percent * 0.75
      if (adjustedProgress > lastProgress) {
        lastProgress = adjustedProgress
        onProgress({
          phase: 'processing',
          progress: Math.round(adjustedProgress),
          message: `GIF生成中... ${Math.round(percent)}%`,
        })
      }
    })

    await ffmpeg.exec([
      '-i', 'input.webm',
      '-vf', videoFilter,
      '-y',
      'output.gif',
    ])

    onProgress({ phase: 'processing', progress: 95, message: '完了処理中...' })

    const data = await ffmpeg.readFile('output.gif') as Uint8Array
    const blob = new Blob([new Uint8Array(data)], { type: 'image/gif' })
    
    onProgress({ phase: 'complete', progress: 100, message: 'GIFエクスポート完了！' })

    return blob
  } catch (error) {
    onProgress({
      phase: 'error',
      progress: 0,
      message: `GIFエクスポートに失敗しました: ${error}`,
    })
    throw error
  }
}

function buildFilterComplex(
  overlays: Overlay[],
  duration: number,
  overlayTimings?: OverlayTiming[]
): string {
  const filters: string[] = []
  let currentStream = '0:v'

  // Build a map of overlay id -> timing for quick lookup
  const timingMap = new Map<string, OverlayTiming>()
  if (overlayTimings) {
    for (const t of overlayTimings) {
      timingMap.set(t.overlayId, t)
    }
  }

  for (let i = 0; i < overlays.length; i++) {
    const overlay = overlays[i]
    const nextStream = `v${i}`
    const timing = timingMap.get(overlay.id)
    const start = timing ? timing.startTime : 0
    const end = timing ? timing.endTime : duration
    const enableExpr = `enable='between(t,${start},${end})'`

    if (overlay.type === 'text') {
      const p = overlay.properties
      const text = (p.text || 'Text').replace(/'/g, "\\'").replace(/:/g, '\\:')
      const fontSize = Math.round(p.fontSize || 24)
      const fontColor = (p.fontColor || '#ffffff').replace('#', '0x')
      const x = Math.round(overlay.x)
      const y = Math.round(overlay.y)

      filters.push(
        `[${currentStream}]drawtext=fontfile=font.ttf:text='${text}':fontsize=${fontSize}:fontcolor=${fontColor}:x=${x}:y=${y}:${enableExpr}[${nextStream}]`
      )
    } else if (overlay.type === 'rect') {
      const p = overlay.properties
      const x = Math.round(overlay.x)
      const y = Math.round(overlay.y)
      const w = Math.round(overlay.width)
      const h = Math.round(overlay.height)
      const strokeColor = p.strokeColor || 'white'
      const strokeWidth = Math.round(p.strokeWidth || 2)

      filters.push(
        `[${currentStream}]drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${strokeColor}:t=${strokeWidth}:${enableExpr}[${nextStream}]`
      )
    } else if (overlay.type === 'arrow') {
      // FFmpeg.wasm does not have a drawline filter, skip arrow overlays
      continue
    }

    currentStream = nextStream
  }

  if (filters.length === 0) {
    return 'null'
  }

  return filters.join(';')
}
