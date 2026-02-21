export type RecorderState = 'idle' | 'recording' | 'paused'

export interface AudioDevice {
  deviceId: string
  label: string
}

export interface RecorderOptions {
  audioDeviceId?: string
  onStateChange?: (state: RecorderState) => void
  onTimeUpdate?: (time: number) => void
  onError?: (error: Error) => void
}

export interface RecordingResult {
  blob: Blob
  duration: number
}

export class Recorder {
  private state: RecorderState = 'idle'
  private mediaRecorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private startTime: number = 0
  private pausedTime: number = 0
  private stream: MediaStream | null = null
  private audioStream: MediaStream | null = null
  private timeInterval: number | null = null
  private options: RecorderOptions

  constructor(options: RecorderOptions = {}) {
    this.options = options
  }

  getState(): RecorderState {
    return this.state
  }

  static async getAudioDevices(): Promise<AudioDevice[]> {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices
      .filter(d => d.kind === 'audioinput')
      .map(d => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${d.deviceId.slice(0, 5)}`,
      }))
  }

  static async requestMicPermission(): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop())
      return true
    } catch {
      return false
    }
  }

  getStream(): MediaStream | null {
    return this.stream
  }

  async start(audioDeviceId?: string | null): Promise<void> {
    if (this.state !== 'idle') {
      throw new Error('Recorder is not idle')
    }

    const deviceId = audioDeviceId === null ? null : (audioDeviceId || this.options.audioDeviceId || null)

    try {
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
        } as MediaTrackConstraints,
        audio: true,
      })

      // Handle stream end (user stops sharing)
      this.stream.getVideoTracks()[0].onended = () => {
        console.log('🖥️ Display sharing ended by user')
        this.stop()
      }

      const tracks = [...this.stream.getTracks()]

      if (deviceId !== null) {
        try {
          this.audioStream = await navigator.mediaDevices.getUserMedia({
            audio: deviceId ? { deviceId: { exact: deviceId } } : true,
            video: false,
          })
          tracks.push(...this.audioStream.getTracks())
        } catch {
          // Mic access denied, continue without audio
        }
      }

      const combinedStream = new MediaStream(tracks)

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm'

      this.mediaRecorder = new MediaRecorder(combinedStream, { mimeType })
      this.chunks = []

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          this.chunks.push(e.data)
        }
      }

      this.mediaRecorder.onstop = () => {
        this.stopTimeUpdate()
      }

      this.mediaRecorder.start(1000)
      this.startTime = Date.now()
      this.pausedTime = 0
      this.setState('recording')
      this.startTimeUpdate()
    } catch (error) {
      this.cleanup()
      const err = error instanceof Error ? error : new Error('Failed to start recording')
      this.options.onError?.(err)
      throw err
    }
  }

  pause(): void {
    if (this.state !== 'recording' || !this.mediaRecorder) return

    this.mediaRecorder.pause()
    this.pausedTime = Date.now()
    this.stopTimeUpdate()
    this.setState('paused')
  }

  resume(): void {
    if (this.state !== 'paused' || !this.mediaRecorder) return

    this.mediaRecorder.resume()
    this.startTime += Date.now() - this.pausedTime
    this.startTimeUpdate()
    this.setState('recording')
  }

  async stop(): Promise<RecordingResult> {
    if (this.state === 'idle' || !this.mediaRecorder) {
      throw new Error('Recorder is not active')
    }

    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('MediaRecorder not initialized'))
        return
      }

      const handleStop = () => {
        this.mediaRecorder?.removeEventListener('stop', handleStop)
        
        const duration = (Date.now() - this.startTime - (this.pausedTime ? Date.now() - this.pausedTime : 0)) / 1000
        const blob = new Blob(this.chunks, { type: 'video/webm' })
        
        this.cleanup()
        this.setState('idle')
        
        resolve({ blob, duration: Math.max(0, duration) })
      }

      this.mediaRecorder.addEventListener('stop', handleStop)
      this.mediaRecorder.stop()
    })
  }

  cancel(): void {
    if (this.mediaRecorder && this.state !== 'idle') {
      this.mediaRecorder.stop()
    }
    this.cleanup()
    this.setState('idle')
  }

  private setState(state: RecorderState): void {
    this.state = state
    this.options.onStateChange?.(state)
  }

  private startTimeUpdate(): void {
    this.timeInterval = window.setInterval(() => {
      const elapsed = (Date.now() - this.startTime) / 1000
      this.options.onTimeUpdate?.(elapsed)
    }, 100)
  }

  private stopTimeUpdate(): void {
    if (this.timeInterval) {
      clearInterval(this.timeInterval)
      this.timeInterval = null
    }
  }

  private cleanup(): void {
    this.stopTimeUpdate()
    
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop())
      this.stream = null
    }
    
    if (this.audioStream) {
      this.audioStream.getTracks().forEach(track => track.stop())
      this.audioStream = null
    }
    
    this.mediaRecorder = null
    this.chunks = []
  }
}

export function formatRecordTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
