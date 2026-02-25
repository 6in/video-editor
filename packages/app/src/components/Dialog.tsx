import { useEffect, useRef } from 'react'
import { AlertTriangle, Info, X } from 'lucide-react'

export interface DialogProps {
  open: boolean
  title: string
  message: string
  variant?: 'confirm' | 'alert'
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel?: () => void
}

export function Dialog({
  open,
  title,
  message,
  variant = 'alert',
  confirmLabel,
  cancelLabel = 'キャンセル',
  onConfirm,
  onCancel,
}: DialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) {
      confirmRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onCancel) { onCancel() } else { onConfirm() }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onCancel, onConfirm])

  if (!open) return null

  const isConfirm = variant === 'confirm'
  const defaultConfirmLabel = isConfirm ? '確認' : 'OK'

  return (
    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center">
      <div className="w-96 bg-gray-800 border border-gray-600 rounded-xl shadow-2xl p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className={`mt-0.5 ${isConfirm ? 'text-yellow-400' : 'text-blue-400'}`}>
            {isConfirm ? <AlertTriangle className="w-5 h-5" /> : <Info className="w-5 h-5" />}
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            <p className="mt-2 text-sm text-gray-300 whitespace-pre-line">{message}</p>
          </div>
          {onCancel && (
            <button onClick={onCancel} className="text-gray-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex justify-end gap-3">
          {isConfirm && onCancel && (
            <button
              onClick={onCancel}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm font-medium"
            >
              {cancelLabel}
            </button>
          )}
          <button
            ref={confirmRef}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-sm font-medium text-white ${
              isConfirm
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {confirmLabel || defaultConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
