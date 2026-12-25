// What the dojo on its own is told about, from the files Claude Code keeps. Everything here only reads.
import { closeSync, openSync, readdirSync, readSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { gather, roll } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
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

const kept = roll()
/** Every open window, each with its news read up to now. */
export async function clans(now: number): Promise<Clan[]> {
  return gather(kept, files, CONFIG, await sessionsIn(files, CONFIG, isRunning), now, null, FIRST)
}
