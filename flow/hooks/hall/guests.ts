// Claude at work in other windows of the same person, for they come to train too. Their sessions keep a
// small file with what they are at, and a transcript; both are only read, and only while somebody watches.
import type { EngineInterface } from 'claude-code'

import type { Busy } from '../../types'
import { busyWith } from '../doing'
import type { Guest } from './cast'
import { about, called } from './deeds'

const MOST = 6
const TAIL = 96 * 1024 // bytes at the end of a transcript that are looked at; some bookkeeping rows are large

type Session = { pid?: number; sessionId?: string; cwd?: string; name?: string; status?: string; statusUpdatedAt?: number }
type Row = { type?: string; isSidechain?: boolean; message?: { content?: unknown }; name?: string; input?: Record<string, unknown> }
type Block = { type?: string; name?: string; input?: Record<string, unknown> }

const doing = (name: string, input: Record<string, unknown>) => ({ busy: busyWith(name, input.command), what: `${called(name)} ${about(name, input)}`.trim() })

/** What a transcript ends with: the tool in use, or thinking. */
export function latest(tail: string): { busy: Busy; what: string } | null {
  const lines = tail.split('\n')
  for (let i = lines.length - 1; i > 0; i--) { // the first is cut off
    const line = lines[i] as string
    if (!line.includes('"message"') && !line.includes('"call-started"')) continue
    try {
      const { type, isSidechain, message, name, input: given = {} } = JSON.parse(line) as Row
      // written as a call starts, ahead of the row that holds the call itself
      if (type === 'call-started' && name !== undefined) return doing(name, given)
      if (isSidechain === true || (type !== 'assistant' && type !== 'user')) continue
      const blocks = Array.isArray(message?.content) ? (message.content as Block[]) : []
      const call = type === 'assistant' ? blocks.findLast(b => b.type === 'tool_use') : undefined
      if (call?.name === undefined) return { busy: 'think', what: '' }
      return doing(call.name, call.input ?? {})
    } catch { /* a line that is still being written */ }
  }
  return null
}

export async function visitors($: EngineInterface): Promise<Guest[]> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`
  const { CLAUDE_CODE_SESSION_ID: own } = await $.process.hookEnv()
  const hasProc = await $.fs.exists('/proc/self').catch(() => false)
  const found: Guest[] = []
  for (const { name, kind } of await $.fs.list(`${config}/sessions`)) {
    if (kind !== 'file' || !/^\d+\.json$/.test(name) || found.length >= MOST) continue
    try {
      const { pid, sessionId, cwd, name: title = '', status, statusUpdatedAt = 0 } = JSON.parse(await $.fs.read(`${config}/sessions/${name}`)) as Session
      if (sessionId === undefined || cwd === undefined || sessionId === own) continue
      if (hasProc && !(await $.fs.exists(`/proc/${pid}`))) continue // it ended without a word
      const guest: Guest = { id: sessionId, folder: cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? '/', title, status: status === 'busy' || status === 'waiting' ? status : 'idle', since: statusUpdatedAt, busy: null, what: '' }
      if (status === 'busy') {
        const file = `${config}/projects/${cwd.replace(/[^a-zA-Z0-9]/g, '-')}/${sessionId}.jsonl`
        const { size } = await $.fs.stat(file)
        Object.assign(guest, latest(await $.fs.read(file, { offset: Math.max(0, size - TAIL), length: TAIL })) ?? {})
      }
      found.push(guest)
    } catch { /* it has just gone, or keeps no transcript */ }
  }
  return found
}
