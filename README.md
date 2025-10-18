# Chat Canvas (Excalidraw-like MVP)

A lightweight drawing canvas inspired by Excalidraw, built with React + TypeScript + Vite.

Features
- Tools: Select, Pencil (freehand), Text, Rectangle, Ellipse, Line, Arrow
- Interactions: create, select, move, resize (rect/ellipse/line/arrow), delete
- Style: stroke color, fill color (rect/ellipse), stroke width
- Undo/redo (Ctrl/Cmd+Z, Shift+Cmd/Ctrl+Z or Ctrl/Cmd+Y)
- Keyboard shortcuts for tool switching
- Export as PNG (1x/2x/3x)
- Optional JSON export/import
- Autosave to localStorage
- Mouse and basic touch support (pointer events)

Getting started

- Install deps: npm install
- Dev server: npm run dev

Shortcuts
- V: Select
- P: Pencil
- T: Text
- R: Rectangle
- E: Ellipse
- L: Line
- A: Arrow
- Delete/Backspace: delete selection
- Esc: cancel current action
- Ctrl/Cmd+Z: Undo
- Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y: Redo

Notes
- PNG export uses SVG serialization with transparent background and optional scale.
- Text is simple single/multi-line; press Ctrl/Cmd+Enter to commit text, or click elsewhere.
- Scene autosaves to localStorage and reloads on refresh.
