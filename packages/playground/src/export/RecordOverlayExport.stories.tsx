import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { ScreenRecorder, CanvasPreview, OverlayEditor, ExportButton, videoManager, type Overlay, type RecordingResult } from '@movie-editor/app'

const meta: Meta = {
  title: 'Export/RecordOverlayExport',
  parameters: {
    layout: 'centered',
  },
}

export default meta

function RecordOverlayExportDemo() {
  const [recording, setRecording] = useState<RecordingResult | null>(null)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Overlay[]>([
    {
      id: 'arrow-1',
      type: 'arrow',
      x: 50,
      y: 50,
      width: 200,
      height: 100,
      properties: {
        x1: 0,
        y1: 0,
        x2: 200,
        y2: 100,
        arrowColor: '#00ff00',
        arrowWidth: 4,
      },
    },
    {
      id: 'text-1',
      type: 'text',
      x: 300,
      y: 150,
      width: 200,
      height: 50,
      properties: {
        text: 'Hello!',
        fontSize: 32,
        fontColor: '#ffffff',
      },
    },
  ])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)

  const width = 640
  const height = 360

  const handleRecordingComplete = async (result: RecordingResult & { fileName: string }) => {
    setRecording(result)
    const id = `recording-${Date.now()}`
    await videoManager.loadVideo(id, result.blob)
    setVideoId(id)
  }

  const handleOverlayUpdate = (id: string, updates: Partial<Overlay>) => {
    setOverlays(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o))
  }

  const addOverlay = (type: 'rect' | 'arrow' | 'text') => {
    const newOverlay: Overlay = {
      id: `${type}-${Date.now()}`,
      type,
      x: 100 + Math.random() * 200,
      y: 100 + Math.random() * 100,
      width: 150,
      height: 80,
      properties: type === 'rect'
        ? { strokeColor: '#ff0000', strokeWidth: 3, fillColor: 'rgba(255,0,0,0.2)', borderRadius: 8 }
        : type === 'arrow'
        ? { x1: 0, y1: 0, x2: 150, y2: 80, arrowColor: '#ffff00', arrowWidth: 4 }
        : { text: 'New Text', fontSize: 24, fontColor: '#ffffff' },
    }
    setOverlays(prev => [...prev, newOverlay])
  }

  return (
    <div className="flex flex-col gap-4 p-4 bg-gray-900 rounded-lg">
      <h2 className="text-white text-lg font-bold">録画 → オーバーレイ → エクスポート</h2>

      <ScreenRecorder
        projectId="export-test"
        onRecordingComplete={handleRecordingComplete}
      />

      {videoId && (
        <>
          <div className="flex gap-2">
            <button
              onClick={() => addOverlay('rect')}
              className="px-3 py-1 bg-red-600 text-white rounded text-sm"
            >
              + 矩形
            </button>
            <button
              onClick={() => addOverlay('arrow')}
              className="px-3 py-1 bg-yellow-600 text-white rounded text-sm"
            >
              + 矢印
            </button>
            <button
              onClick={() => addOverlay('text')}
              className="px-3 py-1 bg-blue-600 text-white rounded text-sm"
            >
              + テキスト
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-3 py-1 bg-gray-600 text-white rounded text-sm"
            >
              {isPlaying ? '停止' : '再生'}
            </button>
          </div>

          <div className="relative bg-black rounded-lg overflow-hidden" style={{ width, height }}>
            <CanvasPreview
              videoId={videoId}
              currentTime={currentTime}
              isPlaying={isPlaying}
              width={width}
              height={height}
              onTimeUpdate={setCurrentTime}
              onEnded={() => setIsPlaying(false)}
            />
            <OverlayEditor
              overlays={overlays}
              selectedId={selectedId}
              width={width}
              height={height}
              onSelect={setSelectedId}
              onUpdate={handleOverlayUpdate}
            />
          </div>

          <ExportButton
            videoBlob={recording?.blob || null}
            overlays={overlays}
            duration={recording?.duration || 0}
          />
        </>
      )}
    </div>
  )
}

export const Default: StoryObj = {
  render: () => <RecordOverlayExportDemo />,
}
