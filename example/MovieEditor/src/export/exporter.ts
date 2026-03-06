/**
 * FFmpeg Exporter - exports timeline to MP4 using FFmpeg.wasm
 * Robust implementation with overlay support, gap handling, and font loading.
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import type { Timeline, Clip } from '../types.ts';
import * as projectStore from '../storage/project-store.ts';
import { loadFontToFFmpeg, escapeTextForFFmpeg } from './font-loader.ts';
import { renderArrowToPNG } from './arrow-renderer.ts';
import { buildTimelineSegments, type TimelineSegment, overlapsSegment } from './timeline-builder.ts';

export interface ExportProgress {
    phase: 'loading' | 'processing' | 'complete' | 'error';
    progress: number; // 0-100
    message: string;
}

export class Exporter {
    private ffmpeg: FFmpeg;
    private projectId: string;
    private onProgress: (progress: ExportProgress) => void;
    private fontPath: string = '';
    private width: number;
    private height: number;
    private inputHasAudio: Map<number, boolean> = new Map(); // Track which inputs have audio

    constructor(
        projectId: string,
        onProgress: (progress: ExportProgress) => void,
        width: number = 1920,
        height: number = 1080
    ) {
        this.ffmpeg = new FFmpeg();
        this.projectId = projectId;
        this.onProgress = onProgress;
        this.width = width;
        this.height = height;
    }

    async export(timeline: Timeline, outputFileName: string = 'output.mp4'): Promise<Blob> {
        try {
            // Load FFmpeg
            this.onProgress({ phase: 'loading', progress: 0, message: 'FFmpegを読み込んでいます...' });
            await this.loadFFmpeg();

            // Process timeline
            this.onProgress({ phase: 'processing', progress: 10, message: '動画を処理しています...' });
            const blob = await this.processTimeline(timeline, outputFileName);

            this.onProgress({ phase: 'complete', progress: 100, message: 'エクスポート完了！' });
            return blob;

        } catch (error) {
            console.error('Export failed:', error);
            this.onProgress({
                phase: 'error',
                progress: 0,
                message: `エクスポートに失敗しました: ${error}`
            });
            throw error;
        }
    }

    private duration: number = 0;

    private async loadFFmpeg(): Promise<void> {
        const baseURL = '/ffmpeg';

        this.ffmpeg.on('log', ({ message }) => {
            console.log('[FFmpeg]', message);
        });

        this.ffmpeg.on('progress', ({ progress, time }) => {
            // progress is usually 0-1, but sometimes unreliable.
            // time is in microseconds.
            let percent = progress * 100;

            // Fallback to time-based calculation if progress is weird (< 0 or > 100)
            // or if we simply prefer time-based (often more reliable for encoding)
            if (this.duration > 0 && (percent < 0 || percent > 100)) {
                const timeSec = time / 1000000;
                percent = (timeSec / this.duration) * 100;
            }

            // Clamp
            percent = Math.max(0, Math.min(100, percent));

            this.onProgress({
                phase: 'processing',
                progress: 10 + percent * 0.8, // 10-90%
                message: `処理中... ${Math.round(percent)}%`,
            });
        });

        await this.ffmpeg.load({
            coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
            wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        });

        // Load Font
        this.onProgress({ phase: 'loading', progress: 5, message: 'フォントを読み込んでいます...' });
        this.fontPath = await loadFontToFFmpeg(this.ffmpeg);
    }

    /**
     * Detect if a video input file has an audio stream
     * @param inputIndex - The FFmpeg input index (0, 1, 2...)
     * @returns Promise<boolean> - true if audio stream exists
     */
    private async detectAudioStream(inputIndex: number, fileName: string): Promise<boolean> {
        // Capture FFmpeg log messages to detect audio streams
        const logMessages: string[] = [];
        const logHandler = ({ message }: { message: string }) => {
            logMessages.push(message);
        };

        this.ffmpeg.on('log', logHandler);

        try {
            // Run ffmpeg -i to get stream information (will "fail" but output stream info)
            await this.ffmpeg.exec(['-i', fileName, '-f', 'null', '-']);
        } catch (error) {
            // Expected to fail, we just want the log output
        }

        this.ffmpeg.off('log', logHandler);

        // Parse log messages to detect audio stream
        // Look for patterns like "Stream #0:1(eng): Audio:" or "Stream #X:Y: Audio:"
        const hasAudio = logMessages.some(msg =>
            msg.includes('Audio:') && msg.includes(`Stream #${inputIndex}:`)
        );

        console.log(`[Audio Detection] Input ${inputIndex} (${fileName}): ${hasAudio ? 'HAS' : 'NO'} audio`);
        return hasAudio;
    }

    private async processTimeline(timeline: Timeline, outputFileName: string): Promise<Blob> {
        // 1. Build Timeline Segments (handle gaps)
        const segments = buildTimelineSegments(timeline);
        if (segments.length === 0) {
            throw new Error('Timeline is empty');
        }

        // Calculate total duration for progress tracking
        this.duration = segments.reduce((acc, seg) => acc + seg.duration, 0);

        // 2. Prepare Video Inputs
        // Identify unique video clips to avoid duplicate uploads?
        // For simplicity, we'll map segment videoIndex to loaded files.
        const videoInputs = new Map<number, string>(); // videoIndex -> ffmpeg filename
        const uniqueVideoFiles = new Set<string>(); // sourceFileId

        for (const seg of segments) {
            if (seg.type === 'video' && seg.clip) {
                // We rely on the index assigned in buildTimelineSegments being unique per CLIP instance
                // But multiple clips might share the same source file.
                // Let's load source files based on sourceFileId.
            }
        }

        // Actually, we need to load ALL used video files.
        // Let's find all video clips in timeline (not just segments, but segments cover them)
        const videoClips = timeline.tracks
            .filter(t => t.type === 'video')
            .flatMap(t => t.clips)
            .filter(c => c.type === 'video');

        // We will refer to inputs by index. 
        // We need a stable list of input files.
        // Let's collect all unique sourceFileIds needed.
        const sourceFileIds = Array.from(new Set(videoClips.map(c => c.sourceFileId)));

        // Map sourceFileId to input index (0, 1, 2...)
        const sourceIdToInputIndex = new Map<string, number>();
        let inputCounter = 0;

        for (const id of sourceFileIds) {
            const blob = await projectStore.getMediaFileBlob(this.projectId, id);
            const fileName = `vid_${inputCounter}.webm`;
            await this.ffmpeg.writeFile(fileName, await fetchFile(blob));
            
            // Detect if this input has audio
            const hasAudio = await this.detectAudioStream(inputCounter, fileName);
            this.inputHasAudio.set(inputCounter, hasAudio);
            
            sourceIdToInputIndex.set(id, inputCounter);
            inputCounter++;
        }

        // 3. Prepare Arrow Inputs (PNGs)
        const arrowClips = timeline.tracks
            .filter(t => t.type === 'overlay')
            .flatMap(t => t.clips)
            .filter(c => c.type === 'arrow');

        const arrowIdToInputIndex = new Map<string, number>();

        for (const clip of arrowClips) {
            const blob = await renderArrowToPNG(clip, this.width, this.height);
            const fileName = `arrow_${clip.id}.png`;
            await this.ffmpeg.writeFile(fileName, await fetchFile(blob));
            arrowIdToInputIndex.set(clip.id, inputCounter); // Continue counter
            inputCounter++;
        }

        // 4. Build Filter Complex
        // Check if ANY input has audio
        const hasAnyAudio = Array.from(this.inputHasAudio.values()).some(v => v);
        
        const filterComplex = this.buildFilterComplex(
            segments,
            timeline,
            sourceIdToInputIndex,
            arrowIdToInputIndex,
            hasAnyAudio
        );

        // 5. Build Command
        const args: string[] = [];

        // Inputs: Video files
        for (let i = 0; i < sourceFileIds.length; i++) {
            args.push('-i', `vid_${i}.webm`);
        }
        // Inputs: Arrow PNGs
        for (const clip of arrowClips) {
            args.push('-i', `arrow_${clip.id}.png`);
        }

        args.push('-filter_complex', filterComplex);
        args.push('-map', '[outv]');
        
        // Only map audio if inputs have audio
        if (hasAnyAudio) {
            args.push('-map', '[outa]');
        }
        
        args.push(
            '-c:v', 'libx264',
            '-preset', 'ultrafast' // fast encoding for browser
        );
        
        // Only add audio codec if we have audio
        if (hasAnyAudio) {
            args.push('-c:a', 'aac');
        }
        
        args.push('-shortest', outputFileName);

        console.log('FFmpeg Args:', args);

        // Debug: List files in root
        try {
            const rootDir = await this.ffmpeg.listDir('/');
            console.log('FFmpeg FS Root:', rootDir);
        } catch (e) {
            console.warn('Failed to list dir:', e);
        }

        await this.ffmpeg.exec(args);

        // 6. Read Output
        const data = await this.ffmpeg.readFile(outputFileName) as Uint8Array;
        return new Blob([new Uint8Array(data)], { type: 'video/mp4' });
    }

    private buildFilterComplex(
        segments: TimelineSegment[],
        timeline: Timeline,
        sourceIdToInputIndex: Map<string, number>,
        arrowIdToInputIndex: Map<string, number>,
        hasAnyAudio: boolean
    ): string {
        const filters: string[] = [];
        const segmentOutputs: string[] = [];
        const audioSegmentOutputs: string[] = [];

        // Preview canvas size (to calculate scaling factor)
        // Adjust these if your canvas preview size is different
        const canvasWidth = 1200;
        const canvasHeight = 720;
        const scaleX = this.width / canvasWidth;
        const scaleY = this.height / canvasHeight;

        for (let i = 0; i < segments.length; i++) {
            const seg = segments[i];
            const outV = `v_seg_${i}`;
            const outA = `a_seg_${i}`;

            if (seg.type === 'gap') {
                // Video gap: black color
                filters.push(`color=c=black:s=${this.width}x${this.height}:d=${seg.duration}[${outV}]`);
                // Audio gap: silence (only if we need audio)
                if (hasAnyAudio) {
                    filters.push(`anullsrc=r=44100:cl=stereo:d=${seg.duration}[${outA}]`);
                }
            } else if (seg.type === 'video' && seg.clip) {
                const inputIdx = sourceIdToInputIndex.get(seg.clip.sourceFileId);

                // 1. Trim & Scale
                // We MUST scale the video to match output properties before concatenation
                // Also ensuring frame rate is consistent ideally, but relying on defaults for now
                const trimV = `v_trim_${i}`;
                const scaleV = `v_scale_${i}`;

                filters.push(
                    `[${inputIdx}:v]trim=start=${seg.clip.sourceOffset}:duration=${seg.duration},setpts=PTS-STARTPTS[${trimV}]`
                );

                // Scale to fit output size maintaining aspect ratio, and pad with black bars
                // force_original_aspect_ratio=decrease ensures it fits INSIDE the box
                // pad then fills the rest to reach target WxH
                filters.push(
                    `[${trimV}]scale=${this.width}:${this.height}:force_original_aspect_ratio=decrease,pad=${this.width}:${this.height}:(ow-iw)/2:(oh-ih)/2[${scaleV}]`
                );

                // Audio Trim (only if this input has audio)
                if (hasAnyAudio) {
                    const inputHasAudio = this.inputHasAudio.get(inputIdx);
                    if (inputHasAudio) {
                        filters.push(
                            `[${inputIdx}:a]atrim=start=${seg.clip.sourceOffset}:duration=${seg.duration},asetpts=PTS-STARTPTS[${outA}]`
                        );
                    } else {
                        // No audio in this input, generate silence
                        filters.push(`anullsrc=r=44100:cl=stereo:d=${seg.duration}[${outA}]`);
                    }
                }

                // 2. Apply Overlays
                // overlays are applied on top of [scaleV]
                let currentStream = scaleV;

                // Find active overlays for this segment
                const overlays = timeline.tracks
                    .filter(t => t.type === 'overlay')
                    .flatMap(t => t.clips)
                    .filter(c => overlapsSegment(c, seg));

                // Sort overlays by track order / z-index if needed (not strictly tracked in simple model yet)

                for (let j = 0; j < overlays.length; j++) {
                    const ov = overlays[j];
                    const nextStream = `v_seg_${i}_ov_${j}`;

                    // Calculate start/end time relative to segment start
                    // Filter 'enable' requires global time or relative? 
                    // FFmpeg 'enable' uses timestamps starting from 0 for the stream it's applied to.
                    // Our stream [scaleV] is 0-based for the duration of the segment.
                    // We need to map overlay's absolute time to segment's relative time.
                    const relStart = Math.max(0, ov.startTime - seg.startTime);
                    const relEnd = Math.min(seg.duration, (ov.startTime + ov.duration) - seg.startTime);

                    const enableExpr = `enable='between(t,${relStart},${relEnd})'`;

                    if (ov.type === 'text') {
                        const p = ov.properties;
                        // Write text to file to avoid escaping/encoding issues
                        const textContent = p.text || '';
                        const textFileName = `text_${i}_${j}.txt`;
                        this.ffmpeg.writeFile(textFileName, textContent);

                        const fontSize = Math.round((p.fontSize || 24) * scaleY); // Scale font size
                        const x = Math.round((p.posX || 0) * scaleX);
                        const y = Math.round((p.posY || 0) * scaleY);

                        const fontColor = (p.color || '#ffffff').replace('#', '0x');

                        // Fontfile path needs to be safe.
                        const fontFileOpt = this.fontPath ? `:fontfile=${this.fontPath}` : '';

                        filters.push(`[${currentStream}]drawtext=textfile=${textFileName}${fontFileOpt}:fontsize=${fontSize}:fontcolor=${fontColor}:x=${x}:y=${y}:${enableExpr}[${nextStream}]`);
                        currentStream = nextStream;

                    } else if (ov.type === 'rect') {
                        const p = ov.properties;
                        const x = Math.round((p.x || 0) * scaleX);
                        const y = Math.round((p.y || 0) * scaleY);
                        const w = Math.round((p.width || 100) * scaleX);
                        const h = Math.round((p.height || 100) * scaleY);
                        const strokeColor = p.strokeColor || 'red';
                        const strokeWidth = Math.round((p.strokeWidth || 2) * scaleX);
                        const fillColor = p.fillColor ? `:c=${p.fillColor}` : '';

                        filters.push(
                            `[${currentStream}]drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${strokeColor}:t=${strokeWidth}:${enableExpr}[${nextStream}]`
                        );
                        currentStream = nextStream;

                    } else if (ov.type === 'arrow') {
                        // Image Overlay
                        const arrowIdx = arrowIdToInputIndex.get(ov.id);
                        if (arrowIdx !== undefined) {
                            // Overlay filter
                            // We need to offset the overlay based on relative time? No, overlay image is static.
                            // We just show it during the enable interval.
                            // The PNG is full-size (1920x1080), so x=0:y=0
                            filters.push(
                                `[${currentStream}][${arrowIdx}:v]overlay=0:0:${enableExpr}[${nextStream}]`
                            );
                            currentStream = nextStream;
                        }
                    }
                }

                // Final alias for this segment's video
                filters.push(`[${currentStream}]null[${outV}]`);
            }

            segmentOutputs.push(`[${outV}]`);
            if (hasAnyAudio) {
                audioSegmentOutputs.push(`[${outA}]`);
            }
        }

        // Concat
        const count = segments.length;
        if (hasAnyAudio) {
            filters.push(
                `${segmentOutputs.join('')}${audioSegmentOutputs.join('')}concat=n=${count}:v=1:a=1[outv][outa]`
            );
        } else {
            filters.push(
                `${segmentOutputs.join('')}concat=n=${count}:v=1:a=0[outv]`
            );
        }

        return filters.join(';');
    }
}
