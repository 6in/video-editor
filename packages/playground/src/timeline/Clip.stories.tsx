import type { Meta, StoryObj } from '@storybook/react-vite'
import { Clip } from '@movie-editor/components'

const meta = {
  title: 'Timeline/Clip',
  component: Clip,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['video', 'audio', 'text', 'arrow', 'rect'],
    },
    duration: { control: 'number', min: 1, max: 60 },
    zoom: { control: 'number', min: 10, max: 200 },
  },
} satisfies Meta<typeof Clip>

export default meta
type Story = StoryObj<typeof meta>

export const Video: Story = {
  args: {
    id: '1',
    type: 'video',
    startTime: 0,
    duration: 10,
    zoom: 50,
    name: 'Sample Video.mp4',
  },
}

export const Audio: Story = {
  args: {
    id: '2',
    type: 'audio',
    startTime: 0,
    duration: 15,
    zoom: 50,
    name: 'Background Music.mp3',
  },
}

export const Text: Story = {
  args: {
    id: '3',
    type: 'text',
    startTime: 0,
    duration: 5,
    zoom: 50,
    name: 'Title Text',
  },
}

export const Arrow: Story = {
  args: {
    id: '4',
    type: 'arrow',
    startTime: 0,
    duration: 3,
    zoom: 50,
    name: 'Arrow',
  },
}

export const Rect: Story = {
  args: {
    id: '5',
    type: 'rect',
    startTime: 0,
    duration: 8,
    zoom: 50,
    name: 'Highlight Box',
  },
}

export const Selected: Story = {
  args: {
    id: '6',
    type: 'video',
    startTime: 0,
    duration: 10,
    zoom: 50,
    name: 'Selected Clip',
    isSelected: true,
  },
}

export const Short: Story = {
  args: {
    id: '7',
    type: 'video',
    startTime: 0,
    duration: 1,
    zoom: 100,
    name: 'Short',
  },
}

export const Long: Story = {
  args: {
    id: '8',
    type: 'audio',
    startTime: 0,
    duration: 60,
    zoom: 20,
    name: 'Long Audio Track',
  },
}
