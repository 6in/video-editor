import { useRef, useEffect } from 'react'

export interface WaveformCanvasProps {
  peaks: number[]
  width: number
  height: number
  color?: string
}

export function WaveformCanvas({
  peaks,
  width,
  height,
  color = '#4ade80',
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || peaks.length === 0 || width <= 0 || height <= 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    ctx.clearRect(0, 0, width, height)

    ctx.fillStyle = color
    const barWidth = width / peaks.length
    const centerY = height / 2

    for (let i = 0; i < peaks.length; i++) {
      const peakHeight = peaks[i] * height * 0.8
      const x = i * barWidth
      const halfPeak = peakHeight / 2

      ctx.fillRect(x, centerY - halfPeak, Math.max(barWidth - 0.5, 0.5), peakHeight || 1)
    }
  }, [peaks, width, height, color])

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height, display: 'block' }}
      className="absolute inset-0 rounded pointer-events-none"
    />
  )
}
