// The dojo has more than one place to train: indoors, and the yard behind it. Whoever comes when indoors is
// crowded goes out, and when the yard is crowded too, to a further one. A signpost in the picture leads on.
import type { Cast, Person } from './cast'
import { measure, sizeFor } from './font'
import type { Show } from './show'

const MOST_IN = 12, LEAST_IN = 5, SHARE = 0.6 // of the places there are, so that nobody stands in another's way

/** How many a place takes before the next one goes on to the further one. */
export const roomIn = (plans: Show['plans'], area: number): number => Math.max(LEAST_IN, Math.min(MOST_IN, Math.round(plans[area === 0 ? 0 : 1].stations.length * SHARE)))
const here = (people: readonly Person[], area: number): number => people.filter(p => p.area === area && !p.isLeaving).length
/** Where a newcomer goes: the nearest place that is not crowded. */
export function areaFor(people: readonly Person[], plans: Show['plans']): number {
  for (let area = 0; ; area += 1) if (here(people, area) < roomIn(plans, area)) return area
}
export const outside = (people: readonly Person[]): number => people.filter(p => p.area > 0 && !p.isLeaving).length
/** The place after this one; there is always a yard to step out to, and the way round ends indoors. */
export function nextArea(people: readonly Person[], area: number): number {
  return area >= Math.max(1, ...people.filter(p => !p.isLeaving).map(p => p.area)) ? 0 : area + 1
}
export const titleOf = (area: number): string => (area === 0 ? 'Dojo' : area === 1 ? 'Yard' : `Yard ${area}`)

/** The way out of the dojo: the sliding door in the wall. */
export function exitOf({ width, wall, things }: Show['plan']): { x: number; y: number; width: number; height: number } {
  const door = things.window
  // a hall too narrow to have the door lets them out over the middle of the wall
  if (door === undefined) return { x: Math.round(width / 2) - 40, y: 0, width: 80, height: wall }
  return { x: door.x, y: door.y, width: door.width, height: door.height }
}

export type Door = { text: string; x: number; y: number; width: number; height: number; to: number }
/** The signpost to the next place, in the hall's pixels: what it says, and where it stands. */
export function doorOf(on: Cast, { plan, size: { cell }, scale, area }: Show): Door {
  const to = nextArea(on.people, area), many = here(on.people, to)
  const text = to === 0 ? `‹ ${titleOf(to)}` : many > 0 ? `${titleOf(to)} · ${many} ›` : `${titleOf(to)} ›`
  const size = sizeFor(cell.height)
  // one size and one place for every sign, so that a second click at the same spot leads on; indoors a lamp stands at its right
  const width = Math.ceil((Math.max(measure(text), measure('Yard · 88 ›')) * size) / scale.x) + 6, height = Math.ceil((11 * size) / scale.y) + 2
  return { text, to, width, height, x: Math.max(0, plan.width - 26 - width), y: plan.wall + 3 }
}
