export class VideoManager {
  private videos: Map<string, HTMLVideoElement> = new Map()
  private blobUrls: Map<string, string> = new Map()

  async loadVideo(id: string, blob: Blob): Promise<HTMLVideoElement> {
    if (this.videos.has(id)) {
      return this.videos.get(id)!
    }

    const url = URL.createObjectURL(blob)
    this.blobUrls.set(id, url)

    const video = document.createElement('video')
    video.src = url
    video.preload = 'metadata'
    
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error(`Failed to load video: ${id}`))
    })

    this.videos.set(id, video)
    return video
  }

  async loadFromOPFS(projectId: string, fileName: string): Promise<HTMLVideoElement> {
    const { readFile } = await import('@/lib/opfs')
    const blob = await readFile(projectId, fileName)
    const id = `${projectId}/${fileName}`
    return this.loadVideo(id, blob)
  }

  getVideo(id: string): HTMLVideoElement | undefined {
    return this.videos.get(id)
  }

  seek(id: string, time: number): Promise<void> {
    return new Promise((resolve) => {
      const video = this.videos.get(id)
      if (!video) {
        resolve()
        return
      }
      
      video.currentTime = time
      video.onseeked = () => {
        video.onseeked = null
        resolve()
      }
    })
  }

  play(id: string): void {
    const video = this.videos.get(id)
    if (video) {
      video.play().catch(() => {})
    }
  }

  pause(id: string): void {
    const video = this.videos.get(id)
    if (video) {
      video.pause()
    }
  }

  dispose(id: string): void {
    const video = this.videos.get(id)
    if (video) {
      video.pause()
      video.src = ''
      this.videos.delete(id)
    }

    const url = this.blobUrls.get(id)
    if (url) {
      URL.revokeObjectURL(url)
      this.blobUrls.delete(id)
    }
  }

  disposeAll(): void {
    for (const id of this.videos.keys()) {
      this.dispose(id)
    }
  }
}

export const videoManager = new VideoManager()
