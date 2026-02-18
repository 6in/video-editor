import type { Meta, StoryObj } from '@storybook/react-vite'
import { Play, Pause, SkipBack, SkipForward, Volume2, Trash2, Scissors } from 'lucide-react'
import { IconButton } from '@movie-editor/components'

const meta = {
  title: 'UI/IconButton',
  component: IconButton,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    variant: {
      control: 'select',
      options: ['default', 'primary', 'danger'],
    },
  },
} satisfies Meta<typeof IconButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    children: <Play size={18} />,
    title: 'Play',
  },
}

export const Active: Story = {
  args: {
    children: <Pause size={18} />,
    active: true,
    title: 'Pause',
  },
}

export const Primary: Story = {
  args: {
    children: <Volume2 size={18} />,
    variant: 'primary',
    title: 'Volume',
  },
}

export const Danger: Story = {
  args: {
    children: <Trash2 size={18} />,
    variant: 'danger',
    title: 'Delete',
  },
}

export const Disabled: Story = {
  args: {
    children: <SkipForward size={18} />,
    disabled: true,
    title: 'Disabled',
  },
}

export const Small: Story = {
  args: {
    children: <Scissors size={14} />,
    size: 'sm',
    title: 'Cut',
  },
}

export const Large: Story = {
  args: {
    children: <SkipBack size={24} />,
    size: 'lg',
    title: 'Skip Back',
  },
}

export const ToolbarExample: Story = {
  args: {
    children: <Play size={18} />,
    title: 'Play',
  },
  render: () => (
    <div className="flex items-center gap-1 p-2 bg-gray-800 rounded">
      <IconButton title="Skip to start">
        <SkipBack size={18} />
      </IconButton>
      <IconButton title="Play" variant="primary">
        <Play size={18} />
      </IconButton>
      <IconButton title="Skip to end">
        <SkipForward size={18} />
      </IconButton>
      <div className="w-px h-6 bg-gray-700 mx-1" />
      <IconButton title="Cut" variant="danger">
        <Scissors size={18} />
      </IconButton>
      <IconButton title="Delete" variant="danger">
        <Trash2 size={18} />
      </IconButton>
    </div>
  ),
}
