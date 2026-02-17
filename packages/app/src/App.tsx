import { useState } from 'react'
import type { AppScreen } from '@/types'

function App() {
  const [screen] = useState<AppScreen>('project-list')

  return (
    <div className="h-screen w-screen bg-editor-bg overflow-hidden">
      {screen === 'project-list' && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h1 className="text-3xl font-semibold text-blue-400 mb-4">🎬 Movie Editor</h1>
            <p className="text-secondary">React + Zustand + FFmpeg.wasm</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
