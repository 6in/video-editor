import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { Timeline } from '@movie-editor/components'
import type { Track } from '@movie-editor/components/timeline'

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
    name: 'Background Music',
    clips: [],
    muted: false,
    visible: true,
  },
  {
    id: 'track-3',
    type: 'video',
    name: 'Video 2',
    clips: [],
    muted: false,
    visible: true,
  },
  {
    id: 'track-4',
    type: 'overlay',
    name: 'Overlay Track 1',
    clips: [],
    muted: false,
    visible: true,
  },
]

const meta = {
  title: 'Timeline/Timeline',
  component: Timeline,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    duration: { control: 'number', min: 10, max: 300 },
    zoom: { control: 'number', min: 10, max: 200 },
  },
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    tracks: sampleTracks,
    duration: 60,
    currentTime: 0,
    zoom: 30,
    isPlaying: false,
  },
  render: (args) => <Demo {...args} />,
}

export const Playing: Story = {
  args: {
    tracks: sampleTracks,
    duration: 60,
    currentTime: 5,
    zoom: 30,
    isPlaying: true,
  },
  render: (args) => <Demo {...args} />,
}

export const HighZoom: Story = {
  args: {
    tracks: sampleTracks,
    duration: 30,
    currentTime: 10,
    zoom: 100,
    isPlaying: false,
  },
  render: (args) => <Demo {...args} />,
}

export const LowZoom: Story = {
  args: {
    tracks: sampleTracks,
    duration: 300,
    currentTime: 60,
    zoom: 20,
    isPlaying: false,
  },
  render: (args) => <Demo {...args} />,
}

export const SingleTrack: Story = {
  args: {
    tracks: [sampleTracks[0]],
    duration: 30,
    currentTime: 5,
    zoom: 50,
    isPlaying: false,
  },
  render: (args) => <Demo {...args} />,
}

export const OverlayTracks: Story = {
  args: {
    tracks: [
      {
        id: 'track-1',
        type: 'video',
        name: 'Video',
        clips: [],
        muted: false,
        visible: true,
      },
      {
        id: 'track-2',
        type: 'overlay',
        name: 'Overlay 1',
        clips: [],
        muted: false,
        visible: true,
      },
      {
        id: 'track-3',
        type: 'overlay',
        name: 'Overlay 2',
        clips: [],
        muted: false,
        visible: true,
      },
    ],
    duration: 30,
    currentTime: 5,
    zoom: 50,
    isPlaying: false,
  },
  render: (args) => <Demo {...args} />,
}

function Demo({ duration, zoom, isPlaying }: Parameters<typeof Timeline>[0]) {
  const [currentTime, setCurrentTime] = useState(0)

  return (
    <div className="w-full h-screen bg-gray-900 flex flex flex-col p-4">
      <div className="text-white mb-4">
        Drag playhead • Scroll • Alt+Wheel for zoom (TODO) • Space for play/pause
      </div>
      <div className="flex-1 overflow-hidden">
        <Timeline
          tracks={sampleTracks}
          duration={duration}
          zoom={zoom}
          currentTime={currentTime}
          isPlaying={isPlaying}
          onTimeChange={setCurrentTime}
        />
      </div>
    </div>
  )
}
