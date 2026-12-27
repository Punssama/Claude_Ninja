// The same pieces of the hall as `png.ts` makes, for terminals that take pictures as DEC sixels,
// among them Windows Terminal. A sixel is a column of six pixels in one color; a band of them is gone
// over once for each of its colors. Nothing is mixed or dithered: the hall has few colors, and what
// stands still must not shimmer. After the encoder of pixtuoid (MIT), which draws its office the same
// way.
import { NONE } from './brush'
import { shows, starts } from './png'
import type { Over, Picture, Ratio } from './png'

const BAND = 6
const MOST_COLORS = 256
const LEAST_RUN = 4 // a shorter run is as short written out

let field = new Uint8Array(65536)
let bits = new Uint8Array(1024 * MOST_COLORS)

const percent = (channel: number): number => Math.round((channel * 100) / 255)

/** A piece of the hall, asked for as in `png`, as the terminal takes it from the cursor on. */
export function sixel(
  picture: Picture, x: number, y: number, width: number, height: number, across: Ratio, down: Ratio,
  origin: { x: number; y: number }, over: readonly Over[] = [],
): string {
  if (field.length < width * height) field = new Uint8Array(width * height * 2)
  const known = new Map<number, number>()
  let palette = ''
  const indexed = (color: number): number => {
    const at = known.get(color)
    if (at !== undefined) return at
    // more colors than there is room for are drawn in the last one; nothing here comes near that
    const next = Math.min(known.size, MOST_COLORS - 1)
    if (known.size < MOST_COLORS) {
      const share = [16, 8, 0].map(shift => percent((color >>> shift) & 255)).join(';')
      palette += `#${next};2;${share}`
    }
    known.set(color, next)
    return next
  }

  for (let r = 0; r < height;) {
    const py = shows(y + r, down) - origin.y
    const until = Math.min(height, starts(py + origin.y + 1, down) - y)
    for (let c = 0; c < width;) {
      const px = shows(x + c, across) - origin.x
      const isIn = py < picture.height && px < picture.width
      const value = indexed(isIn ? picture.pixels[py * picture.width + px] as number : 0)
      const end = Math.min(width, starts(px + origin.x + 1, across) - x)
      field.fill(value, r * width + c, r * width + end)
      c = end
    }
    for (let again = r + 1; again < until; again++) {
      field.copyWithin(again * width, r * width, (r + 1) * width)
    }
    r = until
  }
  for (const { x: left, y: top, size, width: wide, height: high, pixels } of over) {
    for (let i = 0; i < wide * high; i++) {
      const color = pixels[i] as number
      if (color === NONE) continue
      const from = Math.max(0, left + (i % wide) * size)
      const to = Math.min(width, left + (i % wide + 1) * size)
      const row = top + Math.floor(i / wide) * size
      if (to <= from) continue
      const value = indexed(color)
      for (let r = Math.max(0, row); r < Math.min(height, row + size); r++) {
        field.fill(value, r * width + from, r * width + to)
      }
    }
  }

  const colors = Math.min(known.size, MOST_COLORS)
  if (bits.length < colors * width) bits = new Uint8Array(colors * width * 2)
  const ends = new Int32Array(colors)
  let out = ''
  for (let band = 0; band < height; band += BAND) {
    bits.fill(0, 0, colors * width)
    ends.fill(0)
    for (let r = band; r < Math.min(height, band + BAND); r++) {
      const bit = 1 << (r - band)
      for (let c = 0; c < width; c++) {
        const value = field[r * width + c] as number
        bits[value * width + c] = (bits[value * width + c] as number) | bit
        if ((ends[value] as number) <= c) ends[value] = c + 1
      }
    }
    let isFirst = true
    for (let value = 0; value < colors; value++) {
      const end = ends[value] as number
      if (end === 0) continue
      out += `${isFirst ? '' : '$'}#${value}` // back to the beginning of the band, for the next color
      isFirst = false
      for (let c = 0; c < end;) {
        const six = bits[value * width + c] as number
        let run = 1
        while (c + run < end && bits[value * width + c + run] === six) run++
        const sign = String.fromCharCode(63 + six)
        out += run < LEAST_RUN ? sign.repeat(run) : `!${run}${sign}`
        c += run
      }
    }
    if (band + BAND < height) out += '-'
  }
  // 1: what is not set stays as it was, for the last band may reach over the piece below
  return `\x1bP0;1;0q"1;1;${width};${height}${palette}${out}\x1b\\`
}
