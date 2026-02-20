import { clsx } from 'clsx'
import { Eye, EyeOff, Volume2, VolumeX } from 'lucide-react'

export interface TrackHeaderProps {
  name: string
  type: 'video' | 'audio' | 'overlay' | 'cut'
  muted?: boolean
  visible?: boolean
  onToggleMute?: () => void
  onToggleVisibility?: () => void
  className?: string
}

export function TrackHeader({
  name,
  type,
  muted = false,
  visible = true,
  onToggleMute,
  onToggleVisibility,
  className,
}: TrackHeaderProps) {
  return (
    <div
      className={clsx(
        'flex items-center gap-2 px-3 h-12 bg-gray-900 border-b border-gray-800',
        className
      )}
    >
      <div
        className={clsx(
          'w-2 h-2 rounded-full flex-shrink-0',
          type === 'video' && 'bg-blue-500',
          type === 'audio' && 'bg-green-500',
          type === 'overlay' && 'bg-purple-500',
          type === 'cut' && 'bg-red-500'
        )}
      />

      <span className="flex-1 text-sm text-gray-300 truncate">{name}</span>

      <div className="flex items-center gap-1">
        {type !== 'overlay' && (
          <button
            onClick={onToggleMute}
            className={clsx(
              'p-1 rounded hover:bg-gray-800 transition-colors',
              muted ? 'text-red-400' : 'text-gray-500 hover:text-gray-300'
            )}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        )}

        {type !== 'audio' && (
          <button
            onClick={onToggleVisibility}
            className={clsx(
              'p-1 rounded hover:bg-gray-800 transition-colors',
              visible ? 'text-gray-500 hover:text-gray-300' : 'text-red-400'
            )}
            title={visible ? 'Hide' : 'Show'}
          >
            {visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
        )}
      </div>
    </div>
  )
}
