export interface Command {
  execute(): void
  undo(): void
  redo(): void
  readonly description: string
}

export interface CommandHistoryOptions {
  maxHistory?: number
}

export type CommandHistoryState = {
  canUndo: boolean
  canRedo: boolean
  historyLength: number
  currentIndex: number
}
