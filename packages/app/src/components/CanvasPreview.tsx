import { useRef, useEffect, useCallback } from 'react'
import { videoManager } from '@/lib/video-manager'
import { isInCutRegion, getNextNonCutTime, type CutRegion } from '@/lib/cut-regions'

export interface CanvasPreviewProps {
  videoId: string
  currentTime: number
  isPlaying: boolean
  width?: number
  height?: number
  cutRegions?: CutRegion[]
  onTimeUpdate?: (time: number) => void
  onEnded?: () => void
}

export function CanvasPreview({
  videoId,
  currentTime,
  isPlaying,
  width = 640,
  height = 360,
  cutRegions = [],
  onTimeUpdate,
  onEnded,
}: CanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number | undefined>(undefined)
  const lastTimeRef = useRef<number>(0)
  const isInitialLoadRef = useRef(false)
  const isSkippingRef = useRef(false)

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    const video = videoManager.getVideo(videoId)
    
    console.log('🎨 drawFrame:', { hasCanvas: !!canvas, hasVideo: !!video, videoReadyState: video?.readyState })
    
    if (!canvas || !video) return false

    const ctx = canvas.getContext('2d')
    if (!ctx) return false

    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)

    if (video.readyState >= 2) {
      const scale = Math.min(width / video.videoWidth, height / video.videoHeight)
      const drawWidth = video.videoWidth * scale
      const drawHeight = video.videoHeight * scale
      const x = (width - drawWidth) / 2
      const y = (height - drawHeight) / 2

      ctx.drawImage(video, x, y, drawWidth, drawHeight)
      console.log('✅ Frame drawn:', { videoWidth: video.videoWidth, videoHeight: video.videoHeight })
      return true
    } else {
      console.warn('⚠️ Video not ready yet, readyState:', video.readyState)
    }
    return false
  }, [videoId, width, height])

  useEffect(() => {
    console.log('🎨 CanvasPreview mount/update for videoId:', videoId)

    const tryDraw = (attempt: number) => {
      const video = videoManager.getVideo(videoId)
      if (!video) {
        console.warn('⚠️ No video found, retry', attempt)
        if (attempt < 10) setTimeout(() => tryDraw(attempt + 1), 200)
        return
      }
      if (video.readyState >= 2) {
        console.log('🎨 Drawing frame, attempt:', attempt, 'readyState:', video.readyState)
        drawFrame()
      } else {
        console.warn('⚠️ Video not ready, readyState:', video.readyState, 'retry', attempt)
        if (attempt < 10) setTimeout(() => tryDraw(attempt + 1), 200)
      }
    }

    tryDraw(0)
  }, [videoId, drawFrame])

  useEffect(() => {
    if (!isPlaying) {
      console.log('⏸️ Pausing video:', videoId)
      videoManager.pause(videoId)
      if (animationRef.current !== undefined) {
        cancelAnimationFrame(animationRef.current)
        animationRef.current = undefined
        console.log('🔄 Animation cancelled')
      }
      return
    }

    console.log('▶️ Playing video:', videoId)
    videoManager.play(videoId)
    
    const renderLoop = () => {
      const video = videoManager.getVideo(videoId)
      if (video) {
        // Skip cut regions during playback
        if (cutRegions.length > 0 && !isSkippingRef.current && isInCutRegion(video.currentTime, cutRegions)) {
          const skipTo = getNextNonCutTime(video.currentTime, cutRegions)
          if (skipTo >= video.duration) {
            onEnded?.()
            return
          }
          isSkippingRef.current = true
          video.currentTime = skipTo
          video.addEventListener('seeked', () => {
            isSkippingRef.current = false
            if (!video.paused && !video.ended) return
            video.play().catch(() => {})
          }, { once: true })
        }

        onTimeUpdate?.(video.currentTime)

        if (video.ended && !isSkippingRef.current) {
          console.log('🏁 Video ended in render loop')
          onEnded?.()
          return
        }
      }
      
      drawFrame()
      animationRef.current = requestAnimationFrame(renderLoop)
    }
    
    console.log('🔄 Starting animation loop')
    animationRef.current = requestAnimationFrame(renderLoop)

    return () => {
      if (animationRef.current !== undefined) {
        cancelAnimationFrame(animationRef.current)
        animationRef.current = undefined
        console.log('🔄 Animation cleanup')
      }
    }
  }, [isPlaying, videoId, drawFrame, cutRegions, onTimeUpdate, onEnded])

  useEffect(() => {
    if (!isPlaying && Math.abs(currentTime - lastTimeRef.current) > 0.1) {
      videoManager.seek(videoId, currentTime).then(() => {
        lastTimeRef.current = currentTime
        console.log('⏭️ Seeking to time:', currentTime)
        drawFrame()
      })
    }
  }, [currentTime, isPlaying, videoId, drawFrame])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="bg-black rounded-lg"
    />
  )
}