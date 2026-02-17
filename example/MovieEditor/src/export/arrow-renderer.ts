/**
 * Arrow Renderer - Converts arrow overlays to PNG for FFmpeg overlay filter
 */

import type { Clip } from '../types.ts';

/**
 * Renders an arrow clip to a PNG blob
 * @param clip - Arrow clip with x1, y1, x2, y2 properties
 * @param width - Output canvas width (should match export resolution width)
 * @param height - Output canvas height (should match export resolution height)
 * @returns PNG blob of the rendered arrow
 */
export async function renderArrowToPNG(
    clip: Clip,
    width: number,
    height: number
): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Clear to transparent
    ctx.clearRect(0, 0, width, height);

    const props = clip.properties;
    if (!props || props.x1 === undefined || props.y1 === undefined ||
        props.x2 === undefined || props.y2 === undefined) {
        // Return empty PNG if properties are invalid
        return canvasToPNG(canvas);
    }

    // Draw arrow (reuse logic from canvas-preview.ts)
    const lineWidth = props.arrowWidth || 3;
    const headLength = Math.max(20, lineWidth * 2.5);
    const angle = Math.atan2(props.y2 - props.y1, props.x2 - props.x1);
    const headAngle = Math.PI / 6;

    ctx.strokeStyle = props.arrowColor || '#ff0000';
    ctx.fillStyle = props.arrowColor || '#ff0000';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';

    // Draw line
    ctx.beginPath();
    ctx.moveTo(props.x1, props.y1);
    ctx.lineTo(props.x2, props.y2);
    ctx.stroke();

    // Draw arrowhead (Filled Triangle)
    ctx.beginPath();
    ctx.moveTo(props.x2, props.y2);

    ctx.lineTo(
        props.x2 - headLength * Math.cos(angle - headAngle),
        props.y2 - headLength * Math.sin(angle - headAngle)
    );

    ctx.lineTo(
        props.x2 - headLength * Math.cos(angle + headAngle),
        props.y2 - headLength * Math.sin(angle + headAngle)
    );

    ctx.closePath();
    ctx.fill();

    return canvasToPNG(canvas);
}

/**
 * Converts canvas to PNG blob
 */
function canvasToPNG(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) {
                resolve(blob);
            } else {
                reject(new Error('Failed to convert canvas to blob'));
            }
        }, 'image/png');
    });
}
