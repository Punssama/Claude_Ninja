// What drifts through the window: petals, fireflies, leaves or snow, a few at a time. Pure motion; what
// is drawn of it shows only in cells the interface left blank.
import type { SeasonName } from '../../types'
import { SEASONS } from '../season'

export type Mote = {
  x: number
  y: number
  /** Columns and rows to a tick. */
  dx: number
  dy: number
  /** Which glyph and ink of its season it has, and where it is in its sway. */
  kind: number
  phase: number
}
export type Spot = { x: number; y: number; ch: string; color: string }

const FALL: Record<SeasonName, { speed: number; wind: number; sway: number }> = {
  sakura: { speed: 0.16, wind: 0.16, sway: 0.5 },
  fireflies: { speed: 0, wind: 0, sway: 0 },
  maple: { speed: 0.22, wind: -0.14, sway: 0.7 },
  snow: { speed: 0.18, wind: 0.03, sway: 0.35 },
}
const CELLS_EACH = 120 // one mote for so many cells of the window

/** How many a window of this size holds: a hint of weather, never a storm. */
export const crowd = (columns: number, rows: number): number => Math.max(6, Math.min(40, Math.round((columns * rows) / CELLS_EACH)))

/** A new one: from above, or, `anywhere`, already on its way. */
export function born(season: SeasonName, columns: number, rows: number, random: () => number, isAnywhere: boolean): Mote {
  const { speed, wind } = FALL[season]
  const near = 0.6 + random() * 0.8 // the nearer it is, the faster
  const isFly = season === 'fireflies'
  return {
    x: random() * columns, y: isFly || isAnywhere ? random() * rows : -1 - random() * 3,
    dx: isFly ? (random() - 0.5) * 0.3 : wind * near, dy: isFly ? (random() - 0.5) * 0.12 : speed * near,
    kind: Math.floor(random() * 12), phase: random() * Math.PI * 2,
  }
}

/** One tick further. Says whether it is still in the window. */
export function drift(mote: Mote, season: SeasonName, columns: number, rows: number, random: () => number): boolean {
  mote.phase += 0.12
  if (season === 'fireflies') {
    if (random() < 0.06) { mote.dx = (random() - 0.5) * 0.4; mote.dy = (random() - 0.5) * 0.16 }
    mote.y += mote.dy
  } else mote.y += mote.dy
  mote.x += mote.dx + Math.sin(mote.phase) * FALL[season].sway * 0.22
  if (mote.x < 0) mote.x += columns
  if (mote.x >= columns) mote.x -= columns
  return mote.y < rows && mote.y > -5
}

/** What it looks like at the moment. Fireflies glow and go out; leaves turn over. */
export function looked(mote: Mote, season: SeasonName, fade: number): Spot | null {
  const { glyphs, inks } = SEASONS[season]
  const x = Math.floor(mote.x), y = Math.floor(mote.y)
  if (y < 0 || fade <= 0) return null
  if (season === 'fireflies') {
    const glow = (Math.sin(mote.phase * 1.7) + 1) / 2 * fade
    if (glow < 0.15) return null
    const dim = Math.min(inks.length - 1, Math.floor((1 - glow) * inks.length))
    return { x, y, ch: glow > 0.5 ? '•' : '·', color: inks[dim] ?? inks[0]! }
  }
  const turn = season === 'snow' ? 0 : Math.floor(mote.phase / 2.1)
  const color = inks[(mote.kind + (fade < 0.6 ? 1 : 0)) % inks.length]!
  return { x, y, ch: glyphs[(mote.kind + turn) % glyphs.length]!, color }
}
