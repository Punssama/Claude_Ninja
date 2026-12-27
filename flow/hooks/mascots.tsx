// The small ninja, its companions and its shadow clones: what they are told, and where they stand.
import { arrive } from './arrive'
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Timer } from 'claude-code'

import type { Beat, Busy, Doing, Hearts, Helper, PetName, Said, WorkName } from '../types'
import { bonded, grown, heartsOf, PETTED, SIDE_BY_SIDE } from './bond'
import { looks, picks, recall } from './choices'
import { busyWith, isTest } from './doing'
import { PANE } from './hall'
import { GO, heard, startWatch, typed } from './alert'
import { callBegan, callEnded, helped, NEEDS, startNeeds, waits } from './needs'
import { PLIST } from './plist'
import { TELL } from './tell'
import { rejoin, settled, turnBegun, turnEnded } from './war'
import { began, ended, news, turned } from './hall/deeds'
import { FIELD } from './mascot/field'
import { PET_NAMES, PETS } from './mascot/pets'
import { STAGE } from './mascot/scribe'
import { cover, coveredNow, stir } from './pulse'
import { has } from './taste'
import { tidy } from './seat'
import { COUNTED, counted, freshly, joined, nothing } from './tally'
import type { Count, Tally } from './tally'
import { dotsDown } from './terminal'
import { outfitNow, seasonNow } from './today'
import { fullScroll, greeting, runningLow, saying } from './words'

const KEYS = { plugin: 'flow', key: 'keys' } as const
const keys = atom(KEYS, 0)
const SENT = { plugin: 'flow', key: 'sent' } as const
const sends = atom(SENT, 0)
const DOING = { plugin: 'flow', key: 'doing' } as const
const doing = atom(DOING, { id: 0, busy: 'think' } as Doing)
const BEAT = { plugin: 'flow', key: 'beat' } as const
const beat = atom(BEAT, null as Beat | null)
const HELPERS = { plugin: 'flow', key: 'helpers' } as const
const helpers = atom(HELPERS, [] as Helper[])
const SAID = { plugin: 'flow', key: 'said' } as const
const said = atom(SAID, null as Said | null)
const CHEERS = { plugin: 'flow', key: 'cheers' } as const
const cheers = atom(CHEERS, 0)
const SCARES = { plugin: 'flow', key: 'scares' } as const
const scares = atom(SCARES, 0)
const HEARTS = { plugin: 'flow', key: 'hearts' } as const
const hearts = atom(HEARTS, heartsOf(bonded(null)))
const CLAUDE = { plugin: 'flow', key: 'claude' } as const
const claude = atom(CLAUDE, 'idle' as 'idle' | 'working' | 'done')
const BEGUN = { plugin: 'flow', key: 'hasBegun' } as const
const begun = atom(BEGUN, false)
const GREETED = { plugin: 'flow', key: 'isGreeted' } as const

export const SEATED_FROM = 80 // a narrower window needs the ninja's columns for its words
const PROMPT_ROWS = 9 // the prompt between its borders, the dashboard and the footer
const LINGER_MS = 900 // how long a scene stays after its tool is done
const MARCH_MS = 60000 // a turn worth a cheer
const FALL_EVERY_MS = 12000 // it does not fall for every one of a row of failures
const TEA_AFTER_MS = 90 * 60000
const PAUSE_MS = 20 * 60000 // a pause that ends a sitting
const FULL = 80 // percent of the context at which it speaks up
const LOW = [95, 80] // percent used of a limit at which it speaks up, once for each
const SETTLES_MS = 5000 // the dashboard after a turn: its last numbers come in, and a wave goes through it

/** What Claude is doing now; what draws with it is drawn again when it changes. */
export async function busyNow($: EngineInterface): Promise<Doing['busy']> {
  return (await read($, doing)).busy
}

/** Whether Claude is at work, for who waits in the dojo. */
export async function claudeNow($: EngineInterface): Promise<'idle' | 'working' | 'done'> {
  return read($, claude)
}

/** How many hearts each companion has. */
export async function heartsNow($: EngineInterface): Promise<Hearts> {
  return read($, hearts)
}

/** What the dashboard shows of them: how often it went well or badly, and how many clones are out. */
export async function eventsNow($: EngineInterface): Promise<{ cheers: number; scares: number; clones: number }> {
  return { cheers: await read($, cheers), scares: await read($, scares), clones: (await read($, helpers)).length }
}

async function play($: EngineInterface, name: WorkName): Promise<void> {
  await update($, beat, last => ({ id: (last?.id ?? 0) + 1, name }))
}
async function cheer($: EngineInterface): Promise<void> {
  await update($, cheers, n => n + 1)
}
async function say($: EngineInterface, text: string): Promise<void> {
  if ((await picks($))?.isChatty !== true) return
  await update($, said, last => ({ id: (last?.id ?? 0) + 1, text }))
}
/** For what is nice to have: a failure stays out of the way of the work. */
const quietly = (work: Promise<unknown>): void => { work.catch(() => {}) }

// counts wait here for the end of the turn, when they are stored in one go
let fresh = nothing()
export function note(what: Count, value = 1): void {
  if (what === 'prompts' || what === 'streak' || what === 'crowd' || what === 'falls' || what === 'march') fresh[what] = Math.max(fresh[what], value)
  else fresh[what] += value
}
export async function tallied($: EngineInterface): Promise<Tally> {
  return joined(counted(await $.store.get('tally').catch(() => undefined)), fresh)
}

/** Stores what was counted, and hands over the scrolls it earned. */
export async function settleUp($: EngineInterface): Promise<void> {
  const added = fresh
  if (Object.values(added).every(n => n === 0)) return
  fresh = nothing()
  let won: ReturnType<typeof freshly> = []
  for (let tries = 0; tries < 4; tries++) {
    const { value, version } = await $.store.get('tally', { isVersioned: true })
    const before = counted(value)
    const after = joined(before, added)
    const { isSet } = await $.store.set('tally', after, { ifVersion: version })
    // on the first count of all, what was there before the scrolls is no news
    if (isSet) { won = value === undefined ? [] : freshly(before, after); break }
  }
  const isTold = won.length > 0 && has(await picks($), 'toasts')
  for (const { kanji, name, how } of isTold ? won.slice(0, 2) : []) $.ui.toast(`${kanji} Scroll earned: ${name} (${how.toLowerCase()})`)
  if (won.length > 0) await Promise.all([play($, 'cheer'), cheer($)])
}

/** They have grown closer: kept at once, and said aloud at a new heart. */
async function grow($: EngineInterface, names: readonly PetName[], by: number): Promise<void> {
  for (let tries = 0; tries < 4 && names.length > 0; tries++) {
    const { value, version } = await $.store.get('bonds', { isVersioned: true })
    const before = bonded(value), after = grown(before, names, by)
    if (!(await $.store.set('bonds', after, { ifVersion: version })).isSet) continue
    const had = heartsOf(before), have = heartsOf(after)
    const closer = names.filter(name => have[name] > had[name])
    if (closer.length === 0) return
    await Promise.all([update($, hearts, () => have), cheer($)])
    if (has(await picks($), 'toasts')) $.ui.toast(`${closer.map(name => `${PETS[name].kanji} ${PETS[name].name}`).join(' and ')} ${closer.length === 1 ? 'has' : 'have'} grown fond of you ${'♥'.repeat(Math.max(...closer.map(name => have[name])))}`)
    return
  }
}

/** Whether the first prompt of this session was sent. */
export async function begunNow($: EngineInterface): Promise<boolean> {
  return read($, begun)
}
async function begin($: EngineInterface): Promise<void> {
  if (!(await read($, begun))) await update($, begun, () => true)
}

let petted = 0
/** Somebody was kind to a companion. */
export async function pet($: EngineInterface, name: PetName): Promise<void> {
  note('pets')
  petted += 1
  if (petted === 5) await say($, saying('petted', ''))
  await settleUp($)
  await grow($, [name], PETTED)
}

// the tools at work now, by their calls, the last one last
const running = new Map<string, Busy>()
let calls = 0
let failed = 0
let fellAt = -Infinity
let rest: Timer | undefined
async function turnTo($: EngineInterface, busy: Doing['busy']): Promise<void> {
  if ((await read($, doing)).busy !== busy) await update($, doing, now => ({ id: now.id + 1, busy }))
}
function settle($: EngineInterface): void {
  const other = [...running.values()].at(-1)
  rest?.cancel()
  if (other !== undefined) quietly(turnTo($, other))
  else rest = $.clock.after(LINGER_MS, () => { if (running.size === 0) quietly(turnTo($, 'think')) })
}
async function helperIs($: EngineInterface, id: string, busy: Busy): Promise<void> {
  if ((await read($, helpers)).some(h => h.id === id && h.busy !== busy)) await update($, helpers, list => list.map(h => (h.id === id ? { ...h, busy } : h)))
}

// what each helper is for, by the words it is sent out with
const errands = new Map<string, string>()
const MOST_ERRANDS = 50 // one that never set out is forgotten in the end
/** A name for a helper that fits beside the ninja. */
function nameOf(task: string): string {
  const name = (errands.get(task) ?? task).replace(/\s+/g, ' ').trim()
  errands.delete(task)
  return name.length > 30 ? `${name.slice(0, 29).trimEnd()}…` : name || 'Helper'
}

async function react($: EngineInterface, isBad: boolean, isPass: boolean, isSealed: boolean): Promise<void> {
  if (isBad) {
    failed += 1
    const now = await $.clock.now()
    if (now - fellAt < FALL_EVERY_MS) return
    fellAt = now
    await Promise.all([play($, 'tumble'), update($, scares, n => n + 1)])
    if (failed >= 3) await say($, saying('falls', String(failed)))
  } else if (isPass) {
    note('passes')
    await Promise.all([play($, 'target'), cheer($), say($, saying('passed', String(await $.clock.now())))])
  } else if (isSealed) await play($, 'stamp')
}

let sittingSince: number | null = null
let lastTurnAt = 0
let toldFull = false
const toldLow = new Map<string, number>()

/** The limit that comes near, once at each mark; null when there is nothing new to say. */
function near(limits: readonly { kind: string; percentUsed: number; resetsAt?: string }[], now: number): string | null {
  let news: string | null = null
  for (const { kind, percentUsed, resetsAt } of limits) {
    const label = kind === 'five_hour' ? '5h' : kind === 'seven_day' ? 'wk' : null
    if (label === null) continue
    const mark = LOW.find(m => percentUsed >= m) ?? 0
    const isNews = mark > (toldLow.get(kind) ?? 0)
    if (isNews && news !== null) continue // its turn comes after the next answer
    if (isNews) news = runningLow(label, percentUsed, resetsAt === undefined ? null : Date.parse(resetsAt) - now)
    toldLow.set(kind, mark)
  }
  return news
}

async function afterTurn($: EngineInterface, reason: string, durationMs: number): Promise<void> {
  if (reason === 'aborted') { await say($, saying('stopped', '')); return }
  if (reason !== 'answer') return
  const now = await $.clock.now()
  const time = new Date(now)
  if (failed > 0) note('falls', failed)
  note('march', Math.floor(durationMs / 60000))
  if (sittingSince === null || now - lastTurnAt > PAUSE_MS) sittingSince = now - durationMs
  lastTurnAt = now
  const night = Math.floor((now - time.getTimezoneOffset() * 60000) / 86400000)
  const isNewNight = time.getHours() < 5 && (await $.store.get('night')) !== night
  if (isNewNight) { await $.store.set('night', night); note('nights') }
  const usage = await $.session.usage().catch(() => undefined)
  const percent = usage?.context.percent ?? 0
  const isFull = percent >= FULL && !toldFull
  const low = isFull ? null : near(usage?.rateLimits ?? [], now)
  if (percent < FULL - 20) toldFull = false
  // one thing at a time, the one that matters most
  if (isFull) { toldFull = true; await say($, fullScroll(percent)) }
  else if (low !== null) await say($, low)
  else if (isNewNight) await say($, saying('night', ''))
  else if (now - sittingSince > TEA_AFTER_MS) { sittingSince = now; await say($, saying('tea', '')) }
  else if (durationMs >= MARCH_MS) await say($, saying('march', String(now)))
  if (durationMs >= MARCH_MS) await play($, 'cheer')
  await settleUp($)
  await grow($, (await picks($))?.pets ?? [], SIDE_BY_SIDE)
}

let sent = 0
/** A prompt is about to land in the chat: the small ninja makes room first. */
export function sending($: EngineInterface): void {
  sent += 1
  $.state.set(SENT, sent).catch(() => {})
  quietly(recall($)) // another session may have been to the dojo
}

/** The window as the ninja last saw it. */
export let viewport: { columns: number; isFullscreen?: boolean } | undefined

export function mascots(on: On): void {
  on('session.start', async ($, e, next) => {
    await arrive($).catch(() => {})
    const started = await next(e)
    try {
      await $.command.register({ name: 'dojo', argumentHint: '[dojo|war|yard|dock|companions|outfit|season|scrolls|settings|needs|close]', description: 'Watch Claude in every window train in one dojo, lead a troop of subagents into a task (war), pick companions, outfits and seasons, and switch any part of the look on or off', immediate: true })
      await $.command.register(TELL)
      await $.command.register(PLIST)
      await $.command.register(GO)
      await $.command.register(NEEDS)
      quietly(startNeeds($, e.isInteractive === true))
      quietly(startWatch($))
      quietly(rejoin($))
      await recall($)
      const kept = heartsOf(bonded(await $.store.get('bonds').catch(() => undefined)))
      await update($, hearts, () => kept)
      // whatever ran when this mod was last loaded is not known to be running now
      await update($, doing, now => ({ id: now.id + 1, busy: 'think' as const }))
      await update($, helpers, () => [])
      await update($, claude, () => 'idle' as const)
      // the dojo may still stand open from before this mod was loaded anew
      const isOpen = (await $.ui.panes().catch(() => [])).some(pane => pane.id === PANE)
      if (!isOpen) await cover($, false) // else its next drawing says where it stands
      if (e.isInteractive) await stir($, SETTLES_MS, { isAtWork: false })
      if (e.isInteractive && (await $.state.get(GREETED)).value !== true) {
        await $.state.set(GREETED, true)
        const hour = new Date(await $.clock.now()).getHours()
        $.clock.after(1200, () => quietly(say($, greeting(hour))))
      } else await begin($) // loaded anew: the talk has most likely begun, and the welcome is out of sight
    } catch {
      // the ninja is there all the same, in its first clothes
    }
    return started
  })

  // It is told that a key was pressed, never which, and the key does not wait for it.
  let pressed = 0
  on('prompt.edit', ($, e, next) => {
    quietly(typed($))
    pressed += 1
    $.state.set(KEYS, pressed).catch(() => {})
    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { floatRows, floatColumns, isWorking, view } = e.props
    if (e.surface === 'terminal') viewport = e.viewport
    if (e.surface !== 'terminal' || view.agentId !== undefined || floatRows < STAGE.rows || floatColumns < STAGE.columns + 2) return next(e)
    if (!has(await looks($), 'ninja')) return next(e)
    const { Box, Client } = $.ui.resolve(e)
    const picked = await picks($)
    const down = await dotsDown($)
    const columns = e.viewport?.columns ?? 0
    const outfit = picked === null ? 'shadow' : await outfitNow($, picked)
    const hasRoom = columns >= SEATED_FROM && floatColumns >= FIELD.columns + 2 && floatRows >= FIELD.rows
    const guests = !hasRoom || picked === null ? null : { pets: has(picked, 'pets') ? picked.pets : [], hearts: await read($, hearts), clones: await read($, helpers), cheers: await read($, cheers), scares: await read($, scares), say: await read($, said) }
    const size = guests === null ? STAGE : FIELD
    const isBack = view.isScrolledBack === true && has(picked, 'hide')
    const told = { isBack, isCovered: await coveredNow($), keys: await read($, keys), sent: await read($, sends), isWorking, isSeated: columns >= SEATED_FROM, down, doing: await read($, doing), beat: await read($, beat), outfit }
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" bottom={-2} right={2} width={size.columns} height={size.rows}>
          <Client key="stage" module="./stage.tsx" props={{ ...told, guests }} width={size.columns} height={size.rows} />
        </Box>
      </Box>
    )
  })

  // The season drifts by behind the interface while Claude works.
  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    const { columns, rows, isWorking, view } = e.props
    const picked = await looks($)
    const season = has(picked, 'weather') ? picked.season : 'off'
    const sky = rows - PROMPT_ROWS // nothing falls where the person types
    if (e.surface !== 'terminal' || season === 'off' || view.agentId !== undefined || sky < 6) return next(e)
    const { Client } = $.ui.resolve(e)
    return <Client key="weather" module="./weather.tsx" props={{ season: season === 'auto' ? await seasonNow($) : season, columns, rows: sky, isWorking, isCovered: await coveredNow($) }} width={columns} height={sky} />
  })

  // What Claude does shows in what they do: a scene for each kind of tool, a clone for each helper.
  on('tool.call', async ($, e, next) => {
    const { agentId, command, prompt, description } = e as { agentId?: string; command?: unknown; prompt?: unknown; description?: unknown }
    const busy = busyWith(e.tool, command)
    if (typeof prompt === 'string' && typeof description === 'string') { if (errands.size >= MOST_ERRANDS) errands.clear(); errands.set(prompt, description) }
    const id = e.tool_use_id ?? `call ${calls += 1}`
    began(id, agentId ?? null, e.tool, busy, e as unknown as Record<string, unknown>, isTest(command))
    callBegan(id, e as unknown as Record<string, unknown>)
    if (agentId !== undefined) quietly(helperIs($, agentId, busy))
    else { running.set(id, busy); rest?.cancel(); quietly(turnTo($, busy)) }
    try {
      const result = agentId === undefined ? await next(e) : await helped($, id, () => next(e))
      const isBad = result.isError === true
      ended(id, !isBad && result.deny === undefined)
      const what = COUNTED[busy]
      if (what !== undefined && !isBad && result.deny === undefined) note(what)
      if (agentId === undefined && result.deny === undefined) quietly(react($, isBad, !isBad && isTest(command), busy === 'stamp'))
      return result
    } finally {
      callEnded(id)
      ended(id, false) // unless it already has
      if (agentId !== undefined) quietly(helperIs($, agentId, 'think'))
      else { running.delete(id); settle($) }
    }
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    const id = e.agentId
    quietly(turnBegun($, id))
    if (id === undefined) { failed = 0; running.clear(); turned('working'); quietly(update($, claude, () => 'working' as const)); quietly(stir($, 0, { isAtWork: true })); quietly(begin($)) }
    else {
      const name = nameOf(e.text)
      news.helpers.set(id, name)
      quietly(update($, helpers, list => (list.some(h => h.id === id) ? list : [...list, { id, busy: 'think' as const, name }])).then(async () => note('crowd', (await read($, helpers)).length)))
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    const id = e.agentId
    quietly(turnEnded($, id, e.reason))
    if (id !== undefined) { news.helpers.delete(id); quietly(update($, helpers, list => list.filter(h => h.id !== id))); return done }
    running.clear()
    rest?.cancel()
    turned(e.reason === 'answer' ? 'done' : 'idle')
    quietly(turnTo($, 'think'))
    quietly(update($, claude, () => 'done' as const))
    quietly(stir($, SETTLES_MS, { isAtWork: false }))
    quietly(afterTurn($, e.reason, e.durationMs))
    quietly(tidy($))
    return done
  })

  // A conversation being compacted is a scroll being rolled up.
  on('session.compact', async ($, e, next) => {
    if (e.agentId !== undefined || e.trigger === 'precompute') return next(e)
    news.isRolling = true
    quietly(turnTo($, 'roll'))
    try { return await next(e) } finally { news.isRolling = false; quietly(turnTo($, 'think')) }
  }).catch(($, e, next) => next(e))

  // What Claude waits for shows over its ninja's head in the hall.
  on('session.state', ($, e, next) => {
    quietly(heard($, e.status, e.waitingFor))
    settled($, e.status)
    waits(e.status)
    news.needs = e.status === 'waiting' ? e.waitingFor ?? 'an answer' : null
    return next(e)
  })

  // A companion was petted, or the window came into sight or went out of it.
  on('ui.message', { element: 'stage' }, async ($, e, next) => {
    const { kind, name, isAwake } = (e.data ?? {}) as { kind?: unknown; name?: PetName; isAwake?: unknown }
    if (kind === 'awake' && typeof isAwake === 'boolean') quietly(stir($, 0, { isAwake }))
    if (kind === 'pet' && name !== undefined && PET_NAMES.includes(name)) quietly(pet($, name))
    return next(e)
  })
}
