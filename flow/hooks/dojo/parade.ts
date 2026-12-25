// The strip under the companions: roofs at night, and everybody who walks along on their way over them.
import type { OutfitName, PetName } from '../../types'
import type { Canvas, Ink } from '../mascot/canvas'
import { arrival, figure, pictured } from '../mascot/field'
import { dyeOf } from '../mascot/outfits'
import { cellsOf, painted } from '../mascot/sprite'
import type { Art, Cell, Legend } from '../mascot/sprite'
import { draw } from './page'
import type { Page } from './page'

const WIDE = 8 // columns of the ninja
const LEGEND: Legend = { k: 'black', e: 'eye', w: 'white', r: 'red', g: 'plate', o: 'orange', O: 'orangeDark' }
const BODY = [
  '....kkkkkkkkkkkk',
  'rr..rrrrrrggggrr',
  '..rrrrrrrrggggrr',
  '....ooooeeooeeoo',
  '....ooooweooweoo',
  '....kkkkkkkkkkkk',
  '....ooooooooooOO',
  '..rrrrrrrrrrrrrr',
  '....ooooooooooOO',
]
const WAVED = ['....kkkkkkkkkkkk', '..rrrrrrrrggggrr', 'rr..rrrrrrggggrr', ...BODY.slice(3)]
/** Four steps of its stride. */
const LEGS = [
  ['....oooooooooo..', '..oo........oo..', '..kk........kk..'],
  ['....oooooooooo..', '....oo....oo....', '....kk....kk....'],
  ['....oooooooooo..', '......oooo......', '......kkkk......'],
  ['....oooooooooo..', '....oo....oo....', '....kk....kk....'],
]

const LOOP = 264 // columns after which the scenery comes round again
const wave = (x: number, times: number, shift = 0) => Math.sin((x * Math.PI * times) / LOOP + shift)
function hills(c: Canvas): void {
  for (let x = 0; x < LOOP * 2; x++) c.rect(x, 9 - wave(x, 6) * 4 - wave(x, 14, 1) * 2.4 - wave(x, 34, 2) * 1.1, x + 1, 18, 'ground')
}
function houses(c: Canvas): void {
  const ink: Ink = 'ash'
  for (let k = 0; k < 22; k++) {
    const x = k * 24 + ((k * 7) % 5) * 2, wide = 14 + ((k * 5) % 3) * 4, high = 4 + ((k * 3) % 4)
    if (k % 5 === 2) { // a pagoda
      for (let floor = 0; floor < 3; floor++) { c.rect(x + 3 + floor, 12 - floor * 4 - 3, x + 11 - floor, 12 - floor * 4, ink); c.line(x + floor, 12 - floor * 4 - 3, x + 14 - floor, 12 - floor * 4 - 3, 1.4, ink) }
      continue
    }
    if (k % 5 === 4) { for (let i = 0; i < 4; i++) c.fill(x + 1, 2 + i * 2.4, x + 11, 6 + i * 2.4, ink, (px, py) => Math.abs(px - x - 6) < (py - 1 - i * 2.4) * 1.1); continue }
    c.rect(x + 2, 12 - high, x + wide - 2, 12, ink)
    c.fill(x - 2, 12 - high - 4, x + wide + 2, 12 - high + 1, ink, (px, py) => Math.abs(px - x - wide / 2) < wide / 2 - 2 + (py - 12 + high + 4) * 1.1)
    if (k % 2 === 0) c.rect(x + 6, 12 - high + 2, x + 8, 12 - high + 4, 'goldDark')
  }
}
function tiles(c: Canvas): void {
  c.rect(0, 0, 16, 9, 'ironDark'); c.rect(0, 0, 16, 1, 'ironLit')
  for (const [x, y] of [[4, 2], [12, 2], [0, 5.5], [8, 5.5], [16, 5.5]] as const) c.fill(x - 4, y - 1, x + 4, y + 3, 'iron', (px, py) => { const far = Math.hypot((px - x) / 3.6, (py - y + 0.8) / 2.9); return far > 0.62 && far <= 1 && py > y - 0.6 })
}

/** A strip of scenery that never ends, from column `from` of its own on. */
const strip = (picture: Cell[][], from: number, columns: number): Cell[][] =>
  picture.map(row => Array.from({ length: columns }, (_, i) => row[(from + i) % row.length] ?? { ch: ' ' }))

/** Hills that hardly move and houses that pass by, down to the row `floor`. */
function town(on: Page, far: number, floor: number, down: 2 | 3): void {
  draw(on, strip(painted('hills', LOOP, 6, down, hills), Math.floor(far / 9), on.columns), 0, floor - 6)
  draw(on, strip(painted('houses', LOOP, 4, down, houses), Math.floor(far / 3), on.columns), 0, floor - 4)
}
const roof = (on: Page, far: number, floor: number, down: 2 | 3): void => draw(on, strip(painted('tiles', 8, 3, down, tiles), far, on.columns), 0, floor)

export const PARADE_ROWS = 10
/** Everybody who walks along, on their way over the roofs. */
export function parade(on: Page, { tick, down, outfit, pets }: { tick: number; down: 2 | 3; outfit: OutfitName; pets: readonly PetName[] }): void {
  const floor = on.rows - 5, far = Math.floor(tick * 0.6)
  town(on, far, floor, down)
  roof(on, far, floor, down)
  const x = Math.floor((on.columns + pets.length * 11 - WIDE) / 2)
  pets.forEach((pet, i) => {
    const shape = figure({ ...arrival(pet, 0), isHidden: false, mood: 'walk', since: 0 }, tick + i * 5)
    draw(on, pictured(pet, shape, down).map(row => row.slice(0, 9)), x - 11 * (i + 1), floor - 3 - shape.lift)
  })
  const step = Math.floor(tick / 2) % 4, isWaved = Math.floor(tick / 5) % 2 === 0
  draw(on, ninja(step, isWaved, down, outfit), x, floor - 4)
}

const figures = new Map<string, Cell[][]>()
function ninja(step: number, isWaved: boolean, down: 2 | 3, outfit: OutfitName): Cell[][] {
  const id = `${step}/${isWaved}/${down}/${outfit}`
  const known = figures.get(id)
  if (known) return known
  const made = cellsOf([...(isWaved ? WAVED : BODY), ...(LEGS[step] ?? [])], LEGEND, down, dyeOf(outfit))
  figures.set(id, made)
  return made
}
