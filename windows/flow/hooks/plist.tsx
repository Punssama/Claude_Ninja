// `/plist`: every Claude Code session that runs on this machine, in whatever folder, to be opened or
// stopped from here.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Timer } from 'claude-code'

import type { Listing } from '../types'
import { listed } from './hall/guests'
import { stopping } from './hall/stop'
import { memories, opening } from './procs'
import { attachingOn } from './windows'

export const PLIST = {
  name: 'plist', immediate: true,
  description: 'Every Claude Code session running on this machine: open one, or stop it',
} as const
const PANE = 'plist'
const PAGE = {
  id: PANE, title: 'Claude sessions', placement: 'full', focus: true, closeOnEscape: true, rows: 14,
} as const
const EVERY_MS = 2000
const PATIENCE_MS = 8000 // for a session that was stopped to be gone
const ENDING_MS = 15_000 // the command that stops it may wait for it to tidy up

const LISTING = { plugin: 'flow', key: 'listing' } as const
const listing = atom(LISTING, { procs: [], now: 0, note: '' } as Listing)
let timer: Timer | undefined
let isReading = false
const stopped = new Map<string, number>() // the sessions being stopped, and since when

async function refresh($: EngineInterface, note?: string): Promise<void> {
  if (isReading) {
    // the look that is under way draws the list anew, but knows nothing of these words
    if (note !== undefined) await update($, listing, was => ({ ...was, note }))
    return
  }
  isReading = true
  try {
    const { own, sessions, numbers, asked, tasks } = await listed($)
    const now = await $.clock.now()
    const ps = sessions.length === 0 || tasks !== null ? '' : await $.process
      .run(['ps', '-o', 'pid=,rss=', '-p', sessions.map(s => s.pid).join(',')])
      .then(done => done.stdout, () => '')
    const memory = tasks ?? memories(ps)
    const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
    for (const [id, at] of stopped) {
      if (now - at > PATIENCE_MS || !sessions.some(s => s.id === id)) stopped.delete(id)
    }
    const procs = sessions.map(s => ({
      id: s.id, number: numbers.get(s.id) ?? 0, name: s.title || s.folder,
      place: home !== '' && s.cwd.startsWith(home) ? `~${s.cwd.slice(home.length)}` : s.cwd,
      isBackground: s.isBackground, isOwn: s.id === own, isStopping: stopped.has(s.id),
      status: s.status, since: s.since, needs: s.status === 'waiting' ? s.needs : '',
      memory: memory.get(s.pid) ?? 0, asked: asked.get(s.id) ?? '',
    })).sort((a, b) => a.number - b.number)
    await update($, listing, was => ({ procs, now, note: note ?? was.note }))
  } finally {
    isReading = false
  }
}

function leave(): void {
  timer?.cancel()
  timer = undefined
}

/** Takes the person to a session: its window to the front, or a new one for a background session. */
async function open($: EngineInterface, id: string): Promise<void> {
  const { own, sessions, tasks } = await listed($)
  const session = sessions.find(s => s.id === id && s.id !== own)
  if (session === undefined) return refresh($, 'It has ended.')
  const argv = session.isBackground && tasks !== null
    ? attachingOn(session.job, session.cwd) : opening(session)
  const isDone = argv !== null && await $.process.run(argv, { timeoutMs: 10_000 })
    .then(done => done.exitCode === 0, () => false)
  if (isDone) {
    leave()
    await $.ui.close({ id: PANE })
    return
  }
  await refresh($, session.isBackground
    ? `No terminal could be opened. In one, run: claude attach ${session.job}`
    : `It is open in a terminal of its own, in ${session.cwd}`)
}

async function stop($: EngineInterface, id: string): Promise<void> {
  const { own, sessions, tasks } = await listed($)
  const session = sessions.find(s => s.id === id && s.id !== own)
  if (session === undefined) return refresh($, 'It has ended.')
  const argv = stopping(session, tasks !== null), name = session.title || session.folder
  stopped.set(id, await $.clock.now())
  await refresh($, `Stopping ${name}…`)
  const isDone = argv !== null && await $.process.run(argv, { timeoutMs: ENDING_MS })
    .then(done => done.exitCode === 0, () => false)
  if (!isDone) stopped.delete(id)
  await refresh($, isDone ? `Stopped ${name}. Its talk is kept: claude --resume`
    : `Could not stop ${name}.`)
}

export function plist(on: On): void {
  on('command.run', { command: 'plist' }, async $ => {
    stopped.clear()
    await refresh($, '')
    const { isPlaced } = await $.ui.open(PAGE)
    if (!isPlaced) {
      const { procs } = await read($, listing)
      const text = procs.map(p => `${p.number}  ${p.name} · ${p.place} · ${p.status}`).join('\n')
      return { text: text || 'Nothing runs.', isTextDisplayOnly: true }
    }
    leave()
    timer = $.clock.every(EVERY_MS, () => { refresh($).catch(() => {}) })
    return {}
  })
  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e)
    leave()
    return closed
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>The list of sessions is drawn in the terminal.</Text>
    }
    const { Client } = $.ui.resolve(e)
    const { bodyColumns: columns, scroll: { bodyRows: rows } } = e.props
    return (
      <Client key="list" autoFocus module="./list.tsx"
        props={{ ...(await read($, listing)), columns, rows }} width={columns} height={rows} />
    )
  })

  on('ui.message', { element: 'list' }, async ($, e, next) => {
    const data = e.data as { kind: 'open' | 'stop'; id: string } | { kind: 'refresh' | 'own' }
    if (data.kind === 'open') await open($, data.id)
    else if (data.kind === 'stop') await stop($, data.id)
    else await refresh($, data.kind === 'own' ? 'That is the window you are in: /exit closes it.' : '')
    return next(e)
  })
}
