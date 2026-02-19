import { useRef, useState, useCallback, useEffect, useMemo } from 'react'
import type { Overlay, OverlayEditorProps, HandlePosition } from './types'
import { getTransform, toDisplay, toVideo, sizeToDisplay, sizeToVideo, type CoordinateTransform } from '@/lib/coordinates'

const HANDLE_SIZE = 8
const MIN_SIZE_DISPLAY = 20

export function OverlayEditor({
  overlays,
  selectedId,
  width,
  height,
  videoWidth,
  videoHeight,
  onSelect,
  onUpdate,
  onDoubleClick,
}: OverlayEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [dragState, setDragState] = useState<{
    type: 'move' | 'resize' | 'arrow'
    overlayId: string
    startX: number
    startY: number
    overlayStart: { x: number; y: number; width: number; height: number }
    propertiesStart?: { x1?: number; y1?: number; x2?: number; y2?: number }
    handleType?: HandlePosition['type']
  } | null>(null)

  const transform = useMemo(
    () => getTransform(width, height, videoWidth, videoHeight),
    [width, height, videoWidth, videoHeight]
  )

  const minSizeVideo = useMemo(
    () => sizeToVideo(MIN_SIZE_DISPLAY, transform),
    [transform]
  )

  const getHandles = useCallback((overlay: Overlay): HandlePosition[] => {
    const { x, y, width: w, height: h, type, properties } = overlay

    if (type === 'arrow') {
      const x1 = properties.x1 ?? 0
      const y1 = properties.y1 ?? 0
      const x2 = properties.x2 ?? w
      const y2 = properties.y2 ?? h
      return [
        { x: x + x1, y: y + y1, cursor: 'grab', type: 'arrow-start' },
        { x: x + x2, y: y + y2, cursor: 'grab', type: 'arrow-end' },
      ]
    }

    return [
      { x: x, y: y, cursor: 'nw-resize', type: 'nw' },
      { x: x + w / 2, y: y, cursor: 'n-resize', type: 'n' },
      { x: x + w, y: y, cursor: 'ne-resize', type: 'ne' },
      { x: x + w, y: y + h / 2, cursor: 'e-resize', type: 'e' },
      { x: x + w, y: y + h, cursor: 'se-resize', type: 'se' },
      { x: x + w / 2, y: y + h, cursor: 's-resize', type: 's' },
      { x: x, y: y + h, cursor: 'sw-resize', type: 'sw' },
      { x: x, y: y + h / 2, cursor: 'w-resize', type: 'w' },
    ]
  }, [])

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)

    overlays.forEach((overlay) => {
      const isSelected = overlay.id === selectedId
      renderOverlay(ctx, overlay, isSelected, transform)

      if (isSelected) {
        renderHandles(ctx, getHandles(overlay), transform)
      }
    })
  }, [overlays, selectedId, width, height, getHandles, transform])

  useEffect(() => {
    render()
  }, [render])

  const getOverlayAt = useCallback((vx: number, vy: number): Overlay | null => {
    for (let i = overlays.length - 1; i >= 0; i--) {
      const o = overlays[i]
      if (vx >= o.x && vx <= o.x + o.width && vy >= o.y && vy <= o.y + o.height) {
        return o
      }
    }
    return null
  }, [overlays])

  const getHandleAt = useCallback((overlay: Overlay, vx: number, vy: number): HandlePosition | null => {
    const hitRadius = sizeToVideo(HANDLE_SIZE, transform)
    for (const handle of getHandles(overlay)) {
      if (Math.abs(vx - handle.x) <= hitRadius && Math.abs(vy - handle.y) <= hitRadius) {
        return handle
      }
    }
    return null
  }, [getHandles, transform])

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const displayX = e.clientX - rect.left
    const displayY = e.clientY - rect.top
    const vp = toVideo(displayX, displayY, transform)
    const x = vp.x
    const y = vp.y

    const selected = selectedId ? overlays.find(o => o.id === selectedId) : null

    if (selected) {
      const handle = getHandleAt(selected, x, y)
      if (handle) {
        if (handle.type === 'arrow-start' || handle.type === 'arrow-end') {
          setDragState({
            type: 'arrow',
            overlayId: selected.id,
            startX: x,
            startY: y,
            overlayStart: { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
            propertiesStart: {
              x1: selected.properties.x1,
              y1: selected.properties.y1,
              x2: selected.properties.x2,
              y2: selected.properties.y2,
            },
            handleType: handle.type,
          })
        } else {
          setDragState({
            type: 'resize',
            overlayId: selected.id,
            startX: x,
            startY: y,
            overlayStart: { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
            handleType: handle.type,
          })
        }
        return
      }
    }

    const overlay = getOverlayAt(x, y)
    if (overlay) {
      onSelect(overlay.id)
      setDragState({
        type: 'move',
        overlayId: overlay.id,
        startX: x,
        startY: y,
        overlayStart: { x: overlay.x, y: overlay.y, width: overlay.width, height: overlay.height },
      })
    } else {
      onSelect(null)
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragState) return

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const displayX = e.clientX - rect.left
    const displayY = e.clientY - rect.top
    const vp = toVideo(displayX, displayY, transform)
    const deltaX = vp.x - dragState.startX
    const deltaY = vp.y - dragState.startY

    if (dragState.type === 'move') {
      const newX = Math.max(0, Math.min(videoWidth - dragState.overlayStart.width, dragState.overlayStart.x + deltaX))
      const newY = Math.max(0, Math.min(videoHeight - dragState.overlayStart.height, dragState.overlayStart.y + deltaY))
      onUpdate(dragState.overlayId, { x: newX, y: newY })
    } else if (dragState.type === 'resize' && dragState.handleType) {
      const { handleType, overlayStart } = dragState
      let newX = overlayStart.x
      let newY = overlayStart.y
      let newW = overlayStart.width
      let newH = overlayStart.height

      if (handleType.includes('w')) {
        newX = Math.min(overlayStart.x + deltaX, overlayStart.x + overlayStart.width - minSizeVideo)
        newW = overlayStart.width - (newX - overlayStart.x)
      }
      if (handleType.includes('e')) {
        newW = Math.max(minSizeVideo, overlayStart.width + deltaX)
      }
      if (handleType.includes('n')) {
        newY = Math.min(overlayStart.y + deltaY, overlayStart.y + overlayStart.height - minSizeVideo)
        newH = overlayStart.height - (newY - overlayStart.y)
      }
      if (handleType.includes('s')) {
        newH = Math.max(minSizeVideo, overlayStart.height + deltaY)
      }

      newX = Math.max(0, newX)
      newY = Math.max(0, newY)
      newW = Math.min(newW, videoWidth - newX)
      newH = Math.min(newH, videoHeight - newY)

      onUpdate(dragState.overlayId, { x: newX, y: newY, width: newW, height: newH })
    } else if (dragState.type === 'arrow' && dragState.handleType && dragState.propertiesStart) {
      const { handleType, overlayStart, propertiesStart } = dragState
      const overlay = overlays.find(o => o.id === dragState.overlayId)

      if (overlay && (handleType === 'arrow-start' || handleType === 'arrow-end')) {
        const absX1 = (propertiesStart.x1 ?? 0) + overlayStart.x
        const absY1 = (propertiesStart.y1 ?? 0) + overlayStart.y
        const absX2 = (propertiesStart.x2 ?? overlayStart.width) + overlayStart.x
        const absY2 = (propertiesStart.y2 ?? overlayStart.height) + overlayStart.y

        let newAbsX1 = absX1
        let newAbsY1 = absY1
        let newAbsX2 = absX2
        let newAbsY2 = absY2

        if (handleType === 'arrow-start') {
          newAbsX1 = Math.max(0, Math.min(videoWidth, absX1 + deltaX))
          newAbsY1 = Math.max(0, Math.min(videoHeight, absY1 + deltaY))
        } else {
          newAbsX2 = Math.max(0, Math.min(videoWidth, absX2 + deltaX))
          newAbsY2 = Math.max(0, Math.min(videoHeight, absY2 + deltaY))
        }

        const minX = Math.min(newAbsX1, newAbsX2)
        const minY = Math.min(newAbsY1, newAbsY2)
        const maxX = Math.max(newAbsX1, newAbsX2)
        const maxY = Math.max(newAbsY1, newAbsY2)

        onUpdate(dragState.overlayId, {
          x: minX,
          y: minY,
          width: Math.max(minSizeVideo, maxX - minX),
          height: Math.max(minSizeVideo, maxY - minY),
          properties: {
            ...overlay.properties,
            x1: newAbsX1 - minX,
            y1: newAbsY1 - minY,
            x2: newAbsX2 - minX,
            y2: newAbsY2 - minY,
          },
        })
      }
    }
  }

  const handleMouseUp = () => {
    setDragState(null)
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const displayX = e.clientX - rect.left
    const displayY = e.clientY - rect.top
    const vp = toVideo(displayX, displayY, transform)

    const overlay = getOverlayAt(vp.x, vp.y)
    if (overlay && overlay.type === 'text') {
      onDoubleClick?.(overlay.id)
    }
  }

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute top-0 left-0"
      style={{ cursor: dragState ? 'grabbing' : 'default' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
    />
  )
}

function renderOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: Overlay,
  isSelected: boolean,
  transform: CoordinateTransform
) {
  const { type, x, y, width: w, height: h, properties } = overlay
  const dp = toDisplay(x, y, transform)
  const dw = sizeToDisplay(w, transform)
  const dh = sizeToDisplay(h, transform)

  ctx.save()

  if (type === 'rect') {
    ctx.strokeStyle = properties.strokeColor || '#ffffff'
    ctx.lineWidth = sizeToDisplay(properties.strokeWidth || 2, transform)
    const radius = sizeToDisplay(properties.borderRadius || 0, transform)

    ctx.beginPath()
    if (radius > 0 && typeof ctx.roundRect === 'function') {
      ctx.roundRect(dp.x, dp.y, dw, dh, radius)
    } else {
      ctx.rect(dp.x, dp.y, dw, dh)
    }

    if (properties.fillColor) {
      ctx.fillStyle = properties.fillColor
      ctx.fill()
    }
    ctx.stroke()
  } else if (type === 'arrow') {
    const lineWidth = properties.arrowWidth || 3
    ctx.strokeStyle = properties.arrowColor || '#ffffff'
    ctx.fillStyle = properties.arrowColor || '#ffffff'
    ctx.lineWidth = sizeToDisplay(lineWidth, transform)
    ctx.lineCap = 'round'

    const x1 = properties.x1 ?? 0
    const y1 = properties.y1 ?? 0
    const x2 = properties.x2 ?? w
    const y2 = properties.y2 ?? h

    const dp1 = toDisplay(x + x1, y + y1, transform)
    const dp2 = toDisplay(x + x2, y + y2, transform)

    const angle = Math.atan2(y2 - y1, x2 - x1)
    const headLength = sizeToDisplay(Math.max(20, lineWidth * 2.5), transform)
    const headAngle = Math.PI / 6

    ctx.beginPath()
    ctx.moveTo(dp1.x, dp1.y)
    ctx.lineTo(dp2.x, dp2.y)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(dp2.x, dp2.y)
    ctx.lineTo(
      dp2.x - headLength * Math.cos(angle - headAngle),
      dp2.y - headLength * Math.sin(angle - headAngle)
    )
    ctx.lineTo(
      dp2.x - headLength * Math.cos(angle + headAngle),
      dp2.y - headLength * Math.sin(angle + headAngle)
    )
    ctx.closePath()
    ctx.fill()
  } else if (type === 'text') {
    const fontSize = sizeToDisplay(properties.fontSize || 24, transform)
    const lineHeight = fontSize * 1.2
    ctx.font = `${fontSize}px ${properties.fontFamily || 'sans-serif'}`
    ctx.fillStyle = properties.fontColor || '#ffffff'

    const text = properties.text || 'Text'
    const lines = text.split('\n')
    const totalHeight = lines.length * lineHeight

    const startY = dp.y + (dh - totalHeight) / 2 + lineHeight / 2

    lines.forEach((line, i) => {
      const metrics = ctx.measureText(line)
      const textWidth = metrics.width
      const textX = dp.x + (dw - textWidth) / 2
      ctx.textBaseline = 'middle'
      ctx.fillText(line, textX, startY + i * lineHeight)
    })
  }

  if (isSelected && type !== 'arrow') {
    ctx.strokeStyle = '#3b82f6'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 5])
    ctx.strokeRect(dp.x - 2, dp.y - 2, dw + 4, dh + 4)
  }

  ctx.restore()
}

function renderHandles(
  ctx: CanvasRenderingContext2D,
  handles: HandlePosition[],
  transform: CoordinateTransform
) {
  ctx.fillStyle = '#3b82f6'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1

  handles.forEach((handle) => {
    const dp = toDisplay(handle.x, handle.y, transform)
    if (handle.type === 'arrow-start' || handle.type === 'arrow-end') {
      ctx.beginPath()
      ctx.arc(dp.x, dp.y, HANDLE_SIZE / 2 + 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else {
      ctx.fillRect(dp.x - HANDLE_SIZE / 2, dp.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE)
      ctx.strokeRect(dp.x - HANDLE_SIZE / 2, dp.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE)
    }
  })
}
