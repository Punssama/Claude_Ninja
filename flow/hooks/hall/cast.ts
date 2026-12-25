// Who is in the hall and what each of them is doing there. Claude's own ninja goes from place to place with
// every tool; when it needs more hands it has shadows, and every helper it sent out is one too. Whoever has
// Claude open in another window comes as a guest. Time is counted in steps, an eighth of a second each.
import type { Busy, OutfitName, PetName } from '../../types'
import { act, atRest, lengthOf, running } from './acts'
import type { ActName, Kind, Station } from './acts'
import type { Deed, News } from './deeds'
import { friend } from './friends'
import { falling } from './garden'
import type { Look } from './ninja'
import type { Show } from './show'
import { bubble, floating, puff, PUFFS, said, standing } from './things'
import type { Item } from './things'
import type { Sprite } from './brush'

const DWELL = 14 // steps a deed is shown, however short it was
const LEAST = 7 // and where the next one waits already
const PONDER = 26 // how long it stands and thinks before it goes back to its cushion
const MOST_COPIES = 5
const FALL_EVERY = 90
const STRIDE = { x: 11, y: 6 }
const FAR = 130 // from here on it goes through smoke

/** Somebody from another window. */
export type Guest = { id: string; folder: string; title: string; status: 'busy' | 'waiting' | 'idle'; since: number; busy: Busy | null; what: string }
export type Person = {
  id: string
  who: 'master' | 'copy' | 'helper' | 'guest'
  look: Look
  name: string
  x: number
  y: number
  /** The place it has taken. */
  at: Station | null
  act: ActName
  since: number
  /** Where it runs to, and what for. */
  way: { x: number; y: number; act: ActName } | null
  deed: Deed | null
  /** What it takes up as soon as the last has been seen. */
  next: Deed | null
  /** Played once before anything else. */
  once: ActName | null
  /** It cannot be seen before this step, for it is on its way through smoke. */
  hiddenTo: number
  isLeaving: boolean
  guest: Guest | null
  /** When it takes up something else while it is free. */
  until: number
}
export type Pet = { name: PetName; x: number; y: number; mood: 'sit' | 'walk' | 'sleep' | 'joy'; until: number; to: number; isLeft: boolean }
export type Cast = {
  step: number
  people: Person[]
  pets: Pet[]
  smoke: { x: number; y: number; since: number; isBlue: boolean }[]
  /** The last deed it has heard of. */
  heard: number
  /** Whether somebody has just looked in. */
  isFresh: boolean
  fellAt: number
  isCalm: boolean
  claude: News['claude']
  weather: Sprite[]
  random: () => number
}

/** Where something is best done; the last resort is the open floor. */
const PLACES: Partial<Record<ActName, readonly Kind[]>> = {
  think: ['cushion'], fan: ['cushion'], read: ['desk', 'stamp'], stamp: ['stamp', 'desk'], search: ['cabinet'], crane: ['window'], cut: ['bamboo'], seal: ['circle'],
  target: ['target'], dummy: ['dummy'], tea: ['hearth'],
}
/** Where the ninja stands at a place, from the middle of it. */
const FEET: Partial<Record<ActName, readonly [number, number]>> = { cut: [-6, 0], read: [0, -5], stamp: [0, -5], tea: [-27, 0], target: [-6, 0] }

export const cast = (random: () => number = Math.random): Cast => ({ step: 0, people: [], pets: [], smoke: [], heard: 0, isFresh: true, fellAt: -FALL_EVERY, isCalm: false, claude: 'idle', weather: [], random })

const born = (id: string, who: Person['who'], look: Look, name: string, step: number): Person => ({ id, who, look, name, x: 0, y: 0, at: null, act: 'stand', since: step, way: null, deed: null, next: null, once: null, hiddenTo: 0, isLeaving: false, guest: null, until: 0 })

/** A free place for this, the nearest of the best kind. */
function placeFor(on: Cast, { plan }: Show, person: Person, name: ActName): Station {
  const taken = new Set(on.people.filter(p => p !== person && !p.isLeaving).map(p => p.at))
  const free = plan.stations.filter(s => !taken.has(s))
  const far = (s: Station) => Math.abs(s.x - person.x) + Math.abs(s.y - person.y) * 2
  // a shadow leaves the cushion to the master
  for (const kind of [...(PLACES[name] ?? []), 'floor'] as const) {
    const best = free.filter(s => s.kind === kind).sort((a, b) => far(a) - far(b))[0]
    if (best) return best
  }
  // all is taken: somewhere between the others
  const { mats } = plan
  return { kind: 'floor', x: Math.round(mats.x + 24 + on.random() * (mats.width - 48)), y: Math.round(mats.y + 24 + on.random() * (mats.height - 28)) }
}
function begin(on: Cast, person: Person, name: ActName): void {
  const [dx, dy] = FEET[name] ?? [0, 0]
  person.way = null
  if (person.at) { person.x = person.at.x + dx; person.y = person.at.y + dy }
  if (person.act !== name || person.since + lengthOf(name) < on.step) person.since = on.step
  person.act = name
}
/** To where `name` is done, running or through smoke, and does it there. */
function go(on: Cast, show: Show, person: Person, name: ActName): void {
  // whoever looks for something where there is no cabinet has a spyglass
  let at = placeFor(on, show, person, name)
  if (name === 'search' && at.kind !== 'cabinet') name = 'scout'
  if (person.at && person.at.kind === 'floor' && at.kind === 'floor') at = person.at
  if (person.at === at) { begin(on, person, name); return }
  const isNew = person.at === null
  person.at = at
  const [dx, dy] = FEET[name] ?? [0, 0], x = at.x + dx, y = at.y + dy
  const far = Math.abs(x - person.x) + Math.abs(y - person.y) * 2
  if (on.isCalm) { begin(on, person, name); return }
  if (isNew || far > FAR) {
    if (!isNew) on.smoke.push({ x: person.x, y: person.y, since: on.step, isBlue: person.look.isShadow })
    on.smoke.push({ x, y, since: on.step + (isNew ? 0 : 3), isBlue: person.look.isShadow })
    begin(on, person, name)
    person.since = person.hiddenTo = on.step + (isNew ? 2 : 5)
  } else { person.way = { x, y, act: name }; person.since = on.step }
}
function leave(on: Cast, person: Person): void {
  if (person.isLeaving) return
  person.isLeaving = true
  if (!on.isCalm) on.smoke.push({ x: person.x, y: person.y, since: on.step, isBlue: person.look.isShadow })
  person.hiddenTo = Infinity
  person.until = on.step + 1
}

const isFree = (person: Person, step: number) => person.once === null && (person.deed === null || (person.deed.state !== 'on' && step - person.since >= DWELL))
const RESTS: readonly { act: ActName; steps: number }[] = [{ act: 'kata', steps: 96 }, { act: 'tea', steps: 128 }, { act: 'dummy', steps: 80 }, { act: 'sweep', steps: 80 }, { act: 'think', steps: 96 }, { act: 'sleep', steps: 160 }]
const ASLEEP = 5 * 60 * 8 // steps

function take(on: Cast, show: Show, person: Person, deed: Deed): void {
  person.deed = deed
  person.next = person.once = null
  go(on, show, person, deed.busy === 'think' ? 'seal' : deed.busy)
}
/** Gives a deed to whoever has a hand free: one after the other to the same, and to a shadow what goes on beside. */
function handOut(on: Cast, show: Show, deed: Deed, look: Look): void {
  const person = on.people.find(p => p.id === (deed.agent ?? 'master') && !p.isLeaving)
  if (person === undefined) return
  const isTaken = deed.isBeside && (person.deed !== null || person.next !== null)
  if (!isTaken) {
    if (person.deed === null || (person.way === null && on.step - person.since >= LEAST)) take(on, show, person, deed)
    else person.next = deed // what came in between is on the board
    return
  }
  if (deed.agent !== null) return
  const copies = on.people.filter(p => p.who === 'copy' && !p.isLeaving)
  const idle = copies.find(p => isFree(p, on.step))
  if (idle === undefined && copies.length >= MOST_COPIES) return
  const copy = idle ?? born(`copy ${deed.serial}`, 'copy', { ...look, isShadow: true }, '', on.step)
  if (idle === undefined) { copy.x = person.x; copy.y = person.y; on.people.push(copy) }
  take(on, show, copy, deed)
}

/** The hall has another shape: everybody finds a place in it again, without a fuss. */
export function resettle(on: Cast, show: Show): void {
  on.smoke = []
  for (const p of on.people) { p.at = null; p.way = null; p.hiddenTo = 0 }
  for (const p of on.people) { p.at = placeFor(on, show, p, p.act); const [dx, dy] = FEET[p.act] ?? [0, 0]; p.x = p.at.x + dx; p.y = p.at.y + dy }
  on.pets = []
  on.weather = show.plan.view ? falling(show.plan.view.width, show.plan.view.height, show.season) : []
}

/** One step for everybody. */
export function advance(on: Cast, show: Show, news: News, outfit: OutfitName, pets: readonly PetName[], guests: readonly Guest[]): void {
  on.step += 1
  const { step, people } = on
  const look: Look = { outfit, isShadow: false }
  let master = people.find(p => p.who === 'master')
  if (master === undefined) { master = born('master', 'master', look, 'Claude', step); people.unshift(master); on.claude = news.claude; go(on, show, master, 'think'); master.until = step + 64 }
  for (const p of people) if (p.who !== 'guest' && p.look.outfit !== outfit) p.look = { ...p.look, outfit }

  // who comes, and who goes
  for (const [id, name] of news.helpers) if (!people.some(p => p.id === id)) { const p = born(id, 'helper', { ...look, isShadow: true }, name, step); p.x = master.x; p.y = master.y; people.push(p); go(on, show, p, 'ponder') }
  for (const p of people) if (p.who === 'helper' && !news.helpers.has(p.id) && !p.isLeaving && p.once === null) { if (p.act === 'cheer') { if (step - p.since >= DWELL) leave(on, p) } else { p.deed = p.next = null; begin(on, p, 'cheer') } }
  for (const guest of guests) {
    let p = people.find(q => q.id === guest.id)
    if (p === undefined) { p = born(guest.id, 'guest', { outfit: clothesOf(guest.folder, outfit), isShadow: false }, guest.folder, step); people.push(p); p.x = show.plan.width; p.y = show.plan.mats.y }
    p.guest = guest
  }
  for (const p of people) if (p.who === 'guest' && !p.isLeaving && !guests.some(g => g.id === p.id)) leave(on, p)
  if (people.some(p => p.isLeaving && step >= p.until)) on.people = people.filter(p => !(p.isLeaving && step >= p.until))

  // what is new; whoever has just looked in sees all that is going on, and nothing that is over
  for (const deed of news.deeds) {
    if (on.isFresh ? deed.state !== 'on' || people.some(p => p.deed === deed || p.next === deed) : deed.serial <= on.heard) continue
    handOut(on, show, deed, look)
  }
  on.heard = news.deeds.at(-1)?.serial ?? on.heard
  on.isFresh = false
  if (on.claude !== news.claude) {
    if (news.claude !== 'working') { master.deed = master.next = null; master.once = news.claude === 'done' && news.used > 0 ? 'cheer' : null; if (master.once) begin(on, master, 'cheer') }
    on.claude = news.claude
    master.until = step + PONDER
  }

  for (const p of on.people) {
    if (p.isLeaving || step < p.hiddenTo) continue
    if (p.way) {
      const { x, y, act: then } = p.way, dx = x - p.x, dy = y - p.y, steps = Math.max(Math.abs(dx) / STRIDE.x, Math.abs(dy) / STRIDE.y)
      if (steps <= 1) begin(on, p, then)
      else { p.x = Math.round(p.x + dx / steps); p.y = Math.round(p.y + dy / steps) }
      continue
    }
    if (p.next && step - p.since >= LEAST) { take(on, show, p, p.next); continue }
    if (p.once) { if (step - p.since >= lengthOf(p.act)) { p.once = null; p.until = step + PONDER; if (p.deed?.state !== 'on') p.deed = null; begin(on, p, 'ponder') } continue }
    if (p.who === 'guest') { visit(on, show, p); continue }
    if (p === master && news.needs !== null) { if (p.act !== 'wait') begin(on, p, 'wait'); continue }
    if (p === master && news.isRolling) { if (p.act !== 'roll') go(on, show, p, 'roll'); continue }
    const { deed } = p
    if (deed) {
      if (deed.state === 'on') { if (p.act === 'wait') go(on, show, p, deed.busy); continue }
      if (step - p.since < DWELL) continue
      if (deed.state === 'bad' && step - on.fellAt > FALL_EVERY) { on.fellAt = step; p.once = 'tumble'; begin(on, p, 'tumble'); continue }
      p.deed = null
      if (p.who === 'copy') { leave(on, p); continue }
      if (deed.isTest && deed.state === 'good') { p.once = 'target'; go(on, show, p, 'target'); continue }
      begin(on, p, 'ponder')
      p.until = step + PONDER
    } else if (p.who === 'copy') leave(on, p)
    else if (p.who === 'helper') { if (p.act !== 'ponder' && p.act !== 'cheer') begin(on, p, 'ponder') }
    else if (news.claude === 'working') { if (step >= p.until && p.act !== 'think') go(on, show, p, 'think') } 
    else if (step >= p.until) {
      const isLate = step - p.since > ASLEEP
      const next = isLate ? { act: 'sleep' as const, steps: ASLEEP } : RESTS[Math.floor(on.random() * RESTS.length)] as (typeof RESTS)[number]
      p.until = step + next.steps
      if (next.act !== p.act) go(on, show, p, next.act)
    }
  }
  on.smoke = on.smoke.filter(s => step - s.since < PUFFS)
  walk(on, show, pets)
}

const CLOTHES: readonly OutfitName[] = ['snow', 'bamboo', 'wave', 'gold', 'sakura', 'festive', 'shadow']
/** Guests from the same folder wear the same, and never what the master wears. */
function clothesOf(folder: string, taken: OutfitName): OutfitName {
  const left = CLOTHES.filter(name => name !== taken)
  let n = 0
  for (const ch of folder) n = (n * 31 + ch.charCodeAt(0)) >>> 0
  return left[n % left.length] as OutfitName
}
const TRAINING: readonly ActName[] = ['cut', 'seal', 'read', 'dummy', 'kata']
function visit(on: Cast, show: Show, p: Person): void {
  const { status, busy } = p.guest as Guest, { step } = on
  if (status === 'waiting') { if (p.act !== 'wait') { if (p.at === null) go(on, show, p, 'wait'); else begin(on, p, 'wait') } return }
  if (p.act !== 'wait' && step - p.since < DWELL && p.at !== null) return
  if (status === 'idle') { if (p.act !== 'sleep' && p.act !== 'tea') go(on, show, p, on.people.some(q => q.act === 'tea') ? 'sleep' : 'tea') ; return }
  if (busy !== null && busy !== 'think') { if (p.act !== busy && !(busy === 'search' && p.act === 'scout')) go(on, show, p, busy); return }
  if (step >= p.until || !TRAINING.includes(p.act)) { p.until = step + 80; go(on, show, p, busy === 'think' ? 'ponder' : TRAINING[Math.floor(on.random() * TRAINING.length)] as ActName) }
}

/** The companions stroll along the front of the hall, sit down, and sleep by the fire. */
function walk(on: Cast, { plan: { width, height, stations } }: Show, names: readonly PetName[]): void {
  const { step, random } = on
  if (on.pets.length !== names.length || on.pets.some((pet, i) => pet.name !== names[i])) on.pets = names.map((name, i) => on.pets.find(p => p.name === name) ?? { name, x: Math.round((width * (i + 1.5)) / 4 / 4) * 4, y: height - 2 - i * 2, mood: 'sit', until: step + 40 + i * 30, to: 0, isLeft: i % 2 === 0 })
  for (const pet of on.pets) {
    if (pet.mood === 'walk') {
      if (step % 2 === 0) { if (Math.abs(pet.to - pet.x) < 4) { pet.mood = 'sit'; pet.until = step + 60 + Math.floor(random() * 160) } else pet.x += pet.to > pet.x ? 4 : -4 }
    } else if (on.isCalm) { // it stays where it is
      if (pet.mood === 'joy' && step >= pet.until) pet.mood = 'sit'
    } else if (step >= pet.until) {
      const fire = stations.find(s => s.kind === 'hearth')
      const isTired = pet.mood === 'sit' && random() < 0.35
      if (isTired) { pet.mood = 'sleep'; pet.until = step + 240 + Math.floor(random() * 240) } else {
        pet.to = Math.round((fire && random() < 0.3 ? fire.x + 30 + random() * 20 : 16 + random() * (width - 32)) / 4) * 4
        pet.isLeft = pet.to < pet.x
        pet.mood = 'walk'
      }
    }
  }
}

/** Everything there is to see at this step, in no order. */
export function scene(on: Cast, { plan }: Show): Item[] {
  const { step, isCalm } = on, items: Item[] = []
  const inUse = new Set(on.people.filter(p => !p.isLeaving && !p.way && step >= p.hiddenTo && USES.has(p.act)).map(p => p.at))
  for (const station of plan.stations) if (!inUse.has(station)) items.push(...atRest(station, isCalm ? 0 : step >> 1))
  if (plan.view && on.weather.length > 0 && !isCalm) items.push({ sprite: on.weather[(step >> 1) % on.weather.length] as Sprite, x: plan.view.x, y: plan.view.y, z: -5 })
  for (const p of on.people) {
    if (step < p.hiddenTo) continue
    if (p.way) items.push(...running(step, p.look, p.x, p.y, p.way.x < p.x))
    else { const [dx, dy] = FEET[p.act] ?? [0, 0]; items.push(...act(p.act, isCalm ? 9 : step - p.since, p.look, { kind: p.at?.kind ?? 'floor', x: p.x - dx, y: p.y - dy })) }
  }
  for (const s of on.smoke) if (step >= s.since) items.push(floating(puff(step - s.since, s.isBlue), s.x, s.y - 11, s.y + 6))
  for (const pet of on.pets) {
    const isJoy = pet.mood === 'joy', beat = (step >> 1) % 2 as 0 | 1
    const wag = pet.mood === 'sit' ? ((step >> 2) % 12 > 9 ? 1 : 0) : pet.mood === 'sleep' ? 0 : beat
    items.push(standing(friend(pet.name, pet.mood, isCalm ? 0 : wag, pet.isLeft), pet.x, pet.y - (isJoy && beat ? 3 : 0), pet.y))
    if (isJoy) items.push(said(bubble('heart', beat === 0), pet.x + 10, pet.y - 15))
  }
  return items
}
const USES = new Set<ActName>(['think', 'fan', 'read', 'stamp', 'cut', 'seal', 'target', 'dummy', 'tea'])

/** Whoever is at this spot. */
export function touched(on: Cast, x: number, y: number): Person | Pet | null {
  const isAt = (p: { x: number; y: number }, wide: number, high: number) => Math.abs(p.x - x) <= wide && y <= p.y + 3 && y >= p.y - high
  return on.pets.find(p => isAt(p, 11, 17)) ?? on.people.filter(p => !p.isLeaving && on.step >= p.hiddenTo && isAt(p, 13, 26)).sort((a, b) => b.y - a.y)[0] ?? null
}
/** Whoever asked for less motion sees them change places, and nothing else move. */
export function calm(on: Cast, is: boolean): void {
  on.isCalm = is
  if (is) for (const pet of on.pets) if (pet.mood === 'walk') pet.mood = 'sit'
}
/** A companion was petted. */
export function please(on: Cast, name: PetName): void {
  const pet = on.pets.find(p => p.name === name)
  if (pet) { pet.mood = 'joy'; pet.until = on.step + 14 }
}
/** A ninja with nothing to do waves back. */
export function greet(on: Cast, person: Person): void {
  if (person.deed === null && person.way === null && person.once === null) { person.once = 'hello'; begin(on, person, 'hello') }
}
