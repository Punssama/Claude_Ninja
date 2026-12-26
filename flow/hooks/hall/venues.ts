// The dojos there are to look at: the one that all windows share, and a camp of its own for each
// window at war. Who goes to war leaves the shared one, and is back in it when the war is over.
import type { Tab } from '../../types'
import type { Clan } from './clans'

export type Venue = { id: string; clans: readonly Clan[] }
/** The dojo of everybody who is not at war; a camp goes by the id of its window. */
export const SHARED = 'dojo'

/** The shared one first, where somebody is in it. Without the war look there is only that. */
export function venuesOf(clans: readonly Clan[], isWarShown: boolean): Venue[] {
  const wars = isWarShown ? clans.filter(c => c.news.war !== null) : []
  const rest = clans.filter(c => !wars.includes(c))
  const shared = rest.length > 0 || wars.length === 0 ? [{ id: SHARED, clans: rest }] : []
  return [...shared, ...wars.map(clan => ({ id: clan.id, clans: [clan] }))]
}

/** Where to look: at what was asked for, else at the war of this window, else at the shared one. */
export function venueFor(all: readonly Venue[], wanted: string | null): Venue {
  return (
    all.find(v => v.id === wanted)
    ?? all.find(v => v.id !== SHARED && v.clans.some(c => c.isOwn))
    ?? all[0]
    ?? { id: SHARED, clans: [] }
  )
}

/** The one after this, or before it with `by` -1; round and round. */
export function venueBeside(all: readonly Venue[], id: string, by: 1 | -1 = 1): string {
  const at = all.findIndex(v => v.id === id)
  return all[(at + by + all.length) % all.length]?.id ?? id
}

/** Whether its windows go by their names, though there may be but one: the others are elsewhere. */
export const isNamed = (all: readonly Venue[], here: string): boolean => all.length > 1 && here === SHARED

/** What there is to choose from; nothing where there is no choice. */
export function tabsOf(all: readonly Venue[], here: string): Tab[] {
  if (all.length < 2) return []
  return all.map(({ id, clans }) => ({
    id,
    name: id === SHARED ? 'Shared' : `${clans[0]?.number ?? ''} ${clans[0]?.name ?? ''}`.trim(),
    isWar: id !== SHARED,
    isHere: id === here,
    isAsking: clans.some(c => c.news.needs !== null),
  }))
}
