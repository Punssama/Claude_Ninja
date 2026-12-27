// The windows of Claude Code that share the hall. Each is a clan with a number and a color of its own, and
// whoever it sends out wears both.
import type { OutfitName } from '../../types'
import { quiet } from './deeds'
import type { News, WarNews } from './deeds'
import { Watch } from './watch'
import type { Files, Session } from './watch'

export type Clan = { id: string; number: number; name: string; news: News; isOwn: boolean; isBackground?: boolean }
export const MOST_CLANS = 7

/** Colors as far from one another as they come; the first window wears what the person picked. */
const COLORS: readonly OutfitName[] = ['shadow', 'wave', 'bamboo', 'gold', 'sakura', 'snow', 'festive']
export function outfitOf(number: number, picked: OutfitName): OutfitName {
  if (number <= 1) return picked
  const left = COLORS.filter(name => name !== picked)
  return left[(number - 2) % left.length] as OutfitName
}

/** Whether these are at war: one window of all is enough. */
export const atWar = (clans: readonly Clan[]): boolean => clans.some(c => c.news.war !== null)

export const nameOf = ({ title, folder }: Pick<Session, 'title' | 'folder'>): string => title || folder

const lowest = (taken: ReadonlySet<number>): number => {
  let n = 1
  while (taken.has(n)) n += 1
  return n
}
/** A window keeps the number it first had, and no other is given it later, so that "2" never comes to mean another. */
export function number(known: Map<string, number>, sessions: readonly Session[]): void {
  for (const { id } of sessions) if (!known.has(id)) known.set(id, lowest(new Set(known.values())))
}

/** The numbers as all windows share them: whose each is, and when that one was last seen open. */
export type Plates = Record<string, { number: number; at: number }>
export const PLATES = 'plates'
const FREE_MS = 30 * 60_000 // a number is given to nobody else so long after its window was closed
const SEEN_MS = 5 * 60_000 // how often it is written down that one is still open
/** By its process, for `/clear` gives a window another session; one in the background by its job. */
const plateOf = ({ isBackground, job, pid, began }: Session): string =>
  (isBackground && job !== '' ? `job ${job}` : `${pid} ${began}`)

/**
 * The number of every open window, by what was written down of them before. All that look get the same,
 * for "2" on a notification is typed into another window. `isNews`: whether to write it down anew.
 */
export function numbered(found: unknown, sessions: readonly Session[], now: number):
{ plates: Plates; known: Map<string, number>; isNews: boolean } {
  const given = typeof found === 'object' && found !== null ? found as Record<string, unknown> : {}
  const plates: Plates = {}, taken = new Set<number>(), known = new Map<string, number>()
  const open = new Set(sessions.map(plateOf))
  let isNews = false
  // who is open comes first, should two ever have been given the same
  const kept = Object.entries(given).sort(([a], [b]) => Number(open.has(b)) - Number(open.has(a)))
  for (const [key, value] of kept) {
    const { number: n, at } = (value ?? {}) as { number?: unknown; at?: unknown }
    const isGood = Number.isInteger(n) && Number(n) > 0 && !taken.has(Number(n))
      && typeof at === 'number'
    if (!isGood || (!open.has(key) && now - at > FREE_MS)) { isNews = true; continue }
    const isDue = open.has(key) && now - at > SEEN_MS
    if (isDue) isNews = true
    plates[key] = { number: Number(n), at: isDue ? now : at }
    taken.add(Number(n))
  }
  for (const session of sessions) {
    const key = plateOf(session)
    let plate = plates[key]
    if (plate === undefined) {
      plate = plates[key] = { number: lowest(taken), at: now }
      taken.add(plate.number)
      isNews = true
    }
    known.set(session.id, plate.number)
  }
  return { plates, known, isNews }
}

export type Roll = { known: Map<string, number>; watches: Map<string, Watch> }
export const roll = (): Roll => ({ known: new Map(), watches: new Map() })
/**
 * Every open window, each with its news read up to now. `own` brings its news itself; `wars` is what
 * the others say of theirs.
 */
export async function gather(kept: Roll, files: Files, config: string, sessions: readonly Session[],
  now: number, own: { id: string; news: News } | null, first: number,
  wars: ReadonlyMap<string, WarNews> = new Map(),
  asking: ReadonlyMap<string, ReadonlySet<string>> = new Map()): Promise<Clan[]> {
  number(kept.known, sessions)
  for (const id of kept.watches.keys()) if (!sessions.some(s => s.id === id)) kept.watches.delete(id)
  const clans: Clan[] = []
  for (const session of sessions) {
    const isOwn = session.id === own?.id
    const n = kept.known.get(session.id) ?? 1
    if (isOwn && own) { clans.push({ id: session.id, number: n, name: nameOf(session), news: own.news, isOwn }); continue }
    let watch = kept.watches.get(session.id)
    if (watch === undefined) kept.watches.set(session.id, (watch = new Watch(files, config, quiet(), first)))
    await watch.read(session, now).catch(() => {})
    watch.heed(wars.get(session.id) ?? null)
    clans.push({ id: session.id, number: n, name: nameOf(session), news: watch.news, isOwn, isBackground: session.isBackground })
  }
  // this window before its file is written
  if (own && !clans.some(c => c.isOwn)) clans.unshift({ id: own.id, number: 1, name: 'Claude', news: own.news, isOwn: true })
  for (const clan of clans) clan.news.asking = asking.get(clan.id) ?? new Set()
  // Whoever is at war has a camp to itself, and takes nobody's room in the hall. Where there are more
  // than the hall holds, those that rest stay out, not the one that waits for the person.
  const rank = ({ isOwn, news }: Clan) => (isOwn ? 0 : news.needs !== null ? 1
    : news.claude === 'working' || news.helpers.size > 0 ? 2 : 3)
  const inside = new Set(clans.filter(c => c.news.war === null)
    .sort((a, b) => rank(a) - rank(b) || a.number - b.number).slice(0, MOST_CLANS))
  return clans.filter(c => c.news.war !== null || inside.has(c)).sort((a, b) => a.number - b.number)
}
