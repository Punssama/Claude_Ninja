// What the dojo on its own is told about, from the files Claude Code keeps. Everything here only reads,
// but for `end`, which stops the session of a ninja the person carried out of the door.
import { spawn } from 'node:child_process'
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { gather, numbered, PLATES, roll } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
import type { WarNews } from '../hooks/hall/deeds'
import { askerOf, heededAsks } from '../hooks/hall/asks'
import { heeded, sessionOf } from '../hooks/hall/posts'
import { stopping } from '../hooks/hall/stop'
import { sessionsIn } from '../hooks/hall/watch'
import type { Files } from '../hooks/hall/watch'

export const CONFIG = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
const FIRST = 2 * 1024 * 1024 // bytes of a transcript read on coming in

const files: Files = {
  list: async dir => { try { return readdirSync(dir) } catch { return [] } },
  stat: async path => { try { const { size, mtimeMs } = statSync(path); return { size, mtimeMs } } catch { return null } },
  read: async (path, offset, length) => {
    const bytes = Buffer.alloc(length), file = openSync(path, 'r')
    try { return bytes.toString('utf8', 0, readSync(file, bytes, 0, length, offset)) } finally { closeSync(file) }
  },
}

/** Whether a process of that number runs. Signal 0 asks without touching it, on every system. */
async function isRunning(pid: number): Promise<boolean> {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (error) { return (error as { code?: string }).code === 'EPERM' }
}

type Store = Record<string, unknown>
const stores = new Map<string, Store>()
/** What the mod has stored. A file that is just being written is taken as it was before. */
export function stored(): Store {
  const dir = join(CONFIG, 'plugins', 'store')
  let names: string[] = []
  try {
    names = readdirSync(dir).filter(name => /^flow_.*\.json$/.test(name))
  } catch { /* nothing yet */ }
  for (const name of names) {
    try {
      stores.set(name, JSON.parse(readFileSync(join(dir, name), 'utf8')) as Store)
    } catch { /* as it was */ }
  }
  // it may have been installed in more than one way, and each keeps a file of its own
  return Object.assign({}, ...names.map(name => stores.get(name) ?? {}).reverse()) as Store
}
/** The wars that windows tell of, by their sessions. */
function wars(): Map<string, WarNews> {
  const found = new Map<string, WarNews>()
  for (const [key, value] of Object.entries(stored())) {
    const session = sessionOf(key), war = session === null ? null : heeded(value)
    if (session !== null && war !== null) found.set(session, war)
  }
  return found
}

/** The helpers that wait for the person, by the sessions they work for. */
function asking(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>()
  for (const [key, value] of Object.entries(stored())) {
    const session = askerOf(key)
    if (session === null) continue
    found.set(session, new Set(heededAsks(value, session).flatMap(({ agent }) => agent ?? [])))
  }
  return found
}

const kept = roll()
/** Every open window, each with its news read up to now. */
export async function clans(now: number): Promise<Clan[]> {
  const sessions = await sessionsIn(files, CONFIG, isRunning)
  // the numbers that the windows go by; what is not written down yet comes out the same
  kept.known = numbered(stored()[PLATES], sessions, now).known
  return gather(kept, files, CONFIG, sessions, now, null, FIRST, wars(), asking())
}
/** Ends the session of this id, and says whether that was done. */
export async function end(id: string): Promise<boolean> {
  const session = (await sessionsIn(files, CONFIG, isRunning)).find(s => s.id === id)
  const argv = session === undefined ? null : stopping(session, process.platform === 'win32')
  if (argv === null) return false
  return new Promise(done => {
    const child = spawn(argv[0] as string, argv.slice(1), { stdio: 'ignore', timeout: 30_000 })
    child.on('error', () => done(false))
    child.on('exit', code => done(code === 0))
  })
}
