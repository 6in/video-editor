import type { Overlay } from './OverlayEditor/types'
import type { ClipProperties } from '@/types'

interface PropertyEditorProps {
  overlay: Overlay
  onUpdate: (id: string, updates: Partial<Overlay>) => void
}

function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-xs text-gray-400 w-20">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-6 h-6 rounded cursor-pointer bg-transparent border border-gray-600"
      />
      <span className="text-xs text-gray-500 font-mono">{value}</span>
    </label>
  )
}

function NumberInput({ value, onChange, label, min, max, step }: {
  value: number; onChange: (v: number) => void; label: string; min?: number; max?: number; step?: number
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-xs text-gray-400 w-20">{label}</span>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        min={min}
        max={max}
        step={step ?? 0.001}
        className="w-20 px-1.5 py-0.5 bg-gray-700 text-white text-xs rounded border border-gray-600 focus:border-blue-500 outline-none"
      />
    </label>
  )
}

export function PropertyEditor({ overlay, onUpdate }: PropertyEditorProps) {
  const { id, type, properties } = overlay

  const updateProp = (updates: Partial<ClipProperties>) => {
    onUpdate(id, { properties: { ...properties, ...updates } })
  }

  return (
    <div className="absolute top-4 right-4 w-56 bg-gray-800/95 backdrop-blur border border-gray-600 rounded-lg shadow-xl z-40 overflow-hidden">
      <div className="px-3 py-2 bg-gray-700/50 border-b border-gray-600">
        <span className="text-xs font-semibold text-gray-200 uppercase tracking-wider">
          {type === 'text' ? 'テキスト' : type === 'arrow' ? '矢印' : '矩形'}
        </span>
      </div>
      <div className="p-3 space-y-2.5">
        {type === 'text' && (
          <>
            <label className="block">
              <span className="text-xs text-gray-400">テキスト</span>
              <textarea
                value={properties.text || ''}
                onChange={(e) => updateProp({ text: e.target.value })}
                rows={2}
                className="w-full mt-1 px-2 py-1 bg-gray-700 text-white text-sm rounded border border-gray-600 focus:border-blue-500 outline-none resize-none"
              />
            </label>
            <NumberInput
              label="フォントサイズ"
              value={properties.fontSize || 0.04}
              onChange={(v) => updateProp({ fontSize: v })}
              min={0.01}
              max={0.2}
              step={0.005}
            />
            <ColorInput
              label="文字色"
              value={properties.fontColor || '#ffffff'}
              onChange={(v) => updateProp({ fontColor: v })}
            />
            <ColorInput
              label="縁取り色"
              value={properties.textStrokeColor || '#ffffff'}
              onChange={(v) => updateProp({ textStrokeColor: v })}
            />
            <NumberInput
              label="縁取り太さ"
              value={properties.textStrokeWidth || 0.003}
              onChange={(v) => updateProp({ textStrokeWidth: v })}
              min={0}
              max={0.02}
              step={0.001}
            />
          </>
        )}
        {type === 'arrow' && (
          <>
            <ColorInput
              label="色"
              value={properties.arrowColor || '#ffffff'}
              onChange={(v) => updateProp({ arrowColor: v })}
            />
            <NumberInput
              label="太さ"
              value={properties.arrowWidth || 0.005}
              onChange={(v) => updateProp({ arrowWidth: v })}
              min={0.001}
              max={0.03}
              step={0.001}
            />
            <ColorInput
              label="縁取り色"
              value={properties.arrowStrokeColor || '#ffffff'}
              onChange={(v) => updateProp({ arrowStrokeColor: v })}
            />
            <NumberInput
              label="縁取り太さ"
              value={properties.arrowStrokeWidth || 0.009}
              onChange={(v) => updateProp({ arrowStrokeWidth: v })}
              min={0}
              max={0.02}
              step={0.001}
            />
          </>
        )}
        {type === 'rect' && (
          <>
            <ColorInput
              label="枠色"
              value={properties.strokeColor || '#ffffff'}
              onChange={(v) => updateProp({ strokeColor: v })}
            />
            <NumberInput
              label="枠太さ"
              value={properties.strokeWidth || 0.005}
              onChange={(v) => updateProp({ strokeWidth: v })}
              min={0.001}
              max={0.03}
              step={0.001}
            />
            <ColorInput
              label="塗り色"
              value={properties.fillColor || 'rgba(0,0,0,0)'}
              onChange={(v) => updateProp({ fillColor: v })}
            />
            <NumberInput
              label="角丸"
              value={properties.borderRadius || 0}
              onChange={(v) => updateProp({ borderRadius: v })}
              min={0}
              max={0.1}
              step={0.005}
            />
          </>
        )}
      </div>
    </div>
  )
}
