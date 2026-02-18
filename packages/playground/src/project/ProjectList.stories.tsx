import type { Meta, StoryObj } from '@storybook/react'
import { ProjectList } from '@movie-editor/app'

const meta: Meta<typeof ProjectList> = {
  title: 'Project/ProjectList',
  component: ProjectList,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof ProjectList>

export const Default: Story = {}
