// The other windows of the same person, for their ninjas train in the hall too. Their sessions keep a small
// file with what they are at, and a transcript; both are only read, and only while somebody looks.
import type { EngineInterface } from 'claude-code'

import { gather, number, numbered, PLATES, roll } from './clans'
import type { Clan, Roll } from './clans'
import { news } from './deeds'
import type { WarNews } from './deeds'
import { asksOf, heededAsks } from './asks'
import { heeded, postOf } from './posts'
import { askedIn } from '../procs'
import { reportIn } from '../war/aid'
import { TASKS, tasksIn } from '../windows'
import { sessionsIn, transcriptOf } from './watch'
import type { Files, Session } from './watch'

const FIRST = 192 * 1024 // bytes at the end of a transcript read on coming in; some bookkeeping rows are large
/** Shared, so that the numbers on the plates are the numbers `/tell` goes by. */
export const kept: Roll = roll()

/** A declaration, for `$` is only followed into those. */
function filesOf($: EngineInterface): Files {
  return {
    list: dir => $.fs.list(dir).then(all => all.map(entry => entry.name), () => []),
    stat: path => $.fs.stat(path).then(({ size, mtimeMs }) => ({ size, mtimeMs }), () => null),
    read: (path, offset, length) => $.fs.read(path, { offset, length }),
  }
}

const TASKS_MS = 3000 // Windows is not asked for its processes more often than this
let lately = { at: 0, tasks: new Map<number, number>() }
async function tasksNow($: EngineInterface): Promise<ReadonlyMap<number, number>> {
  const now = await $.clock.now()
  if (now - lately.at >= TASKS_MS) {
    const out = await $.process.run([...TASKS], { timeoutMs: 5000 })
      .then(done => done.stdout, () => '')
    lately = { at: now, tasks: tasksIn(out) }
  }
  return lately.tasks
}

/** `tasks`: on Windows, the processes that run and their memory in KB; null on other systems. */
async function around($: EngineInterface): Promise<{
  files: Files; config: string; own: string; sessions: Session[]
  tasks: ReadonlyMap<number, number> | null
}> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`
  const { CLAUDE_CODE_SESSION_ID: own = '' } = await $.process.hookEnv()
  const tasks = (await $.env.get('OS')) === 'Windows_NT' ? await tasksNow($) : null
  const hasProc = tasks === null && await $.fs.exists('/proc/self').catch(() => false)
  const files = filesOf($)
  // where there is nobody to ask, a file is taken at its word
  const sessions = await sessionsIn(files, config, async pid =>
    tasks !== null && tasks.size > 0 ? tasks.has(pid) : !hasProc || $.fs.exists(`/proc/${pid}`))
  return { files, config, own, sessions, tasks }
}

/** Gives everybody the number that all windows know them by. */
async function plated($: EngineInterface, sessions: readonly Session[]): Promise<void> {
  try {
    const { plates, known, isNews } = numbered(await $.store.get(PLATES), sessions, await $.clock.now())
    kept.known.clear()
    for (const [id, n] of known) kept.known.set(id, n)
    if (isNews) await $.store.set(PLATES, plates)
  } catch { number(kept.known, sessions) /* the store cannot be read now */ }
}

/** The open windows and their numbers, without reading what they are at. */
export async function openNow($: EngineInterface): Promise<{
  own: string; sessions: Session[]; numbers: ReadonlyMap<string, number>; isWindows: boolean
}> {
  const { own, sessions, tasks } = await around($)
  await plated($, sessions)
  return { own, sessions, numbers: kept.known, isWindows: tasks !== null }
}

const ASKED_IN = 96 * 1024 // bytes at the end of a transcript, to find what was last asked
const heard = new Map<string, { at: number; asked: string }>()

/** Every session and what it was last asked, for `/plist`. */
export async function listed($: EngineInterface): Promise<{
  own: string; sessions: Session[]; numbers: ReadonlyMap<string, number>
  asked: ReadonlyMap<string, string>; tasks: ReadonlyMap<number, number> | null
}> {
  const { files, config, own, sessions, tasks } = await around($)
  await plated($, sessions)
  const asked = new Map<string, string>()
  for (const session of sessions) {
    const { file } = await transcriptOf(files, config, session)
    const found = await files.stat(file)
    if (found === null) continue
    let last = heard.get(session.id)
    if (last?.at !== found.mtimeMs) {
      const from = Math.max(0, found.size - ASKED_IN)
      const text = await files.read(file, from, found.size - from).catch(() => '')
      // a long turn pushes the prompt out of what is read: what was known before still holds
      last = { at: found.mtimeMs, asked: askedIn(text.split('\n')) || (last?.asked ?? '') }
      heard.set(session.id, last)
    }
    asked.set(session.id, last.asked)
  }
  return { own, sessions, numbers: kept.known, asked, tasks }
}

/** How the background session of this job stands, and what it said last if that ended its work. */
export async function reportOf($: EngineInterface, job: string): Promise<{ isRunning: boolean; isIdle: boolean; text: string }> {
  const { files, config, sessions } = await around($)
  const session = sessions.find(s => s.isBackground && s.job === job)
  if (session === undefined) return { isRunning: false, isIdle: false, text: '' }
  if (session.status !== 'idle') return { isRunning: true, isIdle: false, text: '' }
  const { file } = await transcriptOf(files, config, session)
  const size = (await files.stat(file))?.size ?? 0, from = Math.max(0, size - FIRST)
  const text = size === 0 ? '' : reportIn((await files.read(file, from, size - from)).split('\n'))
  return { isRunning: true, isIdle: true, text }
}

let wars: ReadonlyMap<string, WarNews> = new Map()
/** The wars of the open windows, as they tell of them. */
async function warsNow($: EngineInterface, sessions: readonly Session[]):
Promise<ReadonlyMap<string, WarNews>> {
  try {
    const posts = new Set(await $.store.keys()), found = new Map<string, WarNews>()
    for (const { id } of sessions) {
      const war = posts.has(postOf(id)) ? heeded(await $.store.get(postOf(id))) : null
      if (war !== null) found.set(id, war)
    }
    wars = found
  } catch { /* the store is being written: what was known holds until the next look */ }
  return wars
}

let asking: ReadonlyMap<string, ReadonlySet<string>> = new Map()
/** The helpers that wait for the person, as their windows tell of what they ask. */
async function askingBy($: EngineInterface, sessions: readonly Session[]):
Promise<ReadonlyMap<string, ReadonlySet<string>>> {
  try {
    const posts = new Set(await $.store.keys()), found = new Map<string, ReadonlySet<string>>()
    for (const { id } of sessions) {
      if (!posts.has(asksOf(id))) continue
      const asks = heededAsks(await $.store.get(asksOf(id)), id)
      found.set(id, new Set(asks.flatMap(({ agent }) => agent ?? [])))
    }
    asking = found
  } catch { /* the store is being written: what was known holds until the next look */ }
  return asking
}

/** Everybody in the hall, this window among them. */
export async function clansNow($: EngineInterface): Promise<Clan[]> {
  const { files, config, own, sessions } = await around($)
  await plated($, sessions)
  const others = await warsNow($, sessions)
  const clans = await gather(kept, files, config, sessions, await $.clock.now(), { id: own, news },
    FIRST, others, await askingBy($, sessions))
  // its own goes by one name all along, so that it does not leave and come again once it is told which it is
  return clans.map(clan => (clan.isOwn ? { ...clan, id: 'own' } : clan))
}
