// What the person can pick in the dojo, and how a pick changes it. Pure, so the dojo itself can use it too.
import type { Choices, Feature, OutfitName, PetName, SeasonName } from '../types'
import { OUTFIT_NAMES } from './mascot/outfits'
import { PET_NAMES } from './mascot/pets'
import { SEASON_NAMES } from './season'

export const MOST_PETS = 3
export const FEATURES: readonly Feature[] = ['welcome', 'ninja', 'hide', 'send', 'alert', 'pets', 'toasts', 'weather', 'dashboard', 'words', 'hints', 'edge', 'code', 'war', 'needs']
export const FIRST: Choices = { pets: ['fox', 'shiba'], outfit: 'shadow', season: 'auto', isChatty: true, isLively: true, off: [] }

/**
 * Whether a part is switched on. Before the choices are read, everything is; and right after an update of
 * the mod a session still holds what the version before kept, which had no list of what is off.
 */
export const has = (choices: Choices | null, feature: Feature): boolean => !(choices?.off?.includes(feature) ?? false)
export const isAllOn = ({ off, isChatty, isLively }: Choices): boolean => off.length === 0 && isChatty && isLively
export const isAllOff = ({ off, isChatty, isLively }: Choices): boolean => off.length === FEATURES.length && !isChatty && !isLively

const among = <T extends string>(names: readonly T[], value: unknown): value is T => names.includes(value as T)

/** Stored choices made whole: what is missing or unknown is as at first. */
export function shaped(value: unknown): Choices {
  const given = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Choices, unknown>>
  const pets = Array.isArray(given.pets) ? [...new Set(given.pets.filter((p): p is PetName => among(PET_NAMES, p)))].slice(0, MOST_PETS) : FIRST.pets
  return {
    pets,
    outfit: given.outfit === 'auto' || among<OutfitName>(OUTFIT_NAMES, given.outfit) ? given.outfit : FIRST.outfit,
    season: given.season === 'auto' || given.season === 'off' || among<SeasonName>(SEASON_NAMES, given.season) ? given.season : FIRST.season,
    isChatty: typeof given.isChatty === 'boolean' ? given.isChatty : FIRST.isChatty,
    isLively: typeof given.isLively === 'boolean' ? given.isLively : FIRST.isLively,
    off: Array.isArray(given.off) ? [...new Set(given.off.filter((f): f is Feature => among(FEATURES, f)))] : [],
  }
}

/** One companion more, or one less. The longest here makes room for a fourth. */
export const toggled = (pets: readonly PetName[], name: PetName): PetName[] =>
  pets.includes(name) ? pets.filter(p => p !== name) : [...pets, name].slice(-MOST_PETS)

/** One thing picked. */
export type Change =
  | { pet: PetName } | { outfit: Choices['outfit'] } | { season: Choices['season'] } | { speech: true } | { panel: true }
  /** One part switched over; all of them at once; the color theme, which Claude Code keeps itself. */
  | { flip: Feature } | { everything: boolean } | { theme: true }
/** The choices after it. */
export function changed(now: Choices, change: Change): Choices {
  const without = (feature: Feature) => now.off.filter(f => f !== feature)
  // to pick a companion or a sky is to want to see it
  if ('pet' in change) return shaped({ ...now, pets: toggled(now.pets, change.pet), off: without('pets') })
  if ('season' in change) return shaped({ ...now, ...change, off: change.season === 'off' ? now.off : without('weather') })
  if ('speech' in change) return { ...now, isChatty: !now.isChatty }
  if ('panel' in change) return { ...now, isLively: !now.isLively }
  if ('flip' in change) return { ...now, off: now.off.includes(change.flip) ? without(change.flip) : [...now.off, change.flip] }
  if ('everything' in change) return { ...now, off: change.everything ? [] : [...FEATURES], isChatty: change.everything, isLively: change.everything }
  if ('theme' in change) return now
  return shaped({ ...now, ...change })
}
