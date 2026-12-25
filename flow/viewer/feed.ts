// What the dojo is told about, from the files Claude Code keeps: which windows there are, what the watched
// one is doing, and who it sent out. Everything here only reads, and the .key files beside the sessions
// are never opened.
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { StringDecoder } from 'node:string_decoder'

import { busyWith, isTest } from '../hooks/doing'
import type { Guest } from '../hooks/hall/cast'
import { began, ended, news, turned } from '../hooks/hall/deeds'
import { latest } from '../hooks/hall/guests'

export const CONFIG = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')

const FIRST_MAIN = 2 * 1024 * 1024, FIRST_HELPER = 256 * 1024 // bytes of a transcript read on coming in
const MOST_AT_ONCE = 4 * 1024 * 1024
const SILENT = 15 * 60_000 // a helper that wrote nothing for so long is gone
const TAIL = 96 * 1024
const MOST_GUESTS = 6

export type Session = { id: string; cwd: string; folder: string; title: string; status: 'busy' | 'waiting' | 'idle'; since: number; asked: number; began: number; needs: string }

/** Whether a process of that number runs. Signal 0 asks without touching it, on every system. */
function isRunning(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (error) { return (error as { code?: string }).code === 'EPERM' }
}

export function sessions(): Session[] {
  const dir = join(CONFIG, 'sessions')
  let names: string[] = []
  try { names = readdirSync(dir) } catch { return [] }
  const out: Session[] = []
  for (const name of names) {
    if (!/^\d+\.json$/.test(name)) continue
    try {
      const d = JSON.parse(readFileSync(join(dir, name), 'utf8')) as Record<string, unknown>
      const { pid, sessionId, cwd, status, waitingFor } = d
      if (typeof sessionId !== 'string' || typeof cwd !== 'string' || !isRunning(Number(pid))) continue
      out.push({
        id: sessionId, cwd, folder: cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? '/', title: typeof d.name === 'string' ? d.name : '',
        status: status === 'busy' || status === 'waiting' ? status : 'idle', since: Number(d.statusUpdatedAt ?? 0),
        asked: Number(d.promptedAt ?? 0), began: Number(d.startedAt ?? 0), needs: typeof waitingFor === 'string' ? waitingFor : 'an answer',
      })
    } catch { /* being written, or gone */ }
  }
  return out.sort((a, b) => a.began - b.began)
}

const found = new Map<string, string>()
function transcript({ id, cwd }: Session): string {
  const known = found.get(id)
  if (known !== undefined) return known
  const projects = join(CONFIG, 'projects')
  let file = join(projects, cwd.replace(/[^a-zA-Z0-9]/g, '-'), `${id}.jsonl`)
  if (!existsSync(file)) { // a very long path is kept under a shortened name
    try { const at = readdirSync(projects).find(p => existsSync(join(projects, p, `${id}.jsonl`))); if (at === undefined) return file; file = join(projects, at, `${id}.jsonl`) } catch { return file }
  }
  found.set(id, file)
  return file
}

/** The whole lines a file has gained since the last look. */
class Tail {
  private at = -1
  private rest = ''
  private decoder = new StringDecoder('utf8')
  // written out: Node takes the types off this file as it stands, and can make nothing from them
  private readonly path: string
  private readonly first: number
  constructor(path: string, first: number) {
    this.path = path
    this.first = first
  }
  lines(): string[] {
    let size: number
    try { size = statSync(this.path).size } catch { return [] }
    let isCut = false
    if (this.at < 0) { this.at = Math.max(0, size - this.first); isCut = this.at > 0 }
    if (size < this.at) { this.at = 0; this.rest = '' } // written anew
    if (size === this.at) return []
    const bytes = Buffer.alloc(Math.min(size - this.at, MOST_AT_ONCE))
    const file = openSync(this.path, 'r')
    let got = 0
    try { got = readSync(file, bytes, 0, bytes.length, this.at) } finally { closeSync(file) }
    this.at += got
    const lines = (this.rest + this.decoder.write(bytes.subarray(0, got))).split('\n')
    this.rest = lines.pop() ?? ''
    return isCut ? lines.slice(1) : lines
  }
}

type Block = { type?: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; is_error?: boolean }
type Row = {
  type?: string; isSidechain?: boolean; isMeta?: boolean; timestamp?: string; message?: { content?: unknown; stop_reason?: string | null }
  toolUseId?: string; name?: string; input?: Record<string, unknown>
}

function parsed(line: string): Row | null {
  if (!line.includes('"message"') && !line.includes('"call-started"')) return null
  try { return JSON.parse(line) as Row } catch { return null }
}

/** A call that the hall has not heard of yet. It is in the transcript twice: as it starts, and in the answer. */
function start(id: string | undefined, agent: string | null, name: string | undefined, input: Record<string, unknown>): void {
  if (id === undefined || name === undefined || news.deeds.some(d => d.id === id)) return
  began(id, agent, name, busyWith(name, input.command), input, isTest(input.command))
}

/** One row of a transcript, told to the hall. `agent` is the helper whose file it is. */
function tell(row: Row, agent: string | null): void {
  if (row.type === 'call-started') { start(row.toolUseId, agent, row.name, row.input ?? {}); return }
  const content = row.message?.content
  const blocks = Array.isArray(content) ? (content as Block[]) : []
  if (row.type === 'assistant') {
    for (const { type, id, name, input = {} } of blocks) if (type === 'tool_use') start(id, agent, name, input)
  } else if (row.type === 'user') {
    const results = blocks.filter(b => b.type === 'tool_result')
    for (const { tool_use_id, is_error } of results) if (tool_use_id !== undefined) ended(tool_use_id, is_error !== true)
    // something new was asked: a new turn begins
    if (agent === null && results.length === 0 && row.isMeta !== true && row.isSidechain !== true) turned('working', Date.parse(row.timestamp ?? '') || Date.now())
  }
}

/** The one window that is watched: what its transcript says goes into the hall's news. */
export class Watch {
  private tail: Tail | null = null
  private readonly helpers = new Map<string, Tail>()
  private readonly over = new Set<string>()
  private lastAt = 0
  private isFirst = true
  readonly id: string
  constructor(id: string) {
    this.id = id
    Object.assign(news, { deeds: [], claude: 'idle', startedAt: 0, endedAt: 0, used: 0, needs: null, isRolling: false })
    news.helpers.clear()
  }

  read(session: Session): void {
    this.tail ??= new Tail(transcript(session), FIRST_MAIN)
    // before the rows are told: a turn that begins ends all that was still going on, so it must not come
    // after the call that is running now (in a long turn the prompt itself is no longer among the rows)
    if (session.status !== 'idle' && news.claude !== 'working') turned('working', session.since || Date.now())
    for (const line of this.tail.lines()) {
      const row = parsed(line)
      if (row === null || row.isSidechain === true) continue
      tell(row, null)
      this.lastAt = Date.parse(row.timestamp ?? '') || this.lastAt
    }
    if (session.status === 'idle' && news.claude === 'working' && (this.isFirst || session.since >= news.startedAt)) turned('done', (this.isFirst && this.lastAt) || Date.now())
    news.needs = session.status === 'waiting' ? session.needs : null
    this.isFirst = false
    this.readHelpers(transcript(session).replace(/\.jsonl$/, ''))
  }

  private readHelpers(dir: string): void {
    let names: string[] = []
    try { names = readdirSync(join(dir, 'subagents')) } catch { return }
    for (const name of names) {
      const id = /^agent-(.+)\.meta\.json$/.exec(name)?.[1]
      if (id === undefined || this.over.has(id)) continue
      try {
        const meta = JSON.parse(readFileSync(join(dir, 'subagents', name), 'utf8')) as { finished?: boolean; description?: string; agentType?: string }
        const file = join(dir, 'subagents', `agent-${id}.jsonl`)
        const isOver = meta.finished === true || Date.now() - statSync(file).mtimeMs > SILENT
        if (isOver && !news.helpers.has(id)) { this.over.add(id); continue }
        let tail = this.helpers.get(id)
        if (tail === undefined) this.helpers.set(id, (tail = new Tail(file, FIRST_HELPER)))
        let isDone = isOver
        for (const line of tail.lines()) {
          const row = parsed(line)
          if (row === null) continue
          tell(row, id)
          if (row.type === 'assistant') isDone = isOver || row.message?.stop_reason === 'end_turn'
        }
        if (isDone) {
          news.helpers.delete(id)
          for (const deed of news.deeds) if (deed.agent === id && deed.state === 'on') deed.state = 'good'
          if (isOver) { this.over.add(id); this.helpers.delete(id) }
        } else news.helpers.set(id, meta.description ?? meta.agentType ?? 'helper')
      } catch { /* just made, or just gone */ }
    }
  }
}

/** The other windows, who come to train too. */
export function guestsOf(list: readonly Session[], watched: string | null): Guest[] {
  return list.filter(s => s.id !== watched).slice(0, MOST_GUESTS).map(session => {
    const { id, folder, title, status, since } = session
    const guest: Guest = { id, folder, title, status, since, busy: null, what: '' }
    if (status !== 'busy') return guest
    try {
      const path = transcript(session), { size } = statSync(path)
      const bytes = Buffer.alloc(Math.min(size, TAIL)), file = openSync(path, 'r')
      try { readSync(file, bytes, 0, bytes.length, size - bytes.length) } finally { closeSync(file) }
      Object.assign(guest, latest(bytes.toString('utf8')) ?? {})
    } catch { /* keeps no transcript yet */ }
    return guest
  })
}
