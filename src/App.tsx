import React, { useEffect } from 'react'
import { Toolbar } from './components/Toolbar'
import { Canvas } from './components/Canvas'
import { useStore } from './state/store'

export default function App() {
  const loadFromStorage = useStore(s => s.loadFromStorage)
  const elements = useStore(s => s.present.elements)
  const saveToStorage = useStore(s => s.saveToStorage)

  useEffect(() => {
    loadFromStorage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const id = setTimeout(() => {
      saveToStorage()
    }, 250)
    return () => clearTimeout(id)
  }, [elements, saveToStorage])

  return (
    <div className="app-root">
      <Toolbar />
      <Canvas />
    </div>
  )
}
