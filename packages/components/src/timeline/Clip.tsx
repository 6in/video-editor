import { clsx } from 'clsx'

export interface ClipProps {
  id: string
  type: 'video' | 'audio' | 'text' | 'arrow' | 'rect' | 'cut'
  startTime: number
  duration: number
  zoom: number
  isSelected?: boolean
  name?: string
  color?: string
  onClick?: () => void
  onDragStart?: (e: React.MouseEvent) => void
  onTrimStart?: (e: React.MouseEvent) => void
  onTrimEnd?: (e: React.MouseEvent) => void
}

export function Clip({
  type,
  startTime,
  duration,
  zoom,
  isSelected = false,
  name,
  color,
  onClick,
  onDragStart,
  onTrimStart,
  onTrimEnd,
}: ClipProps) {
  const left = startTime * zoom
  const width = duration * zoom

  const defaultColor = getTypeColor(type)
  const bgColor = color || defaultColor

  return (
    <div
      className={clsx(
        'absolute top-1 bottom-1 rounded cursor-pointer group',
        'transition-shadow duration-150',
        isSelected && 'ring-2 ring-blue-500 ring-offset-1 ring-offset-gray-900'
      )}
      style={{
        left,
        width,
        backgroundColor: bgColor,
        ...(type === 'cut' ? {
          backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(0,0,0,0.25) 4px, rgba(0,0,0,0.25) 8px)',
          opacity: 0.85,
        } : {}),
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      onMouseDown={(e) => {
        if (e.button === 0 && !e.defaultPrevented) {
          onDragStart?.(e)
        }
      }}
    >
      <div className="absolute inset-0 flex items-center px-2 overflow-hidden">
        <span className="text-xs text-white truncate drop-shadow-sm">
          {name || getTypeLabel(type)}
        </span>
      </div>

      {onTrimStart && (
        <div
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20"
          onMouseDown={(e) => {
            e.stopPropagation()
            onTrimStart(e)
          }}
        />
      )}

      {onTrimEnd && (
        <div
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20"
          onMouseDown={(e) => {
            e.stopPropagation()
            onTrimEnd(e)
          }}
        />
      )}
    </div>
  )
}

function getTypeColor(type: ClipProps['type']): string {
  switch (type) {
    case 'video':
      return '#2563eb'
    case 'audio':
      return '#16a34a'
    case 'text':
      return '#9333ea'
    case 'arrow':
      return '#dc2626'
    case 'rect':
      return '#ca8a04'
    case 'cut':
      return '#ef4444'
    default:
      return '#6b7280'
  }
}

function getTypeLabel(type: ClipProps['type']): string {
  switch (type) {
    case 'video':
      return 'Video'
    case 'audio':
      return 'Audio'
    case 'text':
      return 'Text'
    case 'arrow':
      return 'Arrow'
    case 'rect':
      return 'Rect'
    case 'cut':
      return '✂ Cut'
    default:
      return 'Clip'
  }
}
