import { useRef, useState, useCallback, useEffect, useMemo } from 'react'
import type { Overlay, OverlayEditorProps, HandlePosition } from './types'
import { getDisplayArea, ratioToDisplay, displayToRatio, ratioToDisplaySize, round6, type DisplayArea } from '@/lib/coordinates'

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
  onDragEnd,
  onDoubleClick,
  cropRegion,
  cropMode,
  onCropUpdate,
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
  const [cropDragState, setCropDragState] = useState<{
    type: 'move' | 'resize'
    startX: number
    startY: number
    cropStart: { x: number; y: number; width: number; height: number }
    handleType?: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
  } | null>(null)

  const area = useMemo(
    () => getDisplayArea(width, height, videoWidth, videoHeight),
    [width, height, videoWidth, videoHeight]
  )

  const minW = useMemo(() => round6(MIN_SIZE_DISPLAY / area.width), [area])
  const minH = useMemo(() => round6(MIN_SIZE_DISPLAY / area.height), [area])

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

  const getCropHandles = useCallback((cr: { x: number; y: number; width: number; height: number }) => {
    return [
      { x: cr.x, y: cr.y, cursor: 'nw-resize', type: 'nw' as const },
      { x: cr.x + cr.width / 2, y: cr.y, cursor: 'n-resize', type: 'n' as const },
      { x: cr.x + cr.width, y: cr.y, cursor: 'ne-resize', type: 'ne' as const },
      { x: cr.x + cr.width, y: cr.y + cr.height / 2, cursor: 'e-resize', type: 'e' as const },
      { x: cr.x + cr.width, y: cr.y + cr.height, cursor: 'se-resize', type: 'se' as const },
      { x: cr.x + cr.width / 2, y: cr.y + cr.height, cursor: 's-resize', type: 's' as const },
      { x: cr.x, y: cr.y + cr.height, cursor: 'sw-resize', type: 'sw' as const },
      { x: cr.x, y: cr.y + cr.height / 2, cursor: 'w-resize', type: 'w' as const },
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
      renderOverlay(ctx, overlay, isSelected, area)

      if (isSelected && !cropMode) {
        renderHandles(ctx, getHandles(overlay), area)
      }
    })

    if (cropRegion) {
      renderCropOverlay(ctx, cropRegion, area, width, height, cropMode ?? false, getCropHandles)
    }
  }, [overlays, selectedId, width, height, getHandles, area, cropRegion, cropMode, getCropHandles])

  useEffect(() => {
    render()
  }, [render])

  const getOverlayAt = useCallback((rx: number, ry: number): Overlay | null => {
    for (let i = overlays.length - 1; i >= 0; i--) {
      const o = overlays[i]
      if (rx >= o.x && rx <= o.x + o.width && ry >= o.y && ry <= o.y + o.height) {
        return o
      }
    }
    return null
  }, [overlays])

  const getHandleAt = useCallback((overlay: Overlay, rx: number, ry: number): HandlePosition | null => {
    const hitW = round6(HANDLE_SIZE / area.width)
    const hitH = round6(HANDLE_SIZE / area.height)
    for (const handle of getHandles(overlay)) {
      if (Math.abs(rx - handle.x) <= hitW && Math.abs(ry - handle.y) <= hitH) {
        return handle
      }
    }
    return null
  }, [getHandles, area])

  const getCropHandleAt = useCallback((cr: { x: number; y: number; width: number; height: number }, rx: number, ry: number) => {
    const hitW = round6(HANDLE_SIZE / area.width)
    const hitH = round6(HANDLE_SIZE / area.height)
    for (const handle of getCropHandles(cr)) {
      if (Math.abs(rx - handle.x) <= hitW && Math.abs(ry - handle.y) <= hitH) {
        return handle
      }
    }
    return null
  }, [getCropHandles, area])

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const r = displayToRatio(e.clientX - rect.left, e.clientY - rect.top, area)

    // Crop mode: handle crop interaction
    if (cropMode && cropRegion && onCropUpdate) {
      const cropHandle = getCropHandleAt(cropRegion, r.x, r.y)
      if (cropHandle) {
        setCropDragState({
          type: 'resize',
          startX: r.x,
          startY: r.y,
          cropStart: { ...cropRegion },
          handleType: cropHandle.type,
        })
        return
      }
      if (r.x >= cropRegion.x && r.x <= cropRegion.x + cropRegion.width &&
          r.y >= cropRegion.y && r.y <= cropRegion.y + cropRegion.height) {
        setCropDragState({
          type: 'move',
          startX: r.x,
          startY: r.y,
          cropStart: { ...cropRegion },
        })
        return
      }
      return
    }

    // Normal overlay interaction
    const selected = selectedId ? overlays.find(o => o.id === selectedId) : null

    if (selected) {
      const handle = getHandleAt(selected, r.x, r.y)
      if (handle) {
        if (handle.type === 'arrow-start' || handle.type === 'arrow-end') {
          setDragState({
            type: 'arrow',
            overlayId: selected.id,
            startX: r.x,
            startY: r.y,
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
            startX: r.x,
            startY: r.y,
            overlayStart: { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
            handleType: handle.type,
          })
        }
        return
      }
    }

    const overlay = getOverlayAt(r.x, r.y)
    if (overlay) {
      onSelect(overlay.id)
      setDragState({
        type: 'move',
        overlayId: overlay.id,
        startX: r.x,
        startY: r.y,
        overlayStart: { x: overlay.x, y: overlay.y, width: overlay.width, height: overlay.height },
      })
    } else {
      onSelect(null)
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    // Crop drag
    if (cropDragState && cropRegion && onCropUpdate) {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const r = displayToRatio(e.clientX - rect.left, e.clientY - rect.top, area)
      const deltaX = r.x - cropDragState.startX
      const deltaY = r.y - cropDragState.startY
      const cs = cropDragState.cropStart

      if (cropDragState.type === 'move') {
        onCropUpdate({
          x: round6(Math.max(0, Math.min(1 - cs.width, cs.x + deltaX))),
          y: round6(Math.max(0, Math.min(1 - cs.height, cs.y + deltaY))),
          width: cs.width,
          height: cs.height,
        })
      } else if (cropDragState.type === 'resize' && cropDragState.handleType) {
        const ht = cropDragState.handleType
        let nx = cs.x, ny = cs.y, nw = cs.width, nh = cs.height

        if (ht.includes('w')) { nx = Math.min(cs.x + deltaX, cs.x + cs.width - minW); nw = cs.width - (nx - cs.x) }
        if (ht.includes('e')) { nw = Math.max(minW, cs.width + deltaX) }
        if (ht.includes('n')) { ny = Math.min(cs.y + deltaY, cs.y + cs.height - minH); nh = cs.height - (ny - cs.y) }
        if (ht.includes('s')) { nh = Math.max(minH, cs.height + deltaY) }

        nx = Math.max(0, nx); ny = Math.max(0, ny)
        nw = Math.min(nw, 1 - nx); nh = Math.min(nh, 1 - ny)

        onCropUpdate({ x: round6(nx), y: round6(ny), width: round6(nw), height: round6(nh) })
      }
      return
    }

    if (!dragState) return

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const r = displayToRatio(e.clientX - rect.left, e.clientY - rect.top, area)
    const deltaX = r.x - dragState.startX
    const deltaY = r.y - dragState.startY

    if (dragState.type === 'move') {
      const newX = round6(Math.max(0, Math.min(1 - dragState.overlayStart.width, dragState.overlayStart.x + deltaX)))
      const newY = round6(Math.max(0, Math.min(1 - dragState.overlayStart.height, dragState.overlayStart.y + deltaY)))
      onUpdate(dragState.overlayId, { x: newX, y: newY })
    } else if (dragState.type === 'resize' && dragState.handleType) {
      const { handleType, overlayStart } = dragState
      let newX = overlayStart.x
      let newY = overlayStart.y
      let newW = overlayStart.width
      let newH = overlayStart.height

      if (handleType.includes('w')) {
        newX = Math.min(overlayStart.x + deltaX, overlayStart.x + overlayStart.width - minW)
        newW = overlayStart.width - (newX - overlayStart.x)
      }
      if (handleType.includes('e')) {
        newW = Math.max(minW, overlayStart.width + deltaX)
      }
      if (handleType.includes('n')) {
        newY = Math.min(overlayStart.y + deltaY, overlayStart.y + overlayStart.height - minH)
        newH = overlayStart.height - (newY - overlayStart.y)
      }
      if (handleType.includes('s')) {
        newH = Math.max(minH, overlayStart.height + deltaY)
      }

      newX = Math.max(0, newX)
      newY = Math.max(0, newY)
      newW = Math.min(newW, 1 - newX)
      newH = Math.min(newH, 1 - newY)

      onUpdate(dragState.overlayId, {
        x: round6(newX), y: round6(newY),
        width: round6(newW), height: round6(newH),
      })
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
          newAbsX1 = Math.max(0, Math.min(1, absX1 + deltaX))
          newAbsY1 = Math.max(0, Math.min(1, absY1 + deltaY))
        } else {
          newAbsX2 = Math.max(0, Math.min(1, absX2 + deltaX))
          newAbsY2 = Math.max(0, Math.min(1, absY2 + deltaY))
        }

        const minRX = Math.min(newAbsX1, newAbsX2)
        const minRY = Math.min(newAbsY1, newAbsY2)
        const maxRX = Math.max(newAbsX1, newAbsX2)
        const maxRY = Math.max(newAbsY1, newAbsY2)

        onUpdate(dragState.overlayId, {
          x: round6(minRX),
          y: round6(minRY),
          width: round6(Math.max(minW, maxRX - minRX)),
          height: round6(Math.max(minH, maxRY - minRY)),
          properties: {
            ...overlay.properties,
            x1: round6(newAbsX1 - minRX),
            y1: round6(newAbsY1 - minRY),
            x2: round6(newAbsX2 - minRX),
            y2: round6(newAbsY2 - minRY),
          },
        })
      }
    }
  }

  const handleMouseUp = () => {
    if (cropDragState) {
      setCropDragState(null)
      return
    }
    if (dragState && onDragEnd) {
      const before: Partial<Overlay> = {
        x: dragState.overlayStart.x,
        y: dragState.overlayStart.y,
        width: dragState.overlayStart.width,
        height: dragState.overlayStart.height,
      }
      if (dragState.propertiesStart) {
        const current = overlays.find(o => o.id === dragState.overlayId)
        if (current) {
          before.properties = { ...current.properties, ...dragState.propertiesStart }
        }
      }
      onDragEnd(dragState.overlayId, before)
    }
    setDragState(null)
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const r = displayToRatio(e.clientX - rect.left, e.clientY - rect.top, area)
    const overlay = getOverlayAt(r.x, r.y)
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
      style={{ cursor: (dragState || cropDragState) ? 'grabbing' : cropMode ? 'crosshair' : 'default' }}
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
  area: DisplayArea
) {
  const { type, x, y, width: w, height: h, properties } = overlay
  const dp = ratioToDisplay(x, y, area)
  const dw = w * area.width
  const dh = h * area.height

  ctx.save()

  if (type === 'rect') {
    ctx.strokeStyle = properties.strokeColor || '#ffffff'
    ctx.lineWidth = ratioToDisplaySize(properties.strokeWidth || 0.005, area)
    const radius = ratioToDisplaySize(properties.borderRadius || 0, area)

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
    const lineWidth = ratioToDisplaySize(properties.arrowWidth || 0.0035, area)
    const color = properties.arrowColor || '#ffffff'
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const x1 = properties.x1 ?? 0
    const y1 = properties.y1 ?? 0
    const x2 = properties.x2 ?? w
    const y2 = properties.y2 ?? h

    const dp1 = ratioToDisplay(x + x1, y + y1, area)
    const dp2 = ratioToDisplay(x + x2, y + y2, area)

    const angle = Math.atan2(dp2.y - dp1.y, dp2.x - dp1.x)
    const headLength = Math.max(18, lineWidth * 5)
    const headAngle = Math.PI / 7
    const indentFactor = 0.7

    // Chevron arrowhead points
    const tipX = dp2.x
    const tipY = dp2.y
    const wing1X = tipX - headLength * Math.cos(angle - headAngle)
    const wing1Y = tipY - headLength * Math.sin(angle - headAngle)
    const wing2X = tipX - headLength * Math.cos(angle + headAngle)
    const wing2Y = tipY - headLength * Math.sin(angle + headAngle)
    const indentX = tipX - (headLength * indentFactor) * Math.cos(angle)
    const indentY = tipY - (headLength * indentFactor) * Math.sin(angle)

    // Shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetX = 2
    ctx.shadowOffsetY = 2

    // Stroke outline (drawn first, behind the fill)
    const strokeColor = properties.arrowStrokeColor
    const strokeWidth = properties.arrowStrokeWidth
    if (strokeColor && strokeWidth) {
      const strokePx = ratioToDisplaySize(strokeWidth, area)
      ctx.strokeStyle = strokeColor
      ctx.fillStyle = strokeColor
      ctx.lineWidth = lineWidth + strokePx * 2

      ctx.beginPath()
      ctx.moveTo(dp1.x, dp1.y)
      ctx.lineTo(indentX, indentY)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(wing1X, wing1Y)
      ctx.lineTo(indentX, indentY)
      ctx.lineTo(wing2X, wing2Y)
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = strokePx * 2
      ctx.stroke()
    }

    // Main color layer
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = lineWidth

    // Shaft (from start to indent point)
    ctx.beginPath()
    ctx.moveTo(dp1.x, dp1.y)
    ctx.lineTo(indentX, indentY)
    ctx.stroke()

    // Chevron arrowhead (filled polygon)
    ctx.beginPath()
    ctx.moveTo(tipX, tipY)
    ctx.lineTo(wing1X, wing1Y)
    ctx.lineTo(indentX, indentY)
    ctx.lineTo(wing2X, wing2Y)
    ctx.closePath()
    ctx.fill()

    // Reset shadow
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
  } else if (type === 'text') {
    const fontSize = ratioToDisplaySize(properties.fontSize || 0.04, area)
    const lineHeight = fontSize * 1.2
    ctx.font = `${fontSize}px ${properties.fontFamily || 'sans-serif'}`
    ctx.textBaseline = 'middle'

    const text = properties.text || 'Text'
    const lines = text.split('\n')
    const totalHeight = lines.length * lineHeight

    const startY = dp.y + (dh - totalHeight) / 2 + lineHeight / 2

    if (properties.textStrokeColor && properties.textStrokeWidth) {
      ctx.strokeStyle = properties.textStrokeColor
      ctx.lineWidth = ratioToDisplaySize(properties.textStrokeWidth, area)
      ctx.lineJoin = 'round'
      lines.forEach((line: string, i: number) => {
        const metrics = ctx.measureText(line)
        const textX = dp.x + (dw - metrics.width) / 2
        ctx.strokeText(line, textX, startY + i * lineHeight)
      })
    }

    ctx.fillStyle = properties.fontColor || '#ffffff'
    lines.forEach((line: string, i: number) => {
      const metrics = ctx.measureText(line)
      const textX = dp.x + (dw - metrics.width) / 2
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
  area: DisplayArea
) {
  ctx.fillStyle = '#3b82f6'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1

  handles.forEach((handle) => {
    const dp = ratioToDisplay(handle.x, handle.y, area)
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

function renderCropOverlay(
  ctx: CanvasRenderingContext2D,
  cropRegion: { x: number; y: number; width: number; height: number },
  area: DisplayArea,
  canvasWidth: number,
  canvasHeight: number,
  isCropMode: boolean,
  getCropHandles: (cr: { x: number; y: number; width: number; height: number }) => { x: number; y: number; cursor: string; type: string }[],
) {
  const dp = ratioToDisplay(cropRegion.x, cropRegion.y, area)
  const dw = cropRegion.width * area.width
  const dh = cropRegion.height * area.height

  ctx.save()

  // Draw semi-transparent mask outside crop area
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
  // Top
  ctx.fillRect(0, 0, canvasWidth, dp.y)
  // Bottom
  ctx.fillRect(0, dp.y + dh, canvasWidth, canvasHeight - (dp.y + dh))
  // Left
  ctx.fillRect(0, dp.y, dp.x, dh)
  // Right
  ctx.fillRect(dp.x + dw, dp.y, canvasWidth - (dp.x + dw), dh)

  // Draw crop border
  ctx.strokeStyle = isCropMode ? '#f59e0b' : '#ffffff'
  ctx.lineWidth = 2
  ctx.setLineDash(isCropMode ? [] : [6, 4])
  ctx.strokeRect(dp.x, dp.y, dw, dh)
  ctx.setLineDash([])

  // Draw rule-of-thirds guides when in crop mode
  if (isCropMode) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.lineWidth = 1
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath()
      ctx.moveTo(dp.x + (dw * i) / 3, dp.y)
      ctx.lineTo(dp.x + (dw * i) / 3, dp.y + dh)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(dp.x, dp.y + (dh * i) / 3)
      ctx.lineTo(dp.x + dw, dp.y + (dh * i) / 3)
      ctx.stroke()
    }
  }

  // Draw dimension label
  ctx.fillStyle = isCropMode ? '#f59e0b' : '#ffffff'
  ctx.font = '11px monospace'
  ctx.textBaseline = 'bottom'
  const label = `${Math.round(cropRegion.width * 100)}% × ${Math.round(cropRegion.height * 100)}%`
  ctx.fillText(label, dp.x + 4, dp.y - 4)

  // Draw resize handles when in crop mode
  if (isCropMode) {
    const CROP_HANDLE = 10
    ctx.fillStyle = '#f59e0b'
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1
    for (const handle of getCropHandles(cropRegion)) {
      const hdp = ratioToDisplay(handle.x, handle.y, area)
      ctx.fillRect(hdp.x - CROP_HANDLE / 2, hdp.y - CROP_HANDLE / 2, CROP_HANDLE, CROP_HANDLE)
      ctx.strokeRect(hdp.x - CROP_HANDLE / 2, hdp.y - CROP_HANDLE / 2, CROP_HANDLE, CROP_HANDLE)
    }
  }

  ctx.restore()
}
