/**
 * Screen Recorder - handles screen capture and audio recording
 */

export type RecorderState = 'idle' | 'recording' | 'paused';

export interface RecorderOptions {
    includeAudio: boolean;
    includeMicrophone: boolean;
}

export class Recorder {
    private mediaRecorder: MediaRecorder | null = null;
    private chunks: Blob[] = [];
    private stream: MediaStream | null = null;
    private state: RecorderState = 'idle';
    private startTime: number = 0;
    private pausedDuration: number = 0;
    private lastPauseTime: number = 0;

    async startRecording(options: RecorderOptions = { includeAudio: true, includeMicrophone: true }): Promise<void> {
        try {
            // Get display media (screen capture)
            // Note: Chrome has issues with audio:true, so we disable it and use microphone only
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                    frameRate: { ideal: 30 },
                },
                audio: false,  // Disabled for Chrome compatibility
            });

            let audioTracks: MediaStreamTrack[] = [];

            // Get microphone if requested
            if (options.includeMicrophone) {
                try {
                    const micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            echoCancellation: true,
                            noiseSuppression: true,
                            sampleRate: 44100,
                        },
                    });
                    audioTracks = micStream.getAudioTracks();
                } catch (error) {
                    console.warn('Failed to get microphone:', error);
                    // Continue without microphone
                }
            }

            // Combine streams
            const videoTracks = displayStream.getVideoTracks();
            const displayAudioTracks = displayStream.getAudioTracks();

            this.stream = new MediaStream([
                ...videoTracks,
                ...displayAudioTracks,
                ...audioTracks,
            ]);

            // Create MediaRecorder
            const mimeType = this.getSupportedMimeType();
            this.mediaRecorder = new MediaRecorder(this.stream, {
                mimeType,
                videoBitsPerSecond: 5000000, // 5 Mbps
                audioBitsPerSecond: 128000,  // 128 kbps
            });

            this.chunks = [];
            this.startTime = Date.now();
            this.pausedDuration = 0;

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.chunks.push(event.data);
                }
            };

            this.mediaRecorder.start(1000); // Collect data every second
            this.state = 'recording';

            // Handle stream end (user stops sharing)
            this.stream.getVideoTracks()[0].onended = () => {
                this.stopRecording();
            };

        } catch (error: any) {
            console.error('Failed to start recording:', error);

            // Provide user-friendly error messages
            if (error.name === 'NotAllowedError') {
                throw new Error('画面共有の許可が拒否されました。ブラウザの設定で画面共有を許可してください。');
            } else if (error.name === 'NotFoundError') {
                throw new Error('画面共有デバイスが見つかりませんでした。');
            } else if (error.name === 'AbortError') {
                throw new Error('画面共有の選択がキャンセルされました。もう一度お試しください。');
            } else if (error.name === 'NotReadableError') {
                throw new Error('画面共有デバイスにアクセスできませんでした。他のアプリケーションで使用中の可能性があります。');
            } else if (error.name === 'OverconstrainedError') {
                throw new Error('指定された画面共有の設定がサポートされていません。');
            } else if (error.name === 'SecurityError') {
                throw new Error('セキュリティ上の理由で画面共有ができません。HTTPSで接続してください。');
            } else {
                throw new Error(`録画の開始に失敗しました: ${error.message || error.name || '不明なエラー'}`);
            }
        }
    }

    pauseRecording(): void {
        if (this.mediaRecorder && this.state === 'recording') {
            this.mediaRecorder.pause();
            this.state = 'paused';
            this.lastPauseTime = Date.now();
        }
    }

    resumeRecording(): void {
        if (this.mediaRecorder && this.state === 'paused') {
            this.mediaRecorder.resume();
            this.state = 'recording';
            this.pausedDuration += Date.now() - this.lastPauseTime;
        }
    }

    async stopRecording(): Promise<{ blob: Blob; duration: number }> {
        return new Promise((resolve, reject) => {
            if (!this.mediaRecorder) {
                reject(new Error('No active recording'));
                return;
            }

            this.mediaRecorder.onstop = () => {
                const mimeType = this.mediaRecorder!.mimeType;
                const blob = new Blob(this.chunks, { type: mimeType });

                // Calculate actual recording duration
                const duration = this.getElapsedTime() / 1000; // Convert to seconds
                console.log('Recording stopped, cleaning up streams...');
                console.log('Actual recording duration:', duration, 'seconds');

                // Clean up streams
                if (this.stream) {
                    this.stream.getTracks().forEach((track) => {
                        console.log('Stopping track:', track.kind, track.label);
                        track.stop();
                    });
                    this.stream = null;
                }

                this.mediaRecorder = null;
                this.chunks = [];
                this.state = 'idle';

                resolve({ blob, duration });
            };

            this.mediaRecorder.stop();
        });
    }

    getState(): RecorderState {
        return this.state;
    }

    getElapsedTime(): number {
        if (this.state === 'idle') return 0;

        const now = Date.now();
        const elapsed = now - this.startTime - this.pausedDuration;

        if (this.state === 'paused') {
            return elapsed - (now - this.lastPauseTime);
        }

        return elapsed;
    }

    private getSupportedMimeType(): string {
        const types = [
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm;codecs=h264,opus',
            'video/webm',
        ];

        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) {
                return type;
            }
        }

        return 'video/webm';
    }
}
