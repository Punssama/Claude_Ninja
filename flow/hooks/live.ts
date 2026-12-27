// What makes the dashboard move: a throwing star flies round its frame while Claude works, meters glide to
// a new value, what changed glows, and a finished turn sends a wave through it. It only recolors what
// statusline.cjs drew, and at rest leaves it as it is. All times are frames of its clock, see `FRAME_MS`.
import type { OutfitName, WarSight } from '../types'
import type { Cell } from './dashboard'
import { OUTFITS } from './mascot/outfits'
import { C, gradient, mix } from './paint'
import { badge, blades, calm, hearWar, JOLT, lacquer, lead } from './warpaint'
import { inkAt, pieceAt, shareAt, TRAIL } from './warpaint'
import type { WarMemory } from './warpaint'

export const FRAME_MS = 150
const FRAME = '#696e96', FAINT = '#9399b2', AMBER = '#fab387', RED = '#f38ba8' // as statusline.cjs paints them
const WHITE = '#ffffff', VIOLET = '#cba6f7', GREEN = '#a6e3a1'
const STAR = '\u{f137f}', RUN = '\u{f046e}', KICK = '\u{f082c}'
const TAIL = 14, SPEED = 2 // cells behind the star, and cells it flies in a frame
const GLOW = 8 // frames a new number shines
const EMBERS = { [RED]: ['#ff5c57', '#ffb454', RED], [AMBER]: ['#ffcf6b', AMBER, '#ff9d5c'] } as const

type Row = Cell[]
export type Now = {
  frame: number
  isMoving: boolean
  isWorking: boolean
  /** Go up when something went well, and when it did not. */
  cheers: number
  scares: number
  clones: number
  outfit: OutfitName
  /** Milliseconds, for the seconds of the task. */
  time: number
  /** The war that is on, if it is to be seen; see `warpaint`. */
  war?: WarSight | null
  /** How many other windows wait for the person. */
  asking?: number
}
export type Memory = {
  shape: string
  /** Whether the meters rise from nothing, as in the first drawing, or start where they are. */
  isFirst: boolean
  rows: Row[]
  frame: number
  isWorking: boolean
  cheers: number
  scares: number
  glow: Map<number, number>
  knobs: Map<number, number>
  wave: { from: number; color: string } | null
  scaredAt: number
  startedAt: number
  war: WarMemory
}
export const fresh = (): Memory => ({ shape: '', isFirst: true, rows: [], frame: -1, isWorking: false, cheers: 0, scares: 0, glow: new Map(), knobs: new Map(), wave: null, scaredAt: -99, startedAt: 0, war: calm() })

const noise = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) }
const isTrack = (cell: Cell | undefined) => cell !== undefined && cell.ch !== '' && '━●─'.includes(cell.ch)
const tinted = (cell: Cell, color: string, share: number): Cell => (share <= 0 ? cell : { ...cell, color: mix(cell.color ?? C.text, color, Math.min(1, share)) })

/** The sliders of the meters' row: from the first cell to the one after the last. */
export function sliders(row: Row): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = []
  for (let i = 0; i < row.length; i++) {
    if (!isTrack(row[i])) continue
    const from = i
    while (isTrack(row[i])) i++
    if (i - from >= 3) out.push({ from, to: i })
  }
  return out
}
/** Where the task stands in the row of details: from the second column to the last wide gap before the clock. */
function task(row: Row, from: number, end: number): { from: number; to: number; until: number } {
  let until = end, spaces = 0
  for (let i = end - 1; i > from; i--) {
    spaces = row[i]?.ch === ' ' ? spaces + 1 : 0
    if (spaces === 3) { until = i + 3; break }
  }
  while (until > from && row[until - 1]?.ch === ' ') until-- // back over the whole gap
  let right = until
  while (right < end && row[right]?.ch === ' ') right++
  while (from < until && row[from]?.ch === ' ') from++
  return { from, to: until, until: right }
}

const CLOCK = /^(?:(\d+)m )?(\d+)s$/
/** The seconds of the task, counted on between two drawings of the script. */
function tick(row: Row, place: { from: number; to: number; until: number }, memory: Memory, time: number): void {
  let from = place.to
  while (from > place.from && row[from - 1]?.color === FAINT) from--
  const text = row.slice(from, place.to).map(c => c.ch).join('')
  const found = CLOCK.exec(text)
  if (!found) return
  const start = time - (Number(found[1] ?? 0) * 60 + Number(found[2])) * 1000
  // the earliest guess is the best, for the script rounds down; one much later is another turn
  if (memory.startedAt === 0 || start < memory.startedAt || start - memory.startedAt > 4000) memory.startedAt = start
  const seconds = Math.floor((time - memory.startedAt) / 1000), minutes = Math.floor(seconds / 60)
  if (minutes >= 60) return
  const next = minutes > 0 ? `${minutes}m ${String(seconds % 60).padStart(2, '0')}s` : `${seconds}s`
  if (next.length < text.length || from + next.length > place.until - 3) return
  ;[...next].forEach((ch, i) => { row[from + i] = { ch, color: FAINT } })
  place.to = from + next.length
}

/** Clockwise round a panel, from its upper left corner. */
function round(left: number, right: number, rows: number): [number, number][] {
  const wide = right - left + 1
  return [
    ...Array.from({ length: wide }, (_, i): [number, number] => [0, left + i]), ...Array.from({ length: rows - 2 }, (_, i): [number, number] => [i + 1, right]),
    ...Array.from({ length: wide }, (_, i): [number, number] => [rows - 1, right - i]), ...Array.from({ length: rows - 2 }, (_, i): [number, number] => [rows - 2 - i, left]),
  ]
}

/** What changed since the last drawing, taken in. */
function hear(memory: Memory, drawn: Row[], now: Now, still: (r: number, c: number) => boolean): void {
  if (drawn !== memory.rows) {
    const shape = drawn.map(row => row.length).join() + '/' + drawn[0]?.findIndex(c => c.ch === '╮')
    const isKnown = shape === memory.shape
    if (!isKnown) { memory.isFirst = memory.shape === ''; memory.glow.clear(); memory.knobs.clear() }
    else if (now.isMoving) drawn.forEach((row, r) => row.forEach((cell, c) => {
      if (cell.ch !== memory.rows[r]?.[c]?.ch && cell.ch.trim() !== '' && !isTrack(cell) && !still(r, c)) memory.glow.set(r * 1000 + c, now.frame)
    }))
    Object.assign(memory, { shape, rows: drawn })
  }
  if (memory.isWorking && !now.isWorking) { memory.wave = { from: now.frame, color: C.gold }; memory.startedAt = 0 }
  if (now.cheers > memory.cheers) memory.wave = { from: now.frame, color: GREEN }
  if (now.scares > memory.scares) memory.scaredAt = now.frame
  Object.assign(memory, { isWorking: now.isWorking, cheers: now.cheers, scares: now.scares })
}

/** A wide sign and how many. */
const sign = (kanji: string, count: number, color: string): Cell[] =>
  [kanji, '', ...` ${count}`].map((ch): Cell => ({ ch, color, bold: true }))

/** The dashboard as it looks at this moment. */
export function live(drawn: Row[], memory: Memory, now: Now): Row[] {
  const { frame, isMoving, isWorking, war = null } = now
  const top = drawn[0] ?? [], details = drawn.length - 2
  const right = top.findIndex(c => c.ch === '╮'), second = top.findIndex(c => c.ch === '┬')
  const sideFrom = top.findIndex((c, i) => i > 0 && c.ch === '╭')
  if (right < 0 || second < 0) return drawn
  const place = task(drawn[details] ?? [], second + 1, right)
  hear(memory, drawn, now, (r, c) => r === details && c > second && c < place.until)
  hearWar(memory.war, war, frame, isMoving)
  const gone = memory.frame < 0 ? 1 : Math.max(0, Math.min(8, frame - memory.frame))
  memory.frame = frame

  const base = now.outfit === 'shadow' ? FRAME : mix(FRAME, OUTFITS[now.outfit].swatch, 0.25)
  const rows = drawn.map(row => row.map(cell => (cell.color === FRAME ? { ...cell, color: war === null ? base : lacquer(cell.ch) } : cell)))
  const line = rows[details] ?? [], meters = rows[1] ?? []
  if (isWorking) tick(line, place, memory, now.time)
  // what is told beside the task stands one after the other, each only where there is room for it
  let from = place.to
  const say = (cells: Cell[] | null) => {
    if (cells === null || from + 3 + cells.length + 3 > place.until) return
    cells.forEach((cell, i) => { line[from + 3 + i] = cell })
    from += 3 + cells.length
  }
  // where no task stands between them, the signs come after the words, however long those are now
  if (war !== null) from = Math.max(from, lead(line, war.general))
  if ((now.asking ?? 0) > 0) say(sign('用', now.asking ?? 0, C.sakura)) // whoever waits comes first
  if (war !== null) {
    // its soldiers are helpers too, so it stands where they are counted in peace
    const glow = isMoving ? 1 - (frame - memory.war.glowsFrom) / GLOW : 0
    say(badge(war, place.until - from - 6)?.map(cell => tinted(cell, WHITE, glow)) ?? null)
  } else if (now.clones > 0) say(sign('影', now.clones, VIOLET))

  // the meters: at rest where they are, else on their way there
  sliders(meters).filter(s => s.to <= right).forEach(({ from, to }, k) => {
    const part = meters.slice(from, to)
    const goal = part.findIndex(c => c.ch === '●')
    if (goal < 0) return
    const was = memory.knobs.get(k) ?? (memory.isFirst ? 0 : goal)
    const step = gone * Math.max(1, Math.ceil(Math.abs(goal - was) / 8))
    const at = isMoving ? (goal > was ? Math.min(goal, was + step) : Math.max(goal, was - step)) : goal
    memory.knobs.set(k, at)
    if (!isMoving) return
    const track = part.at(-1)?.ch === '─' ? part.at(-1)?.color : C.line
    const alert = part[goal]?.color
    const embers = alert === RED || alert === AMBER ? EMBERS[alert] : null
    const glint = (frame * 1.5) % (at + 30) // it runs up to the knob, and waits a little
    for (let i = 0; i < part.length; i++) {
      const color = (i <= goal ? part[i]?.color : alert) ?? C.text
      if (i > at) { meters[from + i] = { ch: '─', color: track ?? C.line }; continue }
      const hot = embers?.[Math.floor(noise(i, Math.floor(frame / 2)) * embers.length)] ?? color
      const light = i === at ? (isWorking ? 0.3 + Math.sin(frame * 0.8) * 0.3 : 0) : Math.max(0, 0.75 - Math.abs(i - glint) * 0.3)
      meters[from + i] = tinted({ ch: i === at ? '●' : '━', color: hot }, WHITE, light)
    }
  })
  if (!isMoving) { memory.wave = null; memory.glow.clear(); return rows }

  for (const [key, from] of memory.glow) {
    const share = 1 - (frame - from) / GLOW, r = Math.floor(key / 1000), c = key % 1000
    const cell = rows[r]?.[c]
    if (share <= 0) memory.glow.delete(key)
    else if (cell) (rows[r] as Row)[c] = tinted(cell, WHITE, share)
  }

  // the frame: a jolt of red, a wave from the middle, and the star
  const paint = (r: number, c: number, color: string, share: number) => { const cell = rows[r]?.[c]; if (cell && share > 0) (rows[r] as Row)[c] = tinted(cell, color, share) }
  const isFrame = (r: number, c: number) => drawn[r]?.[c]?.color === FRAME
  const jolt = 1 - (frame - memory.scaredAt) / 8
  const middle = right / 2
  const reach = memory.wave === null ? -1 : (frame - memory.wave.from) * 7
  const surge = memory.war.wave
  const spread = surge === null ? -1 : (frame - surge.from) * 7
  if (jolt > 0 || reach >= 0 || spread >= 0) rows.forEach((row, r) => row.forEach((_, c) => {
    if (!isFrame(r, c)) return
    paint(r, c, war === null ? '#ff5c57' : JOLT, jolt)
    if (reach >= 0) paint(r, c, memory.wave?.color ?? C.gold, 1 - Math.abs(Math.abs(c - middle) - reach) / 12)
    if (surge !== null) paint(r, c, surge.color, 1.5 - Math.abs(Math.abs(c - middle) - spread) / 8)
  }))
  if (reach > top.length + 12) memory.wave = null
  if (spread > top.length + 12) memory.war.wave = null
  if (!isWorking) return rows

  const flights = [round(0, right, rows.length), ...(sideFrom > 0 ? [round(sideFrom, top.length - 1, rows.length)] : [])]
  if (war !== null) for (const path of flights) {
    // the side panel has only a light, so that the blades can be counted
    const isMain = path === flights[0]
    for (const start of isMain ? blades(war, path.length) : [0]) {
      const head = Math.floor(frame * SPEED + start) % path.length
      for (let d = TRAIL; d >= 0; d--) {
        const [r, c] = path[(head - d + path.length) % path.length] ?? [0, 0]
        paint(r, c, inkAt(d), shareAt(d))
        const piece = isMain && drawn[r]?.[c]?.ch === '─' ? pieceAt(d, r === 0) : null
        const cell = rows[r]?.[c]
        if (piece !== null && cell) (rows[r] as Row)[c] = { ...cell, ch: piece }
      }
    }
  }
  else for (const path of flights) for (const start of path === flights[0] ? [0, path.length / 2] : [0]) {
    const head = Math.floor(frame * SPEED + start) % path.length
    for (let d = TAIL; d >= 0; d--) {
      const [r, c] = path[(head - d + path.length) % path.length] ?? [0, 0]
      paint(r, c, now.outfit === 'shadow' ? gradient(1 - d / TAIL) : mix(OUTFITS[now.outfit].swatch, WHITE, 0.5 * (1 - d / TAIL)), 1 - d / (TAIL + 1))
      if (d === 0 && drawn[r]?.[c]?.ch === '─') (rows[r] as Row)[c] = { ch: frame % 2 === 0 ? STAR : '✶', color: C.text }
    }
  }

  // the task: its figure runs, and light goes over its words
  const light = (frame * 1.6) % (place.to - place.from + 26)
  for (let c = place.from; c < place.to; c++) {
    const cell = line[c]
    if (cell === undefined) continue
    if (cell.ch === RUN || cell.ch === KICK) line[c] = { ...cell, ch: Math.floor(frame / 3) % 2 === 0 ? RUN : KICK }
    else line[c] = tinted(cell, C.gold, 0.9 - Math.abs(c - place.from - light) * 0.22)
  }
  return rows
}
