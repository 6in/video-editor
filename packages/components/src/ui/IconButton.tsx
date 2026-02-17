import { clsx } from 'clsx'
import type { ReactNode } from 'react'

export interface IconButtonProps {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  active?: boolean
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'primary' | 'danger'
  className?: string
  title?: string
}

export function IconButton({
  children,
  onClick,
  disabled = false,
  active = false,
  size = 'md',
  variant = 'default',
  className,
  title,
}: IconButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={clsx(
        'inline-flex items-center justify-center rounded transition-colors',
        'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        {
          'p-1': size === 'sm',
          'p-1.5': size === 'md',
          'p-2': size === 'lg',
        },
        {
          'text-gray-400 hover:text-white hover:bg-gray-800': variant === 'default' && !active,
          'bg-blue-600 text-white hover:bg-blue-700': variant === 'primary',
          'text-red-400 hover:text-red-300 hover:bg-red-900/20': variant === 'danger',
          'bg-gray-700 text-white': active && variant === 'default',
        },
        className
      )}
    >
      {children}
    </button>
  )
}
