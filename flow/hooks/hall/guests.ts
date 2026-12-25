// The other windows of the same person, for their ninjas train in the hall too. Their sessions keep a small
// file with what they are at, and a transcript; both are only read, and only while somebody looks.
import type { EngineInterface } from 'claude-code'

import { gather, number, roll } from './clans'
import type { Clan, Roll } from './clans'
import { news } from './deeds'
import { sessionsIn } from './watch'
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

async function around($: EngineInterface): Promise<{ files: Files; config: string; own: string; sessions: Session[] }> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`
  const { CLAUDE_CODE_SESSION_ID: own = '' } = await $.process.hookEnv()
  const hasProc = await $.fs.exists('/proc/self').catch(() => false)
  const files = filesOf($)
  // where there is no /proc to ask, a file is taken at its word
  const sessions = await sessionsIn(files, config, async pid => !hasProc || $.fs.exists(`/proc/${pid}`))
  return { files, config, own, sessions }
}

/** The open windows and their numbers, without reading what they are at. */
export async function openNow($: EngineInterface): Promise<{ own: string; sessions: Session[]; numbers: ReadonlyMap<string, number> }> {
  const { own, sessions } = await around($)
  number(kept.known, sessions)
  return { own, sessions, numbers: kept.known }
}

/** Everybody in the hall, this window among them. */
export async function clansNow($: EngineInterface): Promise<Clan[]> {
  const { files, config, own, sessions } = await around($)
  const clans = await gather(kept, files, config, sessions, await $.clock.now(), { id: own, news }, FIRST)
  // its own goes by one name all along, so that it does not leave and come again once it is told which it is
  return clans.map(clan => (clan.isOwn ? { ...clan, id: 'own' } : clan))
}
