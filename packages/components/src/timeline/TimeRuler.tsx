import { clsx } from 'clsx'
import { useMemo } from 'react'

export interface TimeRulerProps {
  duration: number
  zoom: number
  scrollLeft?: number
  className?: string
}

export function TimeRuler({ duration, zoom, className }: TimeRulerProps) {
  const ticks = useMemo(() => {
    const pixelsPerSecond = zoom

    const majorInterval = getMajorInterval(zoom)
    const minorInterval = majorInterval / 5

    const result: Array<{ time: number; isMajor: boolean; left: number }> = []

    for (let time = 0; time <= duration; time += minorInterval) {
      const isMajor = Math.abs(time % majorInterval) < 0.001
      result.push({
        time,
        isMajor,
        left: time * pixelsPerSecond,
      })
    }

    return result
  }, [duration, zoom])

  return (
    <div className={clsx('h-6 bg-gray-800 relative', className)}>
      <div
        className="absolute top-0 left-0 h-full"
        style={{ width: duration * zoom }}
      >
        {ticks.map((tick, index) => (
          <div
            key={index}
            className={clsx(
              'absolute top-0 flex flex-col items-center',
              tick.isMajor ? 'h-full' : 'h-2'
            )}
            style={{ left: tick.left }}
          >
            <div
              className={clsx(
                'w-px bg-gray-600',
                tick.isMajor ? 'h-3' : 'h-2'
              )}
            />
            {tick.isMajor && (
              <span className="text-[10px] text-gray-400 mt-0.5">
                {formatTime(tick.time)}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function getMajorInterval(zoom: number): number {
  if (zoom >= 200) return 1
  if (zoom >= 100) return 2
  if (zoom >= 50) return 5
  if (zoom >= 20) return 10
  return 30
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
