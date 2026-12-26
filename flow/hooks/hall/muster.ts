// What is worn in a war, over the ninja's own clothes: the general's helmet and coat, the soldiers'
// flat iron hats and the banners on their backs, and the straw hat of the metsuke.
import { dot, letters, mixed, NONE, rect, seen } from './brush'
import type { Legend, Picture } from './brush'
import { OUTFITS } from '../mascot/outfits'
import type { WarPart } from '../../types'
import type { Look, Pose } from './ninja'

// Each is 28 across, with the head in its middle. G, y, Y are gold; i, I, j iron; u, U the window's
// own color; t, T, v, m straw.
const HAT_LEFT = -4
const CREST = [
  '......Y..............Y......',
  '......GY............YG......',
  '......GGY..........YGy......',
  '......yGGY........YGGy......',
  '.......GGGY......YGGG.......',
  '.......yGGGYY..YYGGGy.......',
  '........yGGGGGGGGGGy........',
  '..........yGGGGGGy..........',
  '............yGGy............',
]
const BOWL = [
  '..........jjiiiijj..........',
  '........jiiIiiiiiiij........',
  '.......jiIIiiyiiiyiiij......',
  '......jiIIiiyiiiiyiiiij.....',
  '.....jiIIiiyiiiiiiyiiiij....',
  '.....jiIiiiyiiiiiiyiiiij....',
]
/** Its peak over the eyes. */
const PEAK = [
  '.....yGGGGGGGGGGGGGGGGy.....',
  '....yGYYYYYYYYYYYYYYYYGy....',
  '.....jjjjjjjjjjjjjjjjjj.....',
]
/** What hangs down over an ear, seen on the left, and the same all the way round from behind. */
const FLAP = ['.GGG.', 'GuuG.', 'GuuGi', 'yGGyu', 'uuuuu', 'jjjjj', 'uuuuU', 'jjjj.', 'uuU..']
const NAPE = [
  '....yGGGGGGGGGGGGGGGGGGy....',
  '...uuuuuuuuuuuuuuuuuuuuuU...',
  '...jjjjjjjjjjjjjjjjjjjjjj...',
  '..uuuuuuuuuuuuuuuuuuuuuuuU..',
  '..jjjjjjjjjjjjjjjjjjjjjjjj..',
  '.uuuuuuuuuuuuuuuuuuuuuuuuuU.',
  '.jjjjjjjjjjjjjjjjjjjjjjjjjj.',
  '.UUUUUUUUUUUUUUUUUUUUUUUUUU.',
]
/** The flat iron hat of a foot soldier. */
const CONE = [
  '.............GG.............',
  '...........jIIiij...........',
  '.........jIIiiiiiij.........',
  '.......jIIiiiiiiiiiij.......',
  '.....jIIiiiiiiiiiiiiiij.....',
  '...jIIiiiiiiiiiiiiiiiiiij...',
  '.jIIiiiiiiiiiiiiiiiiiiiiiij.',
  'uuuuuuuuuuuuuuuuuuuuuuuuuuuU',
  '.jjjjjjjjjjjjjjjjjjjjjjjjjj.',
]
const CONE_SIGN = ['.GG.', 'GGGG', '.GG.']
/** A hat of straw that comes down over the eyes. */
const STRAW = [
  '..........mTTTTTTm..........',
  '........mTTtvtTtvtTm........',
  '......mTTtvtTTtvtTTvtm......',
  '.....mTtvtTTtvtTTtvtTvm.....',
  '....mTtvtTTtvtTTtvtTTtvm....',
  '....uuuuuuuuuuuuuuuuuuuU....',
  '...mTvtTTtvtTTtvtTTtvtTvm...',
  '...TvtTTtvtTTtvtTTtvtTTvm...',
  '..TvtTTtvtTTtvtTTtvtTTtvtm..',
  '..vtTTtvtTTtvtTTtvtTTtvtTm..',
  '.vtTTtvtTTtvtTTtvtTTtvtTTvm.',
  '.mmmmmmmmmmmmmmmmmmmmmmmmmm.',
]

export type WarInks = Readonly<Record<string, number>>
/** The colors of a war for whoever wears them; a shadow's are a little bluer. */
export const warInksOf = ({ outfit, isShadow }: Look, c: Legend): WarInks => {
  // a banner is in the color its window's names are written in; the first window's is crimson
  const cloth = outfit === 'shadow' ? 0xdc2f45 : parseInt(OUTFITS[outfit].swatch.slice(1), 16)
  const dim = (color: number) => (isShadow ? mixed(color, 0x5a62b8, 0.18) : color)
  return {
    G: dim(0xffc94d), y: dim(0xb87d24), Y: dim(0xfff0b0), u: c.r as number, U: c.R as number,
    i: dim(0x343a56), I: dim(0x6d78a3), j: dim(0x1d2036),
    t: dim(0x9a7440), T: dim(0xc49a58), v: dim(0x74532c), m: dim(0x4a331c),
    x: dim(0xf6eed8), X: dim(0xc9bfa8), n: dim(0x8a5a3c), C: dim(cloth),
  }
}
/** A face under a wide hat. */
export const shaded = (c: Legend): Legend => {
  const dark = (share: number) => mixed(c.O as number, 0x000000, share)
  return { ...c, l: dark(0.45), o: dark(0.6), O: dark(0.7) }
}
/** Put on something else: with a dark line round it wherever that is not empty. */
function over(
  on: Picture, art: readonly string[], x: number, y: number, w: WarInks, edge: number,
): void {
  const isIn = (r: number, q: number) => w[art[r]?.[q] ?? '.'] !== undefined
  const isNear = (r: number, q: number) =>
    isIn(r - 1, q) || isIn(r + 1, q) || isIn(r, q - 1) || isIn(r, q + 1)
  for (let r = -1; r <= art.length; r++) for (let q = -1; q <= (art[0] as string).length; q++) {
    if (!isIn(r, q) && isNear(r, q) && seen(on, x + q, y + r) !== NONE) dot(on, x + q, y + r, edge)
  }
  letters(on, art, x, y, w)
}
/** The hat of its part, on a head whose upper left corner is here. */
export function hat(
  on: Picture, part: WarPart, x: number, y: number, face: NonNullable<Pose['face']>,
  w: WarInks, edge: number,
): void {
  const left = x + HAT_LEFT, side = face === 'left' ? -1 : face === 'right' ? 1 : 0
  if (part === 'metsuke') { over(on, STRAW, left, y - 4, w, edge); return }
  if (part === 'soldier') {
    over(on, CONE, left, y - 4, w, edge)
    if (face !== 'back') letters(on, CONE_SIGN, x + 8 + side * 4, y - 1, w)
    return
  }
  if (face === 'back') { // of the crest only the tips are to be seen, from behind
    letters(on, CREST, left, y - 11, { ...w, Y: w.y as number, G: w.y as number })
    over(on, BOWL, left, y - 3, w, edge)
    over(on, NAPE, left, y + 3, w, edge)
    return
  }
  // the ear it looks away from is covered
  if (side >= 0) over(on, FLAP, x - 3, y + 3, w, edge)
  if (side <= 0) over(on, FLAP.map(row => [...row].reverse().join('')), x + 18, y + 3, w, edge)
  over(on, BOWL, left, y - 3, w, edge)
  over(on, PEAK, left + side, y + 3, w, edge)
  over(on, CREST, left + side * 3, y - 9, w, edge)
}
/** A hat that fell off and lies on its rim; `floor` is the first row under it. */
export function dropped(
  on: Picture, part: WarPart, x: number, floor: number, w: WarInks, edge: number,
): void {
  const high = { general: 11, soldier: 4, metsuke: 7 }[part]
  hat(on, part, x, floor - high, 'front', w, edge)
}
const CLOTH = { wide: 9, high: 14 }
/** The banner on a soldier's back: `way` is the side of the pole its cloth is on. */
export function banner(
  on: Picture, x: number, y: number, foot: number, way: -1 | 1, wave: number,
  w: WarInks, edge: number,
): void {
  const cloth = w.C as number
  const isPale = ((cloth >> 16) & 255) + ((cloth >> 8) & 255) + (cloth & 255) > 420
  const dark = mixed(cloth, 0x000000, 0.35), sign = isPale ? 0x1d2036 : (w.Y as number)
  rect(on, x - 1, y, 4, foot - y, edge); rect(on, x, y - 1, 2, foot - y + 1, w.n as number)
  rect(on, x, y - 1, 1, foot - y + 1, w.T as number)
  const from = way < 0 ? x - CLOTH.wide : x + 2
  rect(on, way < 0 ? from - 1 : x, y, CLOTH.wide + 3, 1, w.T as number)
  for (let r = 0; r < CLOTH.high; r++) { // its lower end moves with the headband
    const at = from + (r < 10 ? 0 : [0, 1, 0, -1][wave % 4] as number)
    rect(on, at, y + 1 + r, CLOTH.wide, 1, r === CLOTH.high - 1 ? dark : cloth)
    dot(on, way < 0 ? at : at + CLOTH.wide - 1, y + 1 + r, dark)
    const half = [0, 0, 0, 1, 2, 2, 2, 1][r] ?? 0
    if (half > 0) rect(on, at + 4 - half, y + 1 + r, half * 2 + 1, 1, sign)
  }
}
/** The general's war coat, open in front, with the sign of the war on its back. */
export function coat(on: Picture, x: number, y: number, isBack: boolean, w: WarInks): void {
  const red = 0xb3243a, dark = 0x7a1628, gold = w.G as number
  if (isBack) {
    rect(on, x + 1, y, 18, 5, red)
    rect(on, x + 1, y + 4, 18, 1, gold)
    rect(on, x + 17, y, 2, 4, dark)
    letters(on, ['.GGGG.', 'GG..GG', 'GG..GG', '.GGGG.'], x + 7, y, w)
    return
  }
  for (const [at, seam] of [[x + 1, x + 5], [x + 15, x + 14]] as const) {
    rect(on, at, y, 4, 5, red)
    rect(on, at, y + 4, 4, 1, dark)
    rect(on, seam, y, 1, 5, gold)
  }
}
/** Plates on the shoulders, over the arms. */
export function plates(on: Picture, x: number, y: number, w: WarInks, edge: number): void {
  for (const at of [x - 2, x + 18]) over(on, ['yGGy', 'uuuu', 'jjjj', 'uuuU'], at, y, w, edge)
}
/** What the metsuke wears, who fights for nobody: white, with a golden hem. */
export function sash(on: Picture, x: number, y: number, w: WarInks): void {
  rect(on, x + 1, y, 18, 2, w.x as number)
  rect(on, x + 8, y, 4, 2, w.X as number)
  rect(on, x + 1, y + 2, 18, 1, w.G as number)
}
