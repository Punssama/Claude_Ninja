// Turns what statusline.cjs prints into boxes that stretch and shrink by themselves. At the width it
// was printed for the picture is the same, cell for cell. When the window changes, Claude Code lays
// the boxes out again in the first picture it draws: the sliders give way and the side panel folds,
// without asking anyone.
import type { Elements, RenderElement } from 'claude-code'

import { cells } from './cells'
import type { Cell } from './cells'

type Table = Pick<Elements['terminal'], 'Box' | 'Text'>
export { cells }
export type { Cell }

const ROWS = 5
const MAIN_LEAST = 88 // the main panel's width when the side panel folds, as in statusline.cjs
const BETWEEN = 2
const SPARE = 160 // extra line, out of sight until a box grows; one that moves is drawn again before it matters

const STAMP = /\x1b\[38;2;0;(\d+);(\d+)m\x1b\[0m\s*$/
/** The window width a drawing was made for, or null when statusline.cjs did not make it. */
export function drawnFor(text: string): number | null {
  const found = STAMP.exec(text)
  return found ? Number(found[1]) * 256 + Number(found[2]) : null
}

/** Where a row splits into a part that may be cut and one that stays at the right edge. */
function lastGap(row: readonly Cell[]): number {
  let run = 0
  for (let i = row.length - 1; i >= 0; i--) {
    run = row[i]?.ch === ' ' ? run + 1 : 0
    if (run >= 3) return i + 3
  }
  return 0
}

/** What statusline.cjs printed, cell by cell. */
export const rowsOf = (text: string): Cell[][] => text.replace(STAMP, '').split('\n').map(cells)

export function dashboard({ Box, Text }: Table, rows: readonly Cell[][], columns: number, side: { rows: Cell[][]; width: number } | null, isMoving = false): { tree: RenderElement; side: { rows: Cell[][]; width: number } | null } | null {
  const top = rows[0]?.map(c => c.ch) ?? []
  const mainWidth = top.indexOf('╮') + 1
  const joints = top.flatMap((ch, i) => (ch === '┬' ? [i] : []))
  if (rows.length !== ROWS || top[0] !== '╭' || mainWidth === 0 || joints.length !== 2 || rows.some(row => row.length !== top.length)) return null

  const words = (part: readonly Cell[]) => {
    const runs: Cell[] = []
    for (const cell of part) {
      const last = runs.at(-1)
      if (last && last.color === cell.color && last.bold === cell.bold) last.ch += cell.ch
      else runs.push({ ...cell })
    }
    return runs.map(({ ch, ...style }) => <Text {...style}>{ch}</Text>)
  }
  const fixed = (part: readonly Cell[]) => <Box flexShrink={0}><Text>{words(part)}</Text></Box>
  // takes a share of the room that is left; what does not fit wraps to a second line, which nobody
  // sees, and `more` waits there for a box that grows
  const loose = (part: readonly Cell[], more = '', share = 1) => (
    <Box flexGrow={share} flexShrink={1} width={0} height={1} overflow="hidden">
      <Text>{words(part)}{more === '' ? null : <Text {...(part.at(-1)?.color === undefined ? {} : { color: part.at(-1)?.color })}>{more.repeat(isMoving ? 1 : SPARE)}</Text>}</Text>
    </Box>
  )
  const row = (...parts: RenderElement[]) => <Box height={1}>{parts}</Box>

  const border = (line: readonly Cell[], ends: readonly number[]) => row(...ends.flatMap((at, i) => {
    const next = ends[i + 1]
    return next === undefined ? [fixed(line.slice(at, at + 1))] : [fixed(line.slice(at, at + 1)), loose(line.slice(at + 1, next), '─')]
  }))
  const split = (line: readonly Cell[]) => {
    const inner = line.slice(1, -1)
    const gap = lastGap(inner)
    return row(fixed(line.slice(0, 1)), loose(inner.slice(0, gap)), fixed(inner.slice(gap)), fixed(line.slice(-1)))
  }
  // the line before the knob and the track after it keep their shares, so the knob stays in place
  const slider = (part: readonly Cell[]) => {
    const knob = part.findIndex(c => c.ch === '●')
    if (knob < 0) return [loose(part, '─')]
    const [done, track] = [part.slice(0, knob), part.slice(knob + 1)]
    return [...(done.length > 0 ? [loose(done, '━', done.length)] : []), fixed(part.slice(knob, knob + 1)), ...(track.length > 0 ? [loose(track, '─', track.length)] : [])]
  }
  const meter = (part: readonly Cell[]) => {
    const from = part.findIndex(c => '━●─'.includes(c.ch) && c.ch !== '')
    let to = from
    while (to >= 0 && to < part.length && part[to]?.ch !== '' && '━●─'.includes(part[to]?.ch ?? ' ')) to++
    return (
      <Box flexGrow={1} flexShrink={1} width={0} height={1} overflow="hidden">
        {from < 0 ? loose(part) : [fixed(part.slice(0, from)), ...slider(part.slice(from, to)), fixed(part.slice(to))]}
      </Box>
    )
  }

  const line = (i: number) => rows[i] ?? []
  const main = (i: number) => line(i).slice(0, mainWidth)
  const [a = 0, b = 0] = joints
  const ends = [0, a, b, mainWidth - 1]
  const wall = main(1).slice(0, 1)

  const sideFrom = top.indexOf('╭', 1)
  const isOpen = sideFrom > 0
  // the side panel as last seen waits out of sight, for a window that grows
  const now = isOpen ? { rows: rows.map(r => r.slice(sideFrom)), width: top.length - sideFrom } : side
  const spare = columns - top.length
  // on a huge window both panels keep their widths; otherwise the main one takes what is left
  const isLoose = !isOpen || spare === 0

  const tree = (
    <Box flexWrap="wrap" width="100%" height={ROWS} overflow="hidden">
      <Box flexDirection="column" height={ROWS} flexShrink={1} flexGrow={isLoose ? 1 : 0} width={isLoose ? Math.min(MAIN_LEAST, mainWidth) : mainWidth}>
        {border(main(0), ends)}
        {row(fixed(wall), meter(main(1).slice(1, a)), fixed(wall), meter(main(1).slice(a + 1, b)), fixed(wall), meter(main(1).slice(b + 1, -1)), fixed(wall))}
        {border(main(2), ends)}
        {split(main(3))}
        {border(main(4), ends)}
      </Box>
      {!isOpen && spare > 0 ? <Box width={spare} flexShrink={0} /> : null}
      {now ? (
        <Box flexDirection="column" height={ROWS} flexShrink={1} width={now.width} marginLeft={BETWEEN}>
          {now.rows.map((r, i) => (i % 2 === 0 ? border(r, [0, r.length - 1]) : split(r)))}
        </Box>
      ) : null}
    </Box>
  )
  return { tree, side: now }
}
