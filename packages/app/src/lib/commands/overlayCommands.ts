import type { Command } from './types'
import type { Overlay } from '@/components/OverlayEditor/types'

type SetOverlaysFn = (updater: (prev: Overlay[]) => Overlay[]) => void
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AddClipFn = (trackId: string, clip: any) => void
type RemoveClipFn = (clipId: string) => void
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FindClipFn = (sourceFileId: string) => any

export class AddOverlayCommand implements Command {
  readonly description: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private clipSnapshot: any = null

  constructor(
    private overlay: Overlay,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private clipData: any,
    private clipTrackId: string,
    private setOverlays: SetOverlaysFn,
    private addClip: AddClipFn,
    private removeClip: RemoveClipFn,
    private findClipBySourceFileId: FindClipFn,
  ) {
    this.description = `Add ${overlay.type} overlay`
  }

  execute(): void {
    this.setOverlays(prev => [...prev, this.overlay])
    this.addClip(this.clipTrackId, this.clipData)
    // Capture the created clip for undo
    const clip = this.findClipBySourceFileId(this.overlay.id)
    if (clip) this.clipSnapshot = { ...clip }
  }

  undo(): void {
    if (this.clipSnapshot) {
      this.removeClip(this.clipSnapshot.id)
    }
    this.setOverlays(prev => prev.filter(o => o.id !== this.overlay.id))
  }

  redo(): void {
    this.setOverlays(prev => [...prev, this.overlay])
    if (this.clipSnapshot) {
      this.addClip(this.clipTrackId, this.clipSnapshot)
    }
  }
}

export class RemoveOverlayCommand implements Command {
  readonly description: string

  constructor(
    private overlay: Overlay,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private clipSnapshot: any,
    private setOverlays: SetOverlaysFn,
    private addClip: AddClipFn,
    private removeClip: RemoveClipFn,
  ) {
    this.description = `Remove ${overlay.type} overlay`
  }

  execute(): void {
    if (this.clipSnapshot) {
      this.removeClip(this.clipSnapshot.id)
    }
    this.setOverlays(prev => prev.filter(o => o.id !== this.overlay.id))
  }

  undo(): void {
    this.setOverlays(prev => [...prev, this.overlay])
    if (this.clipSnapshot) {
      this.addClip(this.clipSnapshot.trackId, this.clipSnapshot)
    }
  }

  redo(): void {
    this.execute()
  }
}

export class UpdateOverlayCommand implements Command {
  readonly description: string

  constructor(
    private overlayId: string,
    private oldState: Partial<Overlay>,
    private newState: Partial<Overlay>,
    private setOverlays: SetOverlaysFn,
  ) {
    this.description = `Update overlay`
  }

  execute(): void {
    this.setOverlays(prev => prev.map(o =>
      o.id === this.overlayId ? { ...o, ...this.newState } : o
    ))
  }

  undo(): void {
    this.setOverlays(prev => prev.map(o =>
      o.id === this.overlayId ? { ...o, ...this.oldState } : o
    ))
  }

  redo(): void {
    this.execute()
  }
}
