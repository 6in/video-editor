import { useEffect, useState } from 'react'
import { useProjectStore } from './stores/projectStore'
import { ProjectList } from './components/ProjectList'
import { ScreenRecorder } from './components/ScreenRecorder'
import { CanvasPreview } from './components/CanvasPreview'
import { OverlayEditor } from './components/OverlayEditor'
import { ExportButton } from './components/ExportButton'
import { videoManager } from './lib/video-manager'
import { type RecordingResult } from './lib/recorder'
import type { Overlay } from './components/OverlayEditor/types'
import { ArrowLeft, Save } from 'lucide-react'

function Editor() {
  const { currentProject, closeProject } = useProjectStore()
  const [recording, setRecording] = useState<RecordingResult | null>(null)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Overlay[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [isSaving, setIsSaving] = useState(false)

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

  const handleSave = async () => {
    setIsSaving(true)
    await new Promise(resolve => setTimeout(resolve, 500))
    setIsSaving(false)
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      <header className="bg-gray-800 border-b border-gray-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={closeProject}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            戻る
          </button>
          <h1 className="text-lg font-medium text-white">{currentProject?.name}</h1>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {isSaving ? '保存中...' : '保存'}
        </button>
      </header>

      <div className="flex-1 p-4 overflow-auto">
        <div className="max-w-4xl mx-auto">
          <div className="mb-4">
            <ScreenRecorder
              projectId={currentProject?.id || 'default'}
              onRecordingComplete={handleRecordingComplete}
            />
          </div>

          {videoId && (
            <>
              <div className="flex gap-2 mb-4">
                <button onClick={() => addOverlay('rect')} className="px-3 py-1 bg-red-600 text-white rounded text-sm">+ 矩形</button>
                <button onClick={() => addOverlay('arrow')} className="px-3 py-1 bg-yellow-600 text-white rounded text-sm">+ 矢印</button>
                <button onClick={() => addOverlay('text')} className="px-3 py-1 bg-blue-600 text-white rounded text-sm">+ テキスト</button>
                <button onClick={() => setIsPlaying(!isPlaying)} className="px-3 py-1 bg-gray-600 text-white rounded text-sm">
                  {isPlaying ? '停止' : '再生'}
                </button>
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
    </div>
  )
}

function App() {
  const { screen, loadProjects } = useProjectStore()

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  if (screen === 'project-list') {
    return <ProjectList />
  }

  return <Editor />
}

export default App
