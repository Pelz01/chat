import type { Element, Point, ResizeHandle } from '../types'

export const HANDLE_SIZE = 8
export const HIT_TOLERANCE = 6

export function snap(n: number) {
  return Math.round(n)
}

export function getElementBounds(el: Element) {
  if (el.type === 'line' || el.type === 'arrow') {
    const [p1, p2] = el.points
    const x = Math.min(p1.x, p2.x)
    const y = Math.min(p1.y, p2.y)
    const width = Math.abs(p2.x - p1.x)
    const height = Math.abs(p2.y - p1.y)
    return { x, y, width, height }
  }
  if (el.type === 'freehand') {
    return { x: el.x, y: el.y, width: el.width, height: el.height }
  }
  if (el.type === 'text') {
    return { x: el.x, y: el.y, width: el.width, height: el.height }
  }
  return { x: el.x, y: el.y, width: el.width, height: el.height }
}

export function pointInRect(x: number, y: number, rx: number, ry: number, rw: number, rh: number) {
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh
}

function distance(a: Point, b: Point) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

export function distanceToSegment(p: Point, a: Point, b: Point) {
  // from https://stackoverflow.com/a/1501725/1152808
  const l2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
  if (l2 === 0) return distance(p, a)
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2
  t = Math.max(0, Math.min(1, t))
  const proj = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }
  return distance(p, proj)
}

export function hitTest(el: Element, x: number, y: number): boolean {
  const pt = { x, y }
  if (el.type === 'rectangle') {
    const { x: rx, y: ry, width: rw, height: rh } = getElementBounds(el)
    return pointInRect(x, y, rx, ry, rw, rh)
  }
  if (el.type === 'ellipse') {
    const { x: rx, y: ry, width: rw, height: rh } = getElementBounds(el)
    const cx = rx + rw / 2
    const cy = ry + rh / 2
    const dx = (x - cx) / (rw / 2)
    const dy = (y - cy) / (rh / 2)
    return dx * dx + dy * dy <= 1
  }
  if (el.type === 'line' || el.type === 'arrow') {
    const [p1, p2] = el.points
    return distanceToSegment(pt, p1, p2) <= Math.max(HIT_TOLERANCE, el.strokeWidth)
  }
  if (el.type === 'freehand') {
    // check distance to polyline
    const points = el.points.map(p => ({ x: p.x + el.x, y: p.y + el.y }))
    for (let i = 0; i < points.length - 1; i++) {
      if (distanceToSegment(pt, points[i], points[i + 1]) <= Math.max(HIT_TOLERANCE, el.strokeWidth)) return true
    }
    return false
  }
  if (el.type === 'text') {
    const { x: rx, y: ry, width: rw, height: rh } = getElementBounds(el)
    return pointInRect(x, y, rx, ry, rw, rh)
  }
  return false
}

export function getHandles(el: Element): Array<{ handle: ResizeHandle; x: number; y: number }> {
  const { x, y, width: w, height: h } = getElementBounds(el)
  const midX = x + w / 2
  const midY = y + h / 2
  const list: Array<{ handle: ResizeHandle; x: number; y: number }> = []
  if (el.type === 'line' || el.type === 'arrow') {
    const [p1, p2] = el.points
    list.push({ handle: 'start', x: p1.x, y: p1.y })
    list.push({ handle: 'end', x: p2.x, y: p2.y })
    return list
  }
  if (el.type === 'freehand' || el.type === 'text') {
    return list
  }
  list.push({ handle: 'nw', x, y })
  list.push({ handle: 'n', x: midX, y })
  list.push({ handle: 'ne', x: x + w, y })
  list.push({ handle: 'e', x: x + w, y: midY })
  list.push({ handle: 'se', x: x + w, y: y + h })
  list.push({ handle: 's', x: midX, y: y + h })
  list.push({ handle: 'sw', x, y: y + h })
  list.push({ handle: 'w', x, y: midY })
  return list
}

export function getHandleAtPoint(el: Element, x: number, y: number): ResizeHandle | null {
  const handles = getHandles(el)
  for (const h of handles) {
    if (Math.abs(x - h.x) <= HANDLE_SIZE && Math.abs(y - h.y) <= HANDLE_SIZE) {
      return h.handle
    }
  }
  return null
}

export function resizeElementByHandle(el: Element, handle: ResizeHandle, dx: number, dy: number): Element {
  if (el.type === 'line' || el.type === 'arrow') {
    const points: [Point, Point] = [{ ...el.points[0] }, { ...el.points[1] }]
    if (handle === 'start') {
      points[0].x += dx
      points[0].y += dy
    } else if (handle === 'end') {
      points[1].x += dx
      points[1].y += dy
    }
    const x = Math.min(points[0].x, points[1].x)
    const y = Math.min(points[0].y, points[1].y)
    const width = Math.abs(points[1].x - points[0].x)
    const height = Math.abs(points[1].y - points[0].y)
    return { ...el, points, x, y, width, height } as Element
  }

  let { x, y, width: w, height: h } = getElementBounds(el)
  let nx = x, ny = y, nw = w, nh = h
  switch (handle) {
    case 'n': ny += dy; nh -= dy; break
    case 's': nh += dy; break
    case 'e': nw += dx; break
    case 'w': nx += dx; nw -= dx; break
    case 'ne': nw += dx; ny += dy; nh -= dy; break
    case 'nw': nx += dx; nw -= dx; ny += dy; nh -= dy; break
    case 'se': nw += dx; nh += dy; break
    case 'sw': nx += dx; nw -= dx; nh += dy; break
  }
  // normalize for negative sizes
  if (nw < 0) { nx += nw; nw = Math.abs(nw) }
  if (nh < 0) { ny += nh; nh = Math.abs(nh) }

  if (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'text' || el.type === 'freehand') {
    const out = { ...el, x: snap(nx), y: snap(ny), width: snap(nw), height: snap(nh) } as Element
    return out
  }
  return el
}

export function translateElement(el: Element, dx: number, dy: number): Element {
  if (el.type === 'line' || el.type === 'arrow') {
    const points: [Point, Point] = [
      { x: el.points[0].x + dx, y: el.points[0].y + dy },
      { x: el.points[1].x + dx, y: el.points[1].y + dy },
    ]
    return { ...el, points, x: el.x + dx, y: el.y + dy } as Element
  }
  if (el.type === 'freehand') {
    const nx = el.x + dx
    const ny = el.y + dy
    const smoothed = getSmoothedPath(el.points, nx, ny)
    return { ...el, x: nx, y: ny, smoothedPath: smoothed } as Element
  }
  return { ...el, x: el.x + dx, y: el.y + dy } as Element
}

export function getSmoothedPath(points: Point[], ox = 0, oy = 0): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x + ox} ${points[0].y + oy}`
  const path: string[] = []
  const p0 = points[0]
  path.push(`M ${p0.x + ox} ${p0.y + oy}`)
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i]
    const next = points[i + 1]
    const cx = curr.x + ox
    const cy = curr.y + oy
    const mx = (curr.x + next.x) / 2 + ox
    const my = (curr.y + next.y) / 2 + oy
    path.push(`Q ${cx} ${cy} ${mx} ${my}`)
  }
  return path.join(' ')
}

export function measureText(text: string, fontSize: number, fontFamily: string): { width: number; height: number } {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `${fontSize}px ${fontFamily}`
  const lines = text.split('\n')
  const widths = lines.map(line => ctx.measureText(line).width)
  const width = Math.max(...widths, 1)
  const height = fontSize * lines.length * 1.2
  return { width, height }
}

export function computeBoundingForFreehand(points: Point[]) {
  if (!points.length) return { x: 0, y: 0, width: 0, height: 0 }
  let minX = points[0].x, minY = points[0].y, maxX = points[0].x, maxY = points[0].y
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function computeSceneBounds(elements: Element[]) {
  if (!elements.length) return { x: 0, y: 0, width: 800, height: 600 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const el of elements) {
    const b = getElementBounds(el)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  return { x: minX, y: minY, width, height }
}
