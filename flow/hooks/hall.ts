// The training hall, alive: its clock, who is told what, and how it gets into the dojo's pane. It only runs
// while somebody looks: closed, all that is left of it is a short list of what Claude did.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'

import type { Hall, PetName } from '../types'
import { picks } from './choices'
import { has } from './taste'
import { advance, calm, cast, greet, please, resettle, scene, touched } from './hall/cast'
import type { Cast, Guest } from './hall/cast'
import { news } from './hall/deeds'
import { hourOf } from './hall/garden'
import type { Hour } from './hall/garden'
import { visitors } from './hall/guests'
import { plan } from './hall/room'
import { build, put } from './hall/show'
import type { Show, Size } from './hall/show'
import { words } from './hall/words'
import { outfitNow, seasonNow } from './today'

const HALL = { plugin: 'flow', key: 'hall' } as const
const hall = atom(HALL, null as Hall | null)
const CELL = { plugin: 'engine', key: 'cellPixels' } as const
const FOCUS = { plugin: 'engine', key: 'focus' } as const

const STEP_MS = 125
const LOOK_EVERY = 24 // steps between two looks at the clock, at what is worn and at other windows
const TELL_EVERY = 4 // steps between two changes of words, for those redraw the pane
const LEAST = { columns: 20, rows: 6 }
const MISSED = 6 // steps in a row without a picture taken, after which the hall is out of sight
const PEEK_EVERY = 8 // steps between two tries to be seen again

export const PANE = 'dojo'
let show: Show | null = null
let on: Cast = cast()
let timer: Timer | undefined
let isOpen = false
let beats = 0
let isStepping = false
let isAway = false
let guests: Guest[] = []
let outfit: Parameters<typeof advance>[3] = 'shadow'
let pets: readonly PetName[] = []
let told = ''
let missed = 0
let isHidden = false // the page has given way to a question, or to the whole chat
let isBare = false // the terminal shows no pictures
let light: Hour | null = null // chosen by hand, for the fun of it
let pointed: string | null = null

/** The hall for the pane: what is on its tiles now, and the words over it. `show` is null where the terminal shows no pictures. */
export async function hallNow($: EngineInterface, columns: number, rows: number): Promise<{ show: Show | null; words: Hall | null }> {
  const said = (await read($, hall)) ?? words(on, unseen, news, 0)
  const cell = await read($, CELL)
  if (cell === undefined || isBare) { show = null; return { show, words: said } }
  isHidden = false
  // so small is a pane for the blink of an eye before it has found its place
  if (rows < LEAST.rows || columns < LEAST.columns) { show = null; return { show, words: null } }
  const size: Size = { columns, rows, cell }, hour = light ?? hourOf(new Date(await $.clock.now()).getHours())
  const picked = await picks($)
  const season = picked === null || picked.season === 'auto' || picked.season === 'off' ? await seasonNow($) : picked.season
  if (show === null || JSON.stringify(show.size) !== JSON.stringify(size) || show.hour !== hour || show.season !== season) {
    show = build(size, hour, season)
    resettle(on, show)
    put(show, scene(on, show))
  }
  return { show, words: said }
}
/** A hall nobody sees, for a terminal without pictures: who is there and what they do is told all the same. */
const UNSEEN: Size = { columns: 90, rows: 19, cell: { width: 4, height: 9 } }
const unseen = { size: UNSEEN, scale: 1, plan: plan(360, 171, UNSEEN.cell) } as Show

async function look($: EngineInterface): Promise<void> {
  const picked = await picks($)
  if (picked !== null) { outfit = await outfitNow($, picked); pets = has(picked, 'pets') ? picked.pets : [] }
  isAway = (await read($, FOCUS)) === 'blurred'
  if (show !== null && light === null && show.hour !== hourOf(new Date(await $.clock.now()).getHours())) $.ui.invalidate('ui.render')
  guests = await visitors($).catch(() => [])
}

async function tell($: EngineInterface): Promise<void> {
  const next = words(on, show ?? unseen, news, await $.clock.now(), pointed), text = JSON.stringify(next)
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
    // where the person is in another window, half as many pictures go by, at the same pace
    if (isAway && beats % 2 === 0) return
    for (let i = 0; i < (isAway ? 2 : 1); i++) advance(on, show ?? unseen, news, outfit, pets, guests)
    if (show !== null) {
      const changed = put(show, scene(on, show))
      const answers = await Promise.all(changed.map(({ key, png }) => $.ui.blit({ requestId: PANE, key, source: { png } })))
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

/** Somebody looks in: it comes to life. */
export async function enterHall($: EngineInterface): Promise<void> {
  if (isOpen) return
  isOpen = true
  beats = missed = 0
  isHidden = isBare = false
  on.isFresh = true
  await look($).catch(() => {})
  if (isOpen) timer ??= $.clock.every(STEP_MS, () => { step($).catch(() => {}) })
}
export function leaveHall(): void {
  isOpen = false
  timer?.cancel()
  timer = undefined
}

/** The pointer was pressed at a column and row of the hall. Gives the companion that was petted. */
export function touchHall(column: number, row: number): PetName | null {
  if (show === null) return null
  const { size: { cell }, scale } = show
  const who = touched(on, ((column + 0.5) * cell.width) / scale, ((row + 0.5) * cell.height) / scale)
  if (who === null) return null
  if ('who' in who) { greet(on, who); return null }
  please(on, who.name)
  return who.name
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
