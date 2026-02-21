import { FFmpeg } from '@ffmpeg/ffmpeg'
import { toBlobURL } from '@ffmpeg/util'

let ffmpegInstance: FFmpeg | null = null
let loadingPromise: Promise<void> | null = null

export interface FFmpegLoadOptions {
  onProgress?: (progress: number) => void
  onLog?: (message: string) => void
}

export async function loadFFmpeg(options: FFmpegLoadOptions = {}): Promise<FFmpeg> {
  if (ffmpegInstance) {
    console.log('[FFmpeg] Using cached instance')
    return ffmpegInstance
  }

  if (loadingPromise) {
    console.log('[FFmpeg] Waiting for existing load...')
    await loadingPromise
    return ffmpegInstance!
  }

  loadingPromise = (async () => {
    console.log('[FFmpeg] Starting load...')
    const ffmpeg = new FFmpeg()
    
    ffmpeg.on('log', ({ message }) => {
      options.onLog?.(message)
      console.log('[FFmpeg log]', message)
    })

    ffmpeg.on('progress', ({ progress }) => {
      options.onProgress?.(Math.round(progress * 100))
    })

    const baseURL = `${import.meta.env.BASE_URL}ffmpeg`
    
    console.log('[FFmpeg] Loading core from:', `${baseURL}/ffmpeg-core.js`)
    console.log('[FFmpeg] Loading wasm from:', `${baseURL}/ffmpeg-core.wasm`)
    
    const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript')
    console.log('[FFmpeg] Core URL prepared')
    
    const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')
    console.log('[FFmpeg] WASM URL prepared')
    
    await ffmpeg.load({
      coreURL,
      wasmURL,
    })
    
    console.log('[FFmpeg] Load complete!')
    ffmpegInstance = ffmpeg
  })()

  try {
    await loadingPromise
    return ffmpegInstance!
  } catch (error) {
    console.error('[FFmpeg] Load failed:', error)
    loadingPromise = null
    throw error
  }
}

export function getFFmpeg(): FFmpeg | null {
  return ffmpegInstance
}
