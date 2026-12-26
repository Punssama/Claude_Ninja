// The small ninja on the prompt's border: it writes a scroll while the person types, forges a katana
// while Claude thinks, and holds the blade up when the work is done. It is four rows tall, the
// height of the strip above the prompt that the chat never writes in. One unit here is one dot.
import { canvas } from './canvas'
import type { Canvas, Dye, Ink, Run, Size } from './canvas'
import { body, head, HIGH, peek, ROW } from './figure'
import { work } from './work'
import type { WorkName } from './work'

const WIDE = 44
export const SCRIBE = { columns: 22, rows: 4 } as const
/**
 * The place it stands in, down to the border: four columns more on the left, so it sees words coming
 * before they reach it, and three rows more on top, for when a tip takes its own.
 */
export const STAGE = { columns: 26, rows: 7 } as const

export type Scene =
  /** `strokes`: brush strokes on the scroll so far; `age`: frames since the last one. */
  | { kind: 'write'; strokes: number; age: number }
  | { kind: 'rest'; strokes: number; isBlinking: boolean; isGlad?: true }
  | { kind: 'sleep'; strokes: number; frame: number }
  | { kind: 'forge'; frame: number }
  | { kind: 'done'; frame: number }
  /** The sign it casts a jutsu with, as it goes or has just come. */
  | { kind: 'seal'; frame: number }
  /** One of the scenes in work.ts. */
  | { kind: 'work'; name: WorkName; frame: number }

function forge(c: Canvas, frame: number): void {
  const at = frame % 9
  head(c, 6, at === 7 ? 'closed' : 'open', (frame * Math.PI * 2) / 9)
  body(c, 6)
  // the glowing blade on its anvil, brightest right after a blow
  const isHot = at === 7 || at === 8 || at === 0
  c.rect(26, 8, 42, 9, 'ironLit'); c.rect(28, 9, 40, 10, 'iron'); c.rect(32, 10, 36, 11, 'iron'); c.rect(28, 11, 40, HIGH, 'iron')
  c.rect(24, 6, 44, 8, 'fireRed'); c.rect(26, 6, 42, 8, 'fireOrange'); c.rect(28, 6, 40, 8, isHot ? 'fireCore' : 'fireYellow')
  c.rect(20, 6, 22, 9, 'skin'); c.rect(22, 6, 24, 8, 'wrap')
  // the hammer: raised, held, brought down, and a small rebound
  const [x, y] = at <= 1 ? [28, 1] : at <= 5 ? [26, 0] : at === 6 ? [30, 1] : at === 7 ? [32, 3] : [32, 1]
  c.line(23, 4.5, x + 1, y + 1.5, 1.1, 'club'); c.rect(x, y, x + 6, y + 3, 'ironLit')
  c.rect(20, 3, 24, 6, 'skin')
  const age = (at + 2) % 9 // 0 on the blow
  if (age <= 3) for (let k = 0; k < 8; k++) {
    const a = -0.15 - k * 0.4, far = 5 + age * (2.6 + (k % 3) * 0.8)
    const px = Math.round(35 + Math.cos(a) * far * 1.4), py = Math.round(5 + Math.sin(a) * far * 0.6 + age * age * 0.3)
    if (py < 6 && (px < x || px >= x + 6)) c.rect(px, py, px + 1, py + 1, age < 2 ? 'fireCore' : k % 2 === 0 ? 'fireYellow' : 'fireOrange')
  }
}

function done(c: Canvas, frame: number): void {
  head(c, 10, 'happy', (frame * Math.PI * 2) / 9)
  body(c, 10)
  c.line(28.6, 7.5, 40, 0.6, 2, 'edge')
  c.rect(24, 9, 28, HIGH, 'wrap'); c.rect(24, 6, 28, 9, 'skin'); c.rect(26, 8, 32, 9, 'gold')
  // light runs up the blade and flashes at its tip
  const t = frame % 12
  if (t < 6) c.oval(30 + t * 1.9, 7 - t * 1.2, 1.5, 1.3, 'white')
  else if (t < 9) { c.rect(36, 1, 44, 2, 'white'); c.rect(39, 0, 41, 3, 'white') }
}

// Signs of four strokes on a grid of 4 by 4, each stroke as left, top, right, bottom. After fire,
// earth, tree, gate, sun and blade.
const SIGNS = [
  [[0, 1, 1, 2], [3, 1, 4, 2], [1, 0, 2, 3], [2, 3, 4, 4]],
  [[0, 1, 4, 2], [1, 0, 3, 1], [1, 2, 3, 3], [0, 3, 4, 4]],
  [[0, 1, 4, 2], [1, 0, 2, 4], [0, 2, 1, 4], [3, 2, 4, 4]],
  [[0, 0, 4, 1], [0, 2, 4, 3], [0, 1, 1, 4], [3, 1, 4, 4]],
  [[0, 0, 1, 4], [3, 0, 4, 4], [1, 0, 3, 1], [1, 3, 3, 4]],
  [[0, 0, 4, 1], [3, 1, 4, 4], [1, 1, 2, 3], [0, 3, 1, 4]],
] as const
const PER_SIGN = 4
const CYCLE = SIGNS.length * PER_SIGN

/** Strokes that look the same: a full scroll repeats after every sign has had its turn. */
export const settle = (strokes: number) => (strokes <= CYCLE * 2 ? strokes : CYCLE + 1 + ((strokes - CYCLE - 1) % CYCLE))

// The same signs on a narrow scroll, which has one line of dots for ink: where each stroke lands.
const DOTS = [[0, 1, 3, 4], [0, 2, 3, 4], [0, 1, 2, 4]] as const

const DESK = ROW * 2 // where the scroll begins
const SLOT = 28 // where the brush writes; older signs move left with the paper

/** The scroll across the border, with what has been written on it, from `desk` down to `end`. */
function scroll(c: Canvas, strokes: number, isFresh: boolean, desk: number, end: number): void {
  c.rect(4, desk, 40, end, 'skin')
  c.rect(2, desk, 4, end, 'wood'); c.rect(40, desk, 42, end, 'wood')
  c.rect(0, desk + 1, 2, end - 1, 'bark'); c.rect(42, desk + 1, 44, end - 1, 'bark')
  if (strokes === 0) return
  const sign = Math.floor((strokes - 1) / PER_SIGN)
  const part = ((strokes - 1) % PER_SIGN) + 1
  for (let back = 0; back <= Math.min(sign, 3); back++) {
    // a sign glows red for a moment when its last stroke lands
    const ink: Ink = back === 0 && part === PER_SIGN && isFresh ? 'red' : 'eye'
    const left = SLOT - back * 6
    const count = back === 0 ? part : PER_SIGN
    if (end - desk === ROW) for (const x of (DOTS[(sign - back) % DOTS.length] ?? DOTS[0]).slice(0, count)) c.rect(left + x, desk + 1, left + x + 1, desk + 2, ink)
    else for (const [x0, y0, x1, y1] of (SIGNS[(sign - back) % SIGNS.length] ?? SIGNS[0]).slice(0, count)) c.rect(left + x0, desk + 1 + y0, left + x1, desk + 1 + y1, ink)
  }
}

/** The writing hand and its slanted brush, on the paper at `desk` or lifted off it. */
function brush(c: Canvas, x: number, isDown: boolean, desk: number): void {
  const y = isDown ? desk - ROW : desk - ROW - 1
  const top = desk - DESK
  c.rect(24, y + 1, x + 2, y + ROW, 'orange'); c.rect(24, y + 1, 26, y + ROW, 'orangeDark')
  c.rect(x + 2, y, x + 6, y + ROW, 'orangeLit')
  // the stick keeps to the characters beside the hand, where there is room for its color
  if (isDown) { c.rect(x + 6, top + 2, x + 7, top + 4, 'club'); c.rect(x + 7, top, x + 8, top + 2, 'club'); c.rect(x + 1, desk, x + 2, desk + 1, 'eye'); c.rect(x, desk + 1, x + 1, desk + 2, 'eye') }
  else { c.rect(x + 6, top + 1, x + 8, top + 2, 'club'); c.rect(x + 8, top, x + 10, top + 1, 'club'); c.rect(x + 1, top + 4, x + 2, top + 5, 'smokeDark') }
}

/** With fewer `rows` than its own it does not get cut: the scroll gets narrow, then hides all but its eyes. */
/** Hands together before its chest and eyes shut, while chakra rises around it. */
function seal(c: Canvas, frame: number): void {
  head(c, 12, 'closed', (frame * Math.PI * 2) / 9)
  body(c, 12)
  c.rect(14, 6, 16, 9, 'wrap'); c.rect(22, 6, 24, 9, 'wrap')
  c.rect(16, 6, 22, 9, 'skin'); c.rect(18, 6, 20, 9, 'orangeDark')
  for (let k = 0; k < 5; k++) {
    const x = [6, 30, 36, 2, 40][k]!, y = 11 - ((frame * 2 + k * 3) % 8)
    c.rect(x, y, x + 2, y + 1, k % 2 === 0 ? 'air' : 'aura')
  }
}

function draw(c: Canvas, scene: Scene, rows: number, down: 2 | 3): void {
  if (scene.kind === 'seal') { seal(c, scene.frame); return }
  if (scene.kind === 'forge') { forge(c, scene.frame); return }
  if (scene.kind === 'done') { done(c, scene.frame); return }
  if (scene.kind === 'work') { work(c, scene.name, scene.frame, rows < SCRIBE.rows); return }
  const isAsleep = scene.kind === 'sleep'
  const isWriting = scene.kind === 'write'
  const isLow = rows === 2 && down === 3 // coarser dots have no room for its eyes there: then just the head
  const desk = isLow ? ROW : DESK
  const face = isLow ? peek : head
  face(c, 10, isAsleep || (scene.kind === 'rest' && scene.isBlinking) ? 'closed' : scene.kind === 'rest' && scene.isGlad ? 'happy' : 'open', isWriting ? (scene.strokes * Math.PI * 10) / CYCLE : isAsleep ? Math.floor(scene.frame / 9) : 0)
  scroll(c, scene.strokes, isWriting && scene.age < 4, desk, rows * ROW)
  const part = scene.strokes === 0 ? 0 : ((scene.strokes - 1) % PER_SIGN) + 1
  brush(c, SLOT + (isWriting ? [2, 0, 2, 0, 2][part] ?? 2 : 2), isWriting && scene.age < 2, desk)
  // a finished sign lets a little chakra go
  if (isWriting && part === PER_SIGN && scene.age < 5) for (let k = 0; k < 3; k++) {
    const y = Math.round(desk - 1 - scene.age - k * 1.5)
    if (y >= 0) c.rect(38 + ((k * 2 + scene.strokes / PER_SIGN) % 3) * 2, y, 40 + ((k * 2 + scene.strokes / PER_SIGN) % 3) * 2, y + 1, k % 2 === 0 ? 'air' : 'aura')
  }
  if (isAsleep) {
    const t = Math.floor(scene.frame / 6) % 3
    const z = (zx: number, zy: number) => { c.rect(zx, zy, zx + 3, zy + 1, 'smokeMid'); c.rect(zx + 1, zy + 1, zx + 2, zy + 2, 'smokeMid'); c.rect(zx, zy + 2, zx + 3, zy + 3, 'smokeMid') }
    if (t > 0) z(38, desk - ROW)
    if (t > 1) z(41, desk - DESK)
  }
}

const drawn = new Map<string, Run[][]>()
const worn = new Map<Dye | undefined, number>() // outfits by the order they were first worn in

/** The scene as `rows` lines of characters, 2 to its own 4, in the colors of `dye`. */
export function scribe(scene: Scene, down: 2 | 3, rows: number = SCRIBE.rows, dye?: Dye): Run[][] {
  if (!worn.has(dye)) worn.set(dye, worn.size)
  const key = JSON.stringify([scene, down, rows, worn.get(dye)])
  const known = drawn.get(key)
  if (known) return known
  const size: Size = { ...SCRIBE, down }
  const c = canvas(size, WIDE, HIGH, dye)
  draw(c, scene, rows, down)
  const lines = c.rows().slice(0, rows)
  if (drawn.size > 400) drawn.clear()
  drawn.set(key, lines)
  return lines
}
