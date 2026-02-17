import React from 'react'
import { clsx } from 'clsx'

export interface PlayheadProps {
  currentTime: number
  zoom: number
  scrollLeft?: number
  className?: string
}

export function Playhead({
  currentTime,
  zoom,
  scrollLeft = 0,
  className,
}: PlayheadProps) {
  const left = currentTime * zoom - scrollLeft

  if (left < -20 || left > 2000) return null

  return (
    <div
      className={clsx('absolute top-0 bottom-0 w-0.5 bg-red-500 z-10', className)}
      style={{ left }}
    >
      <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-red-500 rotate-45" />
      <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-red-500 rounded-sm" />
    </div>
  )
}
