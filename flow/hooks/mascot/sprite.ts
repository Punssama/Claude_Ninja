// Small figures drawn as text: one letter is one dot, `.` is empty. A character on screen is 2 dots
// across and 3 down and holds two colors, or one where any of its dots is empty, so the letters are
// laid out to change color between characters.
import { canvas } from './canvas'
import type { Canvas, Dye, Ink, Run } from './canvas'

/** What each letter paints. */
export type Legend = Readonly<Record<string, Ink>>
export type Art = readonly string[]
export type Cell = { ch: string; color?: string; backgroundColor?: string; bold?: true }

/** One picture over another: where the upper one is empty the lower one shows; `_` rubs out. */
export function over(under: Art, upper: Art, dx = 0, dy = 0): string[] {
  return under.map((row, y) => {
    const line = upper[y - dy]
    if (line === undefined) return row
    return [...row].map((ch, x) => { const top = line[x - dx] ?? '.'; return top === '.' ? ch : top === '_' ? '.' : top }).join('')
  })
}

/** The figure looking the other way. */
export const mirrored = (art: Art): string[] => art.map(row => [...row].reverse().join(''))

/** Moved within its frame: right and down are positive, and what leaves the frame is gone. */
export function moved(art: Art, dx: number, dy: number): string[] {
  const wide = art[0]?.length ?? 0
  return art.map((_, y) => Array.from({ length: wide }, (_, x) => art[y - dy]?.[x - dx] ?? '.').join(''))
}

/** Taller by `rows` empty rows on top. */
export const under = (art: Art, rows: number): string[] => [...Array<string>(rows).fill('.'.repeat(art[0]?.length ?? 0)), ...art]

/** The dots as characters, one entry for each column on screen. Its size must be whole characters: 2 dots by 3. */
export function cellsOf(art: Art, legend: Legend, down: 2 | 3, dye?: Dye): Cell[][] {
  const wide = art[0]?.length ?? 0
  const c = canvas({ columns: wide / 2, rows: art.length / 3, down }, wide, art.length, dye)
  art.forEach((row, y) => {
    for (let x = 0; x < wide; x++) {
      const ink = legend[row[x] ?? '.']
      if (ink === undefined || ink === 'none') continue
      let end = x + 1
      while (end < wide && row[end] === row[x]) end++
      c.rect(x, y, end, y + 1, ink)
      x = end - 1
    }
  })
  return c.rows().map(apart)
}

const kept = new Map<string, Cell[][]>()
/** What `draw` paints in a place of `columns` by `rows` characters, one unit to a dot. `key` names it: it is painted once and kept. */
export function painted(key: string, columns: number, rows: number, down: 2 | 3, draw: (c: Canvas) => void, dye?: Dye): Cell[][] {
  const id = `${key}/${columns}/${rows}/${down}`
  const known = kept.get(id)
  if (known) return known
  const c = canvas({ columns, rows, down }, columns * 2, rows * 3, dye)
  draw(c)
  const made = c.rows().map(apart)
  if (kept.size > 400) kept.clear()
  kept.set(id, made)
  return made
}

/** A row of runs, one entry for each column. */
export const apart = (row: readonly Run[]): Cell[] => row.flatMap(({ text, ...colors }) => [...text].map(ch => ({ ch, ...colors })))

/** The entries of a row, put together again into as few runs as can be. */
export function runs(row: readonly Cell[]): (Run & { bold?: true })[] {
  const out: (Run & { bold?: true })[] = []
  for (const { ch, ...colors } of row) {
    const last = out.at(-1)
    if (last && last.color === colors.color && last.backgroundColor === colors.backgroundColor && last.bold === colors.bold) last.text += ch
    else out.push({ text: ch, ...colors })
  }
  return out
}
