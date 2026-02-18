import type { Meta, StoryObj } from '@storybook/react-vite'
import { Playhead } from '@movie-editor/components'

const meta = {
  title: 'Timeline/Playhead',
  component: Playhead,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    currentTime: { control: 'number', min: 0, max: 120 },
    zoom: { control: 'number', min: 10, max: 200 },
    scrollLeft: { control: 'number', min: 0 },
  },
  decorators: [
    (Story) => (
      <div className="h-48 bg-gray-900 relative">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Playhead>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    currentTime: 10,
    zoom: 50,
    scrollLeft: 0,
  },
}

export const AtStart: Story = {
  args: {
    currentTime: 0,
    zoom: 50,
    scrollLeft: 0,
  },
}

export const AtMinute: Story = {
  args: {
    currentTime: 60,
    zoom: 50,
    scrollLeft: 0,
  },
}

export const Scrolled: Story = {
  args: {
    currentTime: 30,
    zoom: 50,
    scrollLeft: 500,
  },
}
