// A canvas (176 by 120 unless told otherwise) that ends up as characters: two dots across and three down (sextants,
// which Windows Terminal draws itself), or two down where a terminal may lack those. A character
// has two colors, so the fitting picks the pair that comes closest.

const HEX = {
  none: '', ground: '#12131b', white: '#ffffff',
  orange: '#d97757', orangeLit: '#ee9a7e', orangeDark: '#ad5a40',
  black: '#0d0809', cloth: '#5c1c28', fold: '#341319', eye: '#0a0a0f', skin: '#f0e4cc',
  red: '#e8384f', redDark: '#a82439', wrap: '#c23148',
  plate: '#ffe3a6', plateMid: '#f0bd62', plateDark: '#b9853a', gold: '#ffd98a', goldDark: '#c99a4b',
  edge: '#e6ecfc', spine: '#8d96b8', lacquer: '#8e2c40', lacquerLit: '#c75a70',
  air: '#8fd8f5', airFaint: '#4f7f9e', aura: '#7cc4f0', auraFaint: '#3f6d94',
  smoke: '#e2e6f5', smokeMid: '#a9b0ce', smokeDark: '#6c7394',
  fireCore: '#fff3c4', fireYellow: '#ffd166', fireOrange: '#ff8c42', fireRed: '#d8432c', ember: '#ffb35c', ash: '#33262b',
  bug: '#8fd694', bugLit: '#c9f2c4', bugDark: '#3d8a58',
  oni: '#a184f0', oniLit: '#cbb8ff', oniDark: '#6348b5', club: '#8a5a3c',
  key: '#8f97b8', keyDark: '#4a5070', iron: '#5b6180', ironLit: '#8a92b3', ironDark: '#363b55',
  bark: '#8a5a3c', barkDark: '#5f3b27', wood: '#e3bd90', leaf: '#8fd694',
  bamboo: '#7ccf7a', bambooDark: '#3f8f55', bambooLit: '#c4f0a8', heart: '#ff6f91', heartLit: '#ffc2d1',
  // the companions
  fox: '#f4f1ff', foxDark: '#b9b6d8', foxTip: '#ff6b5e', dog: '#e9a55c', dogDark: '#b8733a', cream: '#fff0d8',
  cat: '#8f96bd', catDark: '#5c638c', catEye: '#ffe27a', toad: '#7fcf6e', toadDark: '#3f8a4c', toadLit: '#d8f5a8',
  owl: '#a9805e', owlDark: '#6d4b35', owlLit: '#f1ddbb', dragon: '#4fd1c5', dragonDark: '#24877f', dragonLit: '#bff5e6',
} as const
export type Ink = keyof typeof HEX
const INKS = Object.keys(HEX) as Ink[]
const NUMBER = Object.fromEntries(INKS.map((k, i) => [k, i])) as Record<Ink, number>
const BACKGROUND = '#1a1b26' // what an empty dot shows

/** Inks an outfit wears in place of its own. Everything drawn in those inks changes with them. */
export type Dye = Partial<Record<Ink, string>>
/** An ink as a number, `0xRRGGBB`, for what is drawn in pixels. */
export const inkOf = (ink: Exclude<Ink, 'none'>, dye?: Dye): number => parseInt((dye?.[ink] ?? HEX[ink]).slice(1), 16)
type Palette = { hex: readonly string[]; rgb: readonly number[][]; gaps: Map<number, number> }
const palettes = new Map<Dye | undefined, Palette>()
function paletteOf(dye: Dye | undefined): Palette {
  const known = palettes.get(dye)
  if (known) return known
  const hex = INKS.map(k => dye?.[k] ?? HEX[k])
  const made = { hex, rgb: hex.map(h => [1, 3, 5].map(i => parseInt((h || BACKGROUND).slice(i, i + 2), 16))), gaps: new Map<number, number>() }
  palettes.set(dye, made)
  return made
}

const WIDTH = 176
const HEIGHT = 120
/** Characters across and down. The drawing keeps its shape at either size. */
export const SIZES = { small: { columns: 44, rows: 15 }, large: { columns: 64, rows: 22 } } as const
/** `down`: dots to a character from top to bottom, 3 for sextants or 2 for quarter blocks. */
export type Size = { columns: number; rows: number; down: 2 | 3 }

/** How what is painted next is changed: moved, recolored, or cut off outside a shape. */
export type Look = { dx?: number; dy?: number; tint?: (ink: Ink) => Ink; clip?: (x: number, y: number) => boolean }

export type Canvas = {
  /** True where there is room for the finest details. */
  isFine: boolean
  /** The nearest height that keeps edges on whole dots. */
  snap: (height: number) => number
  rect: (x0: number, y0: number, x1: number, y1: number, ink: Ink) => void
  line: (x0: number, y0: number, x1: number, y1: number, width: number, ink: Ink, endWidth?: number) => void
  oval: (x: number, y: number, rx: number, ry: number, ink: Ink) => void
  fill: (x0: number, y0: number, x1: number, y1: number, ink: Ink, isInside: (x: number, y: number) => boolean) => void
  /** Paints what `paint` paints with `look` on top of any look already worn. */
  wear: (look: Look, paint: () => void) => void
  rows: () => Run[][]
}

export function canvas(size: Size, wide = WIDTH, high = HEIGHT, dye?: Dye): Canvas {
  // two samples each way for every dot on screen
  const width = size.columns * 4
  const height = size.rows * size.down * 2
  const sx = width / wide
  const sy = height / high
  const dot = high / (size.rows * size.down)
  const pixels = new Uint8Array(width * height)
  let look: Look = {}

  const paint = (x0: number, y0: number, x1: number, y1: number, ink: Ink, isInside: ((x: number, y: number) => boolean) | null) => {
    const { dx = 0, dy = 0, tint, clip } = look
    const value = NUMBER[tint ? tint(ink) : ink]
    const left = Math.max(0, Math.ceil((x0 + dx) * sx - 0.5)), right = Math.min(width, Math.ceil((x1 + dx) * sx - 0.5))
    const top = Math.max(0, Math.ceil((y0 + dy) * sy - 0.5)), bottom = Math.min(height, Math.ceil((y1 + dy) * sy - 0.5))
    if (right <= left) return
    for (let py = top; py < bottom; py++) {
      const row = py * width
      if (isInside === null && clip === undefined) { pixels.fill(value, row + left, row + right); continue }
      const y = (py + 0.5) / sy - dy
      for (let px = left; px < right; px++) {
        const x = (px + 0.5) / sx - dx
        if ((isInside === null || isInside(x, y)) && (clip === undefined || clip(x, y))) pixels[row + px] = value
      }
    }
  }

  return {
    isFine: size.columns > 50 && size.down === 3,
    snap: h => Math.round(h / dot) * dot,
    rect: (x0, y0, x1, y1, ink) => paint(x0, y0, x1, y1, ink, null),
    fill: paint,
    oval: (cx, cy, rx, ry, ink) => {
      if (rx > 0 && ry > 0) paint(cx - rx, cy - ry, cx + rx, cy + ry, ink, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
    },
    line: (x0, y0, x1, y1, w0, ink, w1 = w0) => {
      const dx = x1 - x0, dy = y1 - y0, length = dx * dx + dy * dy || 1, m = Math.max(w0, w1) / 2
      paint(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, ink, (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / length))
        const ox = x - x0 - dx * t, oy = y - y0 - dy * t, w = (w0 + (w1 - w0) * t) / 2
        return ox * ox + oy * oy <= w * w
      })
    },
    wear: (next, inner) => {
      const before = look
      look = {
        dx: (before.dx ?? 0) + (next.dx ?? 0), dy: (before.dy ?? 0) + (next.dy ?? 0),
        ...(next.tint ?? before.tint ? { tint: next.tint ?? before.tint } : {}), ...(next.clip ?? before.clip ? { clip: next.clip ?? before.clip } : {}),
      } as Look
      inner()
      look = before
    },
    rows: () => fit(pixels, width, size, paletteOf(dye)),
  }
}

export type Run = { text: string; color?: string; backgroundColor?: string }

/** The value most of four samples have; between equals, something over nothing. */
function common(a: number, b: number, c: number, d: number): number {
  if (a === b && b === c && c === d) return a
  let best = 0, most = 0
  for (const v of [a, b, c, d]) {
    const n = (a === v ? 1 : 0) + (b === v ? 1 : 0) + (c === v ? 1 : 0) + (d === v ? 1 : 0)
    if (n > most || (n === most && best === 0)) { best = v; most = n }
  }
  return best
}

function fit(pixels: Uint8Array, width: number, size: Size, palette: Palette): Run[][] {
  const wide = size.columns * 2
  const dots = new Uint8Array(wide * size.rows * size.down)
  for (let i = 0; i < dots.length; i++) {
    const at = (i % wide) * 2 + Math.floor(i / wide) * 2 * width
    const a = pixels[at] ?? 0, b = pixels[at + 1] ?? 0, c = pixels[at + width] ?? 0, d = pixels[at + width + 1] ?? 0
    dots[i] = common(pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + width] ?? 0, pixels[at + width + 1] ?? 0)
  }
  const rows: Run[][] = []
  const here = new Array<number>(size.down * 2).fill(0)
  for (let y = 0; y < size.rows; y++) {
    const row: Run[] = []
    for (let x = 0; x < size.columns; x++) {
      for (let i = 0; i < here.length; i++) here[i] = dots[(y * size.down + (i >> 1)) * wide + x * 2 + (i & 1)] ?? 0
      const run = cell(here, size.down, palette)
      const last = row.at(-1)
      if (last && last.color === run.color && last.backgroundColor === run.backgroundColor) last.text += run.text
      else row.push(run)
    }
    rows.push(row)
  }
  return rows
}

// dots from left to right, then down: the first is 1, the next 2, then 4, 8, 16 and 32
const QUARTERS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█']
/** Sextants run in order from U+1FB00, without the four shapes that already had a character. */
export function block(mask: number, down: 2 | 3): string {
  if (down === 2) return QUARTERS[mask] ?? ' '
  if (mask === 0) return ' '
  if (mask === 21) return '▌'
  if (mask === 42) return '▐'
  if (mask === 63) return '█'
  return String.fromCodePoint(0x1fb00 + mask - 1 - (mask > 21 ? 1 : 0) - (mask > 42 ? 1 : 0))
}
const light = ({ rgb }: Palette, a: number) => (rgb[a] ?? []).reduce((n, v) => n + v, 0)
function apart({ rgb, gaps }: Palette, a: number, b: number): number {
  const key = a * 256 + b
  const known = gaps.get(key)
  if (known !== undefined) return known
  const gap = (rgb[a] ?? []).reduce((n, v, i) => n + (v - (rgb[b]?.[i] ?? 0)) ** 2, 0)
  gaps.set(key, gap)
  return gap
}

/**
 * The best character for its dots, in two colors. Beside an empty dot there is room for only one
 * color, so a dot of another shows as that color or as empty, whichever is closer: the shadow and
 * the black cloth fade into the background instead of turning orange.
 */
function cell(here: readonly number[], down: 2 | 3, palette: Palette): Run {
  const { hex } = palette
  const first = here[0] ?? 0
  if (here.every(c => c === first)) return first === 0 ? { text: ' ' } : { text: '█', color: hex[first] ?? '' }
  const inks = [...new Set(here)].filter(c => c !== 0)
  const isOpen = here.includes(0)
  let front = 0, back = 0, least = Infinity
  for (const f of inks) {
    for (const b of isOpen ? [0] : inks) {
      let error = 0
      for (const c of here) error += Math.min(apart(palette, c, f), apart(palette, c, b))
      // of two equally good colors take the brighter, so a blade keeps its edge
      if (error < least || (error === least && light(palette, f) > light(palette, front))) { front = f; back = b; least = error }
    }
  }
  let mask = 0
  here.forEach((c, i) => { if (c !== 0 && apart(palette, c, front) <= apart(palette, c, back)) mask |= 1 << i })
  const color = hex[front] ?? ''
  return isOpen || front === back ? { text: block(mask, down), color } : { text: block(mask, down), color, backgroundColor: hex[back] ?? '' }
}
