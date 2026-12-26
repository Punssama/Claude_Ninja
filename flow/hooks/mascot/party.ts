// Everyone around the small ninja: the companions, the shadow clones and its own words. Nothing of it
// covers words: names and speech look for a free row, and everybody else passes behind them.
import type { Busy, Hearts, PetName } from '../../types'
import { HEART, ROSE } from '../bond'
import { cells } from '../dashboard'
import { arrival, drop, FIELD, figure, FLOOR, hold, HOME, isFree, lanes, live, pictured, please, seats, taken } from './field'
import type { Shape, Walker } from './field'
import { PET, PETS } from './pets'
import { painted } from './sprite'
import type { Cell } from './sprite'
import { clone, CLONE, puff } from './work'

const PILL = '#30354e'
const INK = '#f2f4ff'
const GOLD = '#ffd98a'
const FAINT = '#b6bcd9'
const PUFF = 4 // ticks in a cloud
const MOST_CLONES = 2 // as many as there are places; the rest are a number
const PATIENCE = 140 // ticks words wait for a free row
const GRIP = 2 // columns the pointer moves before a click is a lift

export type Guests = {
  pets: PetName[]
  /** How many hearts each has for the person. */
  hearts: Hearts
  /** The helpers Claude sent out, oldest first: what each is for, and what it is busy with. */
  clones: { id: string; busy: Busy; name: string }[]
  /** Goes up when something went well. */
  cheers: number
  /** Goes up when something went wrong. */
  scares: number
  /** What the ninja says, once for each `id`. */
  say: { id: number; text: string } | null
}

type Shade = Guests['clones'][number] & { cameAt: number; goneAt: number | null }
export type Party = {
  guests: Guests
  down: 2 | 3
  isWorking: boolean
  tick: number
  busyAt: number
  pets: Walker[]
  shades: Shade[]
  scaredAt: number
  pill: { text: string; askedAt: number; shownAt: number | null } | null
  /** The companion or the clone under the pointer. */
  hovered: string | null
  grabbed: { name: PetName; x: number; y: number; isMoved: boolean } | null
}
/** The ninja, as far as they need to know: the row of its headband, and whether it holds still. */
export type Host = { top: number; isStill: boolean; lift?: number }

/** One thing on the sheet: `key` names its picture, `of` whose it is where the pointer can find it. */
export type Item = { key: string; x: number; y: number; picture: readonly (readonly Cell[])[]; of?: string }

/** They come in one after another. What was said before is no news. */
export const gathered = (guests: Guests, isWorking: boolean, down: 2 | 3): Party => ({
  guests: { ...guests, pets: [], clones: [] }, down, isWorking, tick: 0, busyAt: 0, pets: [], shades: [], scaredAt: -99, pill: null, hovered: null, grabbed: null,
})

const words = (text: string, color: string, backgroundColor?: string): Cell[] => cells(text).map(({ ch }) => ({ ch, color, ...(backgroundColor ? { backgroundColor } : {}) }))

type Room = { full: boolean[]; shades: { shade: Shade; x: number }[]; more: number; until: number }

/** Who stands where: the clones beside the ninja, and what is left for the companions. */
function room(party: Party, beneath: readonly Shape[], lift = 0): Room {
  const full = taken(beneath, FIELD.columns, lift)
  const shades: Room['shades'] = []
  let x = HOME - CLONE.columns
  for (const one of party.shades) {
    if (shades.length === MOST_CLONES || full.slice(Math.max(0, x - 1), x + CLONE.columns).includes(true)) break
    shades.push({ shade: one, x })
    x -= CLONE.columns + 1
  }
  const isOut = (s: Shade) => s.goneAt === null
  const more = party.shades.filter(isOut).length - shades.filter(s => isOut(s.shade)).length
  return { full, shades, more, until: shades.length === 0 ? HOME : x + CLONE.columns }
}

/** Where words fit right over the ninja's head, if anywhere: they end at the right edge. */
function pillPlace(text: string, top: number, beneath: readonly Shape[]): { x: number; y: number; picture: Cell[][] } | null {
  const picture = [[...words('▐', PILL), ...words(text, INK, PILL), ...words('▌', PILL)]]
  const wide = picture[0]?.length ?? 0
  const x = FIELD.columns - wide
  if (x < 0) return null
  for (let y = top - 1; y >= Math.max(0, top - 2); y--) if (isFree(beneath, x - 1, y, wide + 1)) return { x, y, picture }
  return null
}
const pillTicks = (text: string) => 40 + text.length

/** A name over a head, moved in from the edges; none where there are words. */
function tag(cells: Cell[], middle: number, y: number, beneath: readonly Shape[]): Item | null {
  const x = Math.max(0, Math.min(FIELD.columns - cells.length, Math.round(middle - cells.length / 2)))
  return y >= 0 && isFree(beneath, x, y, cells.length) ? { key: cells.map(c => c.ch).join(''), x, y, picture: [cells] } : null
}

/** Everything of it to be drawn now, from back to front: behind the ninja, and in front of it. */
export function items(party: Party, host: Host, beneath: readonly Shape[]): { back: Item[]; front: Item[] } {
  const { tick, hovered, grabbed, down } = party
  const here = room(party, beneath, host.lift)
  const back: Item[] = [], front: Item[] = []
  const tags: (Item | null)[] = []
  // the nearest first: each shows its face over the back of the one before
  for (const pet of party.pets) {
    if (pet.isHidden) continue
    const layer = pet.up > 0 ? front : back
    const age = tick - pet.cameAt
    if (age >= 2) {
      const shape = figure(pet, tick)
      const picture = pictured(pet.name, shape, down)
      const ahead = pet.isLeft ? (picture[0]?.length ?? PET.columns) - PET.columns : 0 // what it reaches ahead with
      const top = FLOOR - shape.lift - pet.up
      layer.push({ key: shape.key, x: pet.x - ahead, y: top, picture, of: pet.name })
      const face = pet.x + (pet.isLeft ? 2 : 6)
      if (pet.mood === 'sleep') {
        const snore = ['', 'z', 'z Z'][Math.floor((tick - pet.since) / 9) % 3] ?? ''
        if (snore !== '') tags.push(tag(words(snore, FAINT), face, top, beneath))
      }
      const loved = tick - pet.lovedAt
      if (loved < 16) tags.push(tag(words(HEART, ROSE), face + (loved % 6 < 3 ? 0 : 1), top - 1 - Math.floor(loved / 6), beneath))
      else if (tick - party.scaredAt < 10) tags.push(tag(words('!', GOLD), face, top - 1, beneath))
      else if (hovered === pet.name && grabbed === null && pet.mood !== 'walk' && pet.mood !== 'fall') {
        const { name, kanji, swatch } = PETS[pet.name]
        const close = party.guests.hearts[pet.name]
        tags.push(tag([...words(`${kanji} ${name}`, swatch), ...(close > 0 ? words(` ${HEART.repeat(close)}`, ROSE) : [])], pet.x + PET.columns / 2, top - 1, beneath))
      }
    }
    if (age < PUFF) layer.push({ key: `puff${age}`, x: pet.x, y: FLOOR - pet.up, picture: painted(`puff${age}`, PET.columns, PET.rows, down, c => puff(c, age, PET.columns * 2)) })
  }
  here.shades.forEach(({ shade: one, x }, i) => {
    const age = tick - one.cameAt, gone = one.goneAt === null ? -1 : tick - one.goneAt
    const frame = (tick + i * 7) % 36
    if (age >= 2 && gone < 1) back.push({ key: `${one.busy}${frame}`, x, y: FLOOR, picture: painted(`${one.busy}${frame}`, CLONE.columns, CLONE.rows, down, c => clone(c, one.busy, frame)), of: one.id })
    const cloud = gone >= 0 ? gone : age
    if (cloud < PUFF) back.push({ key: `puff${cloud}`, x: x - 1, y: FLOOR, picture: painted(`puff${cloud}`, CLONE.columns + 2, CLONE.rows, down, c => puff(c, cloud, CLONE.columns * 2 + 4)) })
    if (hovered === one.id) tags.push(tag(words(one.name, FAINT), x + CLONE.columns / 2, FLOOR - 1, beneath))
  })
  if (here.more > 0) tags.push(tag(words(`+${here.more}`, FAINT), here.until - 2, FLOOR + 1, beneath))
  if (party.pill?.shownAt != null) {
    const { text } = party.pill
    const place = pillPlace(text, host.top, beneath)
    if (place !== null) tags.push({ key: text, ...place })
  }
  return { back, front: [...front, ...tags.filter(item => item !== null)] }
}

/** What is new, taken in. */
export function hear(party: Party, guests: Guests, isWorking: boolean, down: 2 | 3): void {
  const { tick, guests: before } = party
  if (isWorking !== party.isWorking || guests.pets.length !== before.pets.length) party.busyAt = tick
  if (isWorking && !party.isWorking) for (const pet of party.pets) if (pet.mood === 'sleep' || pet.mood === 'sit') { pet.mood = 'stand'; pet.since = tick; pet.until = tick + 6 }
  if (guests.cheers !== before.cheers) for (const pet of party.pets) please(pet, tick, false)
  if (guests.scares !== before.scares) party.scaredAt = tick
  if (guests.say !== null && guests.say.id !== before.say?.id) party.pill = { text: guests.say.text, askedAt: tick, shownAt: null }
  if (guests.pets.join() !== party.pets.map(p => p.name).join()) {
    party.pets = guests.pets.map((name, i) => party.pets.find(p => p.name === name) ?? { ...arrival(name, tick), hiddenAt: tick - 5 + i * 5 })
  }
  for (const { id, busy, name } of guests.clones) {
    const known = party.shades.find(s => s.id === id)
    if (known) Object.assign(known, { busy, name, goneAt: null })
    else party.shades.push({ id, busy, name, cameAt: tick, goneAt: null })
  }
  for (const one of party.shades) if (one.goneAt === null && !guests.clones.some(c => c.id === one.id)) one.goneAt = tick
  Object.assign(party, { guests, isWorking, down })
}

const PERCH = 20 // the column from which a companion sits in the middle of the resting ninja's head

/** One tick of everybody's life. */
export function pass(party: Party, host: Host, beneath: readonly Shape[], random: () => number): void {
  party.tick += 1
  const { tick, pets, pill, isWorking } = party
  party.shades = party.shades.filter(s => s.goneAt === null || tick - s.goneAt < PUFF)
  const here = room(party, beneath, host.lift)
  const open = lanes(here.full, 0, here.until)
  const places = seats(open, pets.length)
  const up = FLOOR + PET.rows - host.top
  const isTaken = (name: PetName) => pets.some(p => p.name !== name && p.perchedAt !== null)
  pets.forEach((pet, i) => {
    const perch = host.isStill && up <= FLOOR && !isTaken(pet.name) ? { x: PERCH, up } : null
    live(pet, { tick, isWorking, idle: tick - party.busyAt, open, seat: places[i], perch }, random)
  })
  if (pill === null) return
  if (pill.shownAt !== null) { if (tick - pill.shownAt > pillTicks(pill.text)) party.pill = null }
  else if (pillPlace(pill.text, host.top, beneath) !== null) pill.shownAt = tick
  else if (tick - pill.askedAt > PATIENCE) party.pill = null
}

/** Everyone in their place, for whoever wants nothing to move. */
export function settled(party: Party, beneath: readonly Shape[], lift = 0): void {
  const here = room(party, beneath, lift)
  const places = seats(lanes(here.full, 0, here.until), party.pets.length)
  party.pets.forEach((pet, i) => Object.assign(pet, { isHidden: places[i] === undefined, x: places[i] ?? 0, up: 0, perchedAt: null, mood: 'sit', isLeft: false, cameAt: -99 }))
  for (const one of party.shades) one.cameAt = -99
  if (party.pill !== null) party.pill.shownAt ??= party.tick
}

/** The pointer took hold of somebody. */
export function grab(party: Party, name: string, x: number, y: number): boolean {
  const pet = party.pets.find(p => p.name === name)
  if (pet === undefined) return false
  party.grabbed = { name: pet.name, x, y, isMoved: false }
  return true
}
/** The pointer moved with somebody in hand. Says whether that changed anything. */
export function carry(party: Party, x: number, y: number): boolean {
  const { grabbed } = party
  const pet = party.pets.find(p => p.name === grabbed?.name)
  if (grabbed === null || pet === undefined || (!grabbed.isMoved && Math.abs(x - grabbed.x) < GRIP && y === grabbed.y)) return false
  grabbed.isMoved = true
  hold(pet, x, y)
  return true
}
/** The hand opens. Gives the name of who was petted and not lifted. */
export function release(party: Party): PetName | null {
  const { grabbed, tick } = party
  const pet = party.pets.find(p => p.name === grabbed?.name)
  party.grabbed = null
  party.busyAt = tick
  if (grabbed === null || pet === undefined) return null
  if (grabbed.isMoved) { drop(pet, tick); return null }
  please(pet, tick, true)
  return pet.name
}
