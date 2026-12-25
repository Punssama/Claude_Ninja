// Pictures in large square pixels: what the hall is drawn on, and the figures that are put on it. A color
// is a number, `0xRRGGBB`. Whole rows are filled and copied at once, for single steps are slow here.
import type { Picture } from './png'

export type { Picture }
/** No color: what is behind shows. */
export const NONE = 0xff000000

export const picture = (width: number, height: number, color = NONE): Picture => ({ width, height, pixels: new Uint32Array(width * height).fill(color) })

export function rect({ width, height, pixels }: Picture, x: number, y: number, wide: number, high: number, color: number): void {
  const left = x < 0 ? 0 : x, right = x + wide > width ? width : x + wide
  if (right <= left) return
  const end = y + high > height ? height : y + high
  for (let r = y < 0 ? 0 : y; r < end; r++) pixels.fill(color, r * width + left, r * width + right)
}
export function dot({ width, height, pixels }: Picture, x: number, y: number, color: number): void {
  if (x >= 0 && y >= 0 && x < width && y < height) pixels[y * width + x] = color
}
export const seen = ({ width, height, pixels }: Picture, x: number, y: number): number => (x >= 0 && y >= 0 && x < width && y < height ? (pixels[y * width + x] as number) : NONE)

/** A line, `thick` pixels wide and high. */
export function line(on: Picture, x0: number, y0: number, x1: number, y1: number, color: number, thick = 1): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), back = (thick - 1) >> 1
  for (let i = 0; i <= steps; i++) rect(on, Math.round(x0 + ((x1 - x0) * i) / steps) - back, Math.round(y0 + ((y1 - y0) * i) / steps) - back, thick, thick, color)
}
/** A filled oval; `from` and `to` cut it to a part of its height, -1 to 1. */
export function oval(on: Picture, x: number, y: number, rx: number, ry: number, color: number, from = -1, to = 1): void {
  for (let r = Math.ceil(y - ry); r <= y + ry; r++) {
    const share = (r - y) / ry
    if (share < from || share > to) continue
    const half = rx * Math.sqrt(Math.max(0, 1 - share * share)), left = Math.round(x - half)
    rect(on, left, r, Math.round(x + half) - left + 1, 1, color)
  }
}
/** The edge of an oval, a pixel wide. */
export function ring(on: Picture, x: number, y: number, rx: number, ry: number, color: number): void {
  const steps = Math.ceil((rx + ry) * 4)
  for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2; dot(on, Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), color) }
}

/** Letters that stand for colors; any other sign, as a dot or a space, is nothing. */
export type Legend = Readonly<Record<string, number>>
export function letters(on: Picture, art: readonly string[], x: number, y: number, legend: Legend): void {
  art.forEach((row, r) => { for (let c = 0; c < row.length; c++) { const color = legend[row[c] as string]; if (color !== undefined) dot(on, x + c, y + r, color) } })
}
export function lettered(art: readonly string[], legend: Legend): Picture {
  const made = picture(Math.max(...art.map(row => row.length)), art.length)
  letters(made, art, 0, 0, legend)
  return made
}

/** Mixed of two colors, `share` of the second. */
export function mixed(a: number, b: number, share: number): number {
  const part = (shift: number) => Math.round(((a >> shift) & 255) * (1 - share) + ((b >> shift) & 255) * share) << shift
  return part(16) | part(8) | part(0)
}
/** Lit by a light of its own color; 1 is as it is. */
export function lit(color: number, r: number, g: number, b: number): number {
  const part = (shift: number, by: number) => Math.min(255, Math.round(((color >> shift) & 255) * by)) << shift
  return part(16, r) | part(8, g) | part(0, b)
}

/** A picture to put on others: only its solid parts, each `x, y, length`. */
export type Sprite = { id: number; width: number; height: number; pixels: Uint32Array; parts: Int16Array }
let made = 0
export function sprite({ width, height, pixels }: Picture): Sprite {
  const parts: number[] = []
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (pixels[y * width + x] === NONE) continue
    const from = x
    while (x < width && pixels[y * width + x] !== NONE) x++
    parts.push(from, y, x - from)
  }
  made += 1
  return { id: made, width, height, pixels, parts: Int16Array.from(parts) }
}
export function stamp(on: Picture, { width, pixels, parts }: Sprite, x: number, y: number): void {
  for (let i = 0; i < parts.length; i += 3) {
    const row = y + (parts[i + 1] as number)
    if (row < 0 || row >= on.height) continue
    let left = x + (parts[i] as number), count = parts[i + 2] as number, from = (parts[i + 1] as number) * width + (parts[i] as number)
    if (left < 0) { from -= left; count += left; left = 0 }
    if (left + count > on.width) count = on.width - left
    if (count > 0) on.pixels.set(pixels.subarray(from, from + count), row * on.width + left)
  }
}

/** The same with an edge of one color around it, a pixel larger on every side. */
export function edged(of: Picture, color: number): Picture {
  const out = picture(of.width + 2, of.height + 2)
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const own = seen(of, x - 1, y - 1)
    if (own !== NONE) out.pixels[y * out.width + x] = own
    else if (seen(of, x - 2, y - 1) !== NONE || seen(of, x, y - 1) !== NONE || seen(of, x - 1, y - 2) !== NONE || seen(of, x - 1, y) !== NONE) out.pixels[y * out.width + x] = color
  }
  return out
}
export function mirrored({ width, height, pixels }: Picture): Picture {
  const out = picture(width, height)
  for (let y = 0; y < height; y++) out.pixels.set(pixels.slice(y * width, (y + 1) * width).reverse(), y * width)
  return out
}
/** Every color changed, nothing left out. */
export function dyed(of: Picture, change: (color: number) => number): Picture {
  const known = new Map<number, number>([[NONE, NONE]])
  return { ...of, pixels: of.pixels.map(color => { let to = known.get(color); if (to === undefined) { to = change(color); known.set(color, to) } return to }) }
}

/** Numbers that look random and are the same every time. */
export const noise = (a: number, b = 0): number => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) }
