import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import type { Element, FreehandElement, LineElement, ArrowElement, TextElement, RectElement, EllipseElement, Tool, ResizeHandle } from '../types'
import { getElementBounds, getHandleAtPoint, getHandles, getSmoothedPath, hitTest, resizeElementByHandle, snap, translateElement, HANDLE_SIZE } from '../utils/geometry'
import { nanoid } from 'nanoid'

interface InteractionState {
  mode: 'idle' | 'drawing' | 'moving' | 'resizing' | 'editingText'
  id?: string
  pointerId?: number
  start?: { x: number; y: number }
  origin?: { x: number; y: number }
  handle?: ResizeHandle
}

export function Canvas() {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [interaction, setInteraction] = useState<InteractionState>({ mode: 'idle' })

  const present = useStore(s => s.present)
  const { elements, activeTool, selectedId, stroke, fill, strokeWidth, fontFamily, fontSize } = present
  const addElement = useStore(s => s.addElement)
  const updateElement = useStore(s => s.updateElement)
  const select = useStore(s => s.select)
  const deleteSelected = useStore(s => s.deleteSelected)
  const commit = useStore(s => s.commit)
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)

  const [textEdit, setTextEdit] = useState<{ id: string; x: number; y: number; value: string } | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      // Shortcuts
      if (mod && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) redo()
        else undo()
        e.preventDefault()
        return
      }
      if (mod && (e.key.toLowerCase() === 'y')) {
        redo(); e.preventDefault(); return
      }
      if (!mod) {
        const k = e.key.toUpperCase()
        const map: Record<string, Tool> = {
          V: 'select', P: 'pencil', T: 'text', R: 'rectangle', E: 'ellipse', L: 'line', A: 'arrow'
        }
        const t = map[k]
        if (t) { useStore.getState().setTool(t); e.preventDefault(); return }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected(); commit(); e.preventDefault(); return
      }
      if (e.key === 'Escape') {
        setInteraction({ mode: 'idle' }); setTextEdit(null); e.preventDefault(); return
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo, deleteSelected, commit])

  function getSvgPoint(clientX: number, clientY: number) {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    const screenCTM = svg.getScreenCTM()!
    const inv = screenCTM.inverse()
    const p = pt.matrixTransform(inv)
    return { x: p.x, y: p.y }
  }

  const onPointerDown: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (!svgRef.current) return
    const p = getSvgPoint(e.clientX, e.clientY)
    const x = snap(p.x)
    const y = snap(p.y)

    // Handle text editing overlay
    if (activeTool === 'text') {
      const id = nanoid()
      const el: TextElement = {
        id,
        type: 'text',
        x, y,
        width: 1,
        height: 1,
        rotation: 0,
        stroke,
        fill: 'none',
        strokeWidth,
        text: '',
        fontFamily,
        fontSize,
      }
      addElement(el)
      select(id)
      setTextEdit({ id, x, y, value: '' })
      setInteraction({ mode: 'editingText', id })
      return
    }

    if (activeTool === 'select') {
      // Check resize handles first
      if (selectedId) {
        const el = elements.find(el => el.id === selectedId)!
        const handle = getHandleAtPoint(el, x, y)
        if (handle) {
          setInteraction({ mode: 'resizing', id: el.id, start: { x, y }, handle, pointerId: e.pointerId })
          e.currentTarget.setPointerCapture(e.pointerId)
          return
        }
      }
      // hit test elements top-down
      for (let i = elements.length - 1; i >= 0; i--) {
        const el = elements[i]
        if (hitTest(el, x, y)) {
          select(el.id)
          setInteraction({ mode: 'moving', id: el.id, start: { x, y }, origin: { x: el.x, y: el.y }, pointerId: e.pointerId })
          e.currentTarget.setPointerCapture(e.pointerId)
          return
        }
      }
      // empty space
      select(null)
      setInteraction({ mode: 'idle' })
      return
    }

    // creating shapes
    const id = nanoid()
    if (activeTool === 'rectangle' || activeTool === 'ellipse') {
      const common = {
        id, x, y, width: 0, height: 0, rotation: 0, stroke, fill, strokeWidth,
      }
      const el = activeTool === 'rectangle'
        ? ({ ...common, type: 'rectangle' } as RectElement)
        : ({ ...common, type: 'ellipse' } as EllipseElement)
      addElement(el)
      select(id)
      setInteraction({ mode: 'drawing', id, start: { x, y }, pointerId: e.pointerId })
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if (activeTool === 'line' || activeTool === 'arrow') {
      const p1 = { x, y }
      const p2 = { x, y }
      const el: LineElement | ArrowElement = activeTool === 'line'
        ? { id, type: 'line', x, y, width: 0, height: 0, rotation: 0, stroke, fill: 'none', strokeWidth, points: [p1, p2] }
        : { id, type: 'arrow', x, y, width: 0, height: 0, rotation: 0, stroke, fill: 'none', strokeWidth, points: [p1, p2], arrowSize: 12 }
      addElement(el)
      select(id)
      setInteraction({ mode: 'drawing', id, start: { x, y }, pointerId: e.pointerId })
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if (activeTool === 'pencil') {
      const el: FreehandElement = {
        id, type: 'freehand', x, y, width: 0, height: 0, rotation: 0, stroke, fill: 'none', strokeWidth,
        points: [{ x: 0, y: 0 }], smoothedPath: ''
      }
      addElement(el)
      select(id)
      setInteraction({ mode: 'drawing', id, start: { x, y }, pointerId: e.pointerId })
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
  }

  const onPointerMove: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (interaction.mode === 'idle' || interaction.mode === 'editingText') return
    const p = getSvgPoint(e.clientX, e.clientY)
    const x = snap(p.x)
    const y = snap(p.y)
    const id = interaction.id!
    const el = elements.find(el => el.id === id)
    if (!el) return

    if (interaction.mode === 'moving') {
      const dx = x - interaction.start!.x
      const dy = y - interaction.start!.y
      const moved = translateElement(el, dx, dy)
      updateElement(id, moved)
      return
    }

    if (interaction.mode === 'resizing') {
      const dx = x - interaction.start!.x
      const dy = y - interaction.start!.y
      const resized = resizeElementByHandle(el, interaction.handle!, dx, dy)
      updateElement(id, resized)
      return
    }

    if (interaction.mode === 'drawing') {
      if (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'text') {
        const nx = Math.min(interaction.start!.x, x)
        const ny = Math.min(interaction.start!.y, y)
        const nw = Math.abs(x - interaction.start!.x)
        const nh = Math.abs(y - interaction.start!.y)
        updateElement(id, { x: nx, y: ny, width: nw, height: nh })
        return
      }
      if (el.type === 'line' || el.type === 'arrow') {
        const p1 = el.points[0]
        const p2 = { x, y }
        const nx = Math.min(p1.x, p2.x)
        const ny = Math.min(p1.y, p2.y)
        const nw = Math.abs(p2.x - p1.x)
        const nh = Math.abs(p2.y - p1.y)
        updateElement(id, { points: [p1, p2], x: nx, y: ny, width: nw, height: nh } as any)
        return
      }
      if (el.type === 'freehand') {
        const local = { x: x - interaction.start!.x, y: y - interaction.start!.y }
        const points = [...el.points, local]
        // bounding relative to start
        const bounds = points.reduce((acc, p) => ({
          minX: Math.min(acc.minX, p.x),
          minY: Math.min(acc.minY, p.y),
          maxX: Math.max(acc.maxX, p.x),
          maxY: Math.max(acc.maxY, p.y),
        }), { minX: 0, minY: 0, maxX: 0, maxY: 0 })
        const ox = bounds.minX
        const oy = bounds.minY
        // Normalize points so (x,y) is top-left of bounds
        const normPoints = points.map(p => ({ x: p.x - ox, y: p.y - oy }))
        const nx = interaction.start!.x + ox
        const ny = interaction.start!.y + oy
        const smoothed = getSmoothedPath(normPoints, nx, ny)
        updateElement(id, { x: nx, y: ny, width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY, points: normPoints, smoothedPath: smoothed } as any)
        return
      }
    }
  }

  const onPointerUp: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (interaction.mode === 'drawing' || interaction.mode === 'moving' || interaction.mode === 'resizing') {
      commit()
    }
    setInteraction({ mode: 'idle' })
    try { e.currentTarget.releasePointerCapture(interaction.pointerId!) } catch {}
  }

  // Text overlay editing
  useEffect(() => {
    if (!textEdit) return
    const textarea = document.getElementById('text-editor') as HTMLTextAreaElement | null
    if (textarea) {
      textarea.focus()
    }
  }, [textEdit])

  function finishTextEdit(commitChange: boolean) {
    if (!textEdit) return
    const { id, value } = textEdit
    if (commitChange) {
      const el = elements.find(e => e.id === id) as TextElement | undefined
      if (el) {
        const lines = value.replace(/\r/g, '')
        // naive measure based on font size and length (browser measure not available in SSR, but here it's client)
        const linesArr = lines.split('\n')
        const maxLen = Math.max(...linesArr.map(l => l.length), 1)
        const width = Math.ceil(maxLen * (el.fontSize * 0.6))
        const height = Math.ceil(linesArr.length * el.fontSize * 1.2)
        updateElement(id, { text: lines, width, height })
      }
    }
    setTextEdit(null)
    commit()
    setInteraction({ mode: 'idle' })
  }

  const selected = useMemo(() => elements.find(e => e.id === selectedId) || null, [elements, selectedId])

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className="canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <rect x={0} y={0} width="100%" height="100%" fill="#f8fafc" />
        {elements.map(el => (
          <ElementView key={el.id} el={el} selected={selectedId === el.id} />
        ))}

        {selected && <SelectionOverlay el={selected} />}
      </svg>
      {textEdit && (
        <textarea
          id="text-editor"
          style={{
            position: 'absolute',
            left: textEdit.x,
            top: textEdit.y,
            fontFamily,
            fontSize,
            lineHeight: 1.2,
            border: '1px solid #94a3b8',
            padding: 4,
            background: 'white',
            color: stroke,
            zIndex: 10,
            minWidth: 100,
          }}
          value={textEdit.value}
          onChange={e => setTextEdit({ ...textEdit, value: e.target.value })}
          onBlur={() => finishTextEdit(true)}
          onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); finishTextEdit(false) }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finishTextEdit(true) }
          }}
        />
      )}
    </div>
  )
}

function ElementView({ el, selected }: { el: Element, selected: boolean }) {
  const common = {
    stroke: el.stroke,
    strokeWidth: el.strokeWidth,
    fill: (el.type === 'rectangle' || el.type === 'ellipse') ? (el.fill ?? 'none') : 'none',
  }
  if (el.type === 'rectangle') {
    return <rect x={el.x} y={el.y} width={el.width} height={el.height} {...common} />
  }
  if (el.type === 'ellipse') {
    const cx = el.x + el.width / 2
    const cy = el.y + el.height / 2
    const rx = Math.abs(el.width / 2)
    const ry = Math.abs(el.height / 2)
    return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} {...common} />
  }
  if (el.type === 'line') {
    const [p1, p2] = el.points
    return <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={el.stroke} strokeWidth={el.strokeWidth} />
  }
  if (el.type === 'arrow') {
    const [p1, p2] = el.points
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x)
    const size = el.arrowSize ?? 12
    const hx = p2.x - Math.cos(angle) * size
    const hy = p2.y - Math.sin(angle) * size
    const left = { x: hx + Math.cos(angle + Math.PI / 2) * (size * 0.5), y: hy + Math.sin(angle + Math.PI / 2) * (size * 0.5) }
    const right = { x: hx + Math.cos(angle - Math.PI / 2) * (size * 0.5), y: hy + Math.sin(angle - Math.PI / 2) * (size * 0.5) }
    return (
      <g>
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={el.stroke} strokeWidth={el.strokeWidth} />
        <polygon points={`${p2.x},${p2.y} ${left.x},${left.y} ${right.x},${right.y}`} fill={el.stroke} />
      </g>
    )
  }
  if (el.type === 'freehand') {
    return <path d={el.smoothedPath} fill="none" stroke={el.stroke} strokeWidth={el.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  }
  if (el.type === 'text') {
    const lines = el.text.split('\n')
    const dy = el.fontSize * 1.2
    return (
      <text x={el.x} y={el.y} fill={el.stroke} fontFamily={el.fontFamily} fontSize={el.fontSize}>
        {lines.map((line, i) => (
          <tspan key={i} x={el.x} dy={i === 0 ? el.fontSize : dy}>{line}</tspan>
        ))}
      </text>
    )
  }
  return null
}

function SelectionOverlay({ el }: { el: Element }) {
  const bounds = getElementBounds(el)
  const handles = getHandles(el)
  return (
    <g>
      <rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill="none" stroke="#3b82f6" strokeDasharray="4 2" pointerEvents="none" />
      {handles.map(h => (
        <rect key={h.handle} x={h.x - HANDLE_SIZE/2} y={h.y - HANDLE_SIZE/2} width={HANDLE_SIZE} height={HANDLE_SIZE} fill="#3b82f6" stroke="white" />
      ))}
    </g>
  )
}
