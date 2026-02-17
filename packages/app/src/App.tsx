import type { Track, AppScreen } from '@/types'
import { useUIStore } from '@/stores'
import { Timeline } from '@movie-editor/components'

const sampleTracks: Track[] = [
  {
    id: 'track-1',
    type: 'video',
    name: 'Video 1',
    clips: [],
    muted: false,
    visible: true,
  },
  {
    id: 'track-2',
    type: 'audio',
    name: 'Audio 1',
    clips: [],
    muted: false,
    visible: true,
  },
]
export default function App() {
  const { screen, setScreen } = useUIStore()

  return (
    <div className="h-screen w-screen bg-editor-bg overflow-hidden">
      <header className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700">
        <h1 className="text-lg text-white">
          📦 Movie Editor
        </h1>
      {
        <button
          onClick={() => setScreen('project-list')}
          title="Back"
          className="px-3 py-1 text-sm text-gray-400 hover:text-white transition-colors"
        >
          Back
        </button>
      </header>

      <div className="flex-1 p-4" style={{ height: 'calc(100vh - 72px)' }}>
        <Timeline
          tracks={sampleTracks}
          duration={60}
          currentTime={0}
          zoom={30}
          isPlaying={false}
        />
      </div>
    </div>
  )
}
