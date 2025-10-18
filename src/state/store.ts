import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { Element, Tool } from '../types'

export interface SceneState {
  present: {
    elements: Element[]
    activeTool: Tool
    selectedId: string | null
    stroke: string
    fill: string | null
    strokeWidth: number
    fontSize: number
    fontFamily: string
    exportScale: number
  }
  history: {
    stack: Array<Pick<SceneState['present'], 'elements'>>
    pointer: number
  }
  // actions
  setTool: (tool: Tool) => void
  setStroke: (color: string) => void
  setFill: (color: string | null) => void
  setStrokeWidth: (w: number) => void
  setFontSize: (s: number) => void
  setFontFamily: (f: string) => void
  setExportScale: (s: number) => void

  addElement: (el: Element) => void
  updateElement: (id: string, patch: Partial<Element>) => void
  replaceElements: (els: Element[]) => void
  select: (id: string | null) => void
  deleteSelected: () => void

  commit: () => void
  undo: () => void
  redo: () => void

  saveToStorage: () => void
  loadFromStorage: () => void
}

function deepCloneElements(els: Element[]): Element[] {
  return JSON.parse(JSON.stringify(els))
}

export const useStore = create<SceneState>((set, get) => ({
  present: {
    elements: [],
    activeTool: 'select',
    selectedId: null,
    stroke: '#1f2937',
    fill: '#000000',
    strokeWidth: 2,
    fontSize: 20,
    fontFamily: 'Inter, system-ui, Arial, sans-serif',
    exportScale: 1,
  },
  history: {
    stack: [],
    pointer: -1,
  },

  setTool: (tool) => set(state => ({ present: { ...state.present, activeTool: tool } })),
  setStroke: (color) => set(state => {
    const sel = state.present.selectedId
    let elements = state.present.elements
    if (sel) {
      elements = elements.map(el => el.id === sel ? { ...el, stroke: color } as Element : el)
    }
    return { present: { ...state.present, stroke: color, elements } }
  }),
  setFill: (color) => set(state => {
    const sel = state.present.selectedId
    let elements = state.present.elements
    if (sel) {
      elements = elements.map(el => (el.id === sel && (el.type === 'rectangle' || el.type === 'ellipse')) ? { ...el, fill: color } as Element : el)
    }
    return { present: { ...state.present, fill: color, elements } }
  }),
  setStrokeWidth: (w) => set(state => {
    const sel = state.present.selectedId
    let elements = state.present.elements
    if (sel) {
      elements = elements.map(el => el.id === sel ? { ...el, strokeWidth: w } as Element : el)
    }
    return { present: { ...state.present, strokeWidth: w, elements } }
  }),
  setFontSize: (s) => set(state => ({ present: { ...state.present, fontSize: s } })),
  setFontFamily: (f) => set(state => ({ present: { ...state.present, fontFamily: f } })),
  setExportScale: (s) => set(state => ({ present: { ...state.present, exportScale: s } })),

  addElement: (el) => set(state => ({
    present: { ...state.present, elements: [...state.present.elements, el], selectedId: el.id },
  })),

  updateElement: (id, patch) => set(state => ({
    present: {
      ...state.present,
      elements: state.present.elements.map(el => el.id === id ? { ...el, ...patch } as Element : el)
    }
  })),

  replaceElements: (els) => set(state => ({ present: { ...state.present, elements: els } })),

  select: (id) => set(state => ({ present: { ...state.present, selectedId: id } })),

  deleteSelected: () => set(state => {
    const id = state.present.selectedId
    if (!id) return state
    const elements = state.present.elements.filter(el => el.id !== id)
    return { present: { ...state.present, elements, selectedId: null } }
  }),

  commit: () => set(state => {
    const { elements } = state.present
    const snapshot = { elements: deepCloneElements(elements) }
    const stack = state.history.stack.slice(0, state.history.pointer + 1)
    stack.push(snapshot)
    return {
      history: { stack, pointer: stack.length - 1 }
    }
  }),

  undo: () => set(state => {
    const { pointer, stack } = state.history
    if (pointer <= 0) return state
    const newPointer = pointer - 1
    const snapshot = stack[newPointer]
    return { present: { ...state.present, elements: deepCloneElements(snapshot.elements) }, history: { stack, pointer: newPointer } }
  }),

  redo: () => set(state => {
    const { pointer, stack } = state.history
    if (pointer >= stack.length - 1) return state
    const newPointer = pointer + 1
    const snapshot = stack[newPointer]
    return { present: { ...state.present, elements: deepCloneElements(snapshot.elements) }, history: { stack, pointer: newPointer } }
  }),

  saveToStorage: () => {
    const state = get().present
    const data = {
      elements: state.elements,
      stroke: state.stroke,
      fill: state.fill,
      strokeWidth: state.strokeWidth,
      fontSize: state.fontSize,
      fontFamily: state.fontFamily,
    }
    localStorage.setItem('chat-canvas-scene', JSON.stringify(data))
  },

  loadFromStorage: () => {
    try {
      const raw = localStorage.getItem('chat-canvas-scene')
      if (!raw) return
      const data = JSON.parse(raw)
      set(state => ({ present: { ...state.present, ...data } }))
    } catch (e) {}
  }
}))

export function createElementBase(partial: Partial<Element>): Element {
  const id = (partial as any).id ?? nanoid()
  return {
    id,
    type: (partial as any).type,
    x: (partial as any).x ?? 0,
    y: (partial as any).y ?? 0,
    width: (partial as any).width ?? 0,
    height: (partial as any).height ?? 0,
    rotation: (partial as any).rotation ?? 0,
    stroke: (partial as any).stroke ?? useStore.getState().present.stroke,
    fill: (partial as any).fill ?? useStore.getState().present.fill,
    strokeWidth: (partial as any).strokeWidth ?? useStore.getState().present.strokeWidth,
  } as Element
}
