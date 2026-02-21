import { create } from 'zustand'
import { CommandHistory } from '@/lib/commands'
import type { Command, CommandHistoryState } from '@/lib/commands'

interface CommandStore extends CommandHistoryState {
  execute: (command: Command) => void
  record: (command: Command) => void
  undo: () => void
  redo: () => void
  clear: () => void
}

const history = new CommandHistory({ maxHistory: 50 })

export const useCommandStore = create<CommandStore>((set) => ({
  canUndo: false,
  canRedo: false,
  historyLength: 0,
  currentIndex: -1,

  execute: (command: Command) => {
    history.execute(command)
    set(history.getState())
  },

  record: (command: Command) => {
    history.record(command)
    set(history.getState())
  },

  undo: () => {
    history.undo()
    set(history.getState())
  },

  redo: () => {
    history.redo()
    set(history.getState())
  },

  clear: () => {
    history.clear()
    set(history.getState())
  },
}))
