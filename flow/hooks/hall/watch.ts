// Another window of Claude Code, followed through the files it keeps: which windows there are, what one is
// doing, and who it sent out. Everything here only reads, and the .key files beside the sessions are never
// opened. How a file is read is handed in, for the mod and the dojo on its own do not read the same way.
import { busyWith, isTest } from '../doing'
import { began, ended, turned } from './deeds'
import type { News } from './deeds'

export type Files = {
  /** The names in a folder; none where there is no such folder. */
  list: (dir: string) => Promise<readonly string[]>
  stat: (path: string) => Promise<{ size: number; mtimeMs: number } | null>
  read: (path: string, offset: number, length: number) => Promise<string>
}
export type Session = { pid: number; id: string; cwd: string; folder: string; title: string; status: 'busy' | 'waiting' | 'idle'; since: number; began: number; needs: string
  /** Runs without a window, under Claude Code's own service, which knows it as `job`. */
  isBackground: boolean; job: string
  /** When its process began, to tell it from another that was given the same number. */
  procStart: string }

const SILENT = 15 * 60_000 // a helper that wrote nothing for so long is gone
const MOST_AT_ONCE = 2 * 1024 * 1024
const FIRST_HELPER = 128 * 1024
/** The helpers that are only sent out in a war, by the names of their kinds. */
const SENT: ReadonlyMap<string, 'soldier' | 'metsuke'> = new Map([
  ['flow:soldier', 'soldier'], ['flow:metsuke', 'metsuke'],
])
// a war is over when nobody was at it for so long: a general at rest is woken once a soldier is back
const QUIET = 3000

/** The windows that have a file of their own, the oldest first. `isRunning` leaves out who ended without a word. */
export async function sessionsIn(files: Files, config: string, isRunning: (pid: number) => Promise<boolean>): Promise<Session[]> {
  const out: Session[] = []
  for (const name of await files.list(`${config}/sessions`)) {
    if (!/^\d+\.json$/.test(name)) continue
    try {
      const path = `${config}/sessions/${name}`
      const size = (await files.stat(path))?.size ?? 0
      const d = JSON.parse(await files.read(path, 0, Math.min(size, 65536))) as Record<string, unknown>
      const { pid, sessionId, cwd, status, waitingFor } = d
      if (typeof sessionId !== 'string' || typeof cwd !== 'string' || !(await isRunning(Number(pid)))) continue
      const folder = cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? '/'
      out.push({
        pid: Number(pid), id: sessionId, cwd, folder,
        title: typeof d.name === 'string' && d.nameSource !== 'derived' ? d.name : '', // a name made from the folder says no more than the folder
        status: status === 'busy' || status === 'waiting' ? status : 'idle', since: Number(d.statusUpdatedAt ?? 0),
        began: Number(d.startedAt ?? 0), needs: typeof waitingFor === 'string' ? waitingFor : 'an answer',
        isBackground: d.kind === 'bg', job: typeof d.jobId === 'string' ? d.jobId : '', procStart: typeof d.procStart === 'string' ? d.procStart : '',
      })
    } catch { /* being written, or gone */ }
  }
  return out.sort((a, b) => a.began - b.began)
}

/** Where the transcript of a session is, or will be. */
export async function transcriptOf(files: Files, config: string, { id, cwd }: Session):
Promise<{ file: string; isThere: boolean }> {
  const projects = `${config}/projects`
  const file = `${projects}/${cwd.replace(/[^a-zA-Z0-9]/g, '-')}/${id}.jsonl`
  if ((await files.stat(file)) !== null) return { file, isThere: true }
  // a very long path is kept under a shortened name
  for (const folder of await files.list(projects)) {
    const other = `${projects}/${folder}/${id}.jsonl`
    if ((await files.stat(other)) !== null) return { file: other, isThere: true }
  }
  return { file, isThere: false }
}

/** The whole lines a file has gained since the last look. */
class Tail {
  private at = -1
  private rest = ''
  // written out: Node takes the types off this file as it stands, and can make nothing from them
  private readonly files: Files
  private readonly path: string
  private readonly first: number
  constructor(files: Files, path: string, first: number) {
    this.files = files
    this.path = path
    this.first = first
  }
  async lines(): Promise<string[]> {
    const size = (await this.files.stat(this.path))?.size
    if (size === undefined) return []
    let isCut = false
    if (this.at < 0) { this.at = Math.max(0, size - this.first); isCut = this.at > 0 }
    if (size < this.at) { this.at = 0; this.rest = '' } // written anew
    if (size === this.at) return []
    const length = Math.min(size - this.at, MOST_AT_ONCE)
    const got = await this.files.read(this.path, this.at, length)
    this.at += length
    const lines = (this.rest + got).split('\n')
    this.rest = lines.pop() ?? ''
    return isCut ? lines.slice(1) : lines
  }
}

type Block = { type?: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; is_error?: boolean }
type Row = {
  type?: string; isSidechain?: boolean; isMeta?: boolean; timestamp?: string; message?: { content?: unknown; stop_reason?: string | null }
  origin?: { kind?: string }; toolUseId?: string; name?: string; input?: Record<string, unknown>
}

function parsed(line: string): Row | null {
  if (!line.includes('"message"') && !line.includes('"call-started"')) return null
  try { return JSON.parse(line) as Row } catch { return null }
}

/** One window that is followed: what its transcript says goes into the news it was given. */
export class Watch {
  private tail: Tail | null = null
  private path = ''
  private readonly helpers = new Map<string, Tail>()
  private readonly over = new Set<string>()
  /** Helpers whose turn has ended, though their files do not say yet that they are done for good. */
  private readonly rested = new Set<string>()
  private lastAt = 0
  private isFirst = true
  /** Who was seen out for the war that is on. */
  private parts = new Map<string, 'soldier' | 'metsuke'>()
  /** Whether the person asked for something since the last look. */
  private isAskedAnew = false
  private readonly files: Files
  private readonly config: string
  private readonly first: number
  readonly news: News
  constructor(files: Files, config: string, news: News, first: number) {
    this.files = files
    this.config = config
    this.news = news
    this.first = first
  }

  private async transcript(session: Session): Promise<string> {
    if (this.path !== '') return this.path
    const { file, isThere } = await transcriptOf(this.files, this.config, session)
    if (isThere) this.path = file
    return file
  }

  /** A call that the hall has not heard of yet. It is in the transcript twice: as it starts, and in the answer. */
  private start(id: string | undefined, agent: string | null, name: string | undefined, input: Record<string, unknown>): void {
    if (id === undefined || name === undefined || this.news.deeds.some(d => d.id === id)) return
    began(id, agent, name, busyWith(name, input.command), input, isTest(input.command), this.news)
  }
  /** One row of a transcript. `agent` is the helper whose file it is. */
  private tell(row: Row, agent: string | null): void {
    if (row.type === 'call-started') { this.start(row.toolUseId, agent, row.name, row.input ?? {}); return }
    const content = row.message?.content
    const blocks = Array.isArray(content) ? (content as Block[]) : []
    if (row.type === 'assistant') {
      for (const { type, id, name, input = {} } of blocks) if (type === 'tool_use') this.start(id, agent, name, input)
    } else if (row.type === 'user') {
      const results = blocks.filter(b => b.type === 'tool_result')
      for (const { tool_use_id, is_error } of results) if (tool_use_id !== undefined) ended(tool_use_id, is_error !== true, this.news)
      if (agent === null && row.origin?.kind === 'human') this.isAskedAnew = true
      // something new was asked: a new turn begins
      if (agent === null && results.length === 0 && row.isMeta !== true && row.isSidechain !== true) turned('working', Date.parse(row.timestamp ?? '') || Date.now(), this.news)
    }
  }

  async read(session: Session, now: number): Promise<void> {
    const file = await this.transcript(session)
    this.tail ??= new Tail(this.files, file, this.first)
    const { news } = this
    // before the rows are told: a turn that begins ends all that was still going on, so it must not come
    // after the call that is running now (in a long turn the prompt itself is no longer among the rows)
    if (session.status !== 'idle' && news.claude !== 'working') turned('working', session.since || now, news)
    for (const line of await this.tail.lines()) {
      const row = parsed(line)
      if (row === null || row.isSidechain === true) continue
      this.tell(row, null)
      this.lastAt = Date.parse(row.timestamp ?? '') || this.lastAt
    }
    if (session.status === 'idle' && news.claude === 'working' && (this.isFirst || session.since >= news.startedAt)) turned('done', (this.isFirst && this.lastAt) || now, news)
    news.needs = session.status === 'waiting' ? session.needs : null
    this.isFirst = false
    await this.readHelpers(file.replace(/\.jsonl$/, ''), now)
    this.endWar(session, now)
  }

  /**
   * Another window's war is only known by whom it sent out. It is over once that window rests, for
   * it is not at rest while an agent runs; and once the person has asked for something else, which
   * may be all that is left to see for who did not look for a while. A war that goes on all the same
   * is seen again with the next soldier.
   */
  private endWar({ status, since }: Session, now: number): void {
    const { news, parts, isAskedAnew } = this
    this.isAskedAnew = false
    if (news.war === null) return
    const isOut = [...parts.keys()].some(id => news.helpers.has(id))
    const isResting = status === 'idle' && now - since >= QUIET
    if (!isResting && (!isAskedAnew || isOut)) return
    // one that was stopped leaves no word of its end, and would pass for a soldier of the next war
    for (const id of parts.keys()) {
      news.helpers.delete(id)
      this.rested.add(id)
      for (const deed of news.deeds) if (deed.agent === id && deed.state === 'on') deed.state = 'good'
    }
    news.war = null
    this.parts = new Map()
  }

  private async readHelpers(dir: string, now: number): Promise<void> {
    for (const name of await this.files.list(`${dir}/subagents`)) {
      const id = /^agent-(.+)\.meta\.json$/.exec(name)?.[1]
      if (id === undefined || this.over.has(id)) continue
      try {
        const file = `${dir}/subagents/agent-${id}.jsonl`
        const wrote = await this.files.stat(file)
        const isSilent = wrote !== null && now - wrote.mtimeMs > SILENT
        if (isSilent && !this.news.helpers.has(id)) { this.over.add(id); continue }
        const path = `${dir}/subagents/${name}`, size = (await this.files.stat(path))?.size ?? 0
        const meta = JSON.parse(await this.files.read(path, 0, Math.min(size, 65536))) as { finished?: boolean; description?: string; agentType?: string }
        const isOver = meta.finished === true || isSilent
        if (isOver && !this.news.helpers.has(id)) { this.over.add(id); continue }
        let tail = this.helpers.get(id)
        if (tail === undefined) this.helpers.set(id, (tail = new Tail(this.files, file, FIRST_HELPER)))
        let isDone = isOver || this.rested.has(id)
        for (const line of await tail.lines()) {
          const row = parsed(line)
          if (row === null) continue
          this.tell(row, id)
          if (row.type === 'assistant') isDone = isOver || row.message?.stop_reason === 'end_turn'
          else if (row.type === 'user') isDone = isOver // it was asked for more
        }
        if (isDone) this.rested.add(id); else this.rested.delete(id)
        if (isDone) {
          this.news.helpers.delete(id)
          for (const deed of this.news.deeds) if (deed.agent === id && deed.state === 'on') deed.state = 'good'
          if (isOver) { this.over.add(id); this.helpers.delete(id); this.rested.delete(id) }
        } else {
          this.news.helpers.set(id, meta.description ?? meta.agentType ?? 'helper')
          const part = SENT.get(meta.agentType ?? '')
          if (part !== undefined) {
            this.parts.set(id, part)
            this.news.war ??= { stage: 'fighting', parts: this.parts }
          }
        }
      } catch { /* just made, or just gone */ }
    }
  }
}
