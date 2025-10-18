import type { Element } from '../types'
import { computeSceneBounds } from './geometry'

function svgForElements(elements: Element[], scenePadding = 16) {
  const bounds = computeSceneBounds(elements)
  const x = bounds.x - scenePadding
  const y = bounds.y - scenePadding
  const width = bounds.width + scenePadding * 2
  const height = bounds.height + scenePadding * 2
  const viewBox = `${x} ${y} ${width} ${height}`

  const els = elements.map(el => {
    const common = `stroke="${el.stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"`
    if (el.type === 'rectangle') {
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="${el.fill ?? 'none'}" ${common} />`
    }
    if (el.type === 'ellipse') {
      const cx = el.x + el.width / 2
      const cy = el.y + el.height / 2
      const rx = el.width / 2
      const ry = el.height / 2
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${el.fill ?? 'none'}" ${common} />`
    }
    if (el.type === 'line') {
      const [p1, p2] = el.points
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" fill="none" ${common} />`
    }
    if (el.type === 'arrow') {
      const [p1, p2] = el.points
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x)
      const size = el.arrowSize ?? 12
      const hx = p2.x - Math.cos(angle) * size
      const hy = p2.y - Math.sin(angle) * size
      const left = `${hx + Math.cos(angle + Math.PI / 2) * (size * 0.5)},${hy + Math.sin(angle + Math.PI / 2) * (size * 0.5)}`
      const right = `${hx + Math.cos(angle - Math.PI / 2) * (size * 0.5)},${hy + Math.sin(angle - Math.PI / 2) * (size * 0.5)}`
      return `<g fill="none" ${common}><line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" /><polygon points="${p2.x},${p2.y} ${left} ${right}" fill="${el.stroke}" /></g>`
    }
    if (el.type === 'freehand') {
      return `<path d="${el.smoothedPath}" fill="none" ${common} />`
    }
    if (el.type === 'text') {
      const font = `font-family="${el.fontFamily}" font-size="${el.fontSize}"`
      const lines = el.text.split('\n')
      const dy = el.fontSize * 1.2
      const texts = lines.map((line, i) => `<tspan x="${el.x}" dy="${i === 0 ? el.fontSize : dy}">${escapeHtml(line)}</tspan>`).join('')
      return `<text x="${el.x}" y="${el.y}" fill="${el.stroke}" ${font}>${texts}</text>`
    }
    return ''
  }).join('')

  const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${els}</svg>`
  return { svg, width, height }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export async function exportPNG(elements: Element[], scale = 1) {
  const { svg, width, height } = svgForElements(elements)
  const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  const img = new Image()
  img.decoding = 'async'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Failed to load SVG'))
    img.src = svgUrl
  })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0)

  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'canvas.png'
  a.click()
}

export function exportJSON(elements: Element[]) {
  const data = JSON.stringify({ elements }, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'scene.json'
  a.click()
  URL.revokeObjectURL(url)
}

export function importJSON(file: File): Promise<Element[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result))
        if (Array.isArray(data.elements)) resolve(data.elements)
        else resolve([])
      } catch (e) {
        reject(e)
      }
    }
    reader.onerror = reject
    reader.readAsText(file)
  })
}
