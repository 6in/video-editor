import type { Meta, StoryObj } from '@storybook/react-vite'
import { TrackLane } from '@movie-editor/components'
import type { ClipData } from '@movie-editor/components'

const meta = {
  title: 'Timeline/TrackLane',
  component: TrackLane,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    zoom: { control: 'number', min: 10, max: 200 },
  },
} satisfies Meta<typeof TrackLane>

export default meta
type Story = StoryObj<typeof meta>

const sampleClips: ClipData[] = [
  {
    id: '1',
    trackId: 'track-1',
    type: 'video',
    startTime: 0,
    duration: 10,
    sourceOffset: 0,
    sourceFileId: 'media-1',
  },
  {
    id: '2',
    trackId: 'track-1',
    type: 'video',
    startTime: 12,
    duration: 8,
    sourceOffset: 0,
    sourceFileId: 'media-2',
  },
  {
    id: '3',
    trackId: 'track-1',
    type: 'video',
    startTime: 25,
    duration: 15,
    sourceOffset: 0,
    sourceFileId: 'media-3',
  },
]

const mixedClips: ClipData[] = [
  {
    id: '1',
    trackId: 'track-1',
    type: 'video',
    startTime: 0,
    duration: 20,
    sourceOffset: 0,
    sourceFileId: 'media-1',
  },
  {
    id: '2',
    trackId: 'track-1',
    type: 'text',
    startTime: 5,
    duration: 5,
    sourceOffset: 0,
    sourceFileId: '',
  },
  {
    id: '3',
    trackId: 'track-1',
    type: 'arrow',
    startTime: 15,
    duration: 3,
    sourceOffset: 0,
    sourceFileId: '',
  },
]

export const Default: Story = {
  args: {
    trackId: 'track-1',
    clips: sampleClips,
    zoom: 50,
    duration: 60,
  },
}

export const Empty: Story = {
  args: {
    trackId: 'track-1',
    clips: [],
    zoom: 50,
    duration: 60,
  },
}

export const MixedClips: Story = {
  args: {
    trackId: 'track-1',
    clips: mixedClips,
    zoom: 50,
    duration: 30,
  },
}

export const WithSelection: Story = {
  args: {
    trackId: 'track-1',
    clips: sampleClips,
    zoom: 50,
    duration: 60,
    selectedClipId: '2',
  },
}

export const HighZoom: Story = {
  args: {
    trackId: 'track-1',
    clips: sampleClips,
    zoom: 150,
    duration: 60,
  },
}

export const LowZoom: Story = {
  args: {
    trackId: 'track-1',
    clips: sampleClips,
    zoom: 20,
    duration: 60,
  },
}
