// The training hall, alive: its clock, who is told what, and how it gets into the dojo's pane. It only runs
// while somebody looks: closed, all that is left of it is a short list of what Claude did.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'

import type { Hall, PetName, Tab } from '../types'
import { picks } from './choices'
import {
  BLANK, dismiss, isPainting, mayPaint, sceneLines, send, SIXEL_CELL, tileLines, wordLine,
} from './easel'
import { plates, TONES } from './dojo/hall'
import type { Plate } from './dojo/hall'
import { widthOf } from './dojo/page'
import { has } from './taste'
import { doorOf, nextArea } from './hall/areas'
import {
  advance, anew, calm, carry, cast, grabbed, greet, lift, please, putDown, resettle, scene, touched,
} from './hall/cast'
import type { Cast } from './hall/cast'
import { atWar } from './hall/clans'
import type { Clan } from './hall/clans'
import { news } from './hall/deeds'
import { hourOf } from './hall/garden'
import type { Hour } from './hall/garden'
import { clansNow, openNow } from './hall/guests'
import { LETTER, mosaic, sheetOf } from './hall/mosaic'
import { plan } from './hall/room'
import { build, isSamePlace, put, ROOM } from './hall/show'
import type { Show, Size } from './hall/show'
import { sixel } from './hall/sixel'
import { isNamed, SHARED, tabsOf, venueBeside, venueFor, venuesOf } from './hall/venues'
import type { Venue } from './hall/venues'
import { notice, tags, words } from './hall/words'
import { yardPlan } from './hall/yard'
import { dotsDown } from './terminal'
import { outfitNow, seasonNow } from './today'

const HALL = { plugin: 'flow', key: 'hall' } as const
const hall = atom(HALL, null as Hall | null)
const CELL = { plugin: 'engine', key: 'cellPixels' } as const
const FOCUS = { plugin: 'engine', key: 'focus' } as const

const STEP_MS = 125
const LOOK_EVERY = 24 // steps between two looks at the clock and at what is worn
const FOLLOW_EVERY = 8 // steps between two looks at what the other windows are at
const TELL_EVERY = 4 // steps between two changes of words, for those redraw the pane
const LEAST = { columns: 20, rows: 6 }
const LEAST_INK = { columns: 44, rows: 14 } // in fewer characters nobody could be told from the floor
const MOST_INK = 14_000 // characters in all, or the engine would leave out the last of them
const INK_EVERY = 2 // steps between two drawings in characters, for each is a drawing of the pane
const MISSED = 6 // steps in a row without a picture taken, after which the hall is out of sight
const PEEK_EVERY = 8 // steps between two tries to be seen again

export const PANE = 'dojo'
let show: Show | null = null
let view = 0 // the place the person looks at: 0 indoors, then the yards
const built = new Map<number, Show>() // the pictures made for this window: of indoors, and of a yard
let on: Cast = cast()
let timer: Timer | undefined
let isOpen = false
let beats = 0
let isStepping = false
let isAway = false
const ALONE: Clan = { id: 'own', number: 1, name: 'Claude', news, isOwn: true }
let clans: readonly Clan[] = [ALONE]
let isFollowing = false
let wanted: string | null = null // the dojo picked by hand; else this window's war, or the shared one
let at = SHARED // the dojo that is looked at
let isAtWar = false // whether this window was at war at the last look
let outfit: Parameters<typeof advance>[3] = 'shadow'
let pets: readonly PetName[] = []
let told = ''
let clock = 0 // the time of the last words, for the names to be told in full by
let missed = 0
let isHidden = false // the page has given way to a question, or to the whole chat
let isBare = false // the terminal shows no pictures
let isInk = false // the hall is drawn in characters, for want of pictures
let isEasel = false // a helper paints its pictures, over a place left for it (Windows Terminal)
let hung = 0 // the scenes the helper was to paint; each has its place filled anew
let sent: { show: Show; hung: number; words: string } | null = null // what it has been told
let idle: Timer | undefined
const IDLE_MS = 30_000 // so long after the hall was left the helper is sent away
let down: 2 | 3 = 3 // dots to one of those characters
let drawing = 0, isStale = false // how often that was, and whether it is due again
let light: Hour | null = null // chosen by hand, for the fun of it
let pointed: string | null = null

/**
 * The dojo that is looked at. A war that begins in this window takes the look to it, and gives it
 * back to the shared dojo at its end, wherever it was meanwhile.
 */
function here(): Venue {
  if (isAtWar !== (news.war !== null)) { isAtWar = !isAtWar; wanted = null }
  const all = venuesOf(clans, on.isWarShown), place = venueFor(all, wanted)
  on.isNamed = isNamed(all, place.id)
  if (place.id !== wanted) wanted = null // that war is over
  if (place.id !== at) { at = place.id; view = 0; pointed = null; told = '' }
  return place
}
/** The dojos to choose from; none where there is but one. */
export function tabsNow(): Tab[] {
  const { id } = here()
  return tabsOf(venuesOf(clans, on.isWarShown), id)
}
/** Goes to look at another dojo: the one named, or the next. */
export function showVenue($: EngineInterface, id?: string): void {
  const all = venuesOf(clans, on.isWarShown), now = here().id, to = id ?? venueBeside(all, now)
  if (to === now || !all.some(v => v.id === to)) return
  wanted = to
  here()
  anew(on)
  $.ui.invalidate('ui.render')
}
/** Back to the dojo that is this window's own to look at. */
export function goHome(): void {
  const was = at
  wanted = null
  if (here().id !== was) anew(on)
}
/** What the hall says now. */
function say(shown: Show): Hall {
  const tabs = tabsNow()
  return {
    ...words(on, shown, here().clans, clock, pointed), ...(tabs.length > 0 ? { tabs } : {}),
    ...(isInk ? { drawing } : {}),
  }
}

/** The hall for the pane: what is on its tiles now, and the words over it. `show` is null where the terminal shows no pictures. */
export async function hallNow(
  $: EngineInterface, columns: number, rows: number, isBeside = false,
): Promise<{ show: Show | null; words: Hall | null }> {
  const { clans: seen } = here()
  let said = (await read($, hall)) ?? say(unseen)
  const cell = await read($, CELL)
  // beside the chat a painted hall would flicker (see beside.ts): there it is in characters
  const mayBe = await mayPaint($), isPainted = mayBe && !isBeside
  const isWithout = cell === undefined || isBare || mayBe
  // too little room to draw it in characters, or no colors to do it with: it is only told
  const isSmall = columns < LEAST_INK.columns || rows < LEAST_INK.rows
  const isTold = isWithout && !isPainted && (isSmall || Boolean(await $.env.get('NO_COLOR')))
  const isLettered = isWithout && !isPainted && !isTold
  if (isInk !== isLettered || isEasel !== isPainted) {
    isInk = isLettered
    isEasel = isPainted
    show = null
    built.clear()
  }
  if (isTold) { show = null; return { show, words: said } }
  isHidden = false
  // so small is a pane for the blink of an eye before it has found its place
  if (rows < LEAST.rows || columns < LEAST.columns) { show = null; return { show, words: null } }
  const less = isInk ? Math.min(1, Math.sqrt(MOST_INK / (columns * rows))) : 1
  const size: Size = {
    columns: Math.floor(columns * less), rows: Math.floor(rows * less),
    cell: isEasel ? SIXEL_CELL : isInk || cell === undefined ? LETTER : cell,
  }
  const hour = light ?? hourOf(new Date(await $.clock.now()).getHours())
  const picked = await picks($)
  const season = picked === null || picked.season === 'auto' || picked.season === 'off' ? await seasonNow($) : picked.season
  const isWar = on.isWarShown && atWar(seen)
  const fits = (s: Show) => isSamePlace(size, s) && s.hour === hour && s.season === season && s.isWar === isWar
  const isReshaped = show === null || !fits(show)
  if (isReshaped || show?.area !== view) {
    // another light or a war changes the look alone, and calls nobody away from where they are
    const isMoved = !isSamePlace(size, show)
    if (isReshaped) built.clear()
    const kind = view === 0 ? 0 : 1
    let next = built.get(kind)
    if (next === undefined) {
      if (isInk) down = await dotsDown($)
      const pack = isEasel ? sixel : isInk ? mosaic(LETTER, down) : undefined
      built.set(kind, (next = build(size, hour, season, view, isWar, show, pack)))
      next.left += Math.floor((columns - size.columns) / 2)
      next.top += Math.floor((rows - size.rows) / 2)
    }
    next.area = view // the yards after the first share its picture
    hung += 1
    show = next
    if (isMoved) resettle(on, show)
    put(show, scene(on, show), labelled(show))
  }
  // what was last said may be of the place just left
  if (show !== null && (said.area !== view || told === '')) said = say(show)
  return { show, words: said }
}
// The letters nobody sees change their color with each scene, for then Claude Code writes them all
// again. Two colors would not do: a window that is being resized may have two scenes between two of
// its drawings.
const fillerOf = (scene: number): string => `#1010${(16 + (scene % 200)).toString(16)}`
/** What stands in the hall's place where the helper paints over it: a row of it, and its color. */
export function blankNow(): { row: string; color: string } | null {
  return !isEasel || show === null ? null
    : { row: BLANK.repeat(show.size.columns), color: fillerOf(hung) }
}
/** Tells the helper what is new: everything after a change of scene, else what has changed. */
async function paint($: EngineInterface, changed: readonly Show['tiles'][number][]): Promise<void> {
  if (show === null) return
  const { own, sessions } = sent === null ? await openNow($) : { own: '', sessions: [] }
  const pid = sessions.find(s => s.id === own)?.pid ?? 0
  if (sent === null && pid === 0) return
  const anew = () => { sent = null; $.ui.invalidate('ui.render') }
  if (!isPainting($, pid, anew)) { sent = null; return }
  const words = wordLine(plates(say(show)))
  const isAnew = sent === null || sent.show !== show || sent.hung !== hung
  const text = (isAnew ? sceneLines(hung, show) : tileLines(changed))
    + (isAnew || sent?.words !== words ? words : '')
  sent = { show, hung, words }
  if (text !== '') await send($, text)
}
const PLATE = '#171018' // behind the names, where they are characters on the floor
// that one client may draw, each in colors of its own (the engine's limit is 100000 signs)
const MOST_LETTERS = 800
type Band = { y: number; rows: number; down: 2 | 3; sheet: string[]; plates: Plate[] }
/**
 * The hall in characters, a few rows at a time, with the words that lie on them. Null where it is
 * shown as a picture.
 */
export function inkNow(said: Hall): Band[] | null {
  if (!isInk || show === null) return null
  const { size: { columns, cell }, scale } = show, door = doorOf(on, show)
  const names = said.labels.map(({ id, x, y, text, more, tone, color }): Plate => {
    const isPointed = said.pointed === id, whole = isPointed ? more : text
    const wide = Math.min(columns, widthOf(whole))
    const left = Math.max(0, Math.min(x, columns - wide))
    return {
      x: left, y, columns: wide, text: whole, color: color ?? TONES[tone], backgroundColor: PLATE,
      isBold: isPointed,
    }
  })
  const { text: sign } = door, middle = ((door.x + door.width / 2) * scale.x) / cell.width
  const sheet = sheetOf(show), high = Math.max(1, Math.floor(MOST_LETTERS / columns))
  const lying: Plate[] = [...plates(said), {
    x: Math.round(middle - widthOf(sign) / 2),
    y: Math.floor(((door.y + door.height / 2) * scale.y) / cell.height),
    columns: widthOf(sign), text: sign, color: TONES.gold, backgroundColor: PLATE, isBold: false,
  }, ...names]
  return Array.from({ length: Math.ceil(sheet.length / high) }, (_, i) => {
    const y = i * high, rows = Math.min(high, sheet.length - y)
    const own = lying.filter(plate => plate.y >= y && plate.y < y + rows)
    const plates = own.map(plate => ({ ...plate, y: plate.y - y }))
    return { y, rows, down, sheet: sheet.slice(y, y + rows), plates }
  })
}
/** Goes to look at another place of the dojo: the one named, or the next. */
export function showArea($: EngineInterface, to = nextArea(on.people, view)): void {
  if (to === view) return
  view = to
  pointed = null
  told = ''
  $.ui.invalidate('ui.render')
}
/** A hall nobody sees, for a terminal without pictures: who is there and what they do is told all the same. */
const UNSEEN: Size = { columns: ROOM.width / 4, rows: Math.floor(ROOM.height / 9), cell: { width: 4, height: 9 } }
const indoors = plan(ROOM.width, ROOM.height, UNSEEN.cell)
const unseen = { size: UNSEEN, scale: { x: 1, y: 1 }, area: 0, plan: indoors, plans: [indoors, yardPlan(ROOM.width, ROOM.height)], weather: [] } as unknown as Show

async function look($: EngineInterface): Promise<void> {
  const picked = await picks($)
  if (picked !== null) { outfit = await outfitNow($, picked); pets = has(picked, 'pets') ? picked.pets : []; on.isWarShown = has(picked, 'war') }
  isAway = (await read($, FOCUS)) === 'blurred'
  if (show !== null && light === null && show.hour !== hourOf(new Date(await $.clock.now()).getHours())) $.ui.invalidate('ui.render')
}
async function follow($: EngineInterface): Promise<void> {
  if (isFollowing) return
  isFollowing = true
  try { clans = await clansNow($) } catch { clans = [ALONE] } finally { isFollowing = false }
  // the hall is dressed for a war, or that is taken down again
  const { clans: seen } = here()
  if (show !== null && (show.area !== view || show.isWar !== (on.isWarShown && atWar(seen)))) $.ui.invalidate('ui.render')
}

async function tell($: EngineInterface): Promise<void> {
  clock = await $.clock.now()
  const next = say(show ?? unseen), text = JSON.stringify(next)
  if (text === told) return
  await update($, hall, () => next)
  told = text
}

async function step($: EngineInterface): Promise<void> {
  if (isStepping) return
  isStepping = true
  try {
    beats += 1
    if (isHidden && beats % PEEK_EVERY !== 0) return
    if (beats % LOOK_EVERY === 1) look($).catch(() => {})
    if (beats % FOLLOW_EVERY === 1) follow($).catch(() => {})
    // where the person is in another window, half as many pictures go by, at the same pace
    if (isAway && beats % 2 === 0) return
    for (let i = 0; i < (isAway ? 2 : 1); i++) advance(on, show ?? unseen, here().clans, outfit, pets)
    if (show !== null) {
      const changed = put(show, scene(on, show), labelled(show))
      if (isEasel) await paint($, changed)
      if (isInk && changed.length > 0) isStale = true
      if (isInk && isStale && beats % INK_EVERY === 0) {
        isStale = false
        drawing += 1
        await tell($)
      }
      const answers = isInk || isEasel ? [] : await Promise.all(changed.map(({ key, png }) => $.ui.blit({ requestId: PANE, key, source: { png } })))
      if (answers.some(a => a.deny === undefined)) { missed = 0; isHidden = false }
      else if (answers.length > 0) {
        missed += 1
        const isElsewhere = answers.every(a => a.deny?.includes('mounted') === true)
        if (isElsewhere) isHidden = missed >= MISSED
        else if (missed > 1) { isBare = true; $.ui.invalidate('ui.render') }
      }
    }
    if (!isHidden && beats % TELL_EVERY === 1) await tell($)
  } finally {
    isStepping = false
  }
}

/** The helper that paints is not needed any more. */
export async function restEasel($: EngineInterface): Promise<void> {
  sent = null
  await dismiss($)
}
/** Somebody looks in: it comes to life. */
export async function enterHall($: EngineInterface): Promise<void> {
  if (isOpen) return
  isOpen = true
  idle ??= $.clock.every(IDLE_MS, () => {
    if (isOpen) return
    idle?.cancel()
    idle = undefined
    sent = null
    dismiss($).catch(() => {})
  })
  beats = missed = 0
  isHidden = isBare = false
  on.isFresh = true
  await look($).catch(() => {})
  await follow($)
  if (isOpen) timer ??= $.clock.every(STEP_MS, () => { step($).catch(() => {}) })
}
export function leaveHall(): void {
  isOpen = false
  timer?.cancel()
  timer = undefined
}

/** The pointer was pressed at a column and row of the hall. Gives the companion that was petted, the other window whose ninja it was, or the signpost. */
export function touchHall(column: number, row: number): { pet: PetName } | { window: number } | { door: true } | null {
  if (show === null) return null
  const { size: { cell }, scale } = show
  const x = ((column + 0.5) * cell.width) / scale.x, y = ((row + 0.5) * cell.height) / scale.y
  const door = doorOf(on, show)
  if (x >= door.x - 2 && x < door.x + door.width + 2 && y >= door.y - 2 && y < door.y + door.height + 4) return { door: true }
  const who = touched(on, x, y, show.area)
  if (who === null) return null
  if ('who' in who) { greet(on, who); return who.clan === 'own' ? null : { window: who.number } }
  please(on, who.name)
  return { pet: who.name }
}
// what was last done to a session, said in the hall for a while
let outcome = { text: '', isBad: false, until: 0 }
const NOTICE_STEPS = 48
export function noteHall(text: string, isBad = false): void {
  outcome = { text, isBad, until: on.step + NOTICE_STEPS }
}
function labelled(shown: Show) {
  if (isInk) return [] // names in pixels would be too small to read: they are characters there
  const all = tags(on, shown, here().clans, clock, pointed)
  return on.step < outcome.until ? [...all, notice(shown, outcome.text, outcome.isBad)] : all
}

/** A column and row of the hall as a spot in its own pixels. */
function spot(column: number, row: number): { x: number; y: number } | null {
  if (show === null) return null
  const { size: { cell }, scale } = show
  return { x: ((column + 0.5) * cell.width) / scale.x, y: ((row + 0.5) * cell.height) / scale.y }
}
// the window's ninja the pointer is down on: it is lifted when the pointer moves, else it was a click
let held: { id: string; column: number; row: number } | null = null

/** What has changed goes out at once, so that a carried ninja keeps up with the hand. */
async function redraw($: EngineInterface): Promise<void> {
  if (show === null) return
  const changed = put(show, scene(on, show), labelled(show))
  if (isEasel) { await paint($, changed); return }
  if (isInk) { drawing += 1; await tell($); return }
  await Promise.all(changed.map(({ key, png }) => $.ui.blit({ requestId: PANE, key, source: { png } })))
}
/** The pointer goes down. Says whether a window's ninja is there, whose click is told at its release. */
export async function holdHall($: EngineInterface, column: number, row: number): Promise<boolean> {
  await cancelHall($)
  const at = spot(column, row)
  const who = at === null || show === null ? null : grabbed(on, at.x, at.y, show.area)
  if (who === null) return false
  held = { id: who.id, column, row }
  return true
}
/** The pointer moves while down: the ninja goes with it. `own` where it is this window's, which stays. */
export async function dragHall($: EngineInterface, column: number, row: number): Promise<'own' | null> {
  const at = spot(column, row)
  if (held === null || at === null || show === null) return null
  if (on.carried === null) {
    if (column === held.column && row === held.row) return null
    const picked = await picks($)
    if (held === null || (picked !== null && !has(picked, 'send'))) return null
    if (held.id === 'own') { held = null; return 'own' }
    lift(on, held.id)
  }
  carry(on, show, at.x, at.y)
  await redraw($)
  return null
}
/** The pointer is let go: a session to end, a click where nothing was carried, or nothing. */
export async function dropHall($: EngineInterface): Promise<{ stop: string } | 'click' | null> {
  const was = held
  held = null
  if (on.carried === null) return was === null ? null : 'click'
  const out = show === null ? null : putDown(on, show)
  await redraw($)
  return out === null ? null : { stop: out }
}
/** The pointer left the hall with somebody: back it goes. */
export async function cancelHall($: EngineInterface): Promise<void> {
  held = null
  if (on.carried === null || show === null) return
  on.carried.isOver = false
  putDown(on, show)
  await redraw($)
}
/** A session sent out did not end: its ninja is let in again. */
export function keepHall(id: string): void {
  on.sent.delete(id)
}
export function calmHall(is: boolean): void {
  calm(on, is)
}
/** The pointer rests on somebody: what they do is told in full. */
export async function pointHall($: EngineInterface, id: string | null): Promise<void> {
  pointed = id
  await tell($)
}
/** Another hour of the day, or the real one again. */
export function turnLight($: EngineInterface): void {
  const HOURS: readonly (Hour | null)[] = [null, 'day', 'dusk', 'night', 'dawn']
  light = HOURS[(HOURS.indexOf(light) + 1) % HOURS.length] ?? null
  $.ui.invalidate('ui.render')
}
