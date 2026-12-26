// The place beside the small ninja where the companions live. It knows where words are, and nobody ever
// stands in front of them. Everyone moves while Claude works and sits still when it is the person's turn.
import type { Dye } from './canvas'
import { HIGH, PET, PETS, WIDE } from './pets'
import type { Pet, PetName } from './pets'
import { cellsOf, mirrored, over } from './sprite'
import type { Art, Cell } from './sprite'

/**
 * What the engine lets float above the prompt is 40 columns from the window's right edge, and 8 rows.
 * The last row is the prompt's border, which is theirs to stand on.
 */
export const FIELD = { columns: 38, rows: 8 } as const
/** The part of it left of the ninja, where the companions are at home: its columns 0 to 14. */
export const HOME = 15
export const FLOOR = FIELD.rows - PET.rows // the row of a companion's ears as it stands on the border
const PET_WIDE = PET.columns
const CALM = 5 // ticks a place stays free before anyone steps into it
const DROWSY = 480 // ticks of nothing until the first one sleeps

export type Mood = 'sit' | 'stand' | 'walk' | 'sleep' | 'trick' | 'joy' | 'held' | 'fall'
export type Walker = {
  name: PetName
  /** Its left column. */
  x: number
  goal: number
  /** Rows above the border: someone holds it up, it is on its way down, or it sits on the ninja's head. */
  up: number
  /** Since when it sits on the ninja's head. */
  perchedAt: number | null
  isLeft: boolean
  mood: Mood
  since: number
  until: number
  /** Not drawn: there are words where it stood, or no place yet. */
  isHidden: boolean
  hiddenAt: number
  /** When it last appeared in its cloud. */
  cameAt: number
  lovedAt: number
  loves: number
}
export type Shape = { x: number; y: number; columns: number; rows: number; kind?: 'interface' | 'conversation' }
/** Left columns a companion may stand at, both ends included. */
export type Lane = { from: number; to: number }

export const arrival = (name: PetName, tick: number): Walker => ({
  name, x: 0, goal: 0, up: 0, perchedAt: null, isLeft: false, mood: 'sit', since: tick, until: tick, isHidden: true, hiddenAt: tick - 99, cameAt: -99, lovedAt: -999, loves: 0,
})

/** Columns with words in the rows a companion stands in. The border itself is theirs to stand on (with `lift`, it is below their last row). */
export function taken(beneath: readonly Shape[], columns: number, lift = 0): boolean[] {
  const out = Array<boolean>(columns).fill(false)
  for (const b of beneath) {
    if (b.y + b.rows <= FLOOR || b.y >= FIELD.rows - 1 + lift) continue
    for (let x = Math.max(0, Math.floor(b.x)); x < Math.min(columns, Math.ceil(b.x + b.columns)); x++) out[x] = true
  }
  return out
}

/** Whether `wide` cells from `x` in row `y` are free of words. */
export const isFree = (beneath: readonly Shape[], x: number, y: number, wide: number): boolean =>
  !beneath.some(b => b.y <= y && b.y + b.rows > y && b.x < x + wide && b.x + b.columns > x)

/** Where companions may stand between `from` and `to`, a column clear of words on each side. */
export function lanes(full: readonly boolean[], from: number, to: number): Lane[] {
  const out: Lane[] = []
  let start = -1
  for (let x = from; x <= to - PET_WIDE + 1; x++) {
    let isOpen = x <= to - PET_WIDE
    for (let i = x - 1; isOpen && i <= x + PET_WIDE; i++) if (full[i] === true) isOpen = false
    if (isOpen && start < 0) start = x
    if (!isOpen && start >= 0) { out.push({ from: start, to: x - 1 }); start = -1 }
  }
  return out
}

const SLACK = 2 // empty columns behind most of them at rest, which may hang over the edge
const CLOSEST = 4 // the width of a face, which each shows over the back of the one before

/** Places to sit, the first nearest to the ninja, close enough that all find one, and never so close that a face is hidden. */
export function seats(open: readonly Lane[], count: number): number[] {
  const lane = [...open].sort((a, b) => b.to - a.to)[0]
  if (lane === undefined || count === 0) return []
  const room = lane.to - lane.from + SLACK
  const fits = Math.min(count, Math.floor(room / CLOSEST) + 1)
  const apart = fits === 1 ? 0 : Math.min(PET_WIDE - 1, Math.floor(room / (fits - 1)))
  return Array.from({ length: fits }, (_, i) => lane.to - i * apart)
}
const standsIn = (x: number) => (l: Lane) => x >= l.from - SLACK && x <= l.to

export type Now = {
  tick: number
  isWorking: boolean
  /** Ticks since anything happened. */
  idle: number
  open: readonly Lane[]
  /** Its own place to sit; none where there is no room for it. */
  seat: number | undefined
  /** The top of the ninja's head while that holds still, for who is set down on it. */
  perch: { x: number; up: number } | null
}

const PERCH_TICKS = 180
const begin = (pet: Walker, mood: Mood, tick: number, ticks: number): void => { pet.mood = mood; pet.since = tick; pet.until = tick + ticks }
const TRICK_TICKS = 24

/** One step of a companion's life. `random` is 0 to 1. */
export function live(pet: Walker, now: Now, random: () => number): void {
  const { tick, open, seat, isWorking, perch } = now
  if (pet.mood === 'held') return
  if (pet.mood === 'fall') {
    const isOver = perch !== null && Math.abs(pet.x - perch.x) < 5 && pet.up >= perch.up
    const land = isOver ? perch.up : 0
    pet.up = Math.max(land, pet.up - 1)
    if (pet.up > land) return
    if (isOver) { pet.perchedAt = tick; pet.x = perch.x; pet.isLeft = true }
    begin(pet, 'joy', tick, 14)
    return
  }
  if (pet.perchedAt !== null) {
    if (perch !== null && tick - pet.perchedAt < PERCH_TICKS) {
      pet.up = perch.up
      if (tick >= pet.until && pet.mood !== 'sit') begin(pet, 'sit', tick, 0)
      return
    }
    // down again, on the side where it lives
    pet.perchedAt = null
    pet.x -= PET_WIDE - 1
    begin(pet, 'fall', tick, 0)
    return
  }
  const lane = open.find(standsIn(pet.x))
  const isAway = lane === undefined && pet.x > HOME - PET_WIDE // set down beside the ninja: it finds its way back
  if (!pet.isHidden && (seat === undefined || (lane === undefined && !isAway))) { pet.isHidden = true; pet.hiddenAt = tick }
  if (pet.isHidden) {
    if (seat === undefined || tick - pet.hiddenAt < CALM) return
    Object.assign(pet, { isHidden: false, x: seat, goal: seat, up: 0, perchedAt: null, cameAt: tick, isLeft: false })
    begin(pet, 'stand', tick, 12)
    return
  }
  if (seat === undefined) return
  if (pet.mood === 'walk') {
    if (isAway) pet.goal = seat
    else if (lane !== undefined && pet.goal !== seat) pet.goal = Math.max(lane.from, Math.min(lane.to, pet.goal))
    if (pet.x === pet.goal) { begin(pet, isWorking ? 'stand' : 'sit', tick, 10 + Math.floor(random() * 20)); return }
    if ((tick - pet.since) % 2 === 0) { pet.isLeft = pet.goal < pet.x; pet.x += pet.isLeft ? -1 : 1 }
    return
  }
  if (tick < pet.until) return
  if (lane === undefined) { pet.goal = seat; begin(pet, 'walk', tick, 0); return }
  if (!isWorking) {
    if (Math.abs(pet.x - seat) > 0 && pet.mood !== 'sleep') { pet.goal = seat; begin(pet, 'walk', tick, 0); return }
    if (now.idle > DROWSY + pet.name.length * 40) { if (pet.mood !== 'sleep') begin(pet, 'sleep', tick, 0); return }
    if (pet.mood !== 'sit' || pet.isLeft) { pet.isLeft = false; begin(pet, 'sit', tick, 0) } // they look at the ninja
    return
  }
  // while Claude works there is always something to do
  const roll = random()
  if (pet.mood === 'sleep' || roll < 0.42) {
    // off to the other end, past the others, or back to its own place
    const far = lane.to - lane.from
    pet.goal = Math.abs(pet.x - seat) > 1 ? seat : far < 3 ? seat : pet.x - lane.from > far / 2 ? lane.from : lane.to
    begin(pet, pet.goal === pet.x ? 'joy' : 'walk', tick, pet.goal === pet.x ? 14 : 0)
  } else if (roll < 0.62) begin(pet, 'trick', tick, TRICK_TICKS)
  else if (roll < 0.72) begin(pet, 'joy', tick, 14)
  else if (roll < 0.88) { pet.isLeft = false; begin(pet, 'sit', tick, 18 + Math.floor(random() * 24)) }
  else begin(pet, 'stand', tick, 12 + Math.floor(random() * 18))
}

/** Taken by the scruff to where the pointer is, anywhere in the place. */
export function hold(pet: Walker, x: number, y: number): void {
  pet.mood = 'held'
  pet.perchedAt = null
  pet.x = Math.max(0, Math.min(FIELD.columns - PET_WIDE, x - Math.floor(PET_WIDE / 2)))
  pet.up = Math.max(0, Math.min(FLOOR, FLOOR - y))
}
/** Let go: it lands on its feet. */
export const drop = (pet: Walker, tick: number): void => begin(pet, 'fall', tick, 0)

/** Something good happened, or a hand came down on its head. */
export function please(pet: Walker, tick: number, isLoved: boolean): void {
  if (pet.isHidden || pet.mood === 'held' || pet.mood === 'fall') return
  if (isLoved) {
    pet.loves = tick - pet.lovedAt < 30 ? pet.loves + 1 : 1
    pet.lovedAt = tick
    if (pet.loves % 3 === 0) { begin(pet, 'trick', tick, TRICK_TICKS); return }
  }
  begin(pet, 'joy', tick, 14)
}

/** What it looks like now: `key` is the same for the same picture. */
export type Figure = { key: string; art: Art; lift: number }

const empty = (wide: number): string[] => Array<string>(HIGH).fill('.'.repeat(wide))
const fit = (art: Art, wide: number): string[] => empty(wide).map((row, y) => (art[y] ?? '').padEnd(row.length, '.'))
/** `E` over `e`: both dark, the lower with a lid above it, or the upper with a cheek below. */
const look = (art: Art, eyes: 'open' | 'closed' | 'happy'): string[] =>
  art.map(row => row.replaceAll('E', eyes === 'closed' ? '~' : 'k').replaceAll('e', eyes === 'happy' ? '~' : 'k'))

/** What a companion looks like at this tick. */
export function figure(pet: Walker, tick: number): Figure {
  const { body, legs, steps, tails, sit, sleep, trick, gait } = PETS[pet.name] as Pet
  const t = tick - pet.since
  const wag = Math.floor(t / 5) % 2 as 0 | 1
  const isBlinking = (tick + pet.name.length * 13) % 47 > 44
  const standing = (feet: Art, tail: Art, wide = WIDE) => over(over(fit(tail, wide), fit(body, wide)), fit(feet, wide))
  const make = (key: string, art: () => string[], eyes: 'open' | 'closed' | 'happy', lift = 0, isLeft = pet.isLeft): Figure => {
    const name = `${pet.name}/${key}/${eyes}/${isLeft}`
    const known = figures.get(name)
    if (known) return { key: name, art: known, lift }
    const drawn = look(art(), eyes)
    const turned = isLeft ? mirrored(drawn) : drawn
    figures.set(name, turned)
    return { key: name, art: turned, lift }
  }
  switch (pet.mood) {
    case 'sleep': return make('sleep', () => fit(sleep, WIDE), 'closed')
    case 'walk': {
      const step = Math.floor(t / 2) % 2 as 0 | 1
      return make(`walk${step}`, () => standing(steps[step], tails[step]), isBlinking ? 'closed' : 'open', gait === 'fly' ? 1 : gait === 'hop' ? step : 0)
    }
    case 'joy': return make(`joy${wag}`, () => standing(legs, tails[wag]), 'happy', t < 12 && t % 6 < 3 ? 1 : 0)
    case 'held': case 'fall': return make(`held${wag}`, () => standing(steps[wag], tails[wag]), 'open')
    case 'stand': return make(`stand${wag}`, () => standing(legs, tails[wag]), isBlinking ? 'closed' : 'open')
    case 'trick': {
      const at = Math.min(trick.length * 2 - 1, Math.floor(t / (TRICK_TICKS / (trick.length * 2)))) % trick.length
      if (pet.name === 'shiba') return make(`stand${at % 2}`, () => standing(legs, tails[(at % 2) as 0 | 1]), 'happy', at % 2, Math.floor(t / 2) % 2 === 0)
      const wide = Math.max(WIDE, ...(trick[at] ?? []).map(row => row.length))
      return make(`trick${at}`, () => (pet.name === 'cat' ? fit(trick[at] ?? [], WIDE) : over(standing(legs, tails[at % 2 as 0 | 1], wide), fit(trick[at] ?? [], wide))), 'happy')
    }
    case 'sit': {
      const flick = (tick + pet.name.length * 29) % 90 > 78 ? 1 : 0
      return make(`sit${flick}`, () => fit(sit[flick], WIDE), isBlinking ? 'closed' : 'open')
    }
  }
}
const figures = new Map<string, string[]>()

const pictures = new Map<string, Cell[][]>()
/** The figure in characters. */
export function pictured(name: PetName, { key, art }: Figure, down: 2 | 3, dye?: Dye): Cell[][] {
  const id = `${key}/${down}`
  const known = pictures.get(id)
  if (known) return known
  const pet = PETS[name] as Pet
  const cells = cellsOf(art, { ...pet.legend, '~': pet.lid }, down, dye)
  pictures.set(id, cells)
  return cells
}

/** A sheet of characters to put pictures on. What is blank in a picture leaves what is under it, and nothing but the border is covered of what is `behind` it. */
export type Sheet = (Cell | null)[][]
export const sheet = (columns: number, rows: number): Sheet => Array.from({ length: rows }, () => Array<Cell | null>(columns).fill(null))
export function put(on: Sheet, picture: readonly (readonly Cell[])[], x: number, y: number, behind: readonly Shape[] = []): void {
  picture.forEach((row, dy) => {
    const line = on[y + dy]
    if (line === undefined) return
    row.forEach((cell, dx) => {
      if (x + dx < 0 || x + dx >= line.length || (cell.ch === ' ' && cell.backgroundColor === undefined)) return
      if (y + dy === on.length - 1 || isFree(behind, x + dx, y + dy, 1)) line[x + dx] = cell
    })
  })
}
/** A sheet's row as entries, blanks as spaces, without the blank end. */
export function filled(row: readonly (Cell | null)[]): Cell[] {
  let end = row.length
  while (end > 0 && row[end - 1] === null) end--
  return row.slice(0, end).map(cell => cell ?? { ch: ' ' })
}
