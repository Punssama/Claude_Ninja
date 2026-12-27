// Who is in the hall and what each of them is doing there. Every open window of Claude Code has its ninja
// there, and it goes from place to place with every tool; when it needs more hands it has shadows, and every
// helper it sent out is one too, dressed like it. Time is counted in steps, an eighth of a second each.
import type { OutfitName, PetName, WarPart } from '../../types'
import { act, atRest, lengthOf, running } from './acts'
import type { ActName, Kind, Station } from './acts'
import { areaFor, doorOf, exitOf } from './areas'
import { outfitOf } from './clans'
import type { Clan } from './clans'
import type { Deed, News } from './deeds'
import { friend } from './friends'
import { LAND } from './garden'
import type { Look } from './ninja'
import type { Show } from './show'
import { stir } from './camp'
import { bubble, floating, glow, mote, puff, PUFFS, said, sign, standing } from './things'
import type { Item } from './things'
import type { Sprite } from './brush'

const DWELL = 14 // steps a deed is shown, however short it was
const LEAST = 7 // and where the next one waits already
const PONDER = 26 // how long it stands and thinks before it goes back to its cushion
const MOST_COPIES = 5
const MOST_HELPERS = 6 // of one window, that are shown
const FALL_EVERY = 90
const STRIDE = { x: 11, y: 6 }
const FAR = 130 // from here on it goes through smoke
const KEPT_OUT = 80 // steps for a session sent out to be gone, before it is let in again
const HOLD = 20 // how far below the pointer its feet hang

type Stage = NonNullable<News['war']>['stage'] | null
export type Person = {
  id: string
  who: 'master' | 'copy' | 'helper'
  /** Whose window it belongs to, and that window's number. */
  clan: string
  number: number
  /** Where it trains: 0 indoors, else in a yard. */
  area: number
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
  /** When it takes up something else while it is free. */
  until: number
}
export type Pet = { name: PetName; x: number; y: number; mood: 'sit' | 'walk' | 'sleep' | 'joy'; until: number; to: number; isLeft: boolean }
export type Cast = {
  step: number
  people: Person[]
  pets: Pet[]
  smoke: { x: number; y: number; since: number; isBlue: boolean; area: number }[]
  /** Of each window: the last deed heard of, what its Claude was at, and how its war stood. */
  of: Map<string, { heard: number; claude: News['claude']; war: Stage }>
  /** Whether somebody has just looked in. */
  isFresh: boolean
  fellAt: number
  isCalm: boolean
  /** Whether a war is to be seen here: the person can switch that off. */
  isWarShown: boolean
  /** Whether the windows go by their names even where there is but one. */
  isNamed: boolean
  random: () => number
  /** The window's ninja that the pointer holds, and whether it is held over the way out. */
  carried: { id: string; isOver: boolean } | null
  /** Sessions that were put out of the door, by the step until which they are kept out. */
  sent: Map<string, number>
}

/** Where something is best done; the last resort is the open floor. */
const PLACES: Partial<Record<ActName, readonly Kind[]>> = {
  think: ['cushion'], fan: ['cushion'], read: ['desk', 'stamp'], stamp: ['stamp', 'desk'], search: ['cabinet'], crane: ['window'], cut: ['bamboo'], seal: ['circle'],
  target: ['target'], dummy: ['dummy', 'post'], tea: ['hearth', 'table'],
}
/** Where one can stand about when its own kind of place is taken: what is there stands beside, not underfoot. */
const SPARE: readonly Kind[] = ['floor', 'circle', 'post', 'dummy', 'bamboo']
/** Where the ninja stands at a place, from the middle of it. */
const FEET: Partial<Record<ActName, readonly [number, number]>> = { cut: [-6, 0], read: [0, -5], stamp: [0, -5], tea: [-27, 0], target: [-6, 0] }

export const cast = (random: () => number = Math.random): Cast => ({ step: 0, people: [], pets: [], smoke: [], of: new Map(), isFresh: true, fellAt: -FALL_EVERY, isCalm: false, isWarShown: true, isNamed: false, random, carried: null, sent: new Map() })

const born = (id: string, who: Person['who'], clan: Pick<Clan, 'id' | 'number'>, look: Look, name: string, step: number): Person => ({ id, who, clan: clan.id, number: clan.number, area: 0, look, name, x: 0, y: 0, at: null, act: 'stand', since: step, way: null, deed: null, next: null, once: null, hiddenTo: 0, isLeaving: false, until: 0 })
const handsOf = (clan: string, agent: string) => `${clan}/${agent}`

/** A free place for this, the nearest of the best kind. */
function placeFor(on: Cast, { plans }: Show, person: Person, name: ActName): Station {
  const plan = plans[person.area === 0 ? 0 : 1]
  const taken = new Set(on.people.filter(p => p !== person && !p.isLeaving && p.area === person.area).map(p => p.at))
  const free = plan.stations.filter(s => !taken.has(s))
  const far = (s: Station) => Math.abs(s.x - person.x) + Math.abs(s.y - person.y) * 2
  // a shadow leaves the cushion to the master
  // (the mats of a yard are anybody's)
  for (const kind of [...(PLACES[name] ?? []), ...SPARE, ...(person.area > 0 ? ['cushion' as const] : [])]) {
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
  if (on.carried?.id === person.id) return // it goes where it is carried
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
    if (!isNew) on.smoke.push({ x: person.x, y: person.y, since: on.step, isBlue: person.look.isShadow, area: person.area })
    on.smoke.push({ x, y, since: on.step + (isNew ? 0 : 3), isBlue: person.look.isShadow, area: person.area })
    begin(on, person, name)
    person.since = person.hiddenTo = on.step + (isNew ? 2 : 5)
  } else { person.way = { x, y, act: name }; person.since = on.step }
}
function leave(on: Cast, person: Person): void {
  if (person.isLeaving) return
  person.isLeaving = true
  if (!on.isCalm) on.smoke.push({ x: person.x, y: person.y, since: on.step, isBlue: person.look.isShadow, area: person.area })
  person.hiddenTo = Infinity
  person.until = on.step + 1
}

const isFree = (person: Person, step: number) => person.once === null && (person.deed === null || (person.deed.state !== 'on' && step - person.since >= DWELL))
const RESTS: readonly { act: ActName; steps: number }[] = [{ act: 'kata', steps: 96 }, { act: 'tea', steps: 128 }, { act: 'dummy', steps: 80 }, { act: 'sweep', steps: 80 }, { act: 'think', steps: 96 }, { act: 'sleep', steps: 160 }]
const ASLEEP = 5 * 60 * 8 // steps
/** A general at rest keeps ready: no tea, no broom and no sleep. */
const READY: typeof RESTS = [
  { act: 'guard', steps: 144 }, { act: 'guard', steps: 96 }, { act: 'kata', steps: 96 },
]

/** What somebody is in the war of its window; a shadow of the master itself is nothing of its own. */
function partIn({ war }: News, clan: string, person: Person): WarPart | undefined {
  if (war === null || person.who === 'copy') return undefined
  if (person.who === 'master') return 'general'
  // who is on its way out keeps on what it wears
  return war.parts.get(person.id.slice(clan.length + 1)) ?? person.look.part
}
/** What it does between two pieces of work. */
function idleOf({ look: { part } }: Person, claude: News['claude']): ActName {
  if (part === 'metsuke') return 'scout'
  return part === 'soldier' || (part === 'general' && claude !== 'working') ? 'guard' : 'ponder'
}
/** Steps out onto the open floor in a cloud of smoke, to be seen by all, and does this once. */
function stepOut(on: Cast, show: Show, person: Person, name: ActName): void {
  const smoke = () => {
    on.smoke.push({ x: person.x, y: person.y, since: on.step, isBlue: false, area: person.area })
  }
  if (person.at?.kind !== 'floor') { smoke(); person.at = placeFor(on, show, person, name) }
  person.deed = person.next = null
  person.once = name
  begin(on, person, name)
  person.since = on.step
  smoke()
}

function take(on: Cast, show: Show, person: Person, deed: Deed): void {
  person.deed = deed
  person.next = person.once = null
  go(on, show, person, deed.busy === 'think' ? 'seal' : deed.busy)
}
/** Gives a deed to whoever has a hand free: one after the other to the same, and to a shadow what goes on beside. */
function handOut(on: Cast, show: Show, clan: Clan, deed: Deed, look: Look): void {
  const person = on.people.find(p => p.id === (deed.agent === null ? clan.id : handsOf(clan.id, deed.agent)) && !p.isLeaving)
  if (person === undefined) return
  const isTaken = deed.isBeside && (person.deed !== null || person.next !== null)
  if (!isTaken) {
    if (person.deed === null || (person.way === null && on.step - person.since >= LEAST)) take(on, show, person, deed)
    else person.next = deed // what came in between is on the board
    return
  }
  if (deed.agent !== null) return
  const copies = on.people.filter(p => p.who === 'copy' && p.clan === clan.id && !p.isLeaving)
  const idle = copies.find(p => isFree(p, on.step))
  if (idle === undefined && copies.length >= MOST_COPIES) return
  const copy = idle ?? born(handsOf(clan.id, `copy ${deed.serial}`), 'copy', clan, { ...look, isShadow: true }, '', on.step)
  if (idle === undefined) { copy.x = person.x; copy.y = person.y; copy.area = areaFor(on.people, show.plans); on.people.push(copy) }
  take(on, show, copy, deed)
}

/** Another dojo is looked at: nobody of the last one is in it, and all that goes on there is new. */
export function anew(on: Cast): void {
  on.people = []
  on.pets = []
  on.smoke = []
  on.of.clear()
  on.carried = null
  on.isFresh = true
}

/** The hall has another shape: everybody finds a place in it again, without a fuss. */
export function resettle(on: Cast, show: Show): void {
  on.smoke = []
  on.carried = null
  for (const p of on.people) { p.at = null; p.way = null; p.hiddenTo = 0 }
  // the windows' own ninjas stay indoors, and the others fill up what room is left, in the order they came
  const placed: Person[] = on.people.filter(p => p.who === 'master')
  for (const p of placed) p.area = 0
  for (const p of on.people) if (p.who !== 'master') { p.area = areaFor(placed, show.plans); placed.push(p) }
  for (const p of on.people) { p.at = placeFor(on, show, p, p.act); const [dx, dy] = FEET[p.act] ?? [0, 0]; p.x = p.at.x + dx; p.y = p.at.y + dy }
  on.pets = []
}

/** One step for everybody. `picked` is what the person chose to wear. */
export function advance(on: Cast, show: Show, all: readonly Clan[], picked: OutfitName, pets: readonly PetName[]): void {
  on.step += 1
  const { step } = on
  // whoever was sent out stays out while its session ends; if it does not end, it is let in again
  for (const [id, until] of on.sent) if (step >= until || !all.some(c => c.id === id)) on.sent.delete(id)
  const clans = all.filter(c => !on.sent.has(c.id))
  const isMany = all.length > 1
  for (const id of on.of.keys()) if (!clans.some(c => c.id === id)) on.of.delete(id)
  for (const p of on.people) if (!clans.some(c => c.id === p.clan)) leave(on, p) // its window was closed

  for (const clan of clans) {
    const { news } = clan
    const look: Look = { outfit: outfitOf(clan.number, picked), isShadow: false, ...(isMany ? { isKin: true } : {}) }
    let master = on.people.find(p => p.id === clan.id && !p.isLeaving)
    let known = on.of.get(clan.id)
    const isFresh = on.isFresh || known === undefined
    const stage = news.war?.stage ?? null
    if (known === undefined) on.of.set(clan.id, (known = { heard: 0, claude: news.claude, war: stage }))
    if (master === undefined) {
      const isAtWar = on.isWarShown && news.war !== null
      const worn: Look = isAtWar ? { ...look, part: 'general' } : look
      master = born(clan.id, 'master', clan, worn, clan.name, step)
      on.people.push(master)
      go(on, show, master, isAtWar && news.claude !== 'working' ? 'guard' : 'think')
      master.until = step + 64
    }
    for (const p of on.people) if (p.clan === clan.id) {
      p.number = clan.number
      if (p.who === 'master') p.name = clan.name
      const part = on.isWarShown ? partIn(news, clan.id, p) : undefined
      const isDressed = p.look.part !== part
      if (p.look.outfit !== look.outfit || p.look.isKin !== look.isKin || isDressed) {
        p.look = { ...look, isShadow: p.look.isShadow, ...(part ? { part } : {}) }
      }
      // it takes up what goes with its part, and not only when its rest is over
      if (isDressed && p.who === 'master' && isFree(p, step)) p.since = p.until = step
    }

    // who comes, and who goes
    for (const [agent, name] of [...news.helpers].slice(0, MOST_HELPERS)) {
      const id = handsOf(clan.id, agent)
      if (on.people.some(p => p.id === id)) continue
      const helper = born(id, 'helper', clan, { ...look, isShadow: true }, name, step)
      helper.x = master.x; helper.y = master.y
      helper.area = areaFor(on.people, show.plans)
      on.people.push(helper)
      go(on, show, helper, 'ponder')
    }
    for (const p of on.people) if (p.who === 'helper' && p.clan === clan.id && !news.helpers.has(p.id.slice(clan.id.length + 1)) && !p.isLeaving && p.once === null) { if (p.act === 'cheer') { if (step - p.since >= DWELL) leave(on, p) } else { p.deed = p.next = null; begin(on, p, 'cheer') } }

    // what is new; whoever has just looked in sees all that is going on, and nothing that is over
    for (const deed of news.deeds) {
      if (isFresh ? deed.state !== 'on' || on.people.some(p => p.deed === deed || p.next === deed) : deed.serial <= known.heard) continue
      handOut(on, show, clan, deed, look)
    }
    known.heard = news.deeds.at(-1)?.serial ?? known.heard
    if (known.claude !== news.claude) {
      // while a war goes on the end of a turn is not its victory: soldiers may still be out
      const isStillOn = on.isWarShown && stage === 'fighting'
      const isWon = news.claude === 'done' && news.used > 0 && !isStillOn
      if (news.claude !== 'working') { master.deed = master.next = null; master.once = isWon ? 'cheer' : null; if (master.once) begin(on, master, 'cheer') }
      known.claude = news.claude
      master.until = step + PONDER
    }
    // a war begins, has a task, is done with it, or is over: whoever sees it happen sees it from the general
    if (known.war !== stage) {
      const isWatched = on.isWarShown && !isFresh && !on.isCalm
      const isThere = master.hiddenTo <= step && on.carried?.id !== master.id
      const isAsked = news.needs !== null || news.isRolling
      const isIdle = isFree(master, step) && master.next === null && !isAsked
      // a war that was called off before it began is no victory
      const isTold = stage !== null || known.war === 'fighting'
      if (isWatched && isThere && isIdle && isTold) {
        // a task that is done is a victory, whether the war goes on or not
        stepOut(on, show, master, known.war === 'fighting' ? 'cheer' : 'muster')
      }
      known.war = stage
    }
  }
  on.isFresh = false
  if (on.people.some(p => p.isLeaving && step >= p.until)) on.people = on.people.filter(p => !(p.isLeaving && step >= p.until))

  if (on.carried && !on.people.some(p => p.id === on.carried?.id && !p.isLeaving)) on.carried = null // its window closed meanwhile

  for (const p of on.people) {
    if (p.isLeaving || step < p.hiddenTo || p.id === on.carried?.id) continue
    if (p.way) {
      const { x, y, act: then } = p.way, dx = x - p.x, dy = y - p.y, steps = Math.max(Math.abs(dx) / STRIDE.x, Math.abs(dy) / STRIDE.y)
      if (steps <= 1) begin(on, p, then)
      else { p.x = Math.round(p.x + dx / steps); p.y = Math.round(p.y + dy / steps) }
      continue
    }
    if (p.next && step - p.since >= LEAST) { take(on, show, p, p.next); continue }
    const news = clans.find(c => c.id === p.clan)?.news, claude = news?.claude ?? 'idle'
    if (p.once) { if (step - p.since >= lengthOf(p.act)) { p.once = null; p.until = step + PONDER; if (p.deed?.state !== 'on') p.deed = null; begin(on, p, idleOf(p, claude)) } continue }
    if (news === undefined) continue
    const isMaster = p.who === 'master'
    const isAsking = p.who === 'helper' && news.asking.has(p.id.slice(p.clan.length + 1))
    if (isAsking) { if (p.act !== 'wait') begin(on, p, 'wait'); continue }
    if (isMaster && news.needs !== null) { if (p.act !== 'wait') begin(on, p, 'wait'); continue }
    if (isMaster && news.isRolling) { if (p.act !== 'roll') go(on, show, p, 'roll'); continue }
    const { deed } = p
    if (deed) {
      if (deed.state === 'on') { if (p.act === 'wait') go(on, show, p, deed.busy); continue }
      if (step - p.since < DWELL) continue
      if (deed.state === 'bad' && step - on.fellAt > FALL_EVERY) { on.fellAt = step; p.once = 'tumble'; begin(on, p, 'tumble'); continue }
      p.deed = null
      if (p.who === 'copy') { leave(on, p); continue }
      if (deed.isTest && deed.state === 'good') { p.once = 'target'; go(on, show, p, 'target'); continue }
      begin(on, p, idleOf(p, claude))
      p.until = step + PONDER
    } else if (p.who === 'copy') leave(on, p)
    else if (p.who === 'helper') {
      const idle = idleOf(p, claude)
      if (p.act !== idle && p.act !== 'cheer') begin(on, p, idle)
    }
    else if (news.claude === 'working') { if (step >= p.until && p.act !== 'think') go(on, show, p, 'think') } 
    else if (step >= p.until) {
      const rests = p.look.part === 'general' ? READY : RESTS
      const isLate = rests === RESTS && step - p.since > ASLEEP
      const next = isLate ? { act: 'sleep' as const, steps: ASLEEP }
        : rests[Math.floor(on.random() * rests.length)] as (typeof RESTS)[number]
      p.until = step + next.steps
      if (next.act !== p.act) go(on, show, p, next.act)
    }
  }
  on.smoke = on.smoke.filter(s => step - s.since < PUFFS)
  walk(on, show.plans[0], pets)
}

/** The companions stroll along the front of the hall, sit down, and sleep by the fire. */
function walk(on: Cast, { width, height, stations }: Show['plan'], names: readonly PetName[]): void {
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

/** What lies or flies near the ground of a yard: a few specks, each on a loop of its own. */
function drifting(step: number, { plan: { width, height, wall }, season }: Show): Item[] {
  const color = season === 'snow' ? 0xffffff : season === 'fireflies' ? 0xf4ff9a : LAND[season].leaves[1] as number
  const down = Math.max(8, height - wall - 8), beat = step >> 2
  return Array.from({ length: 7 }, (_, i) => {
    const x = Math.round(((i + 0.5) * width) / 7)
    // fireflies hover where they are and go dark now and then; all else comes down, swaying
    if (season === 'fireflies') return { sprite: mote((beat + i * 3) % 8 < 5 ? color : 0x6f8f34, 0), x: x + ((beat + i) % 4) * 2, y: wall + 8 + ((i * 53) % down) + ((beat + i) % 2), z: 9000 }
    return { sprite: mote(color, ((beat + i) % 2) as 0 | 1), x: x + [0, 3, 5, 3][(beat + i) % 4]!, y: wall + 6 + ((i * 41 + (beat % 16) * Math.ceil(down / 16)) % down), z: 9000 }
  })
}

/** Everything there is to see at this step in the place the picture is of, in no order. */
export function scene(on: Cast, show: Show): Item[] {
  const { step, isCalm } = on, { plan, area } = show, items: Item[] = []
  const inUse = new Set(on.people.filter(p => p.area === area && !p.isLeaving && !p.way && step >= p.hiddenTo && USES.has(p.act)).map(p => p.at))
  for (const station of plan.stations) if (!inUse.has(station)) items.push(...atRest(station, isCalm ? 0 : step >> 1))
  if (plan.view && show.weather.length > 0 && !isCalm) items.push({ sprite: show.weather[(step >> (area === 0 ? 1 : 2)) % show.weather.length] as Sprite, x: plan.view.x, y: plan.view.y, z: -5 })
  if (area > 0 && !isCalm) items.push(...drifting(step, show))
  if (show.isWar) items.push(...stir(plan, area, step, isCalm))
  const door = doorOf(on, show)
  items.push({ sprite: sign(door.width, door.height), x: door.x, y: door.y, z: -4 })
  for (const p of on.people) {
    if (p.area !== area || step < p.hiddenTo) continue
    // held in the air, it kicks its legs
    if (p.id === on.carried?.id) { items.push(...running(step >> 1, p.look, p.x, p.y, false).map(item => ({ ...item, z: 9998 }))); continue }
    if (p.way) items.push(...running(step, p.look, p.x, p.y, p.way.x < p.x))
    else { const [dx, dy] = FEET[p.act] ?? [0, 0]; items.push(...act(p.act, isCalm ? 9 : step - p.since, p.look, { kind: p.at?.kind ?? 'floor', x: p.x - dx, y: p.y - dy })) }
  }
  if (on.carried && area === 0) {
    const way = exitOf(plan), isOver = on.carried.isOver
    items.push({ sprite: glow(way.width + 6, way.height + 4, isOver, isOver ? 0 : (step >> 2) & 1), x: way.x - 3, y: way.y - 3, z: 9000 })
  }
  for (const s of on.smoke) if (s.area === area && step >= s.since) items.push(floating(puff(step - s.since, s.isBlue), s.x, s.y - 11, s.y + 6))
  // the companions stay indoors
  for (const pet of area === 0 ? on.pets : []) {
    const isJoy = pet.mood === 'joy', beat = (step >> 1) % 2 as 0 | 1
    const wag = pet.mood === 'sit' ? ((step >> 2) % 12 > 9 ? 1 : 0) : pet.mood === 'sleep' ? 0 : beat
    items.push(standing(friend(pet.name, pet.mood, isCalm ? 0 : wag, pet.isLeft), pet.x, pet.y - (isJoy && beat ? 3 : 0), pet.y))
    if (isJoy) items.push(said(bubble('heart', beat === 0), pet.x + 10, pet.y - 15))
  }
  return items
}
const USES = new Set<ActName>(['think', 'fan', 'read', 'stamp', 'cut', 'seal', 'target', 'dummy', 'tea'])

/** Whoever is at this spot of this place. */
export function touched(on: Cast, x: number, y: number, area = 0): Person | Pet | null {
  const isAt = (p: { x: number; y: number }, wide: number, high: number) => Math.abs(p.x - x) <= wide && y <= p.y + 3 && y >= p.y - high
  return (area === 0 ? on.pets.find(p => isAt(p, 11, 17)) : undefined) ?? on.people.filter(p => p.area === area && !p.isLeaving && on.step >= p.hiddenTo && isAt(p, 13, 26)).sort((a, b) => b.y - a.y)[0] ?? null
}
/** The window's ninja the pointer takes hold of: where several stand in a heap, another's before one's own. */
export function grabbed(on: Cast, x: number, y: number, area = 0): Person | null {
  const there = on.people.filter(p => p.who === 'master' && p.area === area && !p.isLeaving && on.step >= p.hiddenTo && Math.abs(p.x - x) <= 13 && y <= p.y + 3 && y >= p.y - 26)
  there.sort((a, b) => b.y - a.y)
  return there.find(p => p.id !== 'own') ?? there[0] ?? null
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

/** A window's ninja is taken up. Its place stays its own. */
export function lift(on: Cast, id: string): boolean {
  const person = on.people.find(p => p.id === id && p.who === 'master' && !p.isLeaving)
  if (person === undefined) return false
  on.carried = { id, isOver: false }
  person.way = null
  person.hiddenTo = 0
  return true
}
/** It hangs from the pointer, at a spot of the hall. */
export function carry(on: Cast, { plan }: Show, x: number, y: number): void {
  const person = on.people.find(p => p.id === on.carried?.id)
  if (person === undefined || on.carried === null) return
  person.x = Math.round(Math.max(14, Math.min(plan.width - 14, x)))
  person.y = Math.round(Math.max(26, Math.min(plan.height, y + HOLD)))
  const way = exitOf(plan), slack = 10
  on.carried.isOver = x >= way.x - slack && x < way.x + way.width + slack && y < way.y + way.height + slack
}
/** It is let go. Over the way out it leaves, and its session's id is given; elsewhere it is back at its place. */
export function putDown(on: Cast, show: Show): string | null {
  const held = on.carried, person = on.people.find(p => p.id === held?.id)
  on.carried = null
  if (held === null || person === undefined) return null
  const smoke = (x: number, y: number) => on.smoke.push({ x, y, since: on.step, isBlue: person.look.isShadow, area: person.area })
  if (held.isOver) {
    // with its helpers and shadows, which go when their window is no longer there
    leave(on, person)
    on.sent.set(person.clan, on.step + KEPT_OUT)
    return person.clan
  }
  smoke(person.x, person.y)
  const [dx, dy] = FEET[person.act] ?? [0, 0]
  person.at ??= placeFor(on, show, person, person.act)
  person.x = person.at.x + dx; person.y = person.at.y + dy
  smoke(person.x, person.y)
  return null
}
