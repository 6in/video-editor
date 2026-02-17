/**
 * Timeline UI - visual timeline editor
 */

import { createElement, formatTime } from '../utils.ts';
import { TimelineState } from './timeline-state.ts';
import type { Track, Clip } from '../types.ts';

export class TimelineUI {
    private container: HTMLElement;
    private timelineState: TimelineState;
    private rulerCanvas: HTMLCanvasElement;
    private tracksContainer: HTMLElement;
    private playheadElement: HTMLElement;
    private snapLineElement: HTMLElement;
    private isDraggingPlayhead: boolean = false;
    private draggedClip: {
        id: string;
        startX: number;
        originalStartTime: number;
        originalDuration: number;
        originalSourceOffset: number;
        mode: 'move' | 'trim-start' | 'trim-end';
        element: HTMLElement;
    } | null = null;
    private isShiftPressed: boolean = false;
    private scrollLeft: number = 0;

    private renderRequested: boolean = false;

    constructor(container: HTMLElement, timelineState: TimelineState) {
        this.container = container;
        this.timelineState = timelineState;

        this.rulerCanvas = createElement('canvas', 'timeline-ruler', container) as HTMLCanvasElement;
        this.tracksContainer = createElement('div', 'timeline-tracks', container);
        this.snapLineElement = createElement('div', 'timeline-snap-line', container);
        this.snapLineElement.style.display = 'none'; // Hidden by default
        this.playheadElement = createElement('div', 'timeline-playhead', container);

        // Deselect when clicking empty space
        this.tracksContainer.addEventListener('click', (e) => {
            console.log('[TimelineUI] Container click. Target:', e.target, 'Dragged:', this.draggedClip);
            // Only deselect if not dragging (handled in mouseup)
            if (!this.draggedClip && e.target === this.tracksContainer) {
                console.log('[TimelineUI] Deselecting clip due to background click');
                this.timelineState.selectClip(null);
            }
        });

        // Add global key listeners for state tracking
        window.addEventListener('keydown', (e) => {
            // Track Switching with Arrow Keys
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                const selectedClipId = this.timelineState.getSelectedClipId();
                console.log('[TimelineUI] Keydown Arrow. Selected:', selectedClipId);
                if (selectedClipId) {
                    e.preventDefault();
                    // Move clip up/down tracks
                    this.moveSelectedClip(selectedClipId, e.key === 'ArrowUp' ? 'up' : 'down');
                }
            }

            if (e.key === 'Shift') {
                this.isShiftPressed = true;
                if (this.draggedClip) {
                    this.draggedClip.element.classList.add('shift-dragging');
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.key === 'Shift') {
                this.isShiftPressed = false;
                if (this.draggedClip) {
                    this.draggedClip.element.classList.remove('shift-dragging');
                }
            }
        });

        this.setupEventListeners();
        this.requestRender();
    }

    // Debounced render
    private requestRender(): void {
        if (this.renderRequested) return;
        this.renderRequested = true;
        requestAnimationFrame(() => {
            this.render();
            this.renderRequested = false;
        });
    }

    private moveSelectedClip(clipId: string, direction: 'up' | 'down'): void {
        console.log('[TimelineUI] moveSelectedClip', clipId, direction);
        const clip = this.timelineState.getClip(clipId);
        if (!clip) return;

        const tracks = this.timelineState.getTracks();
        const currentTrackIndex = tracks.findIndex(t => t.id === clip.trackId);
        console.log('[TimelineUI] currentTrackIndex', currentTrackIndex, 'tracks', tracks.length);
        if (currentTrackIndex === -1) return;

        // "Up" key means visually up (lower index in rendered list, usually)
        // Check renderTracks: loops tracks.forEach. So tracks[0] is top.
        // ArrowUp -> Index - 1
        // ArrowDown -> Index + 1

        const targetIndex = direction === 'up' ? currentTrackIndex - 1 : currentTrackIndex + 1;
        console.log('[TimelineUI] targetIndex', targetIndex);

        if (targetIndex >= 0 && targetIndex < tracks.length) {
            const targetTrack = tracks[targetIndex];

            // Compatibility Check
            let isValid = false;
            if (targetTrack.type === clip.type) {
                isValid = true;
            } else if (targetTrack.type === 'overlay' &&
                ['text', 'image', 'rect', 'arrow'].includes(clip.type)) {
                isValid = true;
            }

            if (isValid) {
                console.log('[TimelineUI] Moving clip to track', targetTrack.id);
                this.timelineState.moveClipToTrack(clip.id, targetTrack.id, clip.startTime);
            } else {
                console.log('[TimelineUI] Invalid target track type', targetTrack.type, clip.type);
            }
        }
    }

    private setupEventListeners(): void {
        // Timeline state changes
        this.timelineState.on('trackAdded', () => this.requestRender());
        this.timelineState.on('trackRemoved', () => this.requestRender());
        this.timelineState.on('clipAdded', () => this.requestRender());
        this.timelineState.on('clipRemoved', () => this.requestRender());
        this.timelineState.on('clipUpdated', () => this.requestRender());
        this.timelineState.on('selectionChanged', () => this.requestRender());
        this.timelineState.on('trackUpdated', () => this.requestRender());
        this.timelineState.on('currentTimeChanged', () => this.updatePlayhead());
        this.timelineState.on('zoomChanged', () => this.requestRender());

        // Playhead dragging
        this.playheadElement.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.isDraggingPlayhead = true;
        });

        document.addEventListener('mousemove', (e) => {
            if (this.isDraggingPlayhead) {
                this.handlePlayheadDrag(e);
            } else if (this.draggedClip) {
                this.handleClipDrag(e);
            } else {
                this.handleHover(e);
            }
        });

        document.addEventListener('mouseup', () => {
            this.isDraggingPlayhead = false;
            if (this.draggedClip) {
                this.draggedClip.element.classList.remove('shift-dragging');
                this.draggedClip = null;
                this.hideSnapLine();
            }
        });

        // Ruler click to seek
        this.rulerCanvas.addEventListener('click', (e) => {
            const rect = this.rulerCanvas.getBoundingClientRect();
            // X relative to viewport
            const x = e.clientX - rect.left;
            // X relative to timeline start (0 = 180px from left)
            // Time 0 is at x=180
            // ScrollLeft shifts timeline left
            // So visual X = (Time * Zoom) + 180 - ScrollLeft
            // Solve for Time:
            // Time * Zoom = X - 180 + ScrollLeft
            // Time = (X - 180 + ScrollLeft) / Zoom
            const time = Math.max(0, (x - 180 + this.scrollLeft) / this.timelineState.getZoom());
            this.timelineState.setCurrentTime(time);
        });

        // Scroll handling
        this.tracksContainer.addEventListener('scroll', () => {
            this.scrollLeft = this.tracksContainer.scrollLeft;
            this.renderRuler(); // Re-render visible part
            this.updatePlayhead();
        });

        // Advanced Navigation (Zoom & Scroll)
        this.container.addEventListener('wheel', (e) => {
            e.preventDefault();

            // Zoom: Alt + Wheel
            if (e.altKey) {
                const rect = this.tracksContainer.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;

                // Calculate time at mouse position BEFORE zoom
                // X (relative to tracks content start 0) = mouseX - 180 + scrollLeft
                const currentZoom = this.timelineState.getZoom();
                const scrollLeft = this.tracksContainer.scrollLeft;
                const timeAtMouse = (mouseX - 180 + scrollLeft) / currentZoom;

                // Apply Zoom
                // Invert deltaY for natural feel (Up = Zoom In)
                const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
                const newZoom = currentZoom * zoomFactor;

                this.timelineState.setZoom(newZoom);

                // Adjust scroll to keep timeAtMouse stationary
                // New Position (X) = (Time * NewZoom)
                // We want MouseX to point to same Time
                // MouseX - 180 + NewScrollLeft = Time * NewZoom
                // NewScrollLeft = (Time * NewZoom) - MouseX + 180
                this.tracksContainer.scrollLeft = (timeAtMouse * newZoom) - mouseX + 180;

            }
            // Vertical Scroll: Ctrl + Wheel (or Meta + Wheel)
            else if (e.ctrlKey || e.metaKey) {
                this.tracksContainer.scrollTop += e.deltaY;
            }
            // Horizontal Scroll: Shift + Wheel OR Standard Wheel (NLE Style)
            else {
                // If Shift key is pressed, browser usually sends deltaX, but we can force deltaY to X
                // For NLE style, vertical wheel often maps to horizontal timeline scroll
                const delta = e.shiftKey ? e.deltaY : e.deltaY;
                this.tracksContainer.scrollLeft += delta;
            }
        }, { passive: false });

        // Initial Fit to Screen (Wait for layout)
        setTimeout(() => {
            this.fitToScreen();
        }, 100);

        // Re-fit on resize if desired, or just advanced navigation
        window.addEventListener('resize', () => {
            // Optional: this.fitToScreen(); 
        });
    }

    public fitToScreen(): void {
        const duration = this.timelineState.getTimeline().totalDuration;
        if (duration <= 0) return;

        const containerWidth = this.tracksContainer.clientWidth;
        // Leave a small padding, and account for 180px header
        // Available width = ContainerWidth - 180 - Padding
        const availableWidth = containerWidth - 180 - 50;
        const newZoom = availableWidth / duration;

        if (newZoom > 0) {
            this.timelineState.setZoom(newZoom);
        }
    }

    render(): void {
        this.renderRuler();
        this.renderTracks();
        this.updatePlayhead();
    }

    private renderRuler(): void {
        const zoom = this.timelineState.getZoom();
        const duration = this.timelineState.getTimeline().totalDuration;

        // Canvas size matches container width (viewport)
        const canvasWidth = this.container.clientWidth;
        this.rulerCanvas.width = canvasWidth;
        this.rulerCanvas.height = 30;

        const ctx = this.rulerCanvas.getContext('2d')!;
        ctx.fillStyle = '#2a2a2a';
        ctx.fillRect(0, 0, canvasWidth, 30);

        // Draw time markers
        ctx.fillStyle = '#e8e8e8';
        ctx.font = '11px Inter';
        ctx.textAlign = 'center';

        // Calculate visible time range
        // StartX = 0 (left edge of canvas)
        // TimeStart = (0 - 180 + ScrollLeft) / Zoom
        const startTime = Math.max(0, (this.scrollLeft - 180) / zoom);
        // EndX = Width
        const endTime = (this.scrollLeft - 180 + canvasWidth) / zoom;

        const interval = zoom < 10 ? 10 : zoom < 50 ? 5 : 1;

        // Draw slightly outside logic if needed, but simple iteration works
        // Align start to interval
        const startInterval = Math.floor(startTime / interval) * interval;

        ctx.beginPath(); // Batch paths

        for (let time = startInterval; time <= endTime + interval; time += interval) {
            if (time < 0) continue; // Don't draw negative time

            // X = (Time * Zoom) + 180 - ScrollLeft
            const x = (time * zoom) + 180 - this.scrollLeft;

            ctx.moveTo(x, 20);
            ctx.lineTo(x, 30);

            // Text every 2 intervals or so
            if (time % (interval * 2) === 0) {
                ctx.fillText(formatTime(time), x, 15);
            }
        }

        ctx.strokeStyle = '#666';
        ctx.stroke();
    }

    private renderTracks(): void {
        this.tracksContainer.innerHTML = '';

        const tracks = this.timelineState.getTracks();

        if (tracks.length === 0) {
            const empty = createElement('div', 'text-secondary', this.tracksContainer);
            empty.textContent = '動画をインポートまたは録画してください';
            empty.style.padding = '40px';
            empty.style.textAlign = 'center';
            return;
        }

        tracks.forEach((track) => this.renderTrack(track));
    }

    private renderTrack(track: Track): void {
        const trackEl = createElement('div', 'timeline-track', this.tracksContainer);
        trackEl.dataset.trackId = track.id;

        // Track header
        const header = createElement('div', 'timeline-track-header', trackEl);
        const name = createElement('div', '', header);
        name.textContent = track.name;
        name.style.fontWeight = '500';
        name.style.fontSize = '13px';

        const controls = createElement('div', 'flex items-center gap-2', header);

        // Visibility toggle
        const visibleBtn = createElement('button', 'text-gray-400 hover:text-white', controls);
        visibleBtn.textContent = track.visible ? '👁️' : '🚫';
        visibleBtn.title = track.visible ? 'トラックを非表示' : 'トラックを表示';
        visibleBtn.onclick = (e) => {
            e.stopPropagation();
            this.timelineState.toggleTrackVisibility(track.id);
        };

        const type = createElement('div', 'text-secondary text-sm', controls);
        type.textContent = track.type;

        // Track content
        const content = createElement('div', 'timeline-track-content', trackEl);
        const zoom = this.timelineState.getZoom();
        const duration = this.timelineState.getTimeline().totalDuration;
        content.style.width = `${Math.max(this.container.clientWidth - 180, duration * zoom)}px`;

        // Render clips
        track.clips.forEach((clip) => this.renderClip(content, clip));
    }

    private renderClip(parent: HTMLElement, clip: Clip): void {
        const zoom = this.timelineState.getZoom();
        const isSelected = this.timelineState.getSelectedClipId() === clip.id;
        const track = this.timelineState.getTrack(clip.trackId);
        const isVisible = track?.visible ?? true;

        const clipEl = createElement('div', `timeline-clip timeline-clip--${clip.type} ${isSelected ? 'selected' : ''}`, parent);
        clipEl.style.left = `${clip.startTime * zoom}px`;
        clipEl.style.width = `${clip.duration * zoom}px`;

        // Persist drag state
        if (this.draggedClip && this.draggedClip.id === clip.id) {
            this.draggedClip.element = clipEl; // Update reference to new DOM node
            if (this.isShiftPressed) {
                clipEl.classList.add('shift-dragging');
            }
        }

        if (!isVisible) {
            clipEl.style.opacity = '0.5';
        }
        clipEl.textContent = clip.type === 'text' ? clip.properties.text || 'Text' :
            clip.type === 'arrow' ? 'Arrow' :
                clip.type === 'rect' ? 'Rectangle' : 'Clip';

        // Render cut regions
        // Render cut regions
        clip.cutRegions.forEach((region) => {
            const cutEl = createElement('div', 'timeline-clip-cut', clipEl);
            cutEl.style.left = `${region.start * zoom}px`;
            cutEl.style.width = `${(region.end - region.start) * zoom}px`;
        });

        // Clip Dragging Start
        clipEl.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.handleClipMouseDown(e, clip);
        });

        // Hover for cursor change
        clipEl.addEventListener('mousemove', (e) => {
            this.updateCursor(e, clip, clipEl);
        });

        clipEl.addEventListener('mouseleave', () => {
            clipEl.style.cursor = 'pointer'; // Reset
        });
    }

    private updateCursor(e: MouseEvent, clip: Clip, element: HTMLElement): void {
        if (this.draggedClip) return; // Don't change cursor while dragging

        const rect = element.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const threshold = 10;

        if (x < threshold) {
            element.style.cursor = 'ew-resize'; // Trim Start
        } else if (x > rect.width - threshold) {
            element.style.cursor = 'ew-resize'; // Trim End
        } else {
            element.style.cursor = 'move'; // Move
        }
    }

    // ... updatePlayhead ...

    private handleClipMouseDown(e: MouseEvent, clip: Clip): void {
        console.log('[TimelineUI] Clip MouseDown. ID:', clip.id);
        this.timelineState.selectClip(clip.id);

        // Determine mode based on click position
        // We need to re-calculate position relative to clip element
        // Since event bubbles, e.target might be the clip element.
        const target = e.currentTarget as HTMLElement;
        const rect = target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const threshold = 10;

        let mode: 'move' | 'trim-start' | 'trim-end' = 'move';

        if (x < threshold) {
            mode = 'trim-start';
        } else if (x > rect.width - threshold) {
            mode = 'trim-end';
        }

        this.draggedClip = {
            id: clip.id,
            startX: e.clientX,
            originalStartTime: clip.startTime,
            originalDuration: clip.duration,
            originalSourceOffset: clip.sourceOffset,
            mode: mode,
            element: target
        };

        if (e.shiftKey) {
            target.classList.add('shift-dragging');
        }
    }

    private handleHover(e: MouseEvent): void {
        // Global hover handler - mostly for resetting if needed, but per-clip hover handles specific cursors.
        // We might not need much here if event listeners are on clips.
    }

    private handleClipDrag(e: MouseEvent): void {
        if (!this.draggedClip) return;

        const clip = this.timelineState.getClip(this.draggedClip.id);
        if (!clip) return;

        const zoom = this.timelineState.getZoom();
        const deltaX = e.clientX - this.draggedClip.startX;
        const deltaTime = deltaX / zoom;

        if (this.draggedClip.mode === 'move') {
            let newStartTime = Math.max(0, this.draggedClip.originalStartTime + deltaTime);

            // Determine Target Track
            // We need to find which track the mouse is currently over
            // Tracks are rendered vertically. We can use elementFromPoint or calculate based on layout.
            // Simplified approach: Get all track elements and check bounds.
            const trackElements = Array.from(this.tracksContainer.querySelectorAll('.timeline-track'));
            let targetTrackId = clip.trackId; // Default to current

            // Only allow changing track if Shift is pressed (Free Move Mode)
            if (e.shiftKey) {
                // offset of mouse Y relative to viewport
                const mouseY = e.clientY;
                let minDistance = Infinity;
                let closestTrackId = null;

                for (const trackEl of trackElements) {
                    const rect = trackEl.getBoundingClientRect();
                    const centerY = rect.top + rect.height / 2;
                    const distance = Math.abs(mouseY - centerY);

                    if (distance < minDistance) {
                        minDistance = distance;
                        const id = (trackEl as HTMLElement).dataset.trackId;
                        if (id) closestTrackId = id;
                    }
                }

                if (closestTrackId) {
                    targetTrackId = closestTrackId;
                }
            }

            // Only allow changing track if the track accepts this clip type?
            // For now, overlay can go to any overlay track. Video to video?
            // Let's enforce type check.
            // Check track compatibility
            const targetTrack = this.timelineState.getTrack(targetTrackId);
            let isValidTrack = false;

            if (targetTrack) {
                if (targetTrack.type === clip.type) {
                    isValidTrack = true;
                } else if (targetTrack.type === 'overlay' &&
                    ['text', 'image', 'rect', 'arrow'].includes(clip.type)) {
                    isValidTrack = true;
                }
            }

            if (!isValidTrack) {
                targetTrackId = clip.trackId; // Revert if invalid
            }

            // Apply Snapping
            if (!e.shiftKey) {
                // Check snap for Start (priority)
                const snapStart = this.getSnapPosition(newStartTime, 15, clip.id);
                // Check snap for End
                const newEndTime = newStartTime + clip.duration;
                const snapEnd = this.getSnapPosition(newEndTime, 15, clip.id);

                if (snapStart !== null) {
                    newStartTime = snapStart;
                    this.showSnapLine(snapStart);
                } else if (snapEnd !== null) {
                    newStartTime = snapEnd - clip.duration;
                    this.showSnapLine(snapEnd);
                } else {
                    this.hideSnapLine();
                }
            } else {
                this.hideSnapLine();
            }

            this.timelineState.moveClipToTrack(clip.id, targetTrackId, newStartTime);
        }
        else if (this.draggedClip.mode === 'trim-end') {
            // Trim End: Changes Duration. Start Time fixed.
            let newDuration = Math.max(0.1, this.draggedClip.originalDuration + deltaTime);
            const endTime = this.draggedClip.originalStartTime + newDuration;

            // Snap the End Time
            if (!e.shiftKey) {
                const snapEnd = this.getSnapPosition(endTime, 15, clip.id);
                if (snapEnd !== null) {
                    newDuration = Math.max(0.1, snapEnd - this.draggedClip.originalStartTime);
                    this.showSnapLine(snapEnd);
                } else {
                    this.hideSnapLine();
                }
            } else {
                this.hideSnapLine();
            }

            this.timelineState.updateClip(clip.id, { duration: newDuration });
        }
        else if (this.draggedClip.mode === 'trim-start') {
            // Trim Start: Changes StartTime AND Duration. End Time fixed.
            // Delta applies to StartTime.
            // NewStart = OriginalStart + Delta
            // Max Start = OriginalEnd - MinDuration
            const originalEndTime = this.draggedClip.originalStartTime + this.draggedClip.originalDuration;
            let newStartTime = Math.max(0, this.draggedClip.originalStartTime + deltaTime);

            // Allow moving up to 0.1s before end
            if (newStartTime > originalEndTime - 0.1) {
                newStartTime = originalEndTime - 0.1;
            }

            // Snap the New Start Time
            if (!e.shiftKey) {
                const snapStart = this.getSnapPosition(newStartTime, 15, clip.id);
                if (snapStart !== null) {
                    newStartTime = snapStart;
                    this.showSnapLine(snapStart);
                } else {
                    this.hideSnapLine();
                }
            } else {
                this.hideSnapLine();
            }

            // Calculate new duration based on fixed end time
            // NewDuration = OriginalEnd - NewStart
            const newDuration = originalEndTime - newStartTime;

            // Calculate new source offset (Slip)
            // Offset shift = NewStart - OriginalStart
            const offsetShift = newStartTime - this.draggedClip.originalStartTime;
            const newSourceOffset = Math.max(0, this.draggedClip.originalSourceOffset + offsetShift);

            this.timelineState.updateClip(clip.id, {
                startTime: newStartTime,
                duration: newDuration,
                sourceOffset: newSourceOffset
            });
        }
    }

    private updatePlayhead(): void {
        const zoom = this.timelineState.getZoom();
        const currentTime = this.timelineState.getCurrentTime();
        const x = currentTime * zoom - this.scrollLeft;
        this.playheadElement.style.left = `${x + 180}px`; // Offset by header width
    }

    private handlePlayheadDrag(e: MouseEvent): void {
        const rect = this.container.getBoundingClientRect();
        const x = e.clientX - rect.left - 180 + this.scrollLeft; // Offset by header width
        let time = Math.max(0, x / this.timelineState.getZoom());

        // Apply Snapping if Shift is NOT pressed
        if (!e.shiftKey) {
            const snapTime = this.getSnapPosition(time);
            if (snapTime !== null) {
                time = snapTime;
                this.showSnapLine(time);
            } else {
                this.hideSnapLine();
            }
        } else {
            this.hideSnapLine();
        }

        this.timelineState.setCurrentTime(time);
    }

    private handleClipClick(clip: Clip): void {
        this.timelineState.selectClip(clip.id);
    }

    /**
     * Calculate snap position for a given time
     * Returns the snapped time if within threshold, otherwise null
     */
    private getSnapPosition(time: number, thresholdPixels: number = 15, excludeClipId?: string): number | null {
        const zoom = this.timelineState.getZoom();
        const thresholdTime = thresholdPixels / zoom;
        let closestSnap: number | null = null;
        let minDistance = thresholdTime;

        const tracks = this.timelineState.getTracks();

        // 1. Snap to Clip Edges (Start & End)
        for (const track of tracks) {
            if (!track.visible) continue;
            for (const clip of track.clips) {
                if (clip.id === excludeClipId) continue; // Skip self

                // Snap to Start
                const distStart = Math.abs(time - clip.startTime);
                if (distStart < minDistance) {
                    minDistance = distStart;
                    closestSnap = clip.startTime;
                }

                // Snap to End
                const endTime = clip.startTime + clip.duration;
                const distEnd = Math.abs(time - endTime);
                if (distEnd < minDistance) {
                    minDistance = distEnd;
                    closestSnap = endTime;
                }
            }
        }

        // 2. Snap to Playhead
        const playheadTime = this.timelineState.getCurrentTime();
        const distPlayhead = Math.abs(time - playheadTime);
        if (distPlayhead < minDistance) {
            minDistance = distPlayhead;
            closestSnap = playheadTime;
        }

        // 3. Snap to 0
        if (Math.abs(time - 0) < minDistance) {
            minDistance = Math.abs(time - 0);
            closestSnap = 0;
        }

        return closestSnap;
    }

    private showSnapLine(time: number): void {
        const zoom = this.timelineState.getZoom();
        const x = (time * zoom) - this.scrollLeft + 180;

        // Only show if visible in viewport
        if (x >= 180 && x <= this.container.clientWidth) {
            this.snapLineElement.style.display = 'block';
            this.snapLineElement.style.left = `${x}px`;
        } else {
            this.snapLineElement.style.display = 'none';
        }
    }

    private hideSnapLine(): void {
        this.snapLineElement.style.display = 'none';
    }
}
