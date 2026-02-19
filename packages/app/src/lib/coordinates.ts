/** Round to 6 decimal places */
export function round6(n: number): number {
  return Math.round(n * 1000000) / 1000000
}

/** The video display area within the canvas (handles letterboxing) */
export interface DisplayArea {
  x: number
  y: number
  width: number
  height: number
}

/** Calculate where the video is displayed within the canvas */
export function getDisplayArea(
  canvasWidth: number,
  canvasHeight: number,
  videoWidth: number,
  videoHeight: number
): DisplayArea {
  const videoAspect = videoWidth / videoHeight
  const canvasAspect = canvasWidth / canvasHeight

  if (videoAspect > canvasAspect) {
    // Video wider than canvas → letterbox top/bottom
    const h = canvasWidth / videoAspect
    return { x: 0, y: (canvasHeight - h) / 2, width: canvasWidth, height: h }
  } else {
    // Video taller than canvas → pillarbox left/right
    const w = canvasHeight * videoAspect
    return { x: (canvasWidth - w) / 2, y: 0, width: w, height: canvasHeight }
  }
}

/** Ratio (0-1) position → display pixel position */
export function ratioToDisplay(rx: number, ry: number, area: DisplayArea) {
  return {
    x: area.x + rx * area.width,
    y: area.y + ry * area.height,
  }
}

/** Display pixel position → ratio (0-1) */
export function displayToRatio(dx: number, dy: number, area: DisplayArea) {
  return {
    x: round6((dx - area.x) / area.width),
    y: round6((dy - area.y) / area.height),
  }
}

/** Ratio → display pixels (width-referenced, for sizes like fontSize, strokeWidth) */
export function ratioToDisplaySize(r: number, area: DisplayArea): number {
  return r * area.width
}
