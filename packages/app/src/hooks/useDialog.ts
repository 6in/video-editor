import { useState, useCallback } from 'react'

interface DialogState {
  open: boolean
  title: string
  message: string
  variant: 'confirm' | 'alert'
  confirmLabel?: string
  resolve: ((value: boolean) => void) | null
}

const initialState: DialogState = {
  open: false,
  title: '',
  message: '',
  variant: 'alert',
  resolve: null,
}

export function useDialog() {
  const [state, setState] = useState<DialogState>(initialState)

  const showAlert = useCallback((title: string, message: string) => {
    return new Promise<void>((resolve) => {
      setState({
        open: true,
        title,
        message,
        variant: 'alert',
        resolve: () => resolve(),
      })
    })
  }, [])

  const showConfirm = useCallback((title: string, message: string, confirmLabel?: string) => {
    return new Promise<boolean>((resolve) => {
      setState({
        open: true,
        title,
        message,
        variant: 'confirm',
        confirmLabel,
        resolve,
      })
    })
  }, [])

  const handleConfirm = useCallback(() => {
    state.resolve?.(true)
    setState(initialState)
  }, [state])

  const handleCancel = useCallback(() => {
    state.resolve?.(false)
    setState(initialState)
  }, [state])

  const dialogProps = {
    open: state.open,
    title: state.title,
    message: state.message,
    variant: state.variant,
    confirmLabel: state.confirmLabel,
    onConfirm: handleConfirm,
    onCancel: state.variant === 'confirm' ? handleCancel : undefined,
  }

  return { showAlert, showConfirm, dialogProps }
}
