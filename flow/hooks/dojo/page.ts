// A page of the dojo: a sheet of characters to write and draw on, and the places on it that can be chosen.
import { cells } from '../cells'
import { put, sheet } from '../mascot/field'
import type { Sheet } from '../mascot/field'
import type { Cell } from '../mascot/sprite'

/** A place that answers a click, and the arrow keys. */
export type Spot = { id: string; x: number; y: number; columns: number; rows: number }
export type Page = { sheet: Sheet; spots: Spot[]; columns: number; rows: number }

export const page = (columns: number, rows: number): Page => ({ sheet: sheet(columns, rows), spots: [], columns, rows })
export const draw = ({ sheet: on }: Page, picture: readonly (readonly Cell[])[], x: number, y: number): void => put(on, picture, x, y)

type Ink = { color: string; backgroundColor?: string; bold?: true }
/** Words from column `x` on, cut at `most` columns. Gives the column after them. */
export function write({ sheet: on, columns }: Page, x: number, y: number, text: string, ink: Ink, most = columns - x): number {
  const line = on[y]
  const row = cells(text)
  if (line === undefined) return x
  const fits = row.length <= most ? row : [...row.slice(0, Math.max(0, most - 1)), { ch: '…' }]
  fits.forEach(({ ch }, i) => { if (x + i >= 0 && x + i < columns) line[x + i] = { ch, ...ink } })
  return x + fits.length
}
export const widthOf = (text: string): number => cells(text).length

/** A color behind all that is already there, words and pictures alike. */
export function shade({ sheet: on }: Page, x: number, y: number, columns: number, rows: number, backgroundColor: string): void {
  for (let r = y; r < y + rows; r++) for (let c = x; c < x + columns; c++) {
    const line = on[r]
    if (line !== undefined && c >= 0 && c < line.length) line[c] = { backgroundColor, ...(line[c] ?? { ch: ' ' }) }
  }
}

/** Something tiny in the air: it shows where nothing is and before a plain patch of color, and never cuts into an outline. */
export function fleck({ sheet: on }: Page, x: number, y: number, ch: string, color: string): void {
  const line = on[y]
  if (line === undefined || x < 0 || x >= line.length) return
  const behind = line[x] ?? { ch: ' ' }
  const backgroundColor = behind.ch === '█' ? behind.color : behind.ch === ' ' ? behind.backgroundColor : null
  if (backgroundColor !== null) line[x] = { ch, color, ...(backgroundColor === undefined ? {} : { backgroundColor }) }
}

/** A round frame. */
export function frame(on: Page, x: number, y: number, columns: number, rows: number, color: string): void {
  write(on, x, y, `╭${'─'.repeat(columns - 2)}╮`, { color })
  for (let r = 1; r < rows - 1; r++) { write(on, x, y + r, '│', { color }); write(on, x + columns - 1, y + r, '│', { color }) }
  write(on, x, y + rows - 1, `╰${'─'.repeat(columns - 2)}╯`, { color })
}

/** How far something has come, 0 to 1. */
export function bar(on: Page, x: number, y: number, columns: number, share: number, color: string, rest: string): void {
  const full = Math.round(Math.max(0, Math.min(1, share)) * columns)
  write(on, x, y, '━'.repeat(full), { color })
  write(on, x + full, y, '─'.repeat(columns - full), { color: rest })
}

export type Way = 'up' | 'down' | 'left' | 'right'
/** The next place in a direction: the nearest, and rather one in line than one off to the side. */
export function beyond(spots: readonly Spot[], from: string | null, way: Way): string | null {
  const now = spots.find(s => s.id === from)
  if (now === undefined) return spots[0]?.id ?? null
  const middle = (s: Spot) => ({ x: s.x + s.columns / 2, y: (s.y + s.rows / 2) * 2 }) // a row is as high as two columns are wide
  const here = middle(now)
  let best: { id: string; far: number } | null = null
  for (const spot of spots) {
    if (spot.id === from) continue
    const { x, y } = middle(spot)
    const [ahead, aside] = way === 'right' ? [x - here.x, y - here.y] : way === 'left' ? [here.x - x, y - here.y] : way === 'down' ? [y - here.y, x - here.x] : [here.y - y, x - here.x]
    const far = ahead + Math.abs(aside) * 3
    if (ahead > 0.5 && (best === null || far < best.far)) best = { id: spot.id, far }
  }
  return best?.id ?? from
}
export const spotAt = (spots: readonly Spot[], x: number, y: number): string | null =>
  spots.findLast(s => x >= s.x && x < s.x + s.columns && y >= s.y && y < s.y + s.rows)?.id ?? null
