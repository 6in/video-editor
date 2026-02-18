import type { Command } from './types'
import type { ClipData } from '@movie-editor/components'

type UpdateClipFn = (clipId: string, updates: Partial<ClipData>) => void
type AddClipFn = (trackId: string, clip: Omit<ClipData, 'id'>) => void
type RemoveClipFn = (clipId: string) => void
type GetClipFn = (clipId: string) => ClipData | undefined

export class MoveClipCommand implements Command {
  readonly description: string

  constructor(
    private clipId: string,
    private oldStartTime: number,
    private newStartTime: number,
    private updateClip: UpdateClipFn
  ) {
    this.description = `Move clip to ${newStartTime.toFixed(2)}s`
  }

  execute(): void {
    this.updateClip(this.clipId, { startTime: this.newStartTime })
  }

  undo(): void {
    this.updateClip(this.clipId, { startTime: this.oldStartTime })
  }

  redo(): void {
    this.execute()
  }
}

export class TrimClipCommand implements Command {
  readonly description: string

  constructor(
    private clipId: string,
    private oldStartTime: number,
    private oldDuration: number,
    private newStartTime: number,
    private newDuration: number,
    private updateClip: UpdateClipFn
  ) {
    this.description = `Trim clip`
  }

  execute(): void {
    this.updateClip(this.clipId, { 
      startTime: this.newStartTime, 
      duration: this.newDuration 
    })
  }

  undo(): void {
    this.updateClip(this.clipId, { 
      startTime: this.oldStartTime, 
      duration: this.oldDuration 
    })
  }

  redo(): void {
    this.execute()
  }
}

export class AddClipCommand implements Command {
  readonly description: string
  private clipId: string
  private clipData: ClipData

  constructor(
    private trackId: string,
    private clip: Omit<ClipData, 'id'>,
    private addClip: AddClipFn,
    private removeClip: RemoveClipFn,
    private getClip: GetClipFn
  ) {
    this.clipId = ''
    this.clipData = {} as ClipData
    this.description = `Add ${clip.type} clip`
  }

  execute(): void {
    if (this.clipId) {
      this.addClip(this.trackId, { ...this.clipData, id: this.clipId } as Omit<ClipData, 'id'>)
    } else {
      this.addClip(this.trackId, this.clip)
      const clip = this.getClip(this.clipId)
      if (clip) {
        this.clipData = clip
      }
    }
  }

  undo(): void {
    const clip = this.getClip(this.clipId)
    if (clip) {
      this.clipData = clip
    }
    this.removeClip(this.clipId)
  }

  redo(): void {
    this.execute()
  }
}

export class RemoveClipCommand implements Command {
  readonly description: string

  constructor(
    private clip: ClipData,
    private addClip: AddClipFn,
    private removeClip: RemoveClipFn
  ) {
    this.description = `Remove ${clip.type} clip`
  }

  execute(): void {
    this.removeClip(this.clip.id)
  }

  undo(): void {
    this.addClip(this.clip.trackId, this.clip)
  }

  redo(): void {
    this.execute()
  }
}

export class MoveClipToTrackCommand implements Command {
  readonly description: string

  constructor(
    private clip: ClipData,
    private newTrackId: string,
    private newStartTime: number,
    private addClip: AddClipFn,
    private removeClip: RemoveClipFn
  ) {
    this.description = `Move clip to track ${newTrackId}`
  }

  execute(): void {
    this.removeClip(this.clip.id)
    this.addClip(this.newTrackId, {
      ...this.clip,
      trackId: this.newTrackId,
      startTime: this.newStartTime,
    })
  }

  undo(): void {
    this.addClip(this.clip.trackId, this.clip)
  }

  redo(): void {
    this.execute()
  }
}
