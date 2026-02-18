import type { Meta, StoryObj } from '@storybook/react-vite'
import { VideoPreview } from '@movie-editor/components'

const meta = {
  title: 'Preview/VideoPreview',
  component: VideoPreview,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[640px] h-[360px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof VideoPreview>

export default meta
type Story = StoryObj<typeof meta>

export const NoVideo: Story = {
  args: {
    currentTime: 0,
    isPlaying: false,
  },
}

export const Paused: Story = {
  args: {
    src: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    currentTime: 0,
    isPlaying: false,
  },
}

export const Playing: Story = {
  args: {
    src: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    currentTime: 0,
    isPlaying: true,
  },
}
