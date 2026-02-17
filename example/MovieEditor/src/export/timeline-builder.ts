/**
 * Timeline Builder - Builds timeline segments with gap detection
 */

import type { Timeline, Clip } from '../types.ts';

export interface TimelineSegment {
    type: 'video' | 'gap';
    startTime: number;
    duration: number;
    clip?: Clip;
    videoIndex?: number; // Index in the input array for FFmpeg
}

/**
 * Builds an ordered list of timeline segments with gaps filled
 * @param timeline - The timeline to process
 * @returns Ordered segments (video clips and gaps)
 */
export function buildTimelineSegments(timeline: Timeline): TimelineSegment[] {
    // Get all video clips from video tracks
    const videoClips: Clip[] = [];

    for (const track of timeline.tracks) {
        if (track.type === 'video') {
            videoClips.push(...track.clips.filter(c => c.type === 'video'));
        }
    }

    // Sort by start time
    videoClips.sort((a, b) => a.startTime - b.startTime);

    if (videoClips.length === 0) {
        return [];
    }

    const segments: TimelineSegment[] = [];
    let currentTime = 0;

    for (let i = 0; i < videoClips.length; i++) {
        const clip = videoClips[i];

        // Insert gap if needed
        if (clip.startTime > currentTime) {
            segments.push({
                type: 'gap',
                startTime: currentTime,
                duration: clip.startTime - currentTime
            });
        }

        // Add video segment
        segments.push({
            type: 'video',
            startTime: clip.startTime,
            duration: clip.duration,
            clip: clip,
            videoIndex: i
        });

        currentTime = clip.startTime + clip.duration;
    }

    return segments;
}

/**
 * Checks if an overlay clip overlaps with a segment
 */
export function overlapsSegment(
    overlayClip: Clip,
    segment: TimelineSegment
): boolean {
    const overlayStart = overlayClip.startTime;
    const overlayEnd = overlayClip.startTime + overlayClip.duration;
    const segmentStart = segment.startTime;
    const segmentEnd = segment.startTime + segment.duration;

    return overlayStart < segmentEnd && overlayEnd > segmentStart;
}
