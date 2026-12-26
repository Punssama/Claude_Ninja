// What the small ninja does and when: it writes while the person types, takes up a scene for each kind of
// tool, and rests when it is their turn. All times are in ticks.
import type { Beat, Busy, Doing, OutfitName, WorkName } from '../../types'
import { settle, SCRIBE, STAGE } from './scribe'
import type { Scene } from './scribe'
import { lengthOf } from './work'

const ASLEEP_AFTER = 545 // a minute
const CALM = 5 // how long a space stays free before it stands up into it
const SENT = 20 // after Enter, how long the turn is taken for running
const DWELL = 9 // a scene is shown this long at least, however short the tool ran
const TEA = { from: 200, every: 420, length: 72 } // quiet until a cup of tea, and between two
const ANSWERS: readonly WorkName[] = ['vanish', 'wave', 'cheer', 'target'] // what it does when it is clicked

export type Told = {
  /** Goes up with every edit of the prompt. */
  keys: number
  /** Goes up as a prompt is sent, just before it lands in the chat. */
  sent: number
  isWorking: boolean
  /** Whether the status line's rows are kept free of words where it stands, see `seat`. */
  isSeated: boolean
  down: 2 | 3
  /** What Claude does now; `id` goes up with every change. */
  doing: Doing
  /** What just happened, to be played once. */
  beat: Beat | null
  outfit: OutfitName
}

export type Ninja = {
  told: Told
  tick: number
  strokes: number
  typedAt: number
  sentAt: number
  workedFrom: number
  doneAt: number
  activeAt: number
  /** How many of its rows show, and since when there has been room for more. */
  rows: number
  roomSince: number
  /** The scene that goes with the tool in use, since when, and the one that waits for its turn. */
  busy: Doing['busy']
  busyFrom: number
  wanted: Doing['busy'] | null
  /** A scene that is played once. */
  once: { name: WorkName; from: number } | null
  isHovered: boolean
}
/** `kind: 'interface'` is something of Claude Code's own, such as a notice in the footer's corner. */
type Shape = { y: number; rows: number; kind?: 'interface' | 'conversation' }

export const born = (told: Told): Ninja => ({
  told, tick: 0, strokes: 0, typedAt: -99, sentAt: -99, workedFrom: 0, doneAt: -99, activeAt: 0, rows: SCRIBE.rows, roomSince: 0,
  busy: 'think', busyFrom: 0, wanted: told.isWorking ? told.doing.busy : null, once: null, isHovered: false,
})

/** The scene it is in. */
export function sceneOf(ninja: Ninja): Scene {
  const { tick, once, busy, told: { isWorking } } = ninja
  const strokes = settle(ninja.strokes)
  const sinceKey = tick - ninja.typedAt
  if (sinceKey < 10) return { kind: 'write', strokes, age: Math.min(sinceKey, 6) }
  if (once !== null && tick - once.from < lengthOf(once.name)) return { kind: 'work', name: once.name, frame: tick - once.from }
  if (busy === 'roll' || (isWorking && busy !== 'think')) return { kind: 'work', name: busy, frame: (tick - ninja.busyFrom) % lengthOf(busy) }
  if (isWorking) return { kind: 'forge', frame: (tick - ninja.workedFrom) % 9 }
  if (tick - ninja.doneAt < 27) return { kind: 'done', frame: tick - ninja.doneAt }
  const idle = tick - ninja.activeAt
  if (idle > ASLEEP_AFTER) return { kind: 'sleep', strokes, frame: Math.floor((idle % 72) / 3) * 3 }
  // with nothing on its paper it takes a cup of tea; a third of the pictures is enough for steam
  const sip = (idle - TEA.from) % TEA.every
  if (strokes === 0 && idle >= TEA.from && sip < TEA.length) return { kind: 'work', name: 'tea', frame: Math.floor(sip / 3) * 3 }
  return { kind: 'rest', strokes, isBlinking: idle % 45 > 42, ...(ninja.isHovered ? { isGlad: true as const } : {}) }
}

/** Takes up the scene that waits, once the one before has had its moment. */
function takeUp(ninja: Ninja): void {
  if (ninja.wanted === null || (ninja.busy !== 'think' && ninja.tick - ninja.busyFrom < DWELL)) return
  if (ninja.wanted !== ninja.busy) { ninja.busy = ninja.wanted; ninja.busyFrom = ninja.tick }
  ninja.wanted = null
}

/**
 * Where it stands: the tallest free place, the lowest of equals. The last row is the prompt's border,
 * which is reported as drawn on but is its to sit on. With `lift`, a name on the border takes that place
 * instead, below its last row, and every row it has is one where words are in the way. New lines land in the chat without
 * warning while Claude works, and never in the lowest rows, so then it uses only those: `most` of them.
 * A notice of the interface right over the border is no new line: the lowest rows then begin above it,
 * or it would be left with its head only.
 */
export function footing(beneath: readonly Shape[], most: number = STAGE.rows, lift = 0): { floor: number; rows: number } {
  const sill = STAGE.rows - 1 + lift // the border, or the name written on it
  let top = sill // the sill, or the highest row of the notices that stand on it
  while (top > 0 && beneath.some(b => b.kind === 'interface' && b.y < top && b.y + b.rows > top - 1)) top -= 1
  if (top < sill) most = Math.min(STAGE.rows, most + STAGE.rows - top)
  let best: { floor: number; rows: number } = { floor: STAGE.rows, rows: 0 }
  let free = 0
  for (let row = STAGE.rows - most; row <= STAGE.rows; row++) {
    const isBorder = lift === 0 && row === sill
    if (isBorder || (row < STAGE.rows && !beneath.some(b => b.y <= row && b.y + b.rows > row))) { free += 1; continue }
    const rows = Math.min(free, SCRIBE.rows)
    if (rows >= best.rows) best = { floor: row, rows }
    free = 0
  }
  return best
}

/**
 * The rows it may use now. While Claude works those are its own height where the words keep clear of
 * it; in a narrow window, where they cannot, the two that never hold any: it peeks over the border.
 */
const reach = ({ told, tick, sentAt }: Ninja) => (!told.isWorking && tick - sentAt >= SENT ? STAGE.rows : told.isSeated ? SCRIBE.rows : 2)

/** Where it stands now. It ducks at once, so it is asked again whenever the words under it change. */
export function stand(ninja: Ninja, beneath: readonly Shape[], lift = 0): { floor: number; rows: number } {
  const { floor, rows } = footing(beneath, reach(ninja), lift)
  ninja.rows = Math.min(ninja.rows, rows)
  return { floor, rows: ninja.rows }
}

/** One tick: it comes back a row at a time when the space has stayed free. */
export function live(ninja: Ninja, beneath: readonly Shape[], lift = 0): void {
  ninja.tick += 1
  takeUp(ninja)
  if (ninja.rows >= footing(beneath, reach(ninja), lift).rows) ninja.roomSince = ninja.tick
  else if (ninja.tick - ninja.roomSince >= CALM && ninja.tick % 2 === 0) ninja.rows += 1
}

/** What it is told anew. */
export function hear(ninja: Ninja, told: Told): void {
  const { tick, told: before } = ninja
  if (told.keys !== before.keys) { ninja.strokes += 1; ninja.typedAt = tick; ninja.activeAt = tick }
  if (told.sent !== before.sent) ninja.sentAt = tick
  if (told.doing.id !== before.doing.id) ninja.wanted = told.doing.busy
  if (told.beat !== null && told.beat.id !== before.beat?.id) ninja.once = { name: told.beat.name, from: tick }
  if (told.isWorking !== before.isWorking) {
    if (told.isWorking) { ninja.workedFrom = tick; ninja.strokes = 0; ninja.once = null } // the scroll is sent; a new one waits
    else if (tick - ninja.workedFrom > 9) ninja.doneAt = tick
    ninja.activeAt = tick
  }
  ninja.told = told
  takeUp(ninja)
}

/** It was clicked: something else than the last time. */
export function poke(ninja: Ninja, random: () => number): void {
  const others = ANSWERS.filter(name => name !== ninja.once?.name)
  ninja.once = { name: others[Math.floor(random() * others.length)] ?? 'wave', from: ninja.tick }
  ninja.activeAt = ninja.tick
  ninja.typedAt = -99
}
