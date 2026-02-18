import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScreenRecorder } from '@movie-editor/app'

const meta: Meta<typeof ScreenRecorder> = {
  title: 'Recorder/ScreenRecorder',
  component: ScreenRecorder,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof ScreenRecorder>

export const Default: Story = {
  args: {
    projectId: 'test-project',
    onRecordingComplete: (result) => {
      console.log('Recording complete:', result)
    },
  },
}
