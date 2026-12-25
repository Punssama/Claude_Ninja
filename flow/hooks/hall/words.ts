// The words in the hall: a small plate at the feet of whoever is busy, and the board with the last deeds.
// Plates are characters over the picture, so they stand on whole columns and rows.
import type { Hall, Tone } from '../../types'
import { widthOf } from '../dojo/page'
import type { Cast, Person } from './cast'
import type { Deed, News } from './deeds'
import type { Show } from './show'

const WIDEST = 26 // columns of a plate
function cut(text: string, most: number): string {
  if (widthOf(text) <= most) return text
  let kept = '', wide = 1
  for (const ch of text) { wide += widthOf(ch); if (wide > most) break; kept += ch }
  return `${kept.trimEnd()}…`
}
const said = ({ tool, what }: Deed) => (tool === 'Bash' && what !== '' ? `$ ${what}` : `${tool} ${what}`.trim())
const timed = (ms: number) => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `for ${m}m` : `for ${Math.floor(m / 60)}h ${m % 60}m` }

/** What stands at somebody's feet: in short, in full, and in which color. */
function about(p: Person, news: News, now: number): { text: string; more: string; tone: Tone } | null {
  if (p.guest) {
    const { folder, title, status, since, what } = p.guest
    const more = [folder, title, status === 'busy' ? what || 'at work' : status === 'waiting' ? 'needs you' : 'resting', since > 0 ? timed(now - since) : ''].filter(Boolean).join(' · ')
    return { text: status === 'waiting' ? `${folder} needs you` : status === 'busy' && what !== '' ? `${folder} · ${what}` : folder, more, tone: status === 'waiting' ? 'amber' : status === 'busy' ? 'green' : 'faint' }
  }
  if (p.who === 'master') {
    if (news.needs !== null) return { text: 'Claude needs you', more: `Claude waits for you: ${news.needs}`, tone: 'amber' }
    if (news.isRolling) return { text: 'Compacting', more: 'The conversation is made shorter', tone: 'gold' }
    return p.deed ? { text: said(p.deed), more: said(p.deed), tone: p.deed.state === 'bad' ? 'red' : 'gold' } : null
  }
  if (p.who === 'copy') return p.deed ? { text: said(p.deed), more: `Claude at the same time · ${said(p.deed)}`, tone: 'blue' } : null
  return { text: p.deed ? said(p.deed) : p.name, more: `${p.name}${p.deed ? ` · ${said(p.deed)}` : ''}`, tone: 'violet' }
}

export function words(on: Cast, { size: { columns, rows, cell }, scale, plan }: Show, news: News, now: number, pointed: string | null = null): Hall {
  const wide = cell.width / scale, high = cell.height / scale
  const labels: Hall['labels'] = []
  const rank = { master: 0, helper: 1, copy: 2, guest: 3 }
  for (const p of [...on.people].sort((a, b) => rank[a.who] - rank[b.who])) {
    if (p.isLeaving || p.way || on.step < p.hiddenTo) continue
    const told = about(p, news, now)
    if (told === null) continue
    const text = ` ${cut(told.text, Math.min(WIDEST, columns - 2))} `, length = widthOf(text)
    const feet = p.act === 'read' || p.act === 'stamp' ? p.y + 15 : p.y + 5
    const x = Math.max(0, Math.min(columns - length, Math.round(p.x / wide - length / 2)))
    // right under the feet, or a row off where another plate is in the way
    const at = [0, 1, -1, 2].map(off => Math.min(rows - 1, Math.round(feet / high) + off)).find(y => !labels.some(l => l.y === y && x < l.x + l.columns + 1 && l.x < x + length + 1))
    if (at === undefined) continue
    const left = Math.max(0, Math.floor((p.x - 12) / wide)), top = Math.max(0, Math.floor((p.y - 24) / high))
    labels.push({ id: p.id, x, y: at, columns: length, text, more: ` ${cut(told.more, columns - 4)} `, tone: told.tone, spot: { x: left, y: top, columns: Math.ceil(24 / wide), rows: Math.max(1, Math.round(p.y / high) - top) } })
  }
  const board = plan.board && plan.board.width >= 12 && plan.board.height > 0 ? plan.board : null
  const lines: Hall['lines'] = news.deeds.slice(-(board?.height ?? 4)).map(d => ({ text: `${d.state === 'on' ? '▸' : d.state === 'good' ? '✓' : '✗'} ${said(d)}`, tone: d.state === 'on' ? 'gold' : d.state === 'bad' ? 'red' : d.agent !== null ? 'violet' : 'faint' }))
  return {
    labels, pointed: labels.some(l => l.id === pointed) ? pointed : null, board, lines: lines.map(line => ({ ...line, text: cut(line.text, board?.width ?? WIDEST) })),
    crew: on.people.filter(p => !p.isLeaving).map(p => ({ id: p.id, act: p.act, ...(about(p, news, now) ?? { text: p.name, tone: 'faint' as const }) })).map(({ id, act, text, tone }) => ({ id, act, text, tone })),
    claude: news.claude, needs: news.needs, used: news.used, startedAt: news.startedAt, endedAt: news.endedAt, helpers: news.helpers.size,
    guests: on.people.filter(p => p.guest && !p.isLeaving).length,
  }
}
