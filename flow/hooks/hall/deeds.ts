// What Claude is doing, tool by tool, for whoever watches in the hall. It is only kept while this session
// runs, and shown nowhere but in this window.
import type { Busy, Campaign, WarPart } from '../../types'

export type Deed = {
  /** Counts up. */
  serial: number
  id: string
  /** The helper that does it; Claude itself where there is none. */
  agent: string | null
  busy: Busy
  tool: string
  /** What it is about, in a few words. */
  what: string
  state: 'on' | 'good' | 'bad'
  /** Whether it began while another of the same hands was still going on. */
  isBeside: boolean
  /** Whether tests ran, so that their success is worth a star. */
  isTest: boolean
}
/** A window's war, as the dojo sees it: the agents that are out for it, by their ids. */
export type WarNews = {
  stage: Campaign['stage']
  parts: ReadonlyMap<string, Exclude<WarPart, 'general'>>
}
export type News = {
  deeds: Deed[]
  /** Who was sent out, and what for. */
  helpers: Map<string, string>
  /** The helpers that wait for the person, by the same names. */
  asking: ReadonlySet<string>
  claude: 'idle' | 'working' | 'done'
  /** When its last turn began, and when it ended. */
  startedAt: number
  endedAt: number
  /** Tools used in this turn. */
  used: number
  /** What Claude waits for from the person. */
  needs: string | null
  isRolling: boolean
  /** Null while there is no war. */
  war: WarNews | null
}
/** Nothing heard yet. */
export const quiet = (): News => ({ deeds: [], helpers: new Map(), asking: new Set(),
  claude: 'idle', startedAt: 0, endedAt: 0, used: 0, needs: null, isRolling: false, war: null })
/** This session's own; what other windows do is kept in news of their own. */
export const news: News = quiet()

const MOST = 30 // deeds that are kept
let serial = 0

const base = (path: string) => path.replace(/[\\/]+$/, '').split(/[\\/]/).at(-1) ?? path
const text = (value: unknown) => (typeof value === 'string' ? value : '')
/** What a tool is used on, from what it was given: a file, a command, what is looked for. */
export function about(tool: string, input: Readonly<Record<string, unknown>>): string {
  const { file_path, notebook_path, path, command, description, pattern, url, query, skill, prompt } = input
  const file = text(file_path) || text(notebook_path)
  const lines = text(command).trim().split('\n')
  const said = file !== '' ? base(file)
    : lines[0] !== '' ? (text(description) !== '' && (lines.length > 1 || (lines[0] ?? '').length > 36) ? text(description) : (lines[0] as string).replace(/^cd\s+\S+\s*(?:&&|;)\s*/, ''))
    : text(pattern) || text(query) || (text(url) !== '' ? text(url).replace(/^https?:\/\/(?:www\.)?/, '').split('/')[0] ?? '' : '') || text(description) || text(skill) || (tool === 'LS' ? base(text(path)) : text(prompt).split('\n')[0] ?? '')
  return said.replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().slice(0, 60)
}
/** The name of a tool as it is said here. */
export const called = (tool: string): string => (tool.startsWith('mcp__') ? tool.split('__').slice(2).join(' ') || tool : tool)

export function began(id: string, agent: string | null, tool: string, busy: Busy, input: Readonly<Record<string, unknown>>, isTest: boolean, to: News = news): void {
  serial += 1
  if (agent === null) to.used += 1
  const isBeside = to.deeds.some(d => d.agent === agent && d.state === 'on')
  to.deeds.push({ serial, id, agent, busy, tool: called(tool), what: about(tool, input), state: 'on', isBeside, isTest })
  if (to.deeds.length > MOST) to.deeds.splice(0, to.deeds.length - MOST)
}
export function ended(id: string, isGood: boolean, of: News = news): void {
  const deed = of.deeds.findLast(d => d.id === id && d.state === 'on')
  if (deed) deed.state = isGood ? 'good' : 'bad'
}
export function turned(to: News['claude'], now = Date.now(), of: News = news): void {
  of.claude = to
  of.needs = null
  if (to === 'working') { of.startedAt = now; of.used = 0 } else of.endedAt = now
  // what never said that it ended has ended now
  for (const deed of of.deeds) if (deed.agent === null && deed.state === 'on') deed.state = 'good'
}
