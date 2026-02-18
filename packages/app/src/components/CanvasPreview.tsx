import { useRef, useEffect, useCallback } from 'react'
import { videoManager } from '@/lib/video-manager'

export interface CanvasPreviewProps {
  videoId: string
  currentTime: number
  isPlaying: boolean
  width?: number
  height?: number
  onTimeUpdate?: (time: number) => void
  onEnded?: () => void
}

export function CanvasPreview({
  videoId,
  currentTime,
  isPlaying,
  width = 640,
  height = 360,
  onTimeUpdate,
  onEnded,
}: CanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>()
  const lastTimeRef = useRef<number>(0)

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current
    const video = videoManager.getVideo(videoId)
    
    if (!canvas || !video) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)

    if (video.readyState >= 2) {
      const scale = Math.min(width / video.videoWidth, height / video.videoHeight)
      const drawWidth = video.videoWidth * scale
      const drawHeight = video.videoHeight * scale
      const x = (width - drawWidth) / 2
      const y = (height - drawHeight) / 2

      ctx.drawImage(video, x, y, drawWidth, drawHeight)
    }

    if (isPlaying) {
      onTimeUpdate?.(video.currentTime)
      
      if (video.ended) {
        onEnded?.()
      }
      
      animationRef.current = requestAnimationFrame(renderFrame)
    }
  }, [videoId, isPlaying, width, height, onTimeUpdate, onEnded])

  useEffect(() => {
    if (isPlaying) {
      videoManager.play(videoId)
      animationRef.current = requestAnimationFrame(renderFrame)
    } else {
      videoManager.pause(videoId)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isPlaying, videoId, renderFrame])

  useEffect(() => {
    const seekAndRender = async () => {
      if (Math.abs(currentTime - lastTimeRef.current) > 0.1) {
        await videoManager.seek(videoId, currentTime)
        lastTimeRef.current = currentTime
        renderFrame()
      }
    }
    
    if (!isPlaying) {
      seekAndRender()
    }
  }, [currentTime, isPlaying, videoId, renderFrame])

  useEffect(() => {
    return () => {
      videoManager.dispose(videoId)
    }
  }, [videoId])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="bg-black rounded-lg"
    />
  )
}
