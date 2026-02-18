import type { Meta, StoryObj } from '@storybook/react-vite'
import { CanvasPreview } from '@movie-editor/app'

const meta: Meta<typeof CanvasPreview> = {
  title: 'Preview/CanvasPreview',
  component: CanvasPreview,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof CanvasPreview>

export const Default: Story = {
  args: {
    videoId: 'test-video',
    currentTime: 0,
    isPlaying: false,
    width: 640,
    height: 360,
  },
}
