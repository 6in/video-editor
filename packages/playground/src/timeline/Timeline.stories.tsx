import type { Meta, StoryObj } from '@storybook/react'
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
]

const meta = {
  title: 'Timeline/Timeline',
  component: Timeline,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    tracks: sampleTracks,
    duration: 60,
    currentTime: 5,
    zoom: 30,
    isPlaying: false,
  },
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

export const HighZoom: Story = {
  args: {
    tracks: sampleTracks,
    duration: 30,
    currentTime: 10,
    zoom: 100,
    isPlaying: false,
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