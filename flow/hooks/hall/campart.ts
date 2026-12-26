// What a war camp is made of: cloth, crests, banners and iron. Each has the dark edge and the two or
// three shades of all else in the dojo. What stands on the floor is a sprite, drawn once and kept.
import {
  dot,
  edged,
  letters,
  line,
  mixed,
  NONE,
  oval,
  picture,
  rect,
  ring,
  seen,
  sprite,
} from './brush'
import type { Picture, Sprite } from './brush'

const EDGE = 0x140d10
const WOOD = { deep: 0x3a2118, dark: 0x52301f, base: 0x7a4e30, lit: 0x9c6a42, glow: 0xc08f5c }
const IRON = { dark: 0x26242e, base: 0x47444f, lit: 0x7f7a86 }
const CRIMSON = 0xae2735,
  PAPER = 0xf3ead2,
  INK = 0x1c1620,
  GOLD = 0xf0bd62,
  GOLD_DARK = 0xb9853a

/** War. */
const WAR = [
  '#..#..#...#....',
  '.#.#.#....#.#..',
  '#######...#..#.',
  '#..#..#...#....',
  '#######...#.###',
  '#..#..#.#####..',
  '#######...#...#',
  '...#......#..#.',
  '#######...#.#..',
  '...#.......#...',
  '...#......##..#',
  '...#.....#..#.#',
  '...#....#....##',
]
export const WAR_SIZE = { width: 15, height: 13 }
/** The sign for war, every stroke `size` pixels thick. */
export function war(on: Picture, x: number, y: number, color: number, size = 1): void {
  if (size === 1) {
    letters(on, WAR, x, y, { '#': color })
    return
  }
  WAR.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '#') rect(on, x + c * size, y + r * size, size, size, color)
    }
  })
}

/** The crest of the dojo: a throwing star in a ring. */
export function crest(on: Picture, x: number, y: number, r: number, color: number): void {
  ring(on, x, y, r, r, color)
  if (r > 6) ring(on, x, y, r - 1, r - 1, color)
  const far = r - (r > 6 ? 3 : 2)
  for (let i = 0; i <= far; i++) {
    // each blade is broad at the middle, runs to a point, and leans the same way round
    const wide = Math.round((1 - i / far) * far * 0.45)
    rect(on, x, y - i, wide + 1, 1, color)
    rect(on, x - wide, y + i, wide + 1, 1, color)
    rect(on, x + i, y, 1, wide + 1, color)
    rect(on, x - i, y - wide, 1, wide + 1, color)
  }
  if (r > 6) {
    const hole = r > 9 ? 3 : 1,
      at = hole >> 1
    rect(on, x - at, y - at, hole, hole, CRIMSON)
  }
}

/** Cloth in folds: how a color looks in column `c` of it. */
const folded = (color: number, c: number): number => {
  const fold = ((c % 9) + 9) % 9
  if (fold === 0) return mixed(color, 0x24060e, 0.42)
  if (fold === 1 || fold === 8) return mixed(color, 0x24060e, 0.2)
  return fold === 4 ? mixed(color, 0xffe0c0, 0.16) : color
}
/** A length of the camp's curtain down to `foot(c)` in column `c`, a white band above its hem. */
export function curtain(
  on: Picture,
  x: number,
  y: number,
  wide: number,
  foot: (c: number) => number,
): void {
  for (let c = 0; c < wide; c++) {
    const end = Math.round(foot(c)),
      band = Math.max(1, Math.min(3, Math.round((end - y) / 7)))
    rect(on, x + c, y, 1, end - y, folded(CRIMSON, c))
    rect(on, x + c, end - band - 1, 1, band, folded(PAPER, c))
    rect(on, x + c, end, 1, 1, EDGE)
  }
}
/** How far down a cloth hangs that is held at both ends of each `each` columns. */
export const swag =
  (each: number, least: number, most: number) =>
  (c: number): number =>
    least + (most - least) * Math.sin((((c % each) + 0.5) / each) * Math.PI)
/** The cord it hangs on. */
export function cord(on: Picture, x: number, y: number, wide: number): void {
  rect(on, x, y, wide, 2, GOLD_DARK)
  rect(on, x, y + 2, wide, 1, EDGE)
  for (let c = 0; c < wide; c += 3) rect(on, x + c, y, 2, 1, GOLD)
}
/** A knot with a tassel, where the cord is tied up. */
export function tassel(on: Picture, x: number, y: number, long: number): void {
  rect(on, x - 2, y, 5, long + 4, EDGE)
  rect(on, x - 1, y + 1, 3, 2, GOLD)
  rect(on, x - 1, y + 3, 3, long, CRIMSON)
  rect(on, x - 1, y + 3, 1, long, mixed(CRIMSON, 0xffe0c0, 0.3))
}

/** Two swords crossed, their points up, `half` wide to each side. */
export function blades(on: Picture, x: number, y: number, half: number): void {
  for (const way of [-1, 1]) {
    const [x0, y0, x1, y1] = [x - way * half, y + half, x + way * half, y - half]
    const gx = x0 + way * Math.round(half * 0.55),
      gy = y0 - Math.round(half * 0.55)
    line(on, x0, y0, x1, y1, EDGE, 4)
    line(on, gx, gy, x1 - way, y1 + 1, 0xaab3cf, 2)
    line(on, gx, gy - 1, x1 - way, y1, 0xf4f7ff)
    line(on, x0, y0, gx, gy, 0x2a2030, 2)
    for (let i = 1; i < half * 0.5; i += 3) dot(on, x0 + way * i, y0 - i, PAPER)
    line(on, gx - way * 2, gy - 2, gx + way * 2, gy + 2, GOLD, 2)
  }
}

/** A tall banner on its pole. Only the lower part of the cloth sways, in 4 frames. */
function flag(on: Picture, kind: 'war' | 'crest', high: number, frame: number): void {
  const wide = 19,
    isWar = kind === 'war',
    cloth = isWar ? PAPER : CRIMSON,
    other = isWar ? CRIMSON : PAPER
  rect(on, 2, 0, 3, high, WOOD.base)
  rect(on, 2, 0, 1, high, WOOD.glow)
  rect(on, 4, 0, 1, high, WOOD.dark)
  rect(on, 2, 3, wide + 4, 2, WOOD.lit)
  rect(on, 2, 4, wide + 4, 1, WOOD.dark)
  oval(on, 3, 1, 2, 1.5, GOLD)
  const top = 5,
    long = Math.min(high - 16, 46)
  const flat = picture(wide, long)
  for (let c = 0; c < wide; c++)
    rect(flat, c, 0, 1, long, c === wide - 1 ? mixed(cloth, 0x24060e, 0.3) : cloth)
  rect(flat, 0, 2, wide, 4, other)
  rect(flat, 0, long - 6, wide, 3, other)
  const middle = 6 + ((long - 12) >> 1)
  if (isWar) war(flat, 2, middle - (WAR_SIZE.height >> 1), INK)
  else crest(flat, wide >> 1, middle, 8, PAPER)
  for (let r = 0; r < long; r++) {
    const loose = Math.max(0, (r - long * 0.55) / (long * 0.45))
    const turn = r / 5 - (frame * Math.PI) / 2,
      off = Math.round(Math.sin(turn) * loose * 2)
    // where the cloth turns away it is darker
    const dark = loose > 0 && Math.cos(turn) < -0.4 ? 0.16 * Math.min(1, loose * 2) : 0
    for (let c = 0; c < wide; c++) {
      const color = seen(flat, c, r)
      if (color !== NONE)
        dot(on, 6 + c + off, top + r, dark > 0 ? mixed(color, 0x24060e, dark) : color)
    }
  }
  for (const r of [8, 18, 28]) if (r < long * 0.6) rect(on, 4, top + r, 3, 1, GOLD_DARK)
}
const FLAG_WIDE = 28
/** The same banner as a picture, to paint on what does not move. */
export function banner(kind: 'war' | 'crest', high: number, frame = 0): Picture {
  const on = picture(FLAG_WIDE, high)
  flag(on, kind, high, frame)
  return edged(on, EDGE)
}
/** From the banner's left edge to its pole. */
export const POLE = 4

/** Stakes to keep riders out, sharpened, one leaning over the other. */
export function stakes(on: Picture, x: number, foot: number, wide: number, high: number): void {
  for (let c = 0; c + 9 < wide; c += 13)
    for (const way of [1, -1]) {
      const x0 = x + c + (way > 0 ? 0 : 10),
        x1 = x0 + way * 10
      line(on, x0, foot, x1, foot - high, EDGE, 5)
      line(on, x0, foot, x1, foot - high + 1, way > 0 ? WOOD.base : WOOD.dark, 3)
      line(on, x0 - 1, foot, x1 - 1, foot - high + 1, way > 0 ? WOOD.lit : WOOD.base)
      rect(on, x1 - 1, foot - high, 3, 3, 0xd9b36a)
      dot(on, x1, foot - high - 1, 0xf0d79a)
    }
  const rail = foot - (high >> 1)
  rect(on, x - 3, rail - 2, wide + 3, 5, EDGE)
  rect(on, x - 2, rail - 1, wide + 1, 3, WOOD.base)
  rect(on, x - 2, rail - 1, wide + 1, 1, WOOD.glow)
  for (let c = 5; c < wide; c += 13) {
    rect(on, x + c - 1, rail - 2, 3, 5, 0xd9b36a)
    rect(on, x + c + 1, rail - 2, 1, 5, 0x9c7a3e)
  }
}

const kept = new Map<string, Sprite>()
function once(name: string, draw: () => Picture): Sprite {
  const known = kept.get(name)
  if (known) return known
  const made = sprite(draw())
  kept.set(name, made)
  return made
}

export const nobori = (kind: 'war' | 'crest', high: number, frame: number): Sprite =>
  once(`${kind}${high}/${frame}`, () => banner(kind, high, frame))

const FLAMES = [
  [5, 9, 12, 8, 4],
  [4, 11, 9, 11, 6],
  [6, 8, 13, 10, 3],
  [3, 10, 10, 7, 6],
] as const
/** A fire in an iron basket on three legs, in 4 frames. */
export const kagaribi = (frame: number): Sprite =>
  once(`fire${frame}`, () => {
    const on = picture(13, 34),
      foot = 33,
      rim = 14
    line(on, 5, rim + 6, 1, foot, IRON.base, 2)
    line(on, 7, rim + 6, 11, foot, IRON.dark, 2)
    rect(on, 6, rim + 6, 1, foot - rim - 7, IRON.lit)
    rect(on, 3, rim + 12, 7, 1, IRON.lit)
    rect(on, 0, rim, 13, 2, IRON.base)
    rect(on, 0, rim, 13, 1, IRON.lit)
    rect(on, 1, rim + 2, 11, 3, IRON.dark)
    rect(on, 2, rim + 5, 9, 2, IRON.base)
    for (let x = 1; x < 13; x += 3) rect(on, x, rim + 2, 1, 4, IRON.dark)
    for (let x = 2; x < 12; x += 3) rect(on, x, rim + 2, 2, 3, x === 5 ? 0xffb35c : 0xd8432c)
    const flames = FLAMES[frame & 3] as (typeof FLAMES)[number]
    flames.forEach((high, k) => {
      const x = 1 + k * 2 + (k > 2 ? 1 : 0),
        wide = k === 2 ? 3 : 2
      rect(on, x, rim - high, wide, high, 0xd8432c)
      rect(on, x, rim - Math.round(high * 0.72), wide, Math.round(high * 0.72), 0xff8c42)
      if (k > 0 && k < 4)
        rect(on, x, rim - Math.round(high * 0.42), wide, Math.round(high * 0.42), 0xffd166)
    })
    return edged(on, EDGE)
  })

/** The low table with the map of the field on it, and the pieces of both sides. */
export const table = (): Sprite =>
  once('table', () => {
    const on = picture(46, 26)
    rect(on, 0, 4, 46, 14, WOOD.lit)
    rect(on, 0, 4, 46, 1, WOOD.glow)
    rect(on, 0, 18, 46, 3, WOOD.dark)
    rect(on, 0, 18, 46, 1, WOOD.base)
    for (const x of [2, 40]) {
      rect(on, x, 21, 4, 5, WOOD.dark)
      rect(on, x, 21, 1, 5, WOOD.base)
    }
    rect(on, 4, 5, 38, 11, PAPER)
    rect(on, 4, 15, 38, 1, 0xd9cba6)
    for (const x of [3, 41]) {
      rect(on, x, 4, 2, 13, GOLD_DARK)
      rect(on, x, 4, 1, 13, GOLD)
    }
    // a river, hills, and the way through them
    line(on, 20, 5, 17, 9, 0x6aa3c4, 2)
    line(on, 17, 9, 22, 15, 0x6aa3c4, 2)
    for (const [x, y] of [
      [9, 8],
      [13, 7],
      [34, 13],
    ] as const) {
      line(on, x - 2, y + 1, x, y - 1, 0x7a8a5a)
      line(on, x, y - 1, x + 2, y + 1, 0x7a8a5a)
    }
    for (let x = 10; x < 32; x += 3) rect(on, x, 13 - Math.round((x - 10) / 5), 2, 1, 0xd23a48)
    for (const [x, y, color] of [
      [8, 9, CRIMSON],
      [13, 10, CRIMSON],
      [30, 4, IRON.base],
      [36, 6, IRON.base],
    ] as const) {
      rect(on, x, y, 3, 4, color)
      rect(on, x, y, 3, 1, mixed(color, 0xffffff, 0.35))
      rect(on, x, y + 4, 3, 1, EDGE)
    }
    // a small standard stuck in where it is to be
    rect(on, 25, 0, 1, 11, EDGE)
    rect(on, 26, 0, 6, 4, 0xd23a48)
    rect(on, 28, 1, 2, 2, PAPER)
    return edged(on, EDGE)
  })
