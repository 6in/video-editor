import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimeRuler } from '@movie-editor/components'

const meta = {
  title: 'Timeline/TimeRuler',
  component: TimeRuler,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    duration: { control: 'number', min: 10, max: 600 },
    zoom: { control: 'number', min: 10, max: 200 },
    scrollLeft: { control: 'number', min: 0 },
  },
} satisfies Meta<typeof TimeRuler>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    duration: 60,
    zoom: 50,
    scrollLeft: 0,
  },
}

export const HighZoom: Story = {
  args: {
    duration: 60,
    zoom: 150,
    scrollLeft: 0,
  },
}

export const LowZoom: Story = {
  args: {
    duration: 300,
    zoom: 20,
    scrollLeft: 0,
  },
}

export const Scrolled: Story = {
  args: {
    duration: 120,
    zoom: 50,
    scrollLeft: 500,
  },
}
