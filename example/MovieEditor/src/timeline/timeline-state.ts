/**
 * Timeline State Manager
 * Manages timeline data and notifies listeners of changes
 */

import type {
    Timeline,
    Track,
    Clip,
    CutRegion,
    TimelineEventType,
    TrackType,
    ClipType,
    ClipProperties,
} from '../types.ts';
import { generateId } from '../utils.ts';

export class TimelineState extends EventTarget {
    private timeline: Timeline;
    private currentTime: number = 0;
    private isPlaying: boolean = false;
    private zoom: number = 1; // pixels per second
    private selectedClipId: string | null = null;

    constructor(timeline: Timeline) {
        super();
        this.timeline = timeline;
    }

    // ============================================================
    // Getters
    // ============================================================

    getTimeline(): Timeline {
        return this.timeline;
    }

    getCurrentTime(): number {
        return this.currentTime;
    }

    getIsPlaying(): boolean {
        return this.isPlaying;
    }

    getZoom(): number {
        return this.zoom;
    }

    getSelectedClipId(): string | null {
        return this.selectedClipId;
    }

    getTracks(): Track[] {
        return this.timeline.tracks;
    }

    getTrack(trackId: string): Track | undefined {
        return this.timeline.tracks.find((t) => t.id === trackId);
    }

    getClip(clipId: string): Clip | undefined {
        for (const track of this.timeline.tracks) {
            const clip = track.clips.find((c) => c.id === clipId);
            if (clip) return clip;
        }
        return undefined;
    }

    getClipsAtTime(time: number): Clip[] {
        const clips: Clip[] = [];
        for (const track of this.timeline.tracks) {
            for (const clip of track.clips) {
                if (time >= clip.startTime && time < clip.startTime + clip.duration) {
                    clips.push(clip);
                }
            }
        }
        return clips;
    }

    // ============================================================
    // Setters
    // ============================================================

    setCurrentTime(time: number): void {
        this.currentTime = Math.max(0, Math.min(time, this.timeline.totalDuration));
        this.emit('currentTimeChanged', { time: this.currentTime });
    }

    setPlaying(playing: boolean): void {
        this.isPlaying = playing;
        this.emit('playStateChanged', { playing });
    }

    setZoom(zoom: number): void {
        this.zoom = Math.max(0.1, Math.min(500, zoom)); // Increased max zoom for short clips
        this.emit('zoomChanged', { zoom: this.zoom });
    }

    selectClip(clipId: string | null): void {
        if (this.selectedClipId === clipId) return;
        this.selectedClipId = clipId;
        this.emit('selectionChanged', { clipId });
    }

    // ============================================================
    // Track Operations
    // ============================================================

    addTrack(type: TrackType, name?: string): Track {
        const track: Track = {
            id: generateId(),
            type,
            name: name || `${type} Track ${this.timeline.tracks.length + 1}`,
            clips: [],
            muted: false,
            visible: true,
        };

        this.timeline.tracks.push(track);
        this.emit('trackAdded', { track });
        return track;
    }

    removeTrack(trackId: string): void {
        const index = this.timeline.tracks.findIndex((t) => t.id === trackId);
        if (index !== -1) {
            const track = this.timeline.tracks[index];
            this.timeline.tracks.splice(index, 1);
            this.emit('trackRemoved', { track });
        }
    }

    toggleTrackVisibility(trackId: string): void {
        const track = this.getTrack(trackId);
        if (track) {
            track.visible = !track.visible;
            this.emit('trackUpdated', { track });
        }
    }

    // ============================================================
    // Clip Operations
    // ============================================================

    addClip(
        trackId: string,
        type: ClipType,
        startTime: number,
        duration: number,
        sourceFileId: string,
        properties: ClipProperties = {},
    ): Clip {
        const track = this.getTrack(trackId);
        if (!track) throw new Error('Track not found');

        const clip: Clip = {
            id: generateId(),
            trackId,
            type,
            startTime,
            duration,
            sourceOffset: 0,
            sourceFileId,
            cutRegions: [],
            properties,
        };

        track.clips.push(clip);

        // Update total duration if needed
        const clipEnd = startTime + duration;
        if (clipEnd > this.timeline.totalDuration) {
            this.timeline.totalDuration = clipEnd;
            this.emit('durationChanged', { duration: this.timeline.totalDuration });
        }

        this.emit('clipAdded', { clip });
        return clip;
    }

    splitClip(clipId: string, time: number): void {
        const clip = this.getClip(clipId);
        if (!clip) return;

        // Calculate relative time within the clip
        const relativeTime = time - clip.startTime;

        // Validation: Cannot split if time is outside clip or too close to edges
        if (relativeTime <= 0.1 || relativeTime >= clip.duration - 0.1) {
            return;
        }

        const originalDuration = clip.duration;
        const firstPartDuration = relativeTime;
        const secondPartDuration = originalDuration - relativeTime;

        // Update first clip (original)
        this.updateClip(clip.id, {
            duration: firstPartDuration
        });

        // Create second clip (new)
        this.addClip(
            clip.trackId,
            clip.type,
            clip.startTime + firstPartDuration, // Starts right after first part
            secondPartDuration,
            clip.sourceFileId,
            { ...clip.properties } // Copy properties
        );

        // Adjust source offset for the second clip
        // We need to find the newly created clip (it's the last one added to the track)
        const track = this.getTrack(clip.trackId);
        if (track) {
            const newClip = track.clips[track.clips.length - 1];
            // The new clip starts 'relativeTime' seconds later in the source
            newClip.sourceOffset = clip.sourceOffset + firstPartDuration;

            // Also copy cut regions if we implement split logic for them later
            // For now, complex split with cut regions is skipped or simplified
        }
    }

    removeClip(clipId: string): void {
        for (const track of this.timeline.tracks) {
            const index = track.clips.findIndex((c) => c.id === clipId);
            if (index !== -1) {
                const clip = track.clips[index];
                track.clips.splice(index, 1);
                this.emit('clipRemoved', { clip });
                return;
            }
        }
    }

    updateClip(clipId: string, updates: Partial<Clip>): void {
        const clip = this.getClip(clipId);
        if (!clip) return;

        Object.assign(clip, updates);

        // Update total duration if needed
        if (updates.startTime !== undefined || updates.duration !== undefined) {
            const clipEnd = clip.startTime + clip.duration;
            if (clipEnd > this.timeline.totalDuration) {
                this.timeline.totalDuration = clipEnd;
                this.emit('durationChanged', { duration: this.timeline.totalDuration });
            }
        }

        this.emit('clipUpdated', { clip });
    }

    moveClipToTrack(clipId: string, targetTrackId: string, newStartTime: number): void {
        console.log('[TimelineState] moveClipToTrack', clipId, targetTrackId);
        const clip = this.getClip(clipId);
        if (!clip) {
            console.log('[TimelineState] Clip not found');
            return;
        }

        if (clip.trackId === targetTrackId) {
            // Same track, just update time
            this.updateClip(clipId, { startTime: newStartTime });
            return;
        }

        // Different track: Remove from old, Add to new
        const oldTrack = this.getTrack(clip.trackId);
        const newTrack = this.getTrack(targetTrackId);

        if (!oldTrack || !newTrack) {
            console.log('[TimelineState] Track not found', oldTrack ? 'new missing' : 'old missing');
            return;
        }

        // Remove from old track array
        const index = oldTrack.clips.indexOf(clip);
        if (index !== -1) {
            oldTrack.clips.splice(index, 1);
        }

        // Update clip data
        clip.trackId = targetTrackId;
        clip.startTime = newStartTime;

        // Add to new track array
        newTrack.clips.push(clip);

        // Update total duration if needed
        const clipEnd = newStartTime + clip.duration;
        if (clipEnd > this.timeline.totalDuration) {
            this.timeline.totalDuration = clipEnd;
            this.emit('durationChanged', { duration: this.timeline.totalDuration });
        }

        this.emit('clipUpdated', { clip });
        // Emit specific event if needed, or rely on generic render update
        this.emit('trackUpdated', { track: oldTrack });
        this.emit('trackUpdated', { track: newTrack });
        console.log('[TimelineState] Move complete. Events emitted.');
    }

    // ============================================================
    // Cut Region Operations
    // ============================================================

    addCutRegion(clipId: string, start: number, end: number): CutRegion {
        const clip = this.getClip(clipId);
        if (!clip) throw new Error('Clip not found');

        const cutRegion: CutRegion = {
            id: generateId(),
            start: Math.max(0, start),
            end: Math.min(clip.duration, end),
        };

        clip.cutRegions.push(cutRegion);

        // Sort cut regions by start time
        clip.cutRegions.sort((a, b) => a.start - b.start);

        this.emit('cutRegionAdded', { clipId, cutRegion });
        return cutRegion;
    }

    removeCutRegion(clipId: string, cutRegionId: string): void {
        const clip = this.getClip(clipId);
        if (!clip) return;

        const index = clip.cutRegions.findIndex((r) => r.id === cutRegionId);
        if (index !== -1) {
            const cutRegion = clip.cutRegions[index];
            clip.cutRegions.splice(index, 1);
            this.emit('cutRegionRemoved', { clipId, cutRegion });
        }
    }

    // ============================================================
    // Utility Methods
    // ============================================================

    /**
     * Get the effective duration of a clip (excluding cut regions)
     */
    getEffectiveClipDuration(clipId: string): number {
        const clip = this.getClip(clipId);
        if (!clip) return 0;

        let totalCutDuration = 0;
        for (const region of clip.cutRegions) {
            totalCutDuration += region.end - region.start;
        }

        return clip.duration - totalCutDuration;
    }

    /**
     * Check if a time is within a cut region
     */
    isTimeCut(clipId: string, time: number): boolean {
        const clip = this.getClip(clipId);
        if (!clip) return false;

        for (const region of clip.cutRegions) {
            if (time >= region.start && time < region.end) {
                return true;
            }
        }

        return false;
    }

    // ============================================================
    // Event Handling
    // ============================================================

    private emit(type: TimelineEventType, data?: unknown): void {
        const event = new CustomEvent(type, { detail: data });
        this.dispatchEvent(event);
    }

    on(type: TimelineEventType, listener: (event: CustomEvent) => void): void {
        this.addEventListener(type, listener as EventListener);
    }

    off(type: TimelineEventType, listener: (event: CustomEvent) => void): void {
        this.removeEventListener(type, listener as EventListener);
    }
}
