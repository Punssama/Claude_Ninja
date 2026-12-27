// A session that needs the person while they look elsewhere calls them with a desktop notification, and a
// click on it takes them to its window. Each session speaks for itself. The window they do look at says so
// too, for notifications may be silenced. `/go` goes there from the keys.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Timer } from 'claude-code'

import { recall } from './choices'
import { nameOf } from './hall/clans'
import { openNow } from './hall/guests'
import type { Session } from './hall/watch'
import { calling, closing, opening } from './procs'
import { has } from './taste'
import { attachingOn, TOASTING, UNTOASTING } from './windows'
import type { Toast } from './windows'

export const GO = {
  name: 'go', argumentHint: '[window number]', immediate: true,
  description: 'Go to the window that is waiting for you, or to the one with this number',
} as const

const SOON_MS = 3000 // a question that answers itself in a moment calls nobody
const AGAIN_MS = 5000 // still unanswered: has the person looked away since?
const LONG_MS = 60_000 // only work this long is worth a call when it is done
const LOOK_MS = 5000 // between two looks at the other windows, from the one that is looked at
const TOAST_MS = 8000
const REMIND_MS = 5 * 60_000 // who still waits is named again so often, or would be forgotten
const TYPED_MS = 120_000 // where the terminal says nothing of its focus, so long after a key they are still there

const ASKING = { plugin: 'flow', key: 'asking' } as const
const asking = atom(ASKING, 0)
/** How many other windows wait for the person, for the dashboard. */
export async function askingNow($: EngineInterface): Promise<number> { return read($, asking) }

type Why = { needs: string } | { lasted: number }

let episode = 0 // counts the changes, so that a call for an old one is dropped
let busySince: number | null = null
let shown: number | null = null // the notification that is up

const span = (ms: number) => { const m = Math.round(ms / 60_000); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m` }

/** What the call says. */
export function wording(name: string, place: string, why: Why): { title: string; body: string } {
  return 'needs' in why
    ? { title: `${name} needs you`, body: `Waiting for ${why.needs} · ${place}` }
    : { title: `${name} is done`, body: `After ${span(why.lasted)} of work · ${place}` }
}

let toasted = '' // the session whose notification of Windows is up
/** A notification of Windows itself, and whether it could be raised. */
async function toast($: EngineInterface, argv: readonly string[], what: Toast): Promise<boolean> {
  return $.process.run([...argv], { stdin: JSON.stringify(what), timeoutMs: 15_000 })
    .then(done => done.exitCode === 0, () => false)
}

async function hush($: EngineInterface): Promise<void> {
  if (toasted !== '') {
    const tag = toasted
    toasted = ''
    await toast($, UNTOASTING, { tag, title: '', body: '' })
  }
  const id = shown
  shown = null
  if (id !== null) await $.process.run(closing(id)).catch(() => {})
}

/** Takes the person to this session, and says whether it could. */
export async function goTo($: EngineInterface, session: Session): Promise<boolean> {
  const isWindows = (await $.env.get('OS')) === 'Windows_NT'
  const argv = isWindows && session.isBackground
    ? attachingOn(session.job, session.cwd) : opening(session)
  return argv !== null && $.process.run(argv, { timeoutMs: 10_000 }).then(done => done.exitCode === 0, () => false)
}

async function ring($: EngineInterface, mine: number, why: Why): Promise<void> {
  if (mine !== episode || !has(await recall($), 'alert')) return
  const focus = (await $.state.get({ plugin: 'engine', key: 'focus' })).value ?? 'unknown'
  if (focus === 'focused') {
    // they see the question; should they walk off without answering it, it calls after them
    if ('needs' in why) $.clock.after(AGAIN_MS, () => { ring($, mine, why).catch(() => {}) })
    return
  }
  const { own, sessions, numbers } = await openNow($)
  const session = sessions.find(s => s.id === own)
  // work that ends where nobody can say whether it is watched is mostly a script's: it calls nobody
  if (session === undefined || mine !== episode || ('lasted' in why && focus !== 'blurred' && !session.isBackground)) return
  const number = numbers.get(own)
  const place = session.cwd.split(/[\\/]/).filter(Boolean).slice(-2).join('/') || '/'
  const { title, body } = wording(`${number === undefined ? '' : `${number} `}${nameOf(session)}`, place, why)
  if ((await $.env.get('OS')) === 'Windows_NT') {
    if (!(await toast($, TOASTING, { tag: own, title, body }))) await $.ui.notify(body, { title })
    else {
      toasted = own
      if (mine !== episode) await hush($) // answered while it was being raised
    }
    return
  }
  const id = await $.process.run(calling(title, body, opening(session) ?? ['true']))
    .then(done => (done.exitCode === 0 ? Number(done.stdout) : 0), () => 0)
  if (id > 0) {
    shown = id
    if (mine !== episode) await hush($) // answered while it was being raised
  } else await $.ui.notify(body, { title }) // no desktop notifications to raise here: Claude Code's own way
}

/** What the session is doing has changed. */
export async function heard($: EngineInterface, status: 'busy' | 'waiting' | 'idle', waitingFor: string | undefined): Promise<void> {
  const mine = ++episode
  const now = await $.clock.now()
  if (status === 'idle') {
    const lasted = busySince === null ? 0 : now - busySince
    busySince = null
    await hush($)
    if (lasted >= LONG_MS) await ring($, mine, { lasted })
    return
  }
  busySince ??= now
  await hush($)
  if (status === 'waiting') $.clock.after(SOON_MS, () => { ring($, mine, { needs: waitingFor ?? 'an answer' }).catch(() => {}) })
}

/** What the other windows were last seen at, and which of their waits the person was told of here. */
export type Seen = { busy: Map<string, number>; told: Map<string, number> }
/** Who has begun to need the person, or ended a long piece of work, since the last look. */
export function newly(seen: Seen, others: readonly Session[], now: number): { needs: Session[]; done: Session[] } {
  const needs: Session[] = [], done: Session[] = []
  for (const session of others) {
    const { id, status, since } = session
    if (status === 'waiting' && now - since >= SOON_MS && seen.told.get(id) !== since) { seen.told.set(id, since); needs.push(session) }
    const began = seen.busy.get(id)
    if (status !== 'idle') { if (began === undefined) seen.busy.set(id, since || now) }
    else if (began !== undefined) { seen.busy.delete(id); if (now - began >= LONG_MS) done.push(session) }
  }
  for (const kept of [seen.busy, seen.told]) for (const id of kept.keys()) if (!others.some(s => s.id === id)) kept.delete(id)
  return { needs, done }
}
const seen: Seen = { busy: new Map(), told: new Map() }

/** Who has been waiting ever since they were last named. `named` keeps when that was. */
export function still(named: Map<string, number>, waiting: readonly Session[], now: number): Session[] {
  for (const id of named.keys()) if (!waiting.some(s => s.id === id)) named.delete(id)
  return waiting.filter(({ id }) => {
    const last = named.get(id)
    if (last !== undefined && now - last < REMIND_MS) return false
    named.set(id, now)
    return last !== undefined
  })
}
const named = new Map<string, number>()
let looking: Timer | undefined

let typedAt = 0

async function look($: EngineInterface): Promise<void> {
  if (await $.clock.now() - typedAt > TYPED_MS && (await $.state.get({ plugin: 'engine', key: 'focus' })).value !== 'focused') return watch($, false)
  const choices = await recall($), isListed = has(choices, 'needs')
  if (!has(choices, 'alert') && !isListed) return
  const { own, sessions, numbers } = await openNow($)
  const others = sessions.filter(s => s.id !== own), now = await $.clock.now()
  const waiting = others.filter(s => s.status === 'waiting' && now - s.since >= SOON_MS)
  const many = isListed ? waiting.length : 0
  if ((await read($, asking)) !== many) await update($, asking, () => many)
  if (!has(choices, 'alert')) return
  const { needs, done } = newly(seen, others, now)
  const late = still(named, waiting, now), way = isListed ? '/dojo needs' : '/go'
  const names = (list: Session[]) => list.map(s => `${numbers.get(s.id)} ${nameOf(s)}`).join(', ')
  if (needs.length > 0) $.ui.toast(`${names(needs)} ${needs.length === 1 ? 'needs' : 'need'} you · ${way}`, { timeoutMs: TOAST_MS })
  else if (late.length > 0) {
    const long = span(now - Math.min(...late.map(s => s.since)))
    $.ui.toast(`${names(late)} still ${late.length === 1 ? 'waits' : 'wait'} for you, ${long} by now · ${way}`,
      { timeoutMs: TOAST_MS })
  }
  if (done.length > 0) $.ui.toast(`${names(done)} ${done.length === 1 ? 'is' : 'are'} done · /go ${numbers.get(done[0]?.id ?? '')}`, { timeoutMs: TOAST_MS })
}

/** Only the window that is looked at keeps an eye on the others. */
function watch($: EngineInterface, isLooked: boolean): void {
  if (!isLooked) { looking?.cancel(); looking = undefined; return }
  if (looking !== undefined) return
  looking = $.clock.every(LOOK_MS, () => { look($).catch(() => {}) })
}
/** Who types in a window looks at it: a new one is not told that it has the focus until it has lost it once. */
export async function typed($: EngineInterface): Promise<void> {
  typedAt = await $.clock.now()
  watch($, true)
}
/** At the start of the session, for a window that has the focus already. */
export async function startWatch($: EngineInterface): Promise<void> {
  watch($, (await $.state.get({ plugin: 'engine', key: 'focus' })).value === 'focused')
}

export function alert(on: On): void {
  on('state.set', { plugin: 'engine', key: 'focus' }, async ($, e, next) => {
    if (e.value !== 'focused') typedAt = 0
    watch($, e.value === 'focused')
    if (e.value === 'focused') await hush($) // the person has come to look: the call has done its work
    return next(e)
  })

  on('command.run', { command: 'go' }, async ($, e) => {
    const say = (text: string) => ({ text, isTextDisplayOnly: true as const })
    const { own, sessions, numbers } = await openNow($)
    const open = () => sessions.map(s => `  ${numbers.get(s.id)}  ${nameOf(s)}${s.id === own ? '  (this window)' : s.status === 'waiting' ? '  (needs you)' : ''}`).sort().join('\n')
    const digits = /^\s*(\d{1,2})\s*$/.exec(e.args)?.[1]
    if (digits === undefined && e.args.trim() !== '') return say(`Give a window's number.\n${open()}`)
    const to = digits === undefined
      ? sessions.filter(s => s.status === 'waiting' && s.id !== own).sort((a, b) => a.since - b.since)[0]
      : sessions.find(s => numbers.get(s.id) === Number(digits))
    if (to === undefined) return say(`${digits === undefined ? 'Nobody is waiting for you.' : `There is no window ${digits}.`} Open windows:\n${open()}`)
    if (to.id === own) return say('You are in that window.')
    const name = `${numbers.get(to.id)} ${nameOf(to)}`
    if (await goTo($, to)) return say(`Gone to ${name}.`)
    return say(to.isBackground
      ? `No terminal could be opened. In one, run: claude attach ${to.job}`
      : `Could not bring ${name} to the front (only Hyprland is known). It runs in ${to.cwd}.`)
  })
}
