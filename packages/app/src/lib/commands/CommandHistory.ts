import type { Command, CommandHistoryOptions, CommandHistoryState } from './types'

export class CommandHistory {
  private history: Command[] = []
  private currentIndex = -1
  private maxHistory: number

  constructor(options: CommandHistoryOptions = {}) {
    this.maxHistory = options.maxHistory ?? 50
  }

  execute(command: Command): void {
    command.execute()
    this.push(command)
  }

  /** Add command to history without executing (state already applied) */
  record(command: Command): void {
    this.push(command)
  }

  private push(command: Command): void {
    if (this.currentIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.currentIndex + 1)
    }

    this.history.push(command)

    if (this.history.length > this.maxHistory) {
      this.history.shift()
    } else {
      this.currentIndex++
    }
  }

  undo(): boolean {
    if (!this.canUndo()) return false
    
    this.history[this.currentIndex].undo()
    this.currentIndex--
    return true
  }

  redo(): boolean {
    if (!this.canRedo()) return false
    
    this.currentIndex++
    this.history[this.currentIndex].redo()
    return true
  }

  canUndo(): boolean {
    return this.currentIndex >= 0
  }

  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1
  }

  getState(): CommandHistoryState {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      historyLength: this.history.length,
      currentIndex: this.currentIndex,
    }
  }

  clear(): void {
    this.history = []
    this.currentIndex = -1
  }
}
