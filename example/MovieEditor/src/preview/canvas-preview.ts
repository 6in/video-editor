/**
 * Canvas Preview - renders video frames and overlays
 */

import type { Clip, ClipProperties } from '../types.ts';
import { TimelineState } from '../timeline/timeline-state.ts';
import * as projectStore from '../storage/project-store.ts';

export class CanvasPreview {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private timelineState: TimelineState;
    private videoElements: Map<string, HTMLVideoElement> = new Map();
    private projectId: string;
    private selectedOverlayId: string | null = null;
    private interactionMode: 'none' | 'move' | 'resize' = 'none';
    private dragStart: { x: number; y: number } | null = null;
    private initialProps: ClipProperties | null = null;
    private animationFrameId: number | null = null;
    private activeHandle: string | null = null;
    private handleSize = 8;
    private editingInput: HTMLTextAreaElement | null = null;

    constructor(canvas: HTMLCanvasElement, timelineState: TimelineState, projectId: string) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d')!;
        this.timelineState = timelineState;
        this.projectId = projectId;

        // Listen to timeline changes
        this.timelineState.on('currentTimeChanged', () => this.render());
        this.timelineState.on('clipAdded', () => this.render());
        this.timelineState.on('clipUpdated', () => this.render());
        this.timelineState.on('playStateChanged', (e) => this.handlePlayStateChange(e.detail.playing));
        this.timelineState.on('selectionChanged', (e) => {
            this.selectedOverlayId = e.detail.clipId;
            this.render();
        });

        // Canvas Interaction
        this.setupInteraction();
    }

    private setupInteraction(): void {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.handleMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.handleMouseUp());
        this.canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e));
    }

    private getMousePos(e: MouseEvent): { x: number; y: number } {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    private handleDoubleClick(e: MouseEvent): void {
        const pos = this.getMousePos(e);
        const hit = this.hitTest(pos.x, pos.y);

        if (hit && hit.type === 'text') {
            this.startEditing(hit);
        }
    }

    private startEditing(clip: Clip): void {
        if (this.editingInput) return; // Already editing

        const props = clip.properties;
        const fontSize = props.fontSize || 24;
        const text = props.text || '';
        const fontFamily = props.fontFamily || 'Inter';
        const rect = this.canvas.getBoundingClientRect();

        // Calculate position in screen coordinates
        const scaleX = rect.width / this.canvas.width;
        const scaleY = rect.height / this.canvas.height;

        const clipX = (props.posX || 0) * scaleX;
        const clipY = (props.posY || 0) * scaleY;

        // Adjust for text baseline (Canvas draws bottom-left, DOM draws top-left)
        // We need to move the input UP by the font size approx
        const inputLeft = rect.left + clipX;
        const inputTop = rect.top + clipY - (fontSize * scaleY);

        const input = document.createElement('textarea');
        input.value = text;
        input.style.position = 'fixed';
        input.style.left = `${inputLeft}px`;
        input.style.top = `${inputTop}px`;
        input.style.fontSize = `${fontSize * scaleY}px`;
        input.style.fontFamily = fontFamily;
        input.style.color = props.fontColor || '#ffffff';
        input.style.background = 'rgba(0, 0, 0, 0.7)'; // Semi-transparent black specifically for editing
        input.style.border = '1px dashed #00aaff';
        input.style.outline = 'none';
        input.style.padding = '0';
        input.style.margin = '0';
        input.style.zIndex = '1000';
        input.style.minWidth = '100px';
        input.style.minHeight = `${fontSize * scaleY * 1.5}px`;

        document.body.appendChild(input);
        input.focus();
        input.select();

        this.editingInput = input;

        const finish = () => this.finishEditing(clip.id);

        input.addEventListener('blur', finish);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                finish();
            } else if (e.key === 'Escape') {
                // Cancel
                this.removeInput();
            }
        });
    }

    private finishEditing(clipId: string): void {
        if (!this.editingInput) return;

        const newText = this.editingInput.value;
        this.removeInput();

        // Update clip
        const clip = this.timelineState.getClip(clipId);
        if (clip && clip.properties.text !== newText) {
            this.timelineState.updateClip(clipId, {
                properties: { ...clip.properties, text: newText }
            });
        }
    }

    private removeInput(): void {
        if (this.editingInput) {
            if (this.editingInput.parentNode) {
                this.editingInput.parentNode.removeChild(this.editingInput);
            }
            this.editingInput = null;
        }
    }

    private handleMouseDown(e: MouseEvent): void {

        const pos = this.getMousePos(e);

        // Check handles first if an overlay is selected
        if (this.selectedOverlayId) {
            const clip = this.timelineState.getClip(this.selectedOverlayId);
            if (clip) {
                const handle = this.getHitHandle(pos.x, pos.y, clip);
                if (handle) {
                    this.activeHandle = handle;
                    this.interactionMode = 'resize';
                    this.dragStart = pos;
                    this.initialProps = JSON.parse(JSON.stringify(clip.properties));
                    return;
                }
            }
        }

        const hit = this.hitTest(pos.x, pos.y);

        if (hit) {
            this.selectedOverlayId = hit.id;
            this.timelineState.selectClip(hit.id);
            this.interactionMode = 'move';
            this.dragStart = pos;
            this.initialProps = JSON.parse(JSON.stringify(hit.properties));
            this.render();
        } else {
            // Deselect if clicking on empty space
            this.selectedOverlayId = null;
            this.timelineState.selectClip(null);
            this.render();
        }
    }

    private handleMouseMove(e: MouseEvent): void {
        const pos = this.getMousePos(e);

        if (this.interactionMode === 'resize' && this.selectedOverlayId && this.dragStart && this.initialProps && this.activeHandle) {
            const dx = pos.x - this.dragStart.x;
            const dy = pos.y - this.dragStart.y;
            const clip = this.timelineState.getClip(this.selectedOverlayId);

            if (clip) {
                const newProps: ClipProperties = { ...clip.properties };

                if (clip.type === 'arrow') {
                    if (this.activeHandle === 'start') {
                        newProps.x1 = (this.initialProps.x1 || 0) + dx;
                        newProps.y1 = (this.initialProps.y1 || 0) + dy;
                    } else if (this.activeHandle === 'end') {
                        newProps.x2 = (this.initialProps.x2 || 0) + dx;
                        newProps.y2 = (this.initialProps.y2 || 0) + dy;
                    }
                } else if (clip.type === 'rect') {
                    // Simple resize logic (no aspect ratio lock, no flip check for MVP)
                    if (this.activeHandle.includes('e')) { // East (Right)
                        newProps.width = Math.max(10, (this.initialProps.width || 100) + dx);
                    } else if (this.activeHandle.includes('w')) { // West (Left)
                        const newWidth = Math.max(10, (this.initialProps.width || 100) - dx);
                        newProps.x = (this.initialProps.x || 0) + ((this.initialProps.width || 100) - newWidth);
                        newProps.width = newWidth;
                    }

                    if (this.activeHandle.includes('s')) { // South (Bottom)
                        newProps.height = Math.max(10, (this.initialProps.height || 100) + dy);
                    } else if (this.activeHandle.includes('n')) { // North (Top)
                        const newHeight = Math.max(10, (this.initialProps.height || 100) - dy);
                        newProps.y = (this.initialProps.y || 0) + ((this.initialProps.height || 100) - newHeight);
                        newProps.height = newHeight;
                    }
                } else if (clip.type === 'text') {
                    // Scaling font size by dragging corners
                    // For simplicity, use vertical drag to scale
                    // A better way is diagonal, but let's stick to dy for now or average
                    // Let's use distance from center for uniform scaling?
                    // Or just simplified: drag any corner away from center = grow

                    // Simple approach: activeHandle 'se' (bottom-right) -> dx/dy increases size
                    // Let's rely on Y change for font size
                    let scaleDelta = 0;
                    if (this.activeHandle.includes('s')) scaleDelta = dy;
                    else if (this.activeHandle.includes('n')) scaleDelta = -dy;

                    const currentSize = this.initialProps.fontSize || 32;
                    newProps.fontSize = Math.max(8, currentSize + scaleDelta / 2); // Slow down scaling a bit
                }

                this.timelineState.updateClip(clip.id, { properties: newProps });
            }
        } else if (this.interactionMode === 'move' && this.selectedOverlayId && this.dragStart && this.initialProps) {
            const dx = pos.x - this.dragStart.x;
            const dy = pos.y - this.dragStart.y;
            const clip = this.timelineState.getClip(this.selectedOverlayId);

            if (clip) {
                const newProps: ClipProperties = { ...clip.properties };

                if (clip.type === 'text') {
                    newProps.posX = (this.initialProps.posX || 0) + dx;
                    newProps.posY = (this.initialProps.posY || 0) + dy;
                } else if (clip.type === 'rect') {
                    newProps.x = (this.initialProps.x || 0) + dx;
                    newProps.y = (this.initialProps.y || 0) + dy;
                } else if (clip.type === 'arrow') {
                    newProps.x1 = (this.initialProps.x1 || 0) + dx;
                    newProps.y1 = (this.initialProps.y1 || 0) + dy;
                    newProps.x2 = (this.initialProps.x2 || 0) + dx;
                    newProps.y2 = (this.initialProps.y2 || 0) + dy;
                }

                this.timelineState.updateClip(clip.id, { properties: newProps });
            }
        } else {
            // Update cursor
            let cursor = 'default';
            if (this.selectedOverlayId) {
                const clip = this.timelineState.getClip(this.selectedOverlayId);
                if (clip) {
                    const handle = this.getHitHandle(pos.x, pos.y, clip);
                    if (handle) {
                        if (clip.type === 'arrow') cursor = 'move'; // Endpoint move
                        else if (handle === 'nw' || handle === 'se') cursor = 'nwse-resize';
                        else if (handle === 'ne' || handle === 'sw') cursor = 'nesw-resize';
                    }
                }
            }

            if (cursor === 'default') {
                const hit = this.hitTest(pos.x, pos.y);
                if (hit) cursor = 'move';
            }

            this.canvas.style.cursor = cursor;
        }
    }

    private handleMouseUp(): void {
        this.interactionMode = 'none';
        this.activeHandle = null;
        this.dragStart = null;
        this.initialProps = null;
    }

    private getHitHandle(x: number, y: number, clip: Clip): string | null {
        const p = clip.properties;
        const hs = this.handleSize;
        const hH = hs / 2; // half handle size

        if (clip.type === 'arrow') {
            const x1 = p.x1 || 0; const y1 = p.y1 || 0;
            const x2 = p.x2 || 0; const y2 = p.y2 || 0;

            if (Math.abs(x - x1) <= hH && Math.abs(y - y1) <= hH) return 'start';
            if (Math.abs(x - x2) <= hH && Math.abs(y - y2) <= hH) return 'end';
        } else if (clip.type === 'rect' || clip.type === 'text') {
            let rx, ry, w, h;
            if (clip.type === 'rect') {
                rx = p.x || 0; ry = p.y || 0;
                w = p.width || 100; h = p.height || 100;
            } else {
                // Text bounding box estimation
                const fontSize = p.fontSize || 24;
                const text = p.text || '';
                this.ctx.font = `${fontSize}px ${p.fontFamily || 'Inter'}`;
                w = this.ctx.measureText(text).width;
                h = fontSize;
                rx = (p.posX || 0);
                ry = (p.posY || 0) - h; // Text draws from bottom-left
            }

            // Check 4 corners: nw, ne, se, sw
            if (Math.abs(x - rx) <= hH && Math.abs(y - ry) <= hH) return 'nw';
            if (Math.abs(x - (rx + w)) <= hH && Math.abs(y - ry) <= hH) return 'ne';
            if (Math.abs(x - (rx + w)) <= hH && Math.abs(y - (ry + h)) <= hH) return 'se';
            if (Math.abs(x - rx) <= hH && Math.abs(y - (ry + h)) <= hH) return 'sw';
        }

        return null;
    }

    private hitTest(x: number, y: number): Clip | null {
        const currentTime = this.timelineState.getCurrentTime();
        const clips = this.timelineState.getClipsAtTime(currentTime).reverse();

        for (const clip of clips) {
            if (!['text', 'arrow', 'rect'].includes(clip.type)) continue;
            if (this.isPointInOverlay(x, y, clip)) return clip;
        }
        return null;
    }

    private isPointInOverlay(x: number, y: number, clip: Clip): boolean {
        const p = clip.properties;
        const padding = 5;

        if (clip.type === 'text') {
            const fontSize = p.fontSize || 24;
            const text = p.text || '';
            const width = this.ctx.measureText(text).width;
            const height = fontSize;
            const px = p.posX || 0;
            const py = p.posY || 0;
            // Text draws from baseline, so y is bottom. Bounding box is [y-height, y]
            return x >= px && x <= px + width && y >= py - height && y <= py;
        } else if (clip.type === 'rect') {
            const rx = p.x || 0;
            const ry = p.y || 0;
            const w = p.width || 100;
            const h = p.height || 100;
            return x >= rx && x <= rx + w && y >= ry && y <= ry + h;
        } else if (clip.type === 'arrow') {
            const x1 = p.x1 || 0;
            const y1 = p.y1 || 0;
            const x2 = p.x2 || 0;
            const y2 = p.y2 || 0;

            // Distance from point to line segment
            const A = x - x1;
            const B = y - y1;
            const C = x2 - x1;
            const D = y2 - y1;

            const dot = A * C + B * D;
            const lenSq = C * C + D * D;
            let param = -1;
            if (lenSq !== 0) param = dot / lenSq;

            let xx, yy;

            if (param < 0) {
                xx = x1; yy = y1;
            } else if (param > 1) {
                xx = x2; yy = y2;
            } else {
                xx = x1 + param * C;
                yy = y1 + param * D;
            }

            const dx = x - xx;
            const dy = y - yy;
            const dist = Math.sqrt(dx * dx + dy * dy);

            return dist < (p.arrowWidth || 3) + padding;
        }
        return false;
    }

    async loadVideoForClip(clip: Clip): Promise<void> {
        if (this.videoElements.has(clip.sourceFileId)) return;

        const blob = await projectStore.getMediaFileBlob(this.projectId, clip.sourceFileId);
        const url = URL.createObjectURL(blob);

        const video = document.createElement('video');
        video.src = url;
        video.preload = 'auto';
        video.muted = true;

        await new Promise<void>((resolve, reject) => {
            video.onloadedmetadata = () => resolve();
            video.onerror = () => reject(new Error('Failed to load video'));
        });

        this.videoElements.set(clip.sourceFileId, video);
    }

    async render(): Promise<void> {
        try {
            const currentTime = this.timelineState.getCurrentTime();
            const clips = this.timelineState.getClipsAtTime(currentTime);

            // Clear canvas
            this.ctx.fillStyle = '#000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            // Render video clips
            for (const clip of clips) {
                if (clip.type === 'video' && !this.timelineState.isTimeCut(clip.id, currentTime - clip.startTime)) {
                    await this.renderVideoClip(clip, currentTime);
                }
            }

            // Render overlay clips
            for (const clip of clips) {
                if (['text', 'arrow', 'rect'].includes(clip.type)) {
                    this.renderOverlay(clip);
                }
            }
        } catch (error) {
            console.error('Render error:', error);
            // Continue rendering even if there's an error
        }
    }

    private async renderVideoClip(clip: Clip, currentTime: number): Promise<void> {
        const video = this.videoElements.get(clip.sourceFileId);
        if (!video) {
            await this.loadVideoForClip(clip);
            return;
        }

        // Calculate video time
        const clipTime = currentTime - clip.startTime;
        const videoTime = clip.sourceOffset + clipTime;

        // Seek if needed
        if (Math.abs(video.currentTime - videoTime) > 0.1) {
            video.currentTime = videoTime;
        }

        // Draw video frame
        this.ctx.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
    }

    private renderOverlay(clip: Clip): void {
        const props = clip.properties;

        this.ctx.save(); // Save state before potential transformations

        switch (clip.type) {
            case 'text':
                this.renderText(props);
                break;
            case 'arrow':
                this.renderArrow(props);
                break;
            case 'rect':
                this.renderRect(props);
                break;
        }

        // Draw Selection Box
        if (this.selectedOverlayId === clip.id) {
            this.drawSelectionBox(clip);
        }

        this.ctx.restore();
    }

    private drawSelectionBox(clip: Clip): void {
        const p = clip.properties;
        this.ctx.strokeStyle = '#00aaff';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([4, 4]);

        const hs = this.handleSize;
        const hH = hs / 2;
        this.ctx.fillStyle = 'white'; // Handle color
        const strokeHandle = (x: number, y: number) => {
            this.ctx.fillRect(x - hH, y - hH, hs, hs);
            this.ctx.strokeRect(x - hH, y - hH, hs, hs);
        };

        if (clip.type === 'text') {
            const fontSize = p.fontSize || 24;
            const text = p.text || '';
            const width = this.ctx.measureText(text).width;
            const height = fontSize;
            const px = p.posX || 0;
            const py = p.posY || 0;
            // Box
            this.ctx.strokeRect(px - 5, py - height - 5, width + 10, height + 10);

            // Handles (Corners): NW, NE, SE, SW
            // Top-Left (py - height)
            strokeHandle(px, py - height);
            // Top-Right
            strokeHandle(px + width, py - height);
            // Bottom-Right
            strokeHandle(px + width, py);
            // Bottom-Left
            strokeHandle(px, py);

        } else if (clip.type === 'rect') {
            const rx = (p.x || 0);
            const ry = (p.y || 0);
            const w = (p.width || 100);
            const h = (p.height || 100);

            // Box
            this.ctx.strokeRect(rx - 5, ry - 5, w + 10, h + 10);

            // Handles
            strokeHandle(rx, ry);
            strokeHandle(rx + w, ry);
            strokeHandle(rx + w, ry + h);
            strokeHandle(rx, ry + h);

        } else if (clip.type === 'arrow') {
            // Draw box around Start and End points
            const x1 = p.x1 || 0;
            const y1 = p.y1 || 0;
            const x2 = p.x2 || 0;
            const y2 = p.y2 || 0;

            // Handles
            strokeHandle(x1, y1);
            strokeHandle(x2, y2);
        }

        this.ctx.setLineDash([]);
    }

    private renderText(props: ClipProperties): void {
        if (!props.text) return;

        this.ctx.font = `${props.fontSize || 24}px ${props.fontFamily || 'Inter'}`;
        this.ctx.fillStyle = props.fontColor || '#ffffff';
        this.ctx.fillText(props.text, props.posX || 50, props.posY || 50);
    }

    private renderArrow(props: ClipProperties): void {
        if (props.x1 === undefined || props.y1 === undefined ||
            props.x2 === undefined || props.y2 === undefined) return;

        const lineWidth = props.arrowWidth || 3;
        // Make head proportional but substantial
        const headLength = Math.max(25, lineWidth * 3.5);
        const angle = Math.atan2(props.y2 - props.y1, props.x2 - props.x1);
        const headAngle = Math.PI / 7; // Narrower clearer angle

        this.ctx.save();

        this.ctx.strokeStyle = props.arrowColor || '#ff0000';
        this.ctx.fillStyle = props.arrowColor || '#ff0000';
        this.ctx.lineWidth = lineWidth;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';

        // Shadow for "Cool" factor
        this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        this.ctx.shadowBlur = 5;
        this.ctx.shadowOffsetX = 2;
        this.ctx.shadowOffsetY = 2;

        // Calculate points
        // Tip of the arrow
        const tipX = props.x2;
        const tipY = props.y2;

        // Base center (indent) - this creates the chevron/swept-back look
        // The indent is fraction of head length back from tip
        const indentFactor = 0.7;
        const indentX = tipX - (headLength * indentFactor) * Math.cos(angle);
        const indentY = tipY - (headLength * indentFactor) * Math.sin(angle);

        // Wings
        const wing1X = tipX - headLength * Math.cos(angle - headAngle);
        const wing1Y = tipY - headLength * Math.sin(angle - headAngle);

        const wing2X = tipX - headLength * Math.cos(angle + headAngle);
        const wing2Y = tipY - headLength * Math.sin(angle + headAngle);

        // Draw Shaft (from start to indent point)
        // Slightly overlap indent to ensure no gap, or just draw to indent
        this.ctx.beginPath();
        this.ctx.moveTo(props.x1, props.y1);
        this.ctx.lineTo(indentX, indentY);
        this.ctx.stroke();

        // Draw Arrowhead
        this.ctx.beginPath();
        this.ctx.moveTo(tipX, tipY);
        this.ctx.lineTo(wing1X, wing1Y);
        this.ctx.lineTo(indentX, indentY);
        this.ctx.lineTo(wing2X, wing2Y);
        this.ctx.closePath();
        this.ctx.fill();
        // Optional: stroke the head too if we want a border, but fill is usually cleaner for this style
        // this.ctx.stroke(); 

        this.ctx.restore();
    }

    private renderRect(props: ClipProperties): void {
        if (props.x === undefined || props.y === undefined ||
            props.width === undefined || props.height === undefined) return;

        this.ctx.strokeStyle = props.strokeColor || '#00ff00';
        this.ctx.lineWidth = props.strokeWidth || 2;

        if (props.fillColor) {
            this.ctx.fillStyle = props.fillColor;
            this.ctx.fillRect(props.x, props.y, props.width, props.height);
        }

        this.ctx.strokeRect(props.x, props.y, props.width, props.height);
    }

    private handlePlayStateChange(playing: boolean): void {
        if (playing) {
            this.startPlaybackLoop();
        } else {
            this.stopPlaybackLoop();
        }
    }

    private startPlaybackLoop(): void {
        const fps = this.timelineState.getTimeline().fps;
        const frameTime = 1000 / fps;
        let lastTime = performance.now();

        const loop = (currentTime: number) => {
            const deltaTime = currentTime - lastTime;

            if (deltaTime >= frameTime) {
                const newTime = this.timelineState.getCurrentTime() + deltaTime / 1000;
                this.timelineState.setCurrentTime(newTime);

                // Update video elements
                this.updateVideoPlayback();

                lastTime = currentTime - (deltaTime % frameTime);
            }

            if (this.timelineState.getIsPlaying()) {
                this.animationFrameId = requestAnimationFrame(loop);
            }
        };

        this.animationFrameId = requestAnimationFrame(loop);
    }

    private stopPlaybackLoop(): void {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    private updateVideoPlayback(): void {
        const currentTime = this.timelineState.getCurrentTime();
        const clips = this.timelineState.getClipsAtTime(currentTime);

        for (const clip of clips) {
            if (clip.type === 'video') {
                const video = this.videoElements.get(clip.sourceFileId);
                if (video && video.paused) {
                    video.play().catch(() => { });
                }
            }
        }
    }

    setCanvasSize(width: number, height: number): void {
        this.canvas.width = width;
        this.canvas.height = height;
        this.render();
    }

    destroy(): void {
        this.stopPlaybackLoop();

        // Revoke object URLs
        this.videoElements.forEach((video) => {
            URL.revokeObjectURL(video.src);
        });
        this.videoElements.clear();
    }
}
