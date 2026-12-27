// The hall in characters, for where a terminal shows no picture inside Claude Code. Each character
// stands for a few of the hall's pixels: two dots across and three down (or two, where a font may
// lack those), in the two colors that come closest to them. What the picture loses is told in words
// beside it.
import { block } from '../mascot/canvas'
import type { Run } from '../mascot/canvas'
import type { Pack, Show } from './show'

// A row is written down as short as can be, for the engine draws only so much text to a pane (about
// 100000 signs): a sign for the dots that are set and three for each color, six bits to a sign; and
// `*` with a number where a character comes again.
const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const sign = (value: number): string => SIGNS[value] as string
const VALUES = new Map([...SIGNS].map((ch, i) => [ch, i]))
const inSigns = (rgb: readonly number[]): string =>
  rgb.map(v => sign(Math.min(63, Math.round(v) >> 2))).join('')
const hexOf = (signs: string): string => `#${[...signs].map(ch => {
  const v = VALUES.get(ch) ?? 0
  return ((v << 2) | (v >> 4)).toString(16).padStart(2, '0')
}).join('')}`

/**
 * A row as it was written down, as runs to draw. `down`: the dots to a character from top to bottom.
 */
export function read(row: string, down: 2 | 3): Run[] {
  const out: Run[] = []
  let text = ' ', color: string | undefined, backgroundColor = ''
  for (let at = 0; at < row.length;) {
    let times = 1
    if (row[at] === '*') { times = VALUES.get(row[at + 1] as string) ?? 0; at += 2 }
    else {
      const mask = VALUES.get(row[at] as string) ?? 0
      text = block(mask, down)
      color = mask === 0 ? undefined : hexOf(row.slice(at + 1, at + 4))
      backgroundColor = hexOf(row.slice(at + (mask === 0 ? 1 : 4), at + (mask === 0 ? 4 : 7)))
      at += mask === 0 ? 4 : 7
    }
    const last = out.at(-1), more = text.repeat(times)
    if (last && last.color === color && last.backgroundColor === backgroundColor) last.text += more
    else out.push({ text: more, ...(color === undefined ? {} : { color }), backgroundColor })
  }
  return out
}

/**
 * The dots of one character in two colors, written down: the pair that lies furthest apart, each with
 * its nearest.
 */
function character(dots: readonly number[][]): string {
  let one = 0, two = 0, far = -1
  for (let a = 0; a < dots.length; a++) for (let b = a + 1; b < dots.length; b++) {
    const gap = apart(dots[a] as number[], dots[b] as number[])
    if (gap > far) { far = gap; one = a; two = b }
  }
  const front = [0, 0, 0, 0], back = [0, 0, 0, 0]
  let mask = 0
  dots.forEach((dot, i) => {
    const isFront = far > SAME
      && apart(dot, dots[two] as number[]) < apart(dot, dots[one] as number[])
    if (isFront) mask |= 1 << i
    const to = isFront ? front : back
    dot.forEach((v, k) => { to[k] = (to[k] as number) + v })
    to[3] = (to[3] as number) + 1
  })
  const mean = ([r = 0, g = 0, b = 0, n = 1]: number[]) => inSigns([r / n, g / n, b / n])
  return mask === 0 ? sign(0) + mean(back) : sign(mask) + mean(front) + mean(back)
}
const SAME = 60 // colors this close are one: a floor is plain, not speckled
/** How different two colors look; the eye minds green most. */
const apart = (a: readonly number[], b: readonly number[]): number =>
  2 * ((a[0] as number) - (b[0] as number)) ** 2 + 4 * ((a[1] as number) - (b[1] as number)) ** 2
  + 3 * ((a[2] as number) - (b[2] as number)) ** 2

/** Makes a piece of the hall into rows of characters, one to a line. */
export const mosaic = (cell: { width: number; height: number }, down: 2 | 3): Pack =>
  (picture, x, y, width, height, across, downward, origin) => {
    const columns = Math.round(width / cell.width), rows = Math.round(height / cell.height)
    const edge = (at: number, { out, art }: { out: number; art: number }) =>
      Math.round((at * art) / out)
    const made: string[] = []
    for (let r = 0; r < rows; r++) {
      let row = '', last = '', again = 0
      const end = () => { if (again > 0) row += `*${sign(again)}`; again = 0 }
      for (let c = 0; c < columns; c++) {
        const dots: number[][] = []
        for (let i = 0; i < down * 2; i++) {
          const left = x + (c + (i & 1) / 2) * cell.width
          const top = y + (r + (i >> 1) / down) * cell.height
          const x0 = edge(left, across) - origin.x, y0 = edge(top, downward) - origin.y
          const x1 = Math.max(x0 + 1, edge(left + cell.width / 2, across) - origin.x)
          const y1 = Math.max(y0 + 1, edge(top + cell.height / down, downward) - origin.y)
          const sum = [0, 0, 0]
          let n = 0
          for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
            const at = Math.min(picture.height - 1, py) * picture.width
              + Math.min(picture.width - 1, px)
            const color = picture.pixels[at] as number
            sum[0] = (sum[0] as number) + ((color >> 16) & 255)
            sum[1] = (sum[1] as number) + ((color >> 8) & 255)
            sum[2] = (sum[2] as number) + (color & 255)
            n += 1
          }
          dots.push(sum.map(v => v / n))
        }
        const next = character(dots)
        if (next === last && again < 63) again += 1
        else { end(); row += next; last = next }
      }
      end()
      made.push(row)
    }
    return made.join('\n')
  }

/**
 * What a character stands for when a hall is laid out for it. It is twice as high as it is wide, more
 * matters not.
 */
export const LETTER = { width: 5, height: 10 }

const opened = new Map<string, readonly string[]>()
/** The whole hall, put together from its pieces, row by row. */
export function sheetOf({ grid }: Pick<Show, 'grid'>): string[] {
  return grid.flatMap(line => {
    const pieces = line.map(({ png }) => {
      let rows = opened.get(png)
      if (rows === undefined) {
        if (opened.size > 2000) opened.clear()
        opened.set(png, (rows = png.split('\n')))
      }
      return rows
    })
    return Array.from({ length: line[0]?.rows ?? 0 }, (_, r) => pieces.map(rows => rows[r]).join(''))
  })
}
