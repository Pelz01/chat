import React, { useRef } from 'react'
import { useStore } from '../state/store'
import type { Tool } from '../types'
import { exportJSON, exportPNG, importJSON } from '../utils/export'

const tools: { id: Tool; label: string; key: string }[] = [
  { id: 'select', label: 'Select', key: 'V' },
  { id: 'pencil', label: 'Pencil', key: 'P' },
  { id: 'text', label: 'Text', key: 'T' },
  { id: 'rectangle', label: 'Rect', key: 'R' },
  { id: 'ellipse', label: 'Ellipse', key: 'E' },
  { id: 'line', label: 'Line', key: 'L' },
  { id: 'arrow', label: 'Arrow', key: 'A' },
]

export function Toolbar() {
  const activeTool = useStore(s => s.present.activeTool)
  const setTool = useStore(s => s.setTool)
  const stroke = useStore(s => s.present.stroke)
  const fill = useStore(s => s.present.fill)
  const strokeWidth = useStore(s => s.present.strokeWidth)
  const setStroke = useStore(s => s.setStroke)
  const setFill = useStore(s => s.setFill)
  const setStrokeWidth = useStore(s => s.setStrokeWidth)
  const exportScale = useStore(s => s.present.exportScale)
  const setExportScale = useStore(s => s.setExportScale)
  const elements = useStore(s => s.present.elements)
  const replaceElements = useStore(s => s.replaceElements)

  const fileRef = useRef<HTMLInputElement>(null)

  return (
    <div className="toolbar">
      <div className="tools">
        {tools.map(t => (
          <button
            key={t.id}
            className={activeTool === t.id ? 'active' : ''}
            onClick={() => setTool(t.id)}
            title={`${t.label} (${t.key})`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="divider" />
      <label className="color-label">Stroke <input type="color" value={stroke} onChange={e => { setStroke(e.target.value); useStore.getState().commit() }} /></label>
      <label className="color-label">Fill <input type="color" value={fill ?? '#000000'} onChange={e => { setFill(e.target.value); useStore.getState().commit() }} /></label>
      <label className="stroke">Width
        <input type="number" min={1} max={20} value={strokeWidth} onChange={e => { setStrokeWidth(parseInt(e.target.value || '1')); useStore.getState().commit() }} />
      </label>
      <div className="divider" />
      <button onClick={() => exportPNG(elements, exportScale)}>Export PNG</button>
      <label>Scale
        <select value={exportScale} onChange={e => setExportScale(parseFloat(e.target.value))}>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
          <option value={3}>3x</option>
        </select>
      </label>
      <button onClick={() => exportJSON(elements)}>Export JSON</button>
      <button onClick={() => fileRef.current?.click()}>Import JSON</button>
      <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        try {
          const els = await importJSON(file)
          replaceElements(els)
        } catch {}
      }} />
    </div>
  )
}
