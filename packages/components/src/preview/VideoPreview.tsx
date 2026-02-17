import React, { useRef, useEffect, useState } from 'react'
import { clsx } from 'clsx'

export interface VideoPreviewProps {
  src?: string
  currentTime: number
  isPlaying: boolean
  className?: string
  onTimeUpdate?: (time: number) => void
  onDurationChange?: (duration: number) => void
}

export function VideoPreview({
  src,
  currentTime,
  isPlaying,
  className,
  onTimeUpdate,
  onDurationChange,
}: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const animationRef = useRef<number | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return

    const handleLoadStart = () => setIsLoading(true)
    const handleCanPlay = () => setIsLoading(false)
    const handleDurationChange = () => onDurationChange?.(video.duration)

    video.addEventListener('loadstart', handleLoadStart)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('durationchange', handleDurationChange)

    return () => {
      video.removeEventListener('loadstart', handleLoadStart)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('durationchange', handleDurationChange)
    }
  }, [src, onDurationChange])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (isPlaying) {
      video.play().catch(console.error)
      const tick = () => {
        onTimeUpdate?.(video.currentTime)
        animationRef.current = requestAnimationFrame(tick)
      }
      animationRef.current = requestAnimationFrame(tick)
    } else {
      video.pause()
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isPlaying, onTimeUpdate])

  useEffect(() => {
    const video = videoRef.current
    if (!video || isPlaying) return

    if (Math.abs(video.currentTime - currentTime) > 0.1) {
      video.currentTime = currentTime
    }
  }, [currentTime, isPlaying])

  return (
    <div className={clsx('relative bg-black', className)}>
      {src ? (
        <video
          ref={videoRef}
          src={src}
          className="w-full h-full object-contain"
          muted
          playsInline
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-gray-500">
          <span className="text-sm">No video loaded</span>
        </div>
      )}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="w-8 h-8 border-2 border-gray-400 border-t-white rounded-full animate-spin" />
        </div>
      )}
    </div>
  )
}
