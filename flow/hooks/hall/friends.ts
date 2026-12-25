// The companions in the hall: the same as on the prompt's border, with square dots.
import { PETS } from '../mascot/pets'
import type { Pet, PetName } from '../mascot/pets'
import { over } from '../mascot/sprite'
import { inkOf } from '../mascot/canvas'
import { edged, letters, mirrored, picture, sprite } from './brush'
import type { Legend, Sprite } from './brush'

const TALL = [2, 1, 2, 1, 2, 1, 2, 1, 2] // a dot of the border is half as high again as it is wide
export type Mood = 'walk' | 'sit' | 'sleep' | 'stand' | 'joy'
const kept = new Map<string, Sprite>()
/** A companion, 20 by 16 with its edge; `step` 0 or 1. */
export function friend(name: PetName, mood: Mood, step: 0 | 1, isLeft: boolean): Sprite {
  const key = `${name}/${mood}/${step}/${isLeft}`
  const known = kept.get(key)
  if (known) return known
  const { body, legs, steps, tails, sit, sleep, legend, lid } = PETS[name] as Pet
  const fit = (art: readonly string[]) => TALL.map((_, y) => (art[y] ?? '').padEnd(18, '.').slice(0, 18))
  const on = (feet: readonly string[]) => over(over(fit(tails[step]), fit(body)), fit(feet))
  const art = mood === 'sleep' ? fit(sleep) : mood === 'sit' ? fit(sit[step]) : mood === 'walk' ? on(steps[step]) : on(legs)
  const inks: Legend = Object.fromEntries(Object.entries({ ...legend, '~': lid }).filter(([, ink]) => ink !== 'none').map(([letter, ink]) => [letter, inkOf(ink as Parameters<typeof inkOf>[0])]))
  const eyes = art.map(row => row.replaceAll('E', mood === 'sleep' ? '~' : 'k').replaceAll('e', mood === 'joy' ? '~' : 'k'))
  const made = picture(18, 14)
  letters(made, eyes.flatMap((row, y) => Array<string>(TALL[y] as number).fill(row)), 0, 0, inks)
  const done = sprite(edged(isLeft ? mirrored(made) : made, 0x140d10))
  kept.set(key, done)
  return done
}
