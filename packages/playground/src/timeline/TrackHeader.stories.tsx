import type { Meta, StoryObj } from '@storybook/react-vite'
import { TrackHeader } from '@movie-editor/components'

const meta = {
  title: 'Timeline/TrackHeader',
  component: TrackHeader,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['video', 'audio', 'overlay'],
    },
  },
} satisfies Meta<typeof TrackHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Video: Story = {
  args: {
    name: 'Video 1',
    type: 'video',
    muted: false,
    visible: true,
  },
}

export const Audio: Story = {
  args: {
    name: 'Audio 1',
    type: 'audio',
    muted: false,
    visible: true,
  },
}

export const Overlay: Story = {
  args: {
    name: 'Overlay 1',
    type: 'overlay',
    visible: true,
  },
}

export const Muted: Story = {
  args: {
    name: 'Muted Track',
    type: 'audio',
    muted: true,
    visible: true,
  },
}

export const Hidden: Story = {
  args: {
    name: 'Hidden Track',
    type: 'video',
    muted: false,
    visible: false,
  },
}

export const LongName: Story = {
  args: {
    name: 'Very Long Track Name That Should Be Truncated',
    type: 'video',
  },
}
