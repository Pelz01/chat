export type Tool =
  | 'select'
  | 'pencil'
  | 'text'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'arrow'

export type Point = { x: number; y: number }

export type ElementType = 'rectangle' | 'ellipse' | 'line' | 'arrow' | 'freehand' | 'text'

export interface ElementBase {
  id: string
  type: ElementType
  x: number
  y: number
  width: number
  height: number
  rotation: number
  stroke: string
  fill?: string | null
  strokeWidth: number
  selected?: boolean
}

export interface FreehandElement extends ElementBase {
  type: 'freehand'
  points: Point[] // relative to (x,y)
  smoothedPath: string // absolute path for SVG (x+point)
}

export interface LineElement extends ElementBase {
  type: 'line'
  points: [Point, Point] // absolute points
}

export interface ArrowElement extends ElementBase {
  type: 'arrow'
  points: [Point, Point]
  arrowSize?: number
}

export interface TextElement extends ElementBase {
  type: 'text'
  text: string
  fontSize: number
  fontFamily: string
}

export interface RectElement extends ElementBase {
  type: 'rectangle'
}

export interface EllipseElement extends ElementBase {
  type: 'ellipse'
}

export type Element =
  | FreehandElement
  | LineElement
  | ArrowElement
  | TextElement
  | RectElement
  | EllipseElement

export type ResizeHandle =
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | 'ne'
  | 'nw'
  | 'se'
  | 'sw'
  | 'start' // for line/arrow
  | 'end'
