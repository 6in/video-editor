export interface CoordinateTransform {
  scale: number
  offsetX: number
  offsetY: number
}

export function getTransform(
  displayWidth: number,
  displayHeight: number,
  videoWidth: number,
  videoHeight: number
): CoordinateTransform {
  const scale = Math.min(displayWidth / videoWidth, displayHeight / videoHeight)
  const drawWidth = videoWidth * scale
  const drawHeight = videoHeight * scale
  const offsetX = (displayWidth - drawWidth) / 2
  const offsetY = (displayHeight - drawHeight) / 2
  return { scale, offsetX, offsetY }
}

/** Convert a position from video space to display space */
export function toDisplay(
  vx: number,
  vy: number,
  transform: CoordinateTransform
): { x: number; y: number } {
  return {
    x: vx * transform.scale + transform.offsetX,
    y: vy * transform.scale + transform.offsetY,
  }
}

/** Convert a position from display space to video space */
export function toVideo(
  dx: number,
  dy: number,
  transform: CoordinateTransform
): { x: number; y: number } {
  return {
    x: (dx - transform.offsetX) / transform.scale,
    y: (dy - transform.offsetY) / transform.scale,
  }
}

/** Scale a size value from video space to display space */
export function sizeToDisplay(videoSize: number, transform: CoordinateTransform): number {
  return videoSize * transform.scale
}

/** Scale a size value from display space to video space */
export function sizeToVideo(displaySize: number, transform: CoordinateTransform): number {
  return displaySize / transform.scale
}
