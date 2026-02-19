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
  videoWidth: number
  videoHeight: number
  duration: number
  onProgress: (progress: ExportProgress) => void
}

export async function exportVideo(
  ffmpeg: FFmpeg,
  options: ExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, videoWidth, videoHeight, duration, onProgress } = options

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile('/fonts/NotoSansJP-Regular.otf')
      await ffmpeg.writeFile('font.ttf', fontData)
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    const filters = buildFilterComplex(overlays, videoWidth, videoHeight, duration, overlayTimings)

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
  videoWidth: number
  videoHeight: number
  duration: number
  fps?: number
  scale?: number
  onProgress: (progress: ExportProgress) => void
}

export async function exportGif(
  ffmpeg: FFmpeg,
  options: GifExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, videoWidth, videoHeight, duration, fps = 10, scale = 480, onProgress } = options

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile('/fonts/NotoSansJP-Regular.otf')
      await ffmpeg.writeFile('font.ttf', fontData)
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    const filters = buildFilterComplex(overlays, videoWidth, videoHeight, duration, overlayTimings)

    onProgress({ phase: 'processing', progress: 20, message: 'パレット生成中...' })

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

/** Convert CSS color (hex or rgba) to FFmpeg color format (0xRRGGBBAA) */
function cssColorToFFmpeg(color: string): string {
  const rgbaMatch = color.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/)
  if (rgbaMatch) {
    const r = parseInt(rgbaMatch[1]).toString(16).padStart(2, '0')
    const g = parseInt(rgbaMatch[2]).toString(16).padStart(2, '0')
    const b = parseInt(rgbaMatch[3]).toString(16).padStart(2, '0')
    const a = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1
    const aa = Math.round(a * 255).toString(16).padStart(2, '0')
    return `0x${r}${g}${b}${aa}`
  }
  if (color.startsWith('#')) {
    return color.replace('#', '0x')
  }
  return color
}

/**
 * Build FFmpeg filter chain. All overlay coords are ratios (0-1),
 * converted to pixels using videoWidth/videoHeight.
 */
function buildFilterComplex(
  overlays: Overlay[],
  videoWidth: number,
  videoHeight: number,
  duration: number,
  overlayTimings?: OverlayTiming[]
): string {
  const filters: string[] = []

  const timingMap = new Map<string, OverlayTiming>()
  if (overlayTimings) {
    for (const t of overlayTimings) {
      timingMap.set(t.overlayId, t)
    }
  }

  for (const overlay of overlays) {
    const timing = timingMap.get(overlay.id)
    const start = timing ? timing.startTime : 0
    const end = timing ? timing.endTime : duration
    const enableExpr = `enable='between(t,${start},${end})'`

    if (overlay.type === 'text') {
      const p = overlay.properties
      const text = (p.text || 'Text').replace(/'/g, "\\'").replace(/:/g, '\\:')
      const fontSize = Math.round((p.fontSize || 0.04) * videoWidth)
      const fontColor = cssColorToFFmpeg(p.fontColor || '#ffffff')
      // Center text within bounding box
      const cx = Math.round((overlay.x + overlay.width / 2) * videoWidth)
      const cy = Math.round((overlay.y + overlay.height / 2) * videoHeight)

      filters.push(
        `drawtext=fontfile=font.ttf:text='${text}':fontsize=${fontSize}:fontcolor=${fontColor}:x=${cx}-text_w/2:y=${cy}-text_h/2:${enableExpr}`
      )
    } else if (overlay.type === 'rect') {
      const p = overlay.properties
      const x = Math.round(overlay.x * videoWidth)
      const y = Math.round(overlay.y * videoHeight)
      const w = Math.round(overlay.width * videoWidth)
      const h = Math.round(overlay.height * videoHeight)
      const strokeColor = cssColorToFFmpeg(p.strokeColor || '#ffffff')
      const strokeWidth = Math.round((p.strokeWidth || 0.005) * videoWidth)

      if (p.fillColor) {
        const ffFillColor = cssColorToFFmpeg(p.fillColor)
        filters.push(
          `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${ffFillColor}:t=fill:${enableExpr}`
        )
      }

      filters.push(
        `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${strokeColor}:t=${strokeWidth}:${enableExpr}`
      )
    } else if (overlay.type === 'arrow') {
      continue
    }
  }

  if (filters.length === 0) {
    return 'null'
  }

  return filters.join(',')
}
