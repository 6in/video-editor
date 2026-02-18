import { useState } from 'react'
import { ScreenRecorder } from './components/ScreenRecorder'
import { CanvasPreview } from './components/CanvasPreview'
import { OverlayEditor } from './components/OverlayEditor'
import { ExportButton } from './components/ExportButton'
import { videoManager } from './lib/video-manager'
import { type RecordingResult } from './lib/recorder'
import type { Overlay } from './components/OverlayEditor/types'

function App() {
  const [recording, setRecording] = useState<RecordingResult | null>(null)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Overlay[]>([])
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
    <div className="min-h-screen bg-gray-900 p-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-white text-2xl font-bold mb-4">Video Editor - Export Test</h1>

        <div className="mb-4">
          <ScreenRecorder
            projectId="test"
            onRecordingComplete={handleRecordingComplete}
          />
        </div>

        {videoId && (
          <>
            <div className="flex gap-2 mb-4">
              <button onClick={() => addOverlay('rect')} className="px-3 py-1 bg-red-600 text-white rounded">+ 矩形</button>
              <button onClick={() => addOverlay('arrow')} className="px-3 py-1 bg-yellow-600 text-white rounded">+ 矢印</button>
              <button onClick={() => addOverlay('text')} className="px-3 py-1 bg-blue-600 text-white rounded">+ テキスト</button>
              <button onClick={() => setIsPlaying(!isPlaying)} className="px-3 py-1 bg-gray-600 text-white rounded">{isPlaying ? '停止' : '再生'}</button>
            </div>

            <div className="relative bg-black rounded-lg overflow-hidden mb-4" style={{ width, height }}>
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
    </div>
  )
}

export default App
