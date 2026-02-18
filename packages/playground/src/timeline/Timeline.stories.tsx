import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Timeline } from '@movie-editor/components'
import type { Track } from '@movie-editor/components'

const sampleTracks: Track[] = [
  {
    id: 'track-1',
    type: 'video',
    name: 'Video 1',
    clips: [
      { id: 'clip-1', trackId: 'track-1', type: 'video', startTime: 0, duration: 10, sourceOffset: 0, sourceFileId: 'file-1' },
      { id: 'clip-2', trackId: 'track-1', type: 'video', startTime: 12, duration: 8, sourceOffset: 0, sourceFileId: 'file-2' },
    ],
    muted: false,
    visible: true,
  },
  {
    id: 'track-2',
    type: 'audio',
    name: 'Audio 1',
    clips: [
      { id: 'clip-3', trackId: 'track-2', type: 'audio', startTime: 0, duration: 30, sourceOffset: 0, sourceFileId: 'file-3' },
    ],
    muted: false,
    visible: true,
  },
  {
    id: 'track-3',
    type: 'overlay',
    name: 'Overlay 1',
    clips: [
      { id: 'clip-4', trackId: 'track-3', type: 'text', startTime: 5, duration: 5, sourceOffset: 0, sourceFileId: '' },
    ],
    muted: false,
    visible: true,
  },
  {
    id: 'track-4',
    type: 'overlay',
    name: 'Overlay 2',
    clips: [
      { id: 'clip-5', trackId: 'track-4', type: 'arrow', startTime: 8, duration: 4, sourceOffset: 0, sourceFileId: '' },
    ],
    muted: false,
    visible: true,
  },
  {
    id: 'track-5',
    type: 'overlay',
    name: 'Overlay 3',
    clips: [
      { id: 'clip-6', trackId: 'track-5', type: 'rect', startTime: 15, duration: 6, sourceOffset: 0, sourceFileId: '' },
    ],
    muted: false,
    visible: true,
  },
  {
    id: 'track-6',
    type: 'overlay',
    name: 'Overlay 4',
    clips: [
      { id: 'clip-7', trackId: 'track-6', type: 'text', startTime: 25, duration: 8, sourceOffset: 0, sourceFileId: '' },
    ],
    muted: false,
    visible: true,
  },
]

function InteractiveTimeline() {
  const [tracks, setTracks] = useState(sampleTracks)
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [currentTime, setCurrentTime] = useState(5)

  const handleClipMove = (clipId: string, newStartTime: number, newTrackId?: string) => {
    setTracks(prev => {
      if (newTrackId) {
        const clip = prev.flatMap(t => t.clips).find(c => c.id === clipId)
        if (!clip) return prev
        
        return prev.map(track => ({
          ...track,
          clips: track.id === newTrackId
            ? [...track.clips.filter(c => c.id !== clipId), { ...clip, startTime: newStartTime, trackId: newTrackId }]
            : track.clips.filter(c => c.id !== clipId),
        }))
      }
      
      return prev.map(track => ({
        ...track,
        clips: track.clips.map(clip => 
          clip.id === clipId ? { ...clip, startTime: newStartTime } : clip
        ),
      }))
    })
  }

  const handleClipTrim = (clipId: string, newStartTime: number, newDuration: number) => {
    setTracks(prev => prev.map(track => ({
      ...track,
      clips: track.clips.map(clip => 
        clip.id === clipId ? { ...clip, startTime: newStartTime, duration: newDuration } : clip
      ),
    })))
  }

  return (
    <div className="h-96">
      <Timeline
        tracks={tracks}
        duration={60}
        currentTime={currentTime}
        zoom={30}
        isPlaying={false}
        selectedClipId={selectedClipId}
        onClipSelect={setSelectedClipId}
        onTimeChange={setCurrentTime}
        onClipMove={handleClipMove}
        onClipTrim={handleClipTrim}
      />
      <div className="p-2 text-sm text-gray-500 bg-gray-800">
        Drag clips to move • Drag edges to trim • Click to select
      </div>
    </div>
  )
}

const meta = {
  title: 'Timeline/Timeline',
  component: Timeline,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof Timeline>

export const Default: Story = {
  render: () => <InteractiveTimeline />,
}

export const WithSelection: Story = {
  args: {
    tracks: sampleTracks,
    duration: 60,
    currentTime: 5,
    zoom: 30,
    isPlaying: false,
    selectedClipId: 'clip-1',
  },
}

export const Empty: Story = {
  args: {
    tracks: [
      { id: 't1', type: 'video', name: 'Video', clips: [], muted: false, visible: true },
      { id: 't2', type: 'audio', name: 'Audio', clips: [], muted: false, visible: true },
    ],
    duration: 60,
    currentTime: 0,
    zoom: 30,
    isPlaying: false,
  },
}