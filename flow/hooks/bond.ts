// How close a companion has grown to this person. It grows with every turn they work side by side, and
// faster by petting; five hearts is as close as it gets.
import type { Hearts, PetName } from '../types'
import { PET_NAMES } from './mascot/pets'

export const HEART = '\uf004', HOLLOW = '\uf08a' // both in every Nerd Font, a cell wide
export const ROSE = '#ff6f91'

export type Bonds = Record<PetName, number>
const HEARTS = [5, 40, 150, 500, 1500] // what each heart takes
export const MOST_HEARTS = HEARTS.length
export const SIDE_BY_SIDE = 1 // for a turn together
export const PETTED = 3

/** Stored bonds made whole. */
export function bonded(value: unknown): Bonds {
  const given = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<PetName, unknown>>
  const number = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)
  return Object.fromEntries(PET_NAMES.map(name => [name, number(given[name])])) as Bonds
}
export const grown = (bonds: Bonds, names: readonly PetName[], by: number): Bonds =>
  Object.fromEntries(PET_NAMES.map(name => [name, bonds[name] + (names.includes(name) ? by : 0)])) as Bonds
export const heartsOf = (bonds: Bonds): Hearts => Object.fromEntries(PET_NAMES.map(name => [name, HEARTS.filter(n => bonds[name] >= n).length])) as Hearts
