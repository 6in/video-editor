import { clsx } from 'clsx'
import type { ReactNode } from 'react'

export interface ToolbarProps {
  children: ReactNode
  className?: string
}

export function Toolbar({ children, className }: ToolbarProps) {
  return (
    <div
      className={clsx(
        'flex items-center gap-1 px-2 py-1 bg-gray-800 rounded',
        className
      )}
    >
      {children}
    </div>
  )
}

export interface ToolbarGroupProps {
  children: ReactNode
  className?: string
}

export function ToolbarGroup({ children, className }: ToolbarGroupProps) {
  return (
    <div className={clsx('flex items-center gap-1', className)}>
      {children}
    </div>
  )
}

export function ToolbarSeparator() {
  return <div className="w-px h-6 bg-gray-700 mx-1" />
}
