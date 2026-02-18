import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { OverlayEditor, type Overlay } from '@movie-editor/app'

const meta: Meta<typeof OverlayEditor> = {
  title: 'Overlay/OverlayEditor',
  component: OverlayEditor,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof OverlayEditor>

const defaultOverlays: Overlay[] = [
  {
    id: 'rect-1',
    type: 'rect',
    x: 50,
    y: 50,
    width: 150,
    height: 100,
    properties: {
      strokeColor: '#ff0000',
      strokeWidth: 3,
      fillColor: 'rgba(255, 0, 0, 0.2)',
      borderRadius: 12,
    },
  },
  {
    id: 'text-1',
    type: 'text',
    x: 250,
    y: 100,
    width: 200,
    height: 60,
    properties: {
      text: 'Hello World',
      fontSize: 32,
      fontColor: '#ffffff',
      fontFamily: 'sans-serif',
    },
  },
  {
    id: 'arrow-1',
    type: 'arrow',
    x: 100,
    y: 200,
    width: 200,
    height: 100,
    properties: {
      x1: 0,
      y1: 0,
      x2: 200,
      y2: 100,
      arrowColor: '#00ff00',
      arrowWidth: 4,
    },
  },
]

function OverlayEditorDemo() {
  const [overlays, setOverlays] = useState<Overlay[]>(defaultOverlays)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const handleUpdate = (id: string, updates: Partial<Overlay>) => {
    setOverlays(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o))
  }

  return (
    <div className="relative bg-gray-800 rounded-lg" style={{ width: 640, height: 360 }}>
      <OverlayEditor
        overlays={overlays}
        selectedId={selectedId}
        width={640}
        height={360}
        onSelect={setSelectedId}
        onUpdate={handleUpdate}
        onDoubleClick={(id) => console.log('Double click:', id)}
      />
    </div>
  )
}

export const Default: Story = {
  render: () => <OverlayEditorDemo />,
}
