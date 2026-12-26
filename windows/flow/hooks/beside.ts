// The dojo beside the chat, in Windows Terminal. Claude Code erases a whole row of the screen whenever
// anything in it changes, and a sixel in that row goes with it: beside a chat that moves, the hall would
// flicker. So it gets a pane of the terminal's own there, in the same window, with the `dojo` command in it.
// That pane goes when it is told to, when another takes its place, and when this Claude Code ends.
import type { EngineInterface } from 'claude-code'

import { isInTerminal } from './easel'
import { openNow } from './hall/guests'

const SHARE = '0.45' // of the window
const keyOf = (pid: number): string => `beside/${pid}`

/** The words for Windows Terminal: a pane at the right with the dojo in it, and back to the chat. */
export const splitting = (viewer: string, pid: number, stamp: number): string[] => [
  'wt.exe', '-w', '0', 'split-pane', '--vertical', '--size', SHARE,
  '--title', 'Dojo', '--suppressApplicationTitle',
  'node', '--no-warnings', viewer, '--beside', String(pid), String(stamp),
  ';', 'move-focus', 'left',
]

/** Opens the dojo beside the chat, and says whether that could be done; elsewhere it is docked as ever. */
export async function standBeside($: EngineInterface): Promise<boolean> {
  if ((await $.env.get('OS')) !== 'Windows_NT') return false
  const { own, sessions } = await openNow($)
  const pid = sessions.find(s => s.id === own)?.pid
  if (pid === undefined || !(await isInTerminal($, pid))) return false
  const home = (await $.env.get('USERPROFILE')) ?? ''
  const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`
  const viewer = `${config}/skills/flow/viewer/dojo.mjs`.replaceAll('\\', '/')
  if (!(await $.fs.exists(viewer).catch(() => false))) return false
  for (const key of await $.store.keys()) {
    const other = /^beside\/(\d+)$/.exec(key)?.[1]
    if (other !== undefined && !sessions.some(s => s.pid === Number(other))) await $.store.delete(key)
  }
  // one that is open already sees that the number is no longer its own, and makes way
  const stamp = await $.clock.now()
  await $.store.set(keyOf(pid), stamp)
  const isDone = await $.process.run(splitting(viewer, pid, stamp), { timeoutMs: 10_000 })
    .then(done => done.exitCode === 0, () => false)
  if (!isDone) await $.store.delete(keyOf(pid))
  return isDone
}

/** Puts that pane away, if there is one. */
export async function leaveBeside($: EngineInterface): Promise<void> {
  if ((await $.env.get('OS')) !== 'Windows_NT') return
  const { own, sessions } = await openNow($)
  const pid = sessions.find(s => s.id === own)?.pid
  if (pid !== undefined) await $.store.delete(keyOf(pid))
}
