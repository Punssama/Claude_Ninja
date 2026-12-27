// The words in the hall: a name at the feet of whoever is busy, and the board with the last deeds. The names
// are drawn into the picture; the board's words are characters on its dark wood.
import type { Force, Hall, Tone } from '../../types'
import { TONES } from '../dojo/hall'
import { widthOf } from '../dojo/page'
import { OUTFITS } from '../mascot/outfits'
import { doorOf, exitOf, outside } from './areas'
import type { Cast, Person } from './cast'
import type { Clan } from './clans'
import type { Deed, News } from './deeds'
import { fitted, MIDDLE, sizeFor, written } from './font'
import type { Show, Tag } from './show'

const WIDEST = 26 // columns of a name
function cut(text: string, most: number): string {
  if (widthOf(text) <= most) return text
  let kept = '', wide = 1
  for (const ch of text) { wide += widthOf(ch); if (wide > most) break; kept += ch }
  return `${kept.trimEnd()}…`
}
const said = ({ tool, what }: Deed) => (tool === 'Bash' && what !== '' ? `$ ${what}` : `${tool} ${what}`.trim())
const timed = (ms: number) => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `for ${m}m` : `for ${Math.floor(m / 60)}h ${m % 60}m` }
const SHORT = 12 // columns of a window's name on its plate, where what it does stands beside it

const PARTS = { general: 'General', soldier: 'Soldier', metsuke: 'Metsuke' } as const

/**
 * What stands at somebody's feet: in short, in full, and in which color. `many` where windows are to
 * be told apart; `isAtWar` where its window is, and that is to be seen.
 */
function about(p: Person, news: News, now: number, many: boolean, isBackground = false, isAtWar = false): { text: string; more: string; tone: Tone } | null {
  const n = many ? `${p.number} ` : ''
  if (p.who === 'master') {
    const who = many ? `${p.number} ${p.name}` : isAtWar ? PARTS.general : 'Claude'
    const whole = many && isAtWar ? `${who} · ${PARTS.general}` : who
    if (news.needs !== null) return { text: `${who} needs you`, more: `${whole} waits for you: ${news.needs}`, tone: 'amber' }
    if (news.isRolling) return { text: many ? `${n}Compacting` : 'Compacting', more: 'The conversation is made shorter', tone: 'gold' }
    const { deed } = p
    if (deed) {
      const tone = deed.state === 'bad' ? 'red' : 'gold'
      const more = many || isAtWar ? `${whole} · ${said(deed)}` : said(deed)
      return { text: many ? `${n}${cut(p.name, SHORT)} · ${said(deed)}` : said(deed), more, tone }
    }
    if (isAtWar && news.claude !== 'working') {
      const how = news.war?.stage === 'armed' ? 'ready, waits for the task' : 'at war'
      return { text: who, more: `${whole} · ${how}`, tone: 'gold' }
    }
    if (!many) return isAtWar ? { text: who, more: `${who} · at war`, tone: 'gold' } : null
    const since = news.claude === 'working' ? news.startedAt : news.endedAt
    return { text: who, more: [whole, news.claude === 'working' ? 'at work' : 'resting', since > 0 ? timed(now - since) : '', isBackground ? 'in the background' : ''].filter(Boolean).join(' · '), tone: news.claude === 'working' ? 'green' : 'faint' }
  }
  if (p.who === 'copy') return p.deed ? { text: `${many ? `${p.number}· ` : ''}${said(p.deed)}`, more: `${many ? `${p.number} ` : ''}${isAtWar ? PARTS.general : 'Claude'} at the same time · ${said(p.deed)}`, tone: 'blue' } : null
  if (news.asking.has(p.id.slice(p.clan.length + 1))) {
    const who = many ? `${p.number}↳ ${p.name}` : p.name
    return { text: `${who} needs you`, more: `${who} waits for you: see /dojo needs`, tone: 'amber' }
  }
  const doing = p.deed ? said(p.deed) : p.name, part = p.look.part ? `${PARTS[p.look.part]} · ` : ''
  return { text: many ? `${p.number}↳ ${doing}` : doing, more: `${many ? `${p.number}↳ ` : ''}${part}${p.name}${p.deed ? ` · ${said(p.deed)}` : ''}`, tone: 'violet' }
}

/** What is out for the wars of all windows; null while there is none. */
function forceOf(clans: readonly Clan[]): Force | null {
  const wars = clans.flatMap(({ news: { war, helpers } }) => (war === null ? [] : [{ war, helpers }]))
  if (wars.length === 0) return null
  const parts = wars.flatMap(({ war, helpers }) => [...helpers.keys()].map(id => war.parts.get(id)))
  return {
    isArmed: wars.every(({ war }) => war.stage === 'armed'),
    soldiers: parts.filter(part => part === 'soldier').length,
    metsuke: parts.filter(part => part === 'metsuke').length,
  }
}

/** All windows' news as one: what the line under the hall and the board tell. */
function all(clans: readonly Clan[]) {
  const many = clans.length > 1
  const working = clans.filter(c => c.news.claude === 'working')
  const done = clans.filter(c => c.news.claude === 'done').sort((a, b) => b.news.endedAt - a.news.endedAt)[0]
  const waits = clans.find(c => c.news.needs !== null)
  const of = working.length > 0 ? working : done ? [done] : []
  return {
    claude: working.length > 0 ? 'working' as const : done ? 'done' as const : 'idle' as const,
    needs: waits === undefined ? null : many ? `${waits.number} ${waits.name} needs you: ${waits.news.needs}` : waits.news.needs,
    used: of.reduce((n, c) => n + c.news.used, 0),
    startedAt: of.length === 0 ? 0 : Math.min(...of.map(c => c.news.startedAt)),
    endedAt: done?.news.endedAt ?? 0,
    helpers: clans.reduce((n, c) => n + c.news.helpers.size, 0),
    working: working.length, windows: clans.length,
  }
}

const numbers = new WeakMap<object, number>() // a written picture's own number, for the tiles to tell it by
let counted = 0
function tag(text: string, color: number, size: number): Tag {
  const picture = written(text, color)
  let id = numbers.get(picture)
  if (id === undefined) numbers.set(picture, (id = counted += 1))
  return { ...picture, id, size, x: 0, y: 0 }
}

type Name = { id: string; text: string; more: string; tone: Tone; color?: string; tag: Tag; spot: Hall['labels'][number]['spot'] }
/** Where each name stands, in the terminal's own pixels: under the feet, or a line off where a name or a ninja is in the way. */
function names(on: Cast, show: Show, clans: readonly Clan[], now: number): Name[] {
  const { size: { columns, rows, cell }, scale, area } = show
  const wide = cell.width / scale.x, high = cell.height / scale.y
  const size = sizeFor(cell.height), line = 11 * size, across = columns * cell.width, down = rows * cell.height
  const room = Math.floor(across / size) // of the letters' own pixels, across the window
  const many = clans.length > 1 || on.isNamed
  const clanOf = new Map(clans.map(c => [c.id, c]))
  const told = (p: Person) => {
    const clan = clanOf.get(p.clan)
    if (clan === undefined) return null
    const isAtWar = on.isWarShown && clan.news.war !== null
    return about(p, clan.news, now, many, clan.isBackground, isAtWar)
  }
  const door = doorOf(on, show)
  const out: Name[] = [], taken: { from: number; to: number; middle: number }[] = []
  // whoever stays where they are, from the head to just over the feet
  // the signpost is gone round as a ninja is: where there is room to
  const bodies = [
    ...on.people.filter(p => p.area === area && !p.isLeaving && !p.way && on.step >= p.hiddenTo).map(p => ({ from: (p.x - 9) * scale.x, to: (p.x + 9) * scale.x, top: (p.y - 18) * scale.y, bottom: (p.y - 2) * scale.y })),
    { from: door.x * scale.x, to: (door.x + door.width) * scale.x, top: door.y * scale.y, bottom: (door.y + door.height) * scale.y },
  ]
  const rank = { master: 0, helper: 1, copy: 2 }
  for (const p of [...on.people].sort((a, b) => rank[a.who] - rank[b.who] || a.number - b.number)) {
    if (p.area !== area || p.isLeaving || p.way || on.step < p.hiddenTo) continue
    const what = told(p)
    if (what === null) continue
    // each window's names are written in the color it wears; what needs the person keeps its own
    const color = many && what.tone !== 'amber' && what.tone !== 'red' ? OUTFITS[p.look.outfit].swatch : undefined
    const text = fitted(cut(what.text, WIDEST), room)
    const made = tag(text, parseInt((color ?? TONES[what.tone]).slice(1), 16), size)
    const length = made.width * size
    const feet = (p.act === 'read' || p.act === 'stamp' ? p.y + 15 : p.y + 5) * scale.y
    const x = Math.max(0, Math.min(across - length, Math.round(p.x * scale.x - length / 2)))
    const free = [0, 1, -1, 2].map(off => Math.min(down - line / 2, Math.round(feet + off * line)))
      .filter(y => !taken.some(t => Math.abs(t.middle - y) < line && x < t.to + size * 3 && t.from < x + length + size * 3))
    // better a line further down than over somebody's face; where there is no such line, over it all the same
    const middle = free.find(y => !bodies.some(b => x < b.to && b.from < x + length && y - 4 * size < b.bottom && b.top < y + 4 * size)) ?? free[0]
    if (middle === undefined) continue
    taken.push({ from: x, to: x + length, middle })
    made.x = x
    made.y = Math.round(middle - MIDDLE * size)
    const left = Math.max(0, Math.floor((p.x - 12) / wide)), top = Math.max(0, Math.floor((p.y - 24) / high))
    out.push({ id: p.id, text, more: fitted(what.more, room), tone: what.tone, ...(color === undefined ? {} : { color }), tag: made, spot: { x: left, y: top, columns: Math.ceil(24 / wide), rows: Math.max(1, Math.round(p.y / high) - top) } })
  }
  return out
}

/** The names as they go into the picture; whoever the pointer rests on is told in full, over all the others. */
export function tags(on: Cast, show: Show, clans: readonly Clan[], now: number, pointed: string | null = null): Tag[] {
  const all = names(on, show, clans, now), one = all.find(n => n.id === pointed)
  const out = all.filter(n => n !== one).map(n => n.tag)
  if (one) {
    const { size, id, x, y } = one.tag, color = parseInt((one.color ?? TONES[one.tone]).slice(1), 16)
    const full = tag(one.more, color, size), across = show.size.columns * show.size.cell.width
    full.x = Math.max(0, Math.min(across - full.width * size, Math.round(x + ((one.tag.width - full.width) * size) / 2)))
    full.y = y
    out.push(full)
  }
  // the words on the signpost
  const door = doorOf(on, show), { scale, size: { cell } } = show
  const post = tag(door.text, parseInt(TONES.gold.slice(1), 16), sizeFor(cell.height))
  post.x = Math.round(door.x * scale.x + (door.width * scale.x - post.width * post.size) / 2)
  post.y = Math.round((door.y + door.height / 2) * scale.y - MIDDLE * post.size)
  return [post, ...out, ...wayOut(on, show)]
}

/** A line in the middle of the hall, for what was just done: a toast would lie under a full page. */
export function notice({ scale, size: { cell, columns, rows } }: Show, text: string, isBad: boolean): Tag {
  const color = parseInt(TONES[isBad ? 'red' : 'gold'].slice(1), 16)
  const words = tag(text, color, sizeFor(cell.height))
  words.x = Math.max(0, Math.round((columns * cell.width - words.width * words.size) / 2))
  words.y = Math.round(rows * cell.height * 0.62)
  return words
}

/** What is said over the way out while somebody is carried. */
function wayOut(on: Cast, show: Show): Tag[] {
  const held = on.carried, person = on.people.find(p => p.id === held?.id)
  if (!held || person === undefined || show.area !== 0) return []
  const way = exitOf(show.plan), { scale, size: { cell, columns } } = show
  const name = cut(person.name, SHORT)
  const words = tag(held.isOver ? `let go to stop ${name}` : 'out of this door to stop it', parseInt(TONES[held.isOver ? 'red' : 'gold'].slice(1), 16), sizeFor(cell.height))
  const across = columns * cell.width
  words.x = Math.max(0, Math.min(across - words.width * words.size, Math.round((way.x + way.width / 2) * scale.x - (words.width * words.size) / 2)))
  words.y = Math.max(0, Math.round(way.y * scale.y - 12 * words.size))
  return [words]
}

/** How it goes in a dojo, without looking in: what the line under it says, and what was done last. */
export function gist(clans: readonly Clan[]):
Pick<Hall, 'war'> & ReturnType<typeof all> & { last: string } {
  const war = forceOf(clans)
  const deed = clans.flatMap(c => c.news.deeds).sort((a, b) => b.serial - a.serial)[0]
  return { ...all(clans), ...(war ? { war } : {}), last: deed === undefined ? '' : said(deed) }
}

export function words(on: Cast, show: Show, clans: readonly Clan[], now: number, pointed: string | null = null): Hall {
  const { size: { rows, cell }, plan } = show
  const many = clans.length > 1 || on.isNamed
  const clanOf = new Map(clans.map(c => [c.id, c]))
  const told = (p: Person) => {
    const clan = clanOf.get(p.clan)
    if (clan === undefined) return null
    const isAtWar = on.isWarShown && clan.news.war !== null
    return about(p, clan.news, now, many, clan.isBackground, isAtWar)
  }
  const war = on.isWarShown ? forceOf(clans) : null
  // the same places once more in cells, for the pointer
  const labels: Hall['labels'] = names(on, show, clans, now).map(({ tag, ...name }) => {
    const x = Math.floor(tag.x / cell.width), y = Math.max(0, Math.min(rows - 1, Math.floor((tag.y + MIDDLE * tag.size) / cell.height)))
    return { ...name, x, y, columns: Math.ceil((tag.x + tag.width * tag.size) / cell.width) - x }
  })
  const board = plan.board && plan.board.width >= 12 && plan.board.height > 0 ? plan.board : null
  const lines: Hall['lines'] = clans.flatMap(c => c.news.deeds.map(d => ({ d, n: many ? `${c.number} ` : '' })))
    .sort((a, b) => a.d.serial - b.d.serial).slice(-(board?.height ?? 4))
    .map(({ d, n }) => ({ text: `${n}${d.state === 'on' ? '▸' : d.state === 'good' ? '✓' : '✗'} ${said(d)}`, tone: d.state === 'on' ? 'gold' : d.state === 'bad' ? 'red' : d.agent !== null ? 'violet' : 'faint' }))
  return {
    labels, pointed: labels.some(l => l.id === pointed) ? pointed : null, board, lines: lines.map(line => ({ ...line, text: cut(line.text, board?.width ?? WIDEST) })),
    crew: on.people.filter(p => !p.isLeaving).map(p => ({ id: p.id, act: p.act, text: told(p)?.text ?? p.name, tone: told(p)?.tone ?? ('faint' as const) })),
    area: show.area, outside: outside(on.people),
    ...all(clans), ...(war ? { war } : {}), // in peace nothing of it is said
  }
}
