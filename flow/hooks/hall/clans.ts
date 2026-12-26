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

/** A window keeps the number it first had, and no other is given it later, so that "2" never comes to mean another. */
export function number(known: Map<string, number>, sessions: readonly Session[]): void {
  for (const { id } of sessions) if (!known.has(id)) known.set(id, known.size + 1)
}

export type Roll = { known: Map<string, number>; watches: Map<string, Watch> }
export const roll = (): Roll => ({ known: new Map(), watches: new Map() })
/**
 * Every open window, each with its news read up to now. `own` brings its news itself; `wars` is what
 * the others say of theirs.
 */
export async function gather(kept: Roll, files: Files, config: string, sessions: readonly Session[], now: number, own: { id: string; news: News } | null, first: number, wars: ReadonlyMap<string, WarNews> = new Map()): Promise<Clan[]> {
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
  // whoever is at war has a camp to itself, and takes nobody's room in the hall
  let room = MOST_CLANS
  return clans.sort((a, b) => a.number - b.number)
    .filter(c => c.news.war !== null || room-- > 0 || c.isOwn)
}
