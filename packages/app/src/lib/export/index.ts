import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile } from '@ffmpeg/util'
import type { Overlay } from '@/components/OverlayEditor/types'
import { getKeepSegments, type CutRegion } from '@/lib/cut-regions'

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

export interface CropRegionParam {
  x: number
  y: number
  width: number
  height: number
}

export interface ExportOptions {
  videoBlob: Blob
  overlays: Overlay[]
  overlayTimings?: OverlayTiming[]
  cutRegions?: CutRegion[]
  videoWidth: number
  videoHeight: number
  duration: number
  cropRegion?: CropRegionParam | null
  scale?: number
  signal?: AbortSignal
  onProgress: (progress: ExportProgress) => void
}

/**
 * Detect if input video has an audio stream by parsing FFmpeg logs
 */
async function detectAudioStream(ffmpeg: FFmpeg, inputFileName: string): Promise<boolean> {
  const logMessages: string[] = []
  const logHandler = ({ message }: { message: string }) => {
    logMessages.push(message)
  }

  ffmpeg.on('log', logHandler)

  try {
    // Run ffmpeg to probe input (will "fail" but output stream info)
    await ffmpeg.exec(['-i', inputFileName, '-f', 'null', '-'])
  } catch (error) {
    // Expected to fail, we just want the log output
  }

  ffmpeg.off('log', logHandler)

  // Parse log messages to detect audio stream
  // Look for patterns like "Stream #0:1(eng): Audio:" or "Stream #0:X: Audio:"
  const hasAudio = logMessages.some(msg =>
    msg.includes('Audio:') && msg.includes('Stream #0:')
  )

  console.log(`[Audio Detection] ${inputFileName}: ${hasAudio ? 'HAS' : 'NO'} audio`)
  return hasAudio
}

export async function exportVideo(
  ffmpeg: FFmpeg,
  options: ExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, cutRegions, videoWidth, videoHeight, duration, cropRegion, scale, signal, onProgress } = options
  const hasCuts = cutRegions && cutRegions.length > 0

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob), { signal })

    // Detect if input has audio stream
    const hasAudio = await detectAudioStream(ffmpeg, 'input.webm')

    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile(`${import.meta.env.BASE_URL}fonts/NotoSansJP-Regular.otf`)
      await ffmpeg.writeFile('font.ttf', fontData, { signal })
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    const arrowOverlays = overlays.filter(o => o.type === 'arrow')
    const arrowFiles = await writeArrowPNGs(ffmpeg, arrowOverlays, videoWidth, videoHeight)

    let args: string[]
    if (hasCuts) {
      args = buildCutArgs(overlays, arrowFiles, videoWidth, videoHeight, duration, overlayTimings, cutRegions, undefined, cropRegion, hasAudio).args
    } else {
      args = buildFFmpegArgs(overlays, arrowFiles, videoWidth, videoHeight, duration, overlayTimings).args
    }
    args = appendCropFilter(args, cropRegion, videoWidth, videoHeight)
    args = appendScaleFilter(args, scale, videoWidth, videoHeight, cropRegion)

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

    const execArgs = [
      '-i', 'input.webm',
      ...args,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
    ]
    
    // Only add audio codec options if input has audio
    if (hasAudio) {
      execArgs.push(
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '48000',
        '-ac', '2'
      )
    }
    
    execArgs.push('-y', 'output.mp4')

    await ffmpeg.exec(execArgs)

    onProgress({ phase: 'processing', progress: 95, message: '完了処理中...' })

    const data = await ffmpeg.readFile('output.mp4') as Uint8Array
    const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' })

    onProgress({ phase: 'complete', progress: 100, message: 'エキスポート完了！' })

    return blob
  } catch (error) {
    onProgress({
      phase: 'error',
      progress: 0,
      message: `エキスポートに失敗しました: ${error}`,
    })
    throw error
  }
}

export interface GifExportOptions {
  videoBlob: Blob
  overlays: Overlay[]
  overlayTimings?: OverlayTiming[]
  cutRegions?: CutRegion[]
  videoWidth: number
  videoHeight: number
  duration: number
  fps?: number
  cropRegion?: CropRegionParam | null
  scale?: number
  signal?: AbortSignal
  onProgress: (progress: ExportProgress) => void
}

export async function exportGif(
  ffmpeg: FFmpeg,
  options: GifExportOptions
): Promise<Blob> {
  const { videoBlob, overlays, overlayTimings, cutRegions, videoWidth, videoHeight, duration, fps = 10, cropRegion, scale, signal, onProgress } = options
  const hasCuts = cutRegions && cutRegions.length > 0

  try {
    onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

    await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob), { signal })

    // Detect if input has audio stream (not used for GIF but affects filter building)
    const hasAudio = await detectAudioStream(ffmpeg, 'input.webm')

    const hasTextOverlay = overlays.some(o => o.type === 'text')
    if (hasTextOverlay) {
      const fontData = await fetchFile(`${import.meta.env.BASE_URL}fonts/NotoSansJP-Regular.otf`)
      await ffmpeg.writeFile('font.ttf', fontData, { signal })
    }

    onProgress({ phase: 'processing', progress: 10, message: 'フィルターを構築中...' })

    const arrowOverlays = overlays.filter(o => o.type === 'arrow')
    const arrowFiles = await writeArrowPNGs(ffmpeg, arrowOverlays, videoWidth, videoHeight)

    let gifArgs: string[]
    if (hasCuts) {
      gifArgs = buildCutArgs(overlays, arrowFiles, videoWidth, videoHeight, duration, overlayTimings, cutRegions, { fps }, cropRegion, hasAudio).args
    } else {
      let args = buildFFmpegArgs(overlays, arrowFiles, videoWidth, videoHeight, duration, overlayTimings).args
      args = appendCropFilter(args, cropRegion, videoWidth, videoHeight)
      args = appendScaleFilter(args, scale, videoWidth, videoHeight, cropRegion)
      gifArgs = buildGifArgs(args, fps)
    }

    onProgress({ phase: 'processing', progress: 20, message: 'パレット生成中...' })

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
      ...gifArgs,
      '-y',
      'output.gif',
    ], undefined, { signal })

    onProgress({ phase: 'processing', progress: 95, message: '完了処理中...' })

    const data = await ffmpeg.readFile('output.gif') as Uint8Array
    const blob = new Blob([new Uint8Array(data)], { type: 'image/gif' })

    onProgress({ phase: 'complete', progress: 100, message: 'GIFエキスポート完了！' })

    return blob
  } catch (error) {
    onProgress({
      phase: 'error',
      progress: 0,
      message: `GIFエキスポートに失敗しました: ${error}`,
    })
    throw error
  }
}

/**
 * Append crop filter to already-built FFmpeg args.
 * Crop is applied AFTER all overlays so overlay positions remain correct.
 */
function appendCropFilter(
  args: string[],
  cropRegion: CropRegionParam | null | undefined,
  videoWidth: number,
  videoHeight: number,
): string[] {
  if (!cropRegion) return args

  const cw = Math.round(cropRegion.width * videoWidth)
  const ch = Math.round(cropRegion.height * videoHeight)
  const cx = Math.round(cropRegion.x * videoWidth)
  const cy = Math.round(cropRegion.y * videoHeight)
  const cropStr = `crop=${cw}:${ch}:${cx}:${cy}`

  const result = [...args]

  const fcIdx = result.indexOf('-filter_complex')
  const vfIdx = result.indexOf('-vf')

  if (fcIdx >= 0) {
    // Has -filter_complex: insert crop before [out] label
    result[fcIdx + 1] = result[fcIdx + 1].replace(
      /\[out\]$/,
      `,${cropStr}[out]`
    )
  } else if (vfIdx >= 0) {
    // Has -vf: append crop
    const vf = result[vfIdx + 1]
    result[vfIdx + 1] = vf === 'null' ? cropStr : `${vf},${cropStr}`
  } else {
    // No filter: add -vf with crop
    result.push('-vf', cropStr)
  }

  return result
}

/**
 * Append scale filter to already-built FFmpeg args.
 * Scale is applied AFTER crop so it resizes the final output dimensions.
 * Computes absolute pixel values to avoid FFmpeg expression parsing issues.
 * Ensures even dimensions (required by H.264).
 */
function appendScaleFilter(
  args: string[],
  scale: number | undefined,
  videoWidth: number,
  videoHeight: number,
  cropRegion?: CropRegionParam | null,
): string[] {
  if (!scale || scale === 1) return args

  const effectiveW = cropRegion ? Math.round(cropRegion.width * videoWidth) : videoWidth
  const effectiveH = cropRegion ? Math.round(cropRegion.height * videoHeight) : videoHeight
  const scaledW = Math.round(effectiveW * scale / 2) * 2
  const scaledH = Math.round(effectiveH * scale / 2) * 2
  const scaleStr = `scale=${scaledW}:${scaledH}`

  const result = [...args]

  const fcIdx = result.indexOf('-filter_complex')
  const vfIdx = result.indexOf('-vf')

  if (fcIdx >= 0) {
    result[fcIdx + 1] = result[fcIdx + 1].replace(
      /\[out\]$/,
      `,${scaleStr}[out]`
    )
  } else if (vfIdx >= 0) {
    const vf = result[vfIdx + 1]
    result[vfIdx + 1] = vf === 'null' ? scaleStr : `${vf},${scaleStr}`
  } else {
    result.push('-vf', scaleStr)
  }

  return result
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

/** Render an arrow overlay to a transparent PNG and write to FFmpeg VFS */
async function renderArrowToPNG(
  overlay: Overlay,
  videoWidth: number,
  videoHeight: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = videoWidth
  canvas.height = videoHeight
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, videoWidth, videoHeight)

  const p = overlay.properties
  const x1Px = (overlay.x + (p.x1 ?? 0)) * videoWidth
  const y1Px = (overlay.y + (p.y1 ?? 0)) * videoHeight
  const x2Px = (overlay.x + (p.x2 ?? overlay.width)) * videoWidth
  const y2Px = (overlay.y + (p.y2 ?? overlay.height)) * videoHeight

  const lineWidth = Math.round((p.arrowWidth || 0.0035) * videoWidth)
  const color = p.arrowColor || '#ffffff'

  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const angle = Math.atan2(y2Px - y1Px, x2Px - x1Px)
  const headLength = Math.max(18, lineWidth * 5)
  const headAngle = Math.PI / 7
  const indentFactor = 0.7

  const tipX = x2Px
  const tipY = y2Px
  const wing1X = tipX - headLength * Math.cos(angle - headAngle)
  const wing1Y = tipY - headLength * Math.sin(angle - headAngle)
  const wing2X = tipX - headLength * Math.cos(angle + headAngle)
  const wing2Y = tipY - headLength * Math.sin(angle + headAngle)
  const indentX = tipX - (headLength * indentFactor) * Math.cos(angle)
  const indentY = tipY - (headLength * indentFactor) * Math.sin(angle)

  // Stroke outline (drawn first, behind the fill)
  if (p.arrowStrokeColor && p.arrowStrokeWidth) {
    const strokePx = Math.max(1, Math.round(p.arrowStrokeWidth * videoWidth))
    ctx.strokeStyle = p.arrowStrokeColor
    ctx.fillStyle = p.arrowStrokeColor
    ctx.lineWidth = lineWidth + strokePx * 2

    ctx.beginPath()
    ctx.moveTo(x1Px, y1Px)
    ctx.lineTo(indentX, indentY)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(tipX, tipY)
    ctx.lineTo(wing1X, wing1Y)
    ctx.lineTo(indentX, indentY)
    ctx.lineTo(wing2X, wing2Y)
    ctx.closePath()
    ctx.fill()
    ctx.lineWidth = strokePx * 2
    ctx.stroke()
  }

  // Main color layer
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lineWidth

  // Shaft
  ctx.beginPath()
  ctx.moveTo(x1Px, y1Px)
  ctx.lineTo(indentX, indentY)
  ctx.stroke()

  // Chevron arrowhead
  ctx.beginPath()
  ctx.moveTo(tipX, tipY)
  ctx.lineTo(wing1X, wing1Y)
  ctx.lineTo(indentX, indentY)
  ctx.lineTo(wing2X, wing2Y)
  ctx.closePath()
  ctx.fill()

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) { resolve(blob) } else { reject(new Error('Failed to render arrow to PNG')) }
    }, 'image/png')
  })
}

interface ArrowFile {
  filename: string
  overlayId: string
}

/** Render arrow overlays to PNGs and write to FFmpeg virtual filesystem */
async function writeArrowPNGs(
  ffmpeg: FFmpeg,
  arrowOverlays: Overlay[],
  videoWidth: number,
  videoHeight: number,
): Promise<ArrowFile[]> {
  const files: ArrowFile[] = []
  for (let i = 0; i < arrowOverlays.length; i++) {
    const overlay = arrowOverlays[i]
    const blob = await renderArrowToPNG(overlay, videoWidth, videoHeight)
    const filename = `arrow${i}.png`
    await ffmpeg.writeFile(filename, await fetchFile(blob))
    files.push({ filename, overlayId: overlay.id })
  }
  return files
}

/**
 * Build FFmpeg args for the full filter pipeline.
 * Text/rect use drawtext/drawbox filters.
 * Arrows use PNG overlay inputs with -filter_complex.
 */
/** Build drawtext filter string for a text overlay */
function buildDrawtextFilter(
  overlay: Overlay, videoWidth: number, videoHeight: number, enableExpr: string,
): string {
  const p = overlay.properties
  const text = (p.text || 'Text').replace(/'/g, "\\'").replace(/:/g, '\\:')
  const fontSize = Math.round((p.fontSize || 0.04) * videoWidth)
  const fontColor = cssColorToFFmpeg(p.fontColor || '#ffffff')
  const cx = Math.round((overlay.x + overlay.width / 2) * videoWidth)
  const cy = Math.round((overlay.y + overlay.height / 2) * videoHeight)

  let borderParams = ''
  if (p.textStrokeColor && p.textStrokeWidth) {
    const borderW = Math.max(1, Math.round(p.textStrokeWidth * videoWidth / 2))
    const borderColor = cssColorToFFmpeg(p.textStrokeColor)
    borderParams = `:borderw=${borderW}:bordercolor=${borderColor}`
  }

  return `drawtext=fontfile=font.ttf:text='${text}':fontsize=${fontSize}:fontcolor=${fontColor}${borderParams}:x=${cx}-text_w/2:y=${cy}-text_h/2:${enableExpr}`
}

/** Build drawbox filter strings for a rect overlay (fill + stroke) */
function buildDrawboxFilters(
  overlay: Overlay, videoWidth: number, videoHeight: number, enableExpr: string,
): string[] {
  const p = overlay.properties
  const x = Math.round(overlay.x * videoWidth)
  const y = Math.round(overlay.y * videoHeight)
  const w = Math.round(overlay.width * videoWidth)
  const h = Math.round(overlay.height * videoHeight)
  const strokeColor = cssColorToFFmpeg(p.strokeColor || '#ffffff')
  const strokeWidth = Math.round((p.strokeWidth || 0.005) * videoWidth)

  const filters: string[] = []
  if (p.fillColor) {
    const ffFillColor = cssColorToFFmpeg(p.fillColor)
    filters.push(`drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${ffFillColor}:t=fill:${enableExpr}`)
  }
  filters.push(`drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${strokeColor}:t=${strokeWidth}:${enableExpr}`)
  return filters
}

/**
 * Build filter chain that respects overlay array order.
 * Interleaves drawtext/drawbox with arrow overlay inputs so z-order
 * matches the overlays array (first = bottom, last = top).
 */
function buildOrderedFilterChain(
  overlays: Overlay[],
  arrowFiles: ArrowFile[],
  videoWidth: number,
  videoHeight: number,
  getEnableExpr: (overlayId: string) => string | null,
): { simpleFilters: string[]; parts: string[]; inputStream: string; hasArrows: boolean } {
  const arrowInputMap = new Map<string, number>()
  arrowFiles.forEach((af, i) => arrowInputMap.set(af.overlayId, i + 1))

  // If no arrows, collect all simple filters (can use -vf)
  if (arrowFiles.length === 0) {
    const simpleFilters: string[] = []
    for (const overlay of overlays) {
      const enableExpr = getEnableExpr(overlay.id)
      if (!enableExpr) continue

      if (overlay.type === 'text') {
        simpleFilters.push(buildDrawtextFilter(overlay, videoWidth, videoHeight, enableExpr))
      } else if (overlay.type === 'rect') {
        simpleFilters.push(...buildDrawboxFilters(overlay, videoWidth, videoHeight, enableExpr))
      }
    }
    return { simpleFilters, parts: [], inputStream: '0:v', hasArrows: false }
  }

  // Has arrows → build filter_complex chain in array order
  const parts: string[] = []
  let currentStream = '0:v'
  let streamIdx = 0
  let simpleBuffer: string[] = []

  const nextLabel = () => `z${streamIdx++}`

  const flushSimple = () => {
    if (simpleBuffer.length === 0) return
    const label = nextLabel()
    parts.push(`[${currentStream}]${simpleBuffer.join(',')}[${label}]`)
    currentStream = label
    simpleBuffer = []
  }

  for (const overlay of overlays) {
    const enableExpr = getEnableExpr(overlay.id)
    if (!enableExpr) continue

    if (overlay.type === 'text') {
      simpleBuffer.push(buildDrawtextFilter(overlay, videoWidth, videoHeight, enableExpr))
    } else if (overlay.type === 'rect') {
      simpleBuffer.push(...buildDrawboxFilters(overlay, videoWidth, videoHeight, enableExpr))
    } else if (overlay.type === 'arrow') {
      const inputIdx = arrowInputMap.get(overlay.id)
      if (inputIdx === undefined) continue

      flushSimple()
      const label = nextLabel()
      parts.push(`[${currentStream}][${inputIdx}:v]overlay=0:0:${enableExpr}[${label}]`)
      currentStream = label
    }
  }

  // Flush remaining simple filters
  flushSimple()

  return { simpleFilters: [], parts, inputStream: currentStream, hasArrows: true }
}

function buildFFmpegArgs(
  overlays: Overlay[],
  arrowFiles: ArrowFile[],
  videoWidth: number,
  videoHeight: number,
  duration: number,
  overlayTimings?: OverlayTiming[],
): { args: string[]; hasFilter: boolean } {
  const timingMap = new Map<string, OverlayTiming>()
  if (overlayTimings) {
    for (const t of overlayTimings) {
      timingMap.set(t.overlayId, t)
    }
  }

  const getEnableExpr = (id: string): string => {
    const timing = timingMap.get(id)
    const start = timing ? timing.startTime : 0
    const end = timing ? timing.endTime : duration
    return `enable='between(t,${start},${end})'`
  }

  const chain = buildOrderedFilterChain(overlays, arrowFiles, videoWidth, videoHeight, getEnableExpr)

  if (!chain.hasArrows) {
    const filterStr = chain.simpleFilters.length > 0 ? chain.simpleFilters.join(',') : 'null'
    return { args: ['-vf', filterStr], hasFilter: chain.simpleFilters.length > 0 }
  }

  const inputArgs: string[] = []
  for (const af of arrowFiles) {
    inputArgs.push('-i', af.filename)
  }

  // Rename last stream label to 'out'
  const parts = chain.parts
  if (parts.length > 0) {
    parts[parts.length - 1] = parts[parts.length - 1].replace(/\[[^\]]+\]$/, '[out]')
  }

  const filterComplex = parts.join(';')

  return {
    args: [...inputArgs, '-filter_complex', filterComplex, '-map', '[out]', '-map', '0:a?'],
    hasFilter: true,
  }
}

/** Adapt MP4 args for GIF export (append palette generation) */
function buildGifArgs(mp4Args: string[], fps: number): string[] {
  const palettePart = `fps=${fps},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`

  const fcIdx = mp4Args.indexOf('-filter_complex')
  const vfIdx = mp4Args.indexOf('-vf')

  if (fcIdx >= 0) {
    // Has -filter_complex with arrow overlays
    const fc = mp4Args[fcIdx + 1]
    const gifFc = fc.replace(
      /\[out\]$/,
      `[pre];[pre]${palettePart}[out]`
    )
    const result: string[] = []
    for (let i = 0; i < mp4Args.length; i++) {
      if (mp4Args[i] === '-filter_complex') {
        result.push('-filter_complex', gifFc)
        i++
      } else if (mp4Args[i] === '-map' && mp4Args[i + 1] === '0:a?') {
        i++ // skip audio map for GIF
      } else {
        result.push(mp4Args[i])
      }
    }
    return result
  } else if (vfIdx >= 0) {
    const vf = mp4Args[vfIdx + 1]
    const gifVf = vf === 'null' ? palettePart : `${vf},${palettePart}`
    return ['-vf', gifVf]
  }

  return ['-vf', palettePart]
}

/**
 * Compute adjusted overlay timing in post-cut timeline.
 * Returns null if overlay is entirely within cut regions.
 */
function getAdjustedTiming(
  origStart: number,
  origEnd: number,
  cutRegions: CutRegion[],
  duration: number,
): { start: number; end: number } | null {
  const segments = getKeepSegments(cutRegions, duration)

  let adjStart = -1
  let adjEnd = -1
  let elapsed = 0

  for (const seg of segments) {
    const overlapStart = Math.max(origStart, seg.start)
    const overlapEnd = Math.min(origEnd, seg.end)

    if (overlapStart < overlapEnd) {
      const visStart = elapsed + (overlapStart - seg.start)
      const visEnd = elapsed + (overlapEnd - seg.start)
      if (adjStart < 0) adjStart = visStart
      adjEnd = visEnd
    }

    elapsed += seg.end - seg.start
  }

  if (adjStart < 0 || adjEnd < 0) return null
  return { start: adjStart, end: adjEnd }
}

/**
 * Build FFmpeg args for export with cut regions (trim+concat+adjusted overlays).
 * Uses -filter_complex for everything: trim segments, concat, overlay filters.
 */
function buildCutArgs(
  overlays: Overlay[],
  arrowFiles: ArrowFile[],
  videoWidth: number,
  videoHeight: number,
  duration: number,
  overlayTimings: OverlayTiming[] | undefined,
  cutRegions: CutRegion[],
  gifOptions?: { fps: number },
  cropRegion?: CropRegionParam | null,
  hasAudio: boolean = true,
): { args: string[] } {
  let cropFilter = ''
  if (cropRegion) {
    const cw = Math.round(cropRegion.width * videoWidth)
    const ch = Math.round(cropRegion.height * videoHeight)
    const cx = Math.round(cropRegion.x * videoWidth)
    const cy = Math.round(cropRegion.y * videoHeight)
    cropFilter = `crop=${cw}:${ch}:${cx}:${cy}`
  }
  const effectiveW = cropRegion ? Math.round(cropRegion.width * videoWidth) : videoWidth
  const effectiveH = cropRegion ? Math.round(cropRegion.height * videoHeight) : videoHeight
  const scaleFilter = (scale && scale !== 1)
    ? `scale=${Math.round(effectiveW * scale / 2) * 2}:${Math.round(effectiveH * scale / 2) * 2}`
    : ''
  const segments = getKeepSegments(cutRegions, duration)
  const n = segments.length
  const isGif = !!gifOptions

  const timingMap = new Map<string, OverlayTiming>()
  if (overlayTimings) {
    for (const t of overlayTimings) {
      timingMap.set(t.overlayId, t)
    }
  }

  const parts: string[] = []

  // 1. Trim each keep segment
  for (let i = 0; i < n; i++) {
    const seg = segments[i]
    parts.push(`[0:v]trim=${seg.start}:${seg.end},setpts=PTS-STARTPTS[v${i}]`)
    // Only process audio if input has audio and not outputting GIF
    if (!isGif && hasAudio) {
      parts.push(`[0:a]atrim=${seg.start}:${seg.end},asetpts=PTS-STARTPTS[a${i}]`)
    }
  }

  // 2. Concat segments
  if (isGif || !hasAudio) {
    const inputs = segments.map((_, i) => `[v${i}]`).join('')
    parts.push(`${inputs}concat=n=${n}:v=1:a=0[cv]`)
  } else {
    const inputs = segments.map((_, i) => `[v${i}][a${i}]`).join('')
    parts.push(`${inputs}concat=n=${n}:v=1:a=1[cv][ca]`)
  }

  // 3. Build overlay filters in array order (respects z-order)
  const getEnableExpr = (id: string): string | null => {
    const timing = timingMap.get(id)
    const origStart = timing ? timing.startTime : 0
    const origEnd = timing ? timing.endTime : duration
    const adj = getAdjustedTiming(origStart, origEnd, cutRegions, duration)
    if (!adj) return null
    return `enable='between(t,${adj.start},${adj.end})'`
  }

  // Use buildOrderedFilterChain but with 'cv' as input stream instead of '0:v'
  const arrowInputMap = new Map<string, number>()
  arrowFiles.forEach((af, i) => arrowInputMap.set(af.overlayId, i + 1))

  const palettePart = isGif
    ? `fps=${gifOptions!.fps},split[gs0][gs1];[gs0]palettegen=stats_mode=diff[p];[gs1][p]paletteuse=dither=bayer:bayer_scale=5`
    : ''

  const inputArgs: string[] = []
  for (const af of arrowFiles) {
    inputArgs.push('-i', af.filename)
  }

  if (arrowFiles.length === 0) {
    // No arrows: collect simple filters
    const simpleFilters: string[] = []
    for (const overlay of overlays) {
      const enableExpr = getEnableExpr(overlay.id)
      if (!enableExpr) continue
      if (overlay.type === 'text') {
        simpleFilters.push(buildDrawtextFilter(overlay, videoWidth, videoHeight, enableExpr))
      } else if (overlay.type === 'rect') {
        simpleFilters.push(...buildDrawboxFilters(overlay, videoWidth, videoHeight, enableExpr))
      }
    }
    const allSimple = [...simpleFilters]
    if (cropFilter) allSimple.push(cropFilter)
    if (scaleFilter) allSimple.push(scaleFilter)
    const baseFilters = allSimple.length > 0 ? allSimple.join(',') : 'null'
    if (isGif) {
      const gifFilter = baseFilters === 'null' ? palettePart : `${baseFilters},${palettePart}`
      parts.push(`[cv]${gifFilter}[out]`)
    } else {
      parts.push(`[cv]${baseFilters}[out]`)
    }
  } else {
    // Has arrows: interleave filters in array order on [cv]
    let currentStream = 'cv'
    let streamIdx = 0
    let simpleBuffer: string[] = []
    const nextLabel = () => `cs${streamIdx++}`

    const flushSimple = () => {
      if (simpleBuffer.length === 0) return
      const label = nextLabel()
      parts.push(`[${currentStream}]${simpleBuffer.join(',')}[${label}]`)
      currentStream = label
      simpleBuffer = []
    }

    for (const overlay of overlays) {
      const enableExpr = getEnableExpr(overlay.id)
      if (!enableExpr) continue

      if (overlay.type === 'text') {
        simpleBuffer.push(buildDrawtextFilter(overlay, videoWidth, videoHeight, enableExpr))
      } else if (overlay.type === 'rect') {
        simpleBuffer.push(...buildDrawboxFilters(overlay, videoWidth, videoHeight, enableExpr))
      } else if (overlay.type === 'arrow') {
        const inputIdx = arrowInputMap.get(overlay.id)
        if (inputIdx === undefined) continue
        flushSimple()
        const label = nextLabel()
        parts.push(`[${currentStream}][${inputIdx}:v]overlay=0:0:${enableExpr}[${label}]`)
        currentStream = label
      }
    }
    flushSimple()

    // Append crop and scale if needed
    if (cropFilter) simpleBuffer.push(cropFilter)
    if (scaleFilter) simpleBuffer.push(scaleFilter)
    if (simpleBuffer.length > 0) flushSimple()

    // Final label
    const lastLabel = isGif ? 'pre' : 'out'
    if (parts.length > 0) {
      parts[parts.length - 1] = parts[parts.length - 1].replace(/\[[^\]]+\]$/, `[${lastLabel}]`)
    }

    if (isGif) {
      parts.push(`[pre]${palettePart}[out]`)
    }
  }

  const filterComplex = parts.join(';')

  if (isGif || !hasAudio) {
    return { args: [...inputArgs, '-filter_complex', filterComplex, '-map', '[out]'] }
  }
  return { args: [...inputArgs, '-filter_complex', filterComplex, '-map', '[out]', '-map', '[ca]'] }
}
