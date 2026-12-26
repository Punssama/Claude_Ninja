// The ninja as it lives in the hall: put together from a head, a body, four legs, two arms and what it holds.
import { dot, edged, letters, line, mixed, NONE, picture, rect, sprite, dyed } from './brush'
import type { Legend, Picture, Sprite } from './brush'
import { inkOf } from '../mascot/canvas'
import { dyeOf } from '../mascot/outfits'
import type { OutfitName } from '../mascot/outfits'
import type { WarPart } from '../../types'
import { banner, coat, dropped, hat, plates, sash, shaded, warInksOf } from './muster'

/** Who wears it: somebody of flesh, or a shadow. */
export type Look = { outfit: OutfitName; isShadow: boolean; isKin?: true; /** What it is in a war, and dressed as. */ part?: WarPart }
type Hand = readonly [number, number]
export type Pose = {
  face?: 'front' | 'left' | 'right' | 'back'
  eyes?: 'open' | 'closed' | 'happy' | 'wide' | 'dizzy' | 'down'
  legs?: 'stand' | 'one' | 'two' | 'wide' | 'sit' | 'air' | 'kick'
  /** How far the body sinks into its legs. */
  dip?: number
  /** Where its hands are, from the middle of the body; the body ends at -9 and 9, the shoulders are at 0. */
  left?: Hand
  right?: Hand
  /** Where the headband is in its wave, 0 to 3. */
  wave?: number
  /** A drawn katana in its right hand, by the degrees it points up from the right. */
  sword?: number
  hold?: 'seal' | 'scroll' | 'cup' | 'glass' | 'star' | 'crane' | 'broom' | 'stick'
  isLying?: boolean
}
/** A picture and where it goes from the spot between the feet. */
export type Figure = { sprite: Sprite; dx: number; dy: number }

// room for a banner over the head, and for a hat that lies beside
const WIDE = 92, HIGH = 56, MIDDLE = 46, FLOOR = 46
const EDGE = 0x120c12

const HEAD = [
  '.....kkkkkkkkkk.....', '..kkkkkkkkkkkkkkkk..', '.kkcccccckkkkkkkkkk.', '.kkkkkkkkkkkkkkkkkk.',
  '.rrrrrrrrrrrrrrrrrr.', '.rrrrrrrrrrrrrrrrrr.', '.RRRRRRRRRRRRRRRRRR.',
  '.looooooooooooooooO.', '.looooooooooooooooO.', '.looooooooooooooooO.', '.looooooooooooooooO.', '.looooooooooooooooO.',
  '.fkkkkkkkkkkkkkkkkf.', '.kkkkkkkkkkkkkkkkkk.',
]
const BACK = [
  '.....kkkkkkkkkk.....', '..kkkkkkkkkkkkkkkk..', '.kkcccccckkkkkkkkkk.', '.kkkkkkkkkkkkkkkkkk.',
  '.rrrrrrrrrrrrrrrrrr.', '.rrrrrrrRRRRrrrrrrr.', '.RRRRRRRrRRrRRRRRRR.',
  '.kkkkkkkkRRkkkkkkkk.', '.kkkkkkkkkkkkkkkkkk.', '.kkkkkkkkkkkkkkkkkk.', '.kkkkkkkkkkkkkkkkff.', '.kkkkkkkkkkkkkkkkff.',
  '.kkkkkkkkkkkkkkkkff.', '.ffffffffffffffffff.',
]
const BODY = ['.looooooooooooooooO.', '.looooooooooooooooO.', '.wwwwwwwwwwwwwwwwwW.', '.looooooooooooooooO.', '.oooooooooooooooOOO.']
const PLATE = ['PPPPPP', 'PqppqP', 'pppppq']
const LEGS: Record<NonNullable<Pose['legs']>, readonly string[]> = {
  stand: ['..oo.oo......oO.oO..', '..oo.oo......oO.oO..', '..kk.kk......kk.kk..'],
  one: ['..ooo.oo....oO..oO..', '.oo...oo....oO...oO.', '.kk...kk....kk...kk.'],
  two: ['...oo.ooo....oOoO...', '...oo...oo..oO.oO...', '...kk...kk..kk.kk...'],
  wide: ['.ooo.oo......oO.oOO.', 'oo...oo......oO...oO', 'kk...kk......kk...kk'],
  sit: ['oooookk......kkoooOO', '.kkkooooooooooooOkk.'],
  air: ['..oo.oo......oO.oO..', '..kk.kk......kk.kk..'],
  kick: ['..oo.oo.....ooooooooookk', '..oo.oo.......ooooOOOOkk', '..kk.kk.................'],
}

const inksOf = ({ outfit, isShadow, isKin }: Look): Legend => {
  const dye = dyeOf(outfit)
  // where several windows share the hall a shadow keeps more of its own color, to be told whose it is
  const ink = (name: Parameters<typeof inkOf>[0]) => { const own = inkOf(name, dye); return isShadow ? mixed(own, 0x5a62b8, isKin ? 0.2 : 0.5) : own }
  return {
    k: ink('black'), c: ink('cloth'), f: ink('fold'), r: ink('red'), R: ink('redDark'), P: ink('plate'), p: ink('plateMid'), q: ink('plateDark'),
    o: ink('orange'), l: ink('orangeLit'), O: ink('orangeDark'), e: ink('eye'), w: ink('lacquer'), W: ink('fold'), s: ink('skin'),
    d: mixed(ink('orangeDark'), 0x000000, 0.45), B: ink('edge'), b: ink('spine'), g: ink('gold'), h: ink('cloth'), x: ink('white'), n: ink('bark'),
  }
}

/** The two ends of the headband, `wave` of 4 on their way. */
function tails(on: Picture, x: number, y: number, way: -1 | 1, wave: number, c: Legend): void {
  for (const [from, length, late, color] of [[2, 10, 2, c.R], [0, 15, 0, c.r]] as const) {
    let py = y + from
    for (let i = 1; i <= length; i++) {
      const lift = Math.sin((wave / 4) * Math.PI * 2 + i * 0.55 + late) * Math.min(2, i * 0.3)
      rect(on, x + way * i, Math.round(py + lift), 1, i > length - 4 ? 2 : 3, color as number)
      py += 0.12
    }
  }
}
function arm(on: Picture, x0: number, y0: number, x1: number, y1: number, c: Legend): void {
  line(on, x0, y0, x1, y1, c.d as number, 5) // its own edge, for it may pass before the body
  line(on, x0, y0 + 1, x1, y1 + 1, c.O as number, 3)
  line(on, x0, y0, x1, y1, c.o as number, 3)
  rect(on, x1 - 1, y1 - 1, 3, 3, c.l as number); rect(on, x1 - 1, y1 + 1, 3, 1, c.o as number)
}
function katana(on: Picture, x: number, y: number, degrees: number, c: Legend): void {
  const a = (-degrees * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), at = (far: number, off = 0): [number, number] => [Math.round(x + dx * far - dy * off), Math.round(y + dy * far + dx * off)]
  line(on, ...at(-4), ...at(2), c.h as number, 2)
  line(on, ...at(4), ...at(20), c.b as number, 2); line(on, ...at(4, -0.6), ...at(20, -0.6), c.B as number)
  line(on, ...at(3, -2), ...at(3, 2), c.g as number, 2)
}
const HELD: Record<NonNullable<Pose['hold']>, readonly string[]> = {
  seal: ['.xx.', 'xssx', 'xssx', '.ss.'],
  scroll: ['nxxxxxxn', 'nxsssxxn', 'nxxssxxn', 'nxsssxxn', 'nxxxxxxn'],
  cup: ['sssss', 'xsssx', '.xxx.'],
  glass: ['..nnn', 'nnggg', '..nnn'],
  star: ['.b.', 'bBb', '.b.'],
  crane: ['x...x', '.xxx.', 'xxx..', '.x...'],
  broom: ['n.........', 'n.........', '.n........', '.n........', '..n.......', '..n.......', '...n......', '...n......', '....n.....', '....n.....', '.....nn...', '....ggggg.', '...ggggggg', '...g.g.g.g'],
  stick: ['n.......', '.n......', '..nn....', '....nn..', '......nn'],
}

const drawn = new Map<string, Figure>()
/** The ninja in this pose; each is drawn once and kept. */
export function ninja(pose: Pose, look: Look): Figure {
  const name = JSON.stringify([pose, look])
  const known = drawn.get(name)
  if (known) return known
  const { face = 'front', eyes = 'open', legs = 'stand', dip = 0, left, right, wave = 0, sword, hold, isLying = false } = pose
  const { part } = look, edge = look.isShadow ? 0x1b1d48 : EDGE
  const c = inksOf(look), w = warInksOf(look, c), on = picture(WIDE, HIGH), limbs = LEGS[legs]
  const x = MIDDLE - 10, foot = FLOOR - limbs.length
  const top = foot - HEAD.length - BODY.length + dip + (legs === 'sit' ? 1 : 0), chest = top + HEAD.length
  const side = face === 'left' ? -1 : face === 'right' ? 1 : 0
  // who fell has lost what was on the head
  const isHatted = part !== undefined && !isLying
  if (part === 'soldier' && isHatted && face !== 'back') {
    banner(on, side < 0 ? x + 16 : x + 3, top - 17, chest + 2, side < 0 ? 1 : -1, wave, w, edge)
  }
  if (face !== 'back') tails(on, side > 0 ? x + 1 : x + 18, top + 4, side > 0 ? -1 : 1, wave, c)
  letters(on, face === 'left' ? limbs.map(row => [...row.padEnd(20, '.')].reverse().join('')) : limbs, face === 'left' && legs === 'kick' ? x - 4 : x, foot, c)
  letters(on, BODY.slice(0, BODY.length), x, chest, c)
  if (part === 'general') coat(on, x, chest, face === 'back', w)
  if (part === 'metsuke') sash(on, x, chest, w)
  // under the straw hat it is dark, and only the eyes are to be seen
  const isDark = part === 'metsuke' && isHatted
  letters(on, face === 'back' ? BACK : HEAD, x, top, isDark ? shaded(c) : c)
  if (face !== 'back') {
    const plate = x + 7 + side * 3
    letters(on, PLATE, plate, top + 4, c)
    const eye = (isDark ? w.Y : c.e) as number
    for (const [i, ex] of [x + 5 + side * 3, x + 13 + side * 3].entries()) {
      const ey = top + 8
      if (eyes === 'closed') rect(on, ex - 1, ey + 1, 4, 1, eye)
      else if (eyes === 'happy') { dot(on, ex - 1, ey + 1, eye); rect(on, ex, ey, 2, 1, eye); dot(on, ex + 2, ey + 1, eye) }
      else if (eyes === 'dizzy') { dot(on, ex - 1, ey - 1, eye); dot(on, ex + 1, ey - 1, eye); dot(on, ex, ey, eye); dot(on, ex - 1, ey + 1, eye); dot(on, ex + 1, ey + 1, eye) }
      else if (eyes === 'down') { rect(on, ex, ey + 1, 2, 2, eye); rect(on, ex - (i === 0 ? 1 : 0), ey, 3, 1, (isDark ? eye : c.O) as number) }
      else rect(on, ex, ey - (eyes === 'wide' ? 1 : 0), 2, eyes === 'wide' ? 4 : 3, eye)
    }
  } else { rect(on, x + 8, top + 8, 2, 6 + (wave & 1), c.r as number); rect(on, x + 10, top + 8, 2, 4 + ((wave >> 1) & 1), c.R as number) }
  if (isHatted) {
    hat(on, part, x, top, face, w, edge)
    if (part === 'soldier' && face === 'back') {
      banner(on, x + 14, top - 17, chest + 4, 1, wave, w, edge)
    }
  }
  const shoulder = chest + 1
  if (left) arm(on, x + 2, shoulder, MIDDLE + left[0], shoulder + left[1], c)
  else { rect(on, x - 1, shoulder, 2, 3, c.o as number); rect(on, x - 1, shoulder + 3, 2, 1, c.O as number) }
  if (sword !== undefined && right) katana(on, MIDDLE + right[0], shoulder + right[1], sword, c)
  if (right) arm(on, x + 17, shoulder, MIDDLE + right[0], shoulder + right[1], c)
  else { rect(on, x + 19, shoulder, 2, 3, c.O as number); rect(on, x + 19, shoulder + 3, 2, 1, c.f as number) }
  if (hold && right) { const art = HELD[hold], at = MIDDLE + right[0], up = shoulder + right[1]; letters(on, art, at - (hold === 'broom' ? 3 : 1), hold === 'broom' ? up - 4 : hold === 'scroll' ? up - 4 : up - art.length, c) }
  if (part === 'general') plates(on, x, shoulder - 1, w, edge)
  let figure: Picture = on
  if (isLying) { // upside down, its legs in the air
    figure = picture(WIDE, HIGH)
    for (let r = 0; r < HIGH; r++) figure.pixels.set(on.pixels.subarray(r * WIDE, (r + 1) * WIDE), (HIGH - 1 - r) * WIDE)
    // the hat lies beside it, on the floor its head is on
    if (part) dropped(figure, part, x - 27, HIGH - 1 - top, w, edge)
  }
  figure = edged(figure, edge)
  // cut to what is there
  let x0 = figure.width, y0 = figure.height, x1 = 0, y1 = 0
  for (let r = 0; r < figure.height; r++) for (let q = 0; q < figure.width; q++) if (figure.pixels[r * figure.width + q] !== NONE) { x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, r); y1 = Math.max(y1, r) }
  const cut = picture(x1 - x0 + 1, y1 - y0 + 1)
  for (let r = 0; r < cut.height; r++) cut.pixels.set(figure.pixels.subarray((y0 + r) * figure.width + x0, (y0 + r) * figure.width + x1 + 1), r * cut.width)
  const made: Figure = { sprite: sprite(cut), dx: x0 - 1 - MIDDLE, dy: isLying ? -cut.height : y0 - 1 - FLOOR }
  drawn.set(name, made)
  return made
}
