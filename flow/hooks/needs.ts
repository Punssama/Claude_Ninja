// Whoever waits for the person, in one place: `/needs`, a room of the dojo. Each window tells the others what
// it asks, whole, and takes the answer from there as well as from its own keys, whichever comes first.
//
// Claude Code asks its own dialog and a `PermissionRequest` hook at the same time, and the first to answer
// settles it. The hook is not told when that was the dialog, so the call itself says when it is over.
// For a helper in the background it is otherwise: its dialog waits for the hook. There the hook lets go at
// once, and an answer from elsewhere sends the call through the same checks a second time, to be allowed.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Timer } from 'claude-code'

import type { Needs } from '../types'
import { goTo } from './alert'
import { recall } from './choices'
import { answerIn, answerTo, askerOf, asksOf, heededAsks, isSame, permission, question } from './hall/asks'
import type { Answer, Posted } from './hall/asks'
import { nameOf } from './hall/clans'
import { news } from './hall/deeds'
import { openNow } from './hall/guests'
import { has } from './taste'

export const NEEDS = {
  name: 'needs', immediate: true,
  description: 'Everybody who waits for you, in every window, to be answered from here',
} as const
const ANSWER_MS = 700 // between two looks for an answer, while something is asked

const LIST = { plugin: 'flow', key: 'needs' } as const
const NOBODY: Needs = { asks: [], now: 0, note: '', isOff: false }
const list = atom(LIST, NOBODY)

// ---------- in the window that asks ----------
type Held = { ask: Posted; call: string | null; settle: (answer: Answer | null) => void }
const held = new Map<string, Held>()
/** The calls that are under way, to know which of them a permission is asked for. */
const calls = new Map<string, { tool: string; agent: string; input: unknown }>()
/** The calls of helpers, which take an answer themselves. */
const asked = new Map<string, (answer: Answer) => void>()
/** What helpers were allowed from elsewhere: whether the call has begun. It must not begin twice. */
const allowed = new Map<string, { hasBegun: boolean }>()
const SAID_NO = 'The person looked at this from another window and said no.'
const TWICE = 'It was allowed from another window, and runs already.'
let count = 0
let isInteractive = false // with nobody at the keys, as under `claude -p`, there is nothing to wait for
let listening: Timer | undefined

let posting: Promise<void> = Promise.resolve()
let posted = ''
/** Writes down what is asked here, one after the other, each time as it is by then. */
function post($: EngineInterface): Promise<void> {
  posting = posting.then(async () => {
    const session = await $.session.id()
    // the talk may go on under another name: what was said under the old one is taken back
    // while a dialog stands that was answered from elsewhere, an empty post says that nobody is needed
    const isNone = held.size === 0 && allowed.size === 0
    if (posted !== '' && (posted !== session || isNone)) {
      await $.store.delete(asksOf(posted))
      posted = ''
    }
    if (isNone) return
    await $.store.set(asksOf(session), [...held.values()].map(one => one.ask))
    posted = session
  }).catch(() => {})
  return posting
}

async function listen($: EngineInterface): Promise<void> {
  for (const { ask, settle } of [...held.values()]) {
    const found = await $.store.get(answerTo(ask.id)).catch(() => undefined)
    if (found === undefined) continue
    await $.store.delete(answerTo(ask.id)).catch(() => {})
    const answer = answerIn(found, ask)
    if (answer !== null) settle(answer)
  }
}

/** Keeps an ask until it is settled, here or from elsewhere. */
async function keep($: EngineInterface, one: Held): Promise<void> {
  held.set(one.ask.id, one)
  listening ??= $.clock.every(ANSWER_MS, () => { listen($).catch(() => {}) })
  await post($)
}
async function drop($: EngineInterface, id: string): Promise<void> {
  if (!held.delete(id)) return
  if (held.size === 0) { listening?.cancel(); listening = undefined }
  await post($)
}

async function named($: EngineInterface, what: Omit<Posted, 'id' | 'since' | 'helper'>, agent = ''):
Promise<Posted> {
  const since = await $.clock.now()
  const id = `${await $.session.id()}/${since.toString(36)}-${count += 1}`
  return { ...what, id, since, helper: agent === '' ? '' : news.helpers.get(agent) ?? 'a helper' }
}
async function isAsked($: EngineInterface): Promise<boolean> {
  return isInteractive && has(await recall($), 'needs')
}

/**
 * Waits until the ask is settled, and gives the answer if it came from elsewhere. A hook has only seconds
 * of its own, but the time it waits for a program is not counted: so one that does nothing but wait for
 * its input is what it waits for.
 */
async function hold($: EngineInterface, ask: Posted, call: string | null): Promise<Answer | null> {
  const isWindows = (await $.env.get('OS')) === 'Windows_NT'
  const { token } = await $.process.open({ argv: isWindows ? ['findstr', '^'] : ['cat'] })
  let answer: Answer | null = null
  const settle = (given: Answer | null) => {
    answer = given
    $.process.close({ token }).catch(() => {})
  }
  try {
    await keep($, { ask, call, settle })
    for (;;) if ('exit' in await $.process.read({ token })) break
  } catch { /* closed: it is settled; or given up with Esc over there */ } finally {
    // where the hook was given up nobody has closed it, and it would wait for good
    await $.process.close({ token }).catch(() => {})
    await drop($, ask.id)
  }
  return answer
}

/** The call of this tool with this input that no ask is for yet; the latest, for it has just begun. */
function callFor(tool: string, agent: string, input: unknown): string | null {
  const taken = new Set([...held.values()].map(one => one.call))
  return [...calls].findLast(([id, call]) =>
    !taken.has(id) && call.tool === tool && call.agent === agent && isSame(call.input, input))?.[0] ?? null
}
/** The call goes on, or is over: nobody needs to say anything to it any more. */
function over(call: string): void {
  for (const one of held.values()) if (one.call === call) one.settle(null)
}
/** Every call of a tool passes by here, from `mascots`, which hears them all. */
export function callBegan(id: string, e: Readonly<Record<string, unknown>>): void {
  const { tool, tool_use_id: _id, agentId, requestMeta: _meta, ...input } = e
  calls.set(id, { tool: String(tool), agent: typeof agentId === 'string' ? agentId : '', input })
}
export function callEnded(id: string): void {
  calls.delete(id)
  over(id)
}

/**
 * A helper's call. Its dialog stands in its own window; `pass` sends the call through all the checks, and
 * does so once more when the person has allowed it from elsewhere.
 */
export async function helped<R extends object>(
  $: EngineInterface, id: string, pass: () => Promise<R>,
): Promise<R> {
  const here = pass()
  const elsewhere = new Promise<Answer>(settle => { asked.set(id, settle) })
  try {
    const first = await Promise.race([
      here.then(done => ({ done })), elsewhere.then(answer => ({ answer })),
    ])
    if ('done' in first) return first.done
    here.catch(() => {}) // its dialog goes when this is over
    if (first.answer.say !== 'allow') return { deny: SAID_NO } as unknown as R
    allowed.set(id, { hasBegun: false })
    await post($)
    // The person may say yes over there too, just then: only one of the two runs, and what that one gives
    // is the answer. Whatever else is pressed in the old dialog by now says nothing any more.
    const done = await pass()
    return (done as { deny?: string }).deny === TWICE ? await here : done
  } finally {
    asked.delete(id)
    if (allowed.delete(id)) await post($)
  }
}

/** What the session waits for. An ask whose call is not known is over when it waits for nothing. */
export function waits(status: 'busy' | 'waiting' | 'idle'): void {
  if (status === 'waiting') return
  for (const one of held.values()) if (one.call === null) one.settle(null)
}

/** At the start of a session. Takes away, too, what windows left that were closed while they asked. */
export async function startNeeds($: EngineInterface, isAnswered: boolean): Promise<void> {
  isInteractive = isAnswered
  const left = (await $.store.keys()).filter(key => askerOf(key) !== null)
  if (left.length === 0) return
  const { sessions } = await openNow($)
  for (const key of left) if (!sessions.some(s => s.id === askerOf(key))) await $.store.delete(key)
}

// ---------- in the window where they are listed ----------
/** What the room shows. */
export async function needsNow($: EngineInterface): Promise<Needs> { return read($, list) }

/** Looks who waits for the person, but for this window, which says so itself. */
export async function lookNeeds($: EngineInterface, note?: string): Promise<void> {
  const now = await $.clock.now()
  if (!has(await recall($), 'needs')) {
    await update($, list, () => ({ ...NOBODY, now, isOff: true }))
    return
  }
  const { own, sessions, numbers } = await openNow($)
  const keys = new Set(await $.store.keys().catch(() => []))
  const asks: Needs['asks'] = []
  for (const session of sessions) {
    if (session.id === own || session.status !== 'waiting') continue
    const who = {
      number: numbers.get(session.id) ?? 0, name: nameOf(session), place: session.cwd,
    }
    const told = keys.has(asksOf(session.id))
      ? heededAsks(await $.store.get(asksOf(session.id)).catch(() => []), session.id) : null
    if (told !== null) asks.push(...told.map(one => ({ ...one, ...who })))
    // a window without this mod, or one that asks what no hook hears of: that it waits is all there is to tell
    else asks.push({
      ...who, id: `${session.id}/-`, kind: 'other', tool: '', helper: '', text: session.needs,
      options: [], since: session.since,
    })
  }
  asks.sort((a, b) => a.since - b.since)
  await update($, list, was => ({ asks, now, note: note ?? was.note, isOff: false }))
}

/** Hands an answer to the window that asked. It takes it from there itself, if it still wants one. */
export async function answerNeed($: EngineInterface, id: string, answer: Answer): Promise<void> {
  const ask = (await read($, list)).asks.find(one => one.id === id)
  if (ask === undefined || answerIn(answer, ask) === null) return
  await $.store.set(answerTo(id), answer)
  const said = answer.say === 'allow' ? 'Allowed' : answer.say === 'deny' ? 'Denied' : `“${answer.label}”`
  await lookNeeds($, `${said}: ${ask.number} ${ask.name}`)
}
/** Takes the person to the window itself. */
export async function goToNeed($: EngineInterface, id: string): Promise<void> {
  const { sessions } = await openNow($)
  const session = sessions.find(s => s.id === id.split('/')[0])
  if (session === undefined) return lookNeeds($, 'It has ended.')
  if (await goTo($, session)) return
  await lookNeeds($, session.isBackground
    ? `In a terminal, run: claude attach ${session.job}` : `It is open in ${session.cwd}`)
}

export function needs(on: On): void {
  // it is allowed, by whoever, and begins
  on('tool.run', ($, e, next) => {
    const id = e.tool_use_id ?? '', once = allowed.get(id)
    if (once?.hasBegun === true) return { deny: TWICE }
    if (once !== undefined) once.hasBegun = true
    over(id)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('classic.PermissionRequest', async ($, e, next) => {
    const given = await next(e)
    // a hook of the person's own has decided; a question is answered where it is called, below
    if (given.decision !== undefined || e.tool_name === 'AskUserQuestion' || !(await isAsked($))) return given
    const agent = e.agent_id ?? '', input = (e.tool_input ?? {}) as Record<string, unknown>
    const yes = { ...given, decision: { behavior: 'allow' as const } }
    const call = callFor(e.tool_name, agent, input)
    if (call !== null && allowed.has(call)) return yes
    const ask = await named($, permission(e.tool_name, input), agent)
    if (agent !== '') {
      const settle = call === null ? undefined : asked.get(call)
      if (settle === undefined) return given
      await keep($, { ask, call, settle: answer => {
        drop($, ask.id).catch(() => {})
        if (answer !== null) settle(answer)
      } })
      return given
    }
    const answer = await hold($, ask, call)
    if (answer?.say === 'allow') return yes
    if (answer?.say !== 'deny') return given
    return { ...given, decision: { behavior: 'deny' as const, message: SAID_NO } }
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    if (!(await isAsked($))) return next(e)
    const ask = await named($, question(e.questions), (e as { agentId?: string }).agentId)
    const elsewhere = new Promise<Answer | null>(settle => {
      keep($, { ask, call: null, settle }).catch(() => {})
    })
    const here = next(e)
    try {
      const first = await Promise.race([
        here.then(done => ({ done })), elsewhere.then(answer => ({ answer })),
      ])
      if ('done' in first) return first.done
      // that the session waits for nothing is no answer: the dialog says itself how it ended
      if (first.answer?.say !== 'choose') return await here
      here.catch(() => {}) // its dialog is taken away unanswered
      const answers = { [e.questions[0]?.question ?? '']: first.answer.label }
      return { result: { questions: e.questions, answers } } as Awaited<typeof here>
    } finally { await drop($, ask.id) }
  }).catch(($, e, next) => next(e))
}
