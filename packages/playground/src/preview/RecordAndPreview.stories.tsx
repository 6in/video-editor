import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordAndPreview } from '@movie-editor/app'

const meta: Meta<typeof RecordAndPreview> = {
  title: 'Preview/RecordAndPreview',
  component: RecordAndPreview,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof RecordAndPreview>

export const Default: Story = {}
