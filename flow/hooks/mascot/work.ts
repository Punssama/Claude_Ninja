// What the small ninja does while Claude works, one scene for each kind of tool, and the short ones for
// what happens on the way. Each is 44 by 12 dots, four rows of characters, and a multiple of 9 frames
// long, one wave of the headband. A character is 2 dots by 3 and holds two colors.
import type { Busy, WorkName } from '../../types'
import type { Canvas, Ink } from './canvas'
import { body, head, HIGH } from './figure'
import type { Eyes } from './figure'

export type { Busy, WorkName }

/** `isLow`: there are words below, and only the upper rows show. */
type Draw = (c: Canvas, frame: number, isLow: boolean) => void
type Work = { length: number; draw: Draw }

const waveOf = (frame: number) => (frame * Math.PI * 2) / 9
const between = (frame: number, from: number, to: number) => frame >= from && frame <= to
const part = (frame: number, from: number, to: number) => Math.max(0, Math.min(1, (frame - from) / (to - from)))

/** The whole ninja, standing behind the border with its head at `x`. */
function stand(c: Canvas, x: number, frame: number, eyes: Eyes = 'open'): void {
  head(c, x, eyes, waveOf(frame))
  body(c, x)
}

/** An arm that ends in a light hand, from the body's edge at `x0`. */
function arm(c: Canvas, x0: number, x1: number, y: number): void {
  c.rect(x0, y, x1, y + 2, 'orange')
  c.rect(x1, y - 1, x1 + 2, y + 2, 'skin')
}

const dot = (c: Canvas, x: number, y: number, ink: Ink, wide = 1) => c.rect(Math.round(x), Math.round(y), Math.round(x) + wide, Math.round(y) + 1, ink)

/** A small cloud, 0 to 4 frames old. */
function poof(c: Canvas, x: number, y: number, age: number, size: number): void {
  if (age < 0 || age > 4) return
  const far = size * (0.5 + age * 0.16), r = size * [0.62, 0.7, 0.56, 0.38, 0.2][age]!
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.3
    c.oval(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.55 - age * 0.5, r, r * 0.72, k % 3 === 0 ? 'smokeMid' : 'smoke')
  }
  if (age < 3) c.oval(x, y, r * 1.2, r * 0.9, 'white')
}

/** Lightning from `x0` to `x1` that never takes the same way twice. */
function bolt(c: Canvas, x0: number, x1: number, y: number, seed: number, ink: Ink): void {
  let px = x0, py = y
  for (let i = 1; px < x1; i++) {
    const nx = Math.min(x1, px + 4), ny = y + [0, -3, 2, -2, 3, -1, 1, -3, 2][(i * 5 + seed * 7) % 9]!
    c.line(px, py, nx, ny, 1.2, ink)
    px = nx; py = ny
  }
}

/** A folded paper crane, 10 dots wide, its wings up or down. */
function crane(c: Canvas, x: number, y: number, isUp: boolean, isBack: boolean): void {
  const at = (dx: number, dy: number, wide: number, ink: Ink) => c.rect(isBack ? x + 10 - dx - wide : x + dx, y + dy, isBack ? x + 10 - dx : x + dx + wide, y + dy + 1, ink)
  at(8, 1, 2, 'white'); at(7, 2, 2, 'white') // head and neck
  at(2, 3, 6, 'white'); at(0, 2, 2, 'smoke')
  if (isUp) { at(4, 0, 2, 'white'); at(3, 1, 3, 'white'); at(3, 2, 4, 'smoke') } else { at(3, 4, 4, 'smoke'); at(3, 5, 2, 'smokeMid') }
}

const LINES = [38, 34, 30, 26] as const // the scroll is read from right to left

const WORKS = {
  /** Reads a hanging scroll, one line after another; the line it is at shows red. */
  read: {
    length: 36,
    draw: (c, f) => {
      const at = Math.floor(f / 9)
      stand(c, 4, f, f % 9 === 8 ? 'closed' : at < 2 ? 'open' : 'left')
      c.rect(22, 0, 44, HIGH, 'skin')
      c.rect(20, 0, 44, 1, 'bark'); c.rect(22, 11, 44, HIGH, 'bark')
      LINES.forEach((x, i) => {
        const cut = [0, 2, 1, 3][i] ?? 0
        const ink: Ink = i === at ? 'red' : 'eye'
        for (let y = 3; y < 9; y++) if ((y + cut) % 4 !== 3) c.rect(x, y, x + 1, y + 1, ink)
      })
      c.rect(18, 7, 20, 9, 'orange'); c.rect(20, 6, 22, 9, 'orangeLit')
    },
  },

  /** Looks for something with a spyglass, here and there, and finds it. */
  search: {
    length: 36,
    draw: (c, f) => {
      const up = f < 9 ? 0 : f < 18 ? 2 : f < 27 ? -1 : 1
      const isFound = f >= 30
      stand(c, 4, f, 'open')
      c.rect(16, 3, 18, 6, 'gold'); c.rect(18, 3, 24, 6, 'bark')
      c.rect(24, 3 - up, 34, 6 - up, 'wood'); c.rect(34, 3 - up, 36, 6 - up, 'gold')
      if (f % 9 > 5) c.rect(36, 3 - up, 38, 6 - up, 'air')
      c.rect(18, 6, 20, 9, 'orange'); c.rect(20, 6, 22, 9, 'orangeLit')
      if (isFound) { c.rect(40, 0, 42, 5, 'gold'); c.rect(40, 7, 42, 9, 'gold') }
      else for (let k = 0; k < 3; k++) dot(c, 38 + ((k * 3 + Math.floor(f / 3)) % 3) * 2, 8 + k, 'airFaint', 1)
    },
  },

  /** An edit: a stalk of bamboo grows, and is cut in one stroke. */
  cut: {
    length: 18,
    draw: (c, f) => {
      const top = f < 4 ? 12 - f * 4 : 0
      const stalk = () => {
        c.rect(34, 0, 38, HIGH, 'bamboo'); c.rect(34, 0, 35, HIGH, 'bambooLit')
        c.rect(34, 2, 38, 3, 'bambooDark'); c.rect(34, 8, 38, 9, 'bambooDark')
      }
      const isAbove = (x: number, y: number) => y < 7 - (x - 34) * 0.6
      if (f < 8) c.wear({ clip: (_, y) => y >= top }, stalk)
      else {
        const age = f - 8
        c.wear({ clip: (x, y) => !isAbove(x, y) }, stalk)
        if (age < 7) c.wear({ dx: 1 + age, dy: age * age * 0.35, clip: isAbove }, stalk)
        if (between(age, 1, 7)) for (let k = 0; k < 4; k++) dot(c, 29 + k * 4 - age * (k % 2), 1 + age + (k * 5) % 4, 'leaf', 2)
      }
      stand(c, 6, f, between(f, 5, 6) ? 'closed' : 'open')
      c.rect(20, 7, 22, 9, 'orange')
      if (f < 7) { c.line(23, 7, 27, -1, 1.7, 'edge'); c.rect(22, 6, 24, 9, 'skin'); c.rect(21, 6, 26, 7, 'gold') }
      else {
        c.line(24, 8, 32, 10.4, 1.6, 'edge'); c.rect(22, 6, 24, 9, 'skin')
        if (f < 10) { c.line(25, 0, 42, 7, f === 7 ? 2.4 : 1.2, f === 7 ? 'white' : 'air'); if (f === 7) c.line(33, 2, 43, 8, 1.6, 'air') }
      }
    },
  },

  /** A command: hand seals, a spark that grows, and lightning. */
  seal: {
    length: 18,
    draw: (c, f) => {
      stand(c, 6, f, between(f, 1, 7) ? 'closed' : 'open')
      const isLoose = f >= 9
      if (isLoose) { arm(c, 20, 24, 7) } else {
        // two hands before the mask, a new sign every three frames
        c.rect(8, 6, 18, 9, 'orangeLit'); c.rect(12, 6, 14, 9, 'orange')
        if (Math.floor(f / 3) % 2 === 0) c.rect(12, 4, 14, 6, 'orangeLit'); else { c.rect(10, 5, 12, 6, 'orangeLit'); c.rect(14, 5, 16, 6, 'orangeLit') }
        for (let k = 0; k < 6; k++) {
          const t = ((f * 0.13 + k / 6) % 1), a = k * 1.9 + 0.5
          dot(c, 13 + Math.cos(a) * 20 * (1 - t), 7 + Math.sin(a) * 6 * (1 - t), k % 2 === 0 ? 'air' : 'aura', 2)
        }
      }
      if (between(f, 9, 15)) {
        bolt(c, 26, 26 + 18 * part(f, 8, 11), 6, f, 'aura')
        if (f < 14) bolt(c, 26, 26 + 18 * part(f, 8, 11), 6, f + 4, 'white')
        c.oval(27, 6.5, 2, 2, 'white')
      }
      if (between(f, 11, 17)) for (let k = 0; k < 4; k++) dot(c, 40 + ((k * 3 + f) % 4), 1 + ((k * 4 + f * 2) % 10), f > 14 ? 'auraFaint' : 'air')
    },
  },

  /** The web: a paper crane flies out with a letter, and comes back with the answer. */
  crane: {
    length: 36,
    draw: (c, f) => {
      const isBack = f >= 20
      const out = isBack ? 1 - part(f, 20, 32) : part(f, 3, 15)
      stand(c, 4, f, between(f, 32, 35) ? 'happy' : 'open')
      if (between(f, 3, 15) || between(f, 20, 32)) {
        c.wear({ dx: Math.round(20 + out * 26), dy: Math.round(3 - Math.sin(out * 2.2) * 3) }, () => crane(c, 0, 0, Math.floor(f / 2) % 2 === 0, isBack))
      }
      const holds = f < 3 || f > 32
      arm(c, 18, 21, holds ? 7 : 6)
      if (holds) { crane(c, 22, 2, false, f > 32); if (f > 32) c.rect(24, 8, 30, 11, 'plate') }
      if (between(f, 16, 19)) for (let k = 0; k < f - 15; k++) c.rect(28 + k * 4, 5, 30 + k * 4, 6, 'smokeMid')
    },
  },

  /** A commit: the scroll gets its seal. */
  stamp: {
    length: 27,
    draw: (c, f) => {
      const isDown = between(f, 9, 12)
      stand(c, 4, f, f > 14 ? 'happy' : isDown ? 'closed' : 'open')
      c.rect(20, 9, 44, HIGH, 'skin'); c.rect(22, 6, 42, 9, 'skin')
      for (const [x, wide] of [[24, 4], [30, 2]] as const) c.rect(x, 7, x + wide, 8, 'eye')
      for (const [x, wide] of [[22, 2], [26, 4]] as const) c.rect(x, 10, x + wide, 11, 'eye')
      if (f > 12) { c.rect(34, 6, 40, HIGH, 'red'); c.rect(35, 7, 39, 8, 'skin'); c.rect(35, 9, 36, 11, 'skin'); c.rect(38, 9, 39, 11, 'skin'); c.rect(36, 10, 38, 11, 'skin') }
      const y = f < 7 ? 0 : f < 9 ? (f - 6) : isDown ? 3 : f < 16 ? 3 - (f - 12) : -9
      if (y > -5) { c.rect(34, y - 1, 40, y + 3, 'bark'); c.rect(34, y + 2, 40, y + 3, 'red'); c.rect(32, y, 34, y + 3, 'orangeLit'); if (y >= 0) c.line(19, 7, 32, y + 1.5, 1.6, 'orange') }
      if (between(f, 13, 18)) for (const [x, py] of [[31, 4], [42, 4], [33, 3], [41, 2]] as const) dot(c, x + (x > 36 ? 1 : -1) * (f - 13) * 0.4, py - (f - 13) * 0.4, 'gold')
    },
  },

  /** After a long march: both arms up, and paper streamers. */
  cheer: {
    length: 36,
    draw: (c, f) => {
      const hop = [0, 1, 2, 2, 1, 0, 0, 0, 0][f % 9]!
      c.wear({ dy: 1 - hop }, () => {
        stand(c, 15, f, 'happy')
        c.rect(11, 5, 15, 7, 'orange'); c.rect(9, 2, 12, 6, 'orangeLit')
        c.rect(29, 5, 33, 7, 'orange'); c.rect(32, 2, 35, 6, 'orangeLit')
      })
      const inks: Ink[] = ['gold', 'heart', 'air', 'leaf', 'oniLit']
      for (let k = 0; k < 14; k++) {
        const x = (k * 17 + 3) % 44, y = ((f * (0.5 + (k % 3) * 0.12) + k * 4.7) % 15) - 2
        if (x < 7 || x > 36 || y < 0) dot(c, x + Math.sin(f * 0.5 + k) * 1.2, y, inks[k % 5]!, 1 + (Math.floor(f / 3 + k) % 2))
      }
    },
  },

  /** Leads its shadow clones with a war fan. */
  fan: {
    length: 18,
    draw: (c, f) => {
      const turn = Math.sin(waveOf(f) / 2) // -1 to 1 and back once in the scene
      stand(c, 6, f, 'open')
      const x = 31 + turn * 4, y = 4 - Math.abs(turn) * 0.6
      arm(c, 20, 23, 7)
      c.line(25, 8, x, y, 1.4, 'bark')
      c.oval(x, y, 5.4, 4.2, 'red'); c.oval(x, y, 2.3, 1.9, 'plate')
      if (between(f % 9, 2, 5)) for (let k = 0; k < 3; k++) c.rect(39 + (k % 2), 1 + k * 3, 42 + (k % 2), 2 + k * 3, 'air')
    },
  },

  /** A tool failed: down it goes, and up again. */
  tumble: {
    length: 27,
    draw: (c, f, isLow) => {
      const drop = isLow || f < 2 ? 0 : f < 5 ? (f - 1) * 2 : f < 17 ? 6 : f < 20 ? 3 : 0
      const eyes: Eyes = f < 3 ? 'wide' : f < 15 ? 'dizzy' : f < 20 ? 'closed' : 'open'
      c.wear({ dy: drop, dx: between(f, 14, 17) ? (f % 2) * 2 - 1 : 0 }, () => stand(c, 12, f < 5 ? f : 5, eyes))
      if (between(f, 5, 14)) for (let k = 0; k < 3; k++) {
        const a = f * 0.55 + (k * Math.PI * 2) / 3
        dot(c, 19 + Math.cos(a) * 9, 3 + Math.sin(a) * 1.8, 'gold', 2)
      }
      if (between(f, 3, 6)) for (const side of [-1, 1]) c.oval(19 + side * (10 + f), 11, 2.4, 1.4, 'smokeMid')
      if (f >= 20) {
        // the fist goes up
        c.rect(26, 5, 28, 9, 'orange'); c.rect(26, 2, 30, 5, 'orangeLit')
        if (f < 25) for (const [x, y] of [[32, 1], [33, 4], [31, 7]] as const) c.rect(x, y, x + 3, y + 1, 'gold')
      }
    },
  },

  /** Tests passed: a throwing star in the middle of the target. */
  target: {
    length: 27,
    draw: (c, f) => {
      const isHit = f >= 11
      const shake = between(f, 11, 15) ? (f % 2) * 2 - 1 : 0
      stand(c, 4, f, isHit ? 'happy' : 'open')
      const up = f < 4 ? 12 - f * 3 : 0
      c.wear({ dx: shake, dy: up }, () => {
        c.rect(36, 9, 38, HIGH, 'bark')
        c.oval(37, 5, 6.6, 5.2, 'white'); c.oval(37, 5, 4.8, 3.8, 'red'); c.oval(37, 5, 2.6, 2.1, 'white')
      })
      if (between(f, 7, 9)) arm(c, 18, 22, 6); else c.rect(18, 7, 20, 9, 'orange')
      const star = (x: number, y: number, isFlat: boolean, ink: Ink) => { if (isFlat) { c.rect(x - 2, y, x + 3, y + 1, ink); c.rect(x, y - 2, x + 1, y + 3, ink) } else for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] as const) c.rect(x + dx, y + dy, x + dx + 1, y + dy + 1, ink) }
      if (between(f, 8, 10)) star(24 + (f - 8) * 5, 5, f % 2 === 0, 'edge')
      if (isHit) star(37 + shake, 5, true, 'ironDark')
      if (between(f, 11, 19)) for (let k = 0; k < 6; k++) {
        const a = k * 1.05, far = 7 + (f - 11) * 0.8
        dot(c, 37 + Math.cos(a) * far, 5 + Math.sin(a) * far * 0.62, k % 2 === 0 ? 'gold' : 'fireYellow')
      }
    },
  },

  /** The conversation is being compacted: a long scroll is rolled up. */
  roll: {
    length: 27,
    draw: (c, f) => {
      const x = Math.round((40 - 24 * part(f, 1, 17)) / 2) * 2 // where the roll is
      head(c, 10, between(f, 18, 24) ? 'happy' : 'open', waveOf(f))
      if (f < 20) {
        c.rect(4, 6, x, HIGH, 'skin'); c.rect(2, 6, 4, HIGH, 'wood'); c.rect(0, 7, 2, 11, 'bark')
        for (let k = 0; k * 6 + 8 < x - 2; k++) for (const [dx, dy] of [[0, 1], [2, 1], [1, 2], [0, 3], [3, 3]] as const) c.rect(6 + k * 6 + dx, 7 + dy, 7 + k * 6 + dx, 8 + dy, 'eye')
        c.rect(x, 5, x + 4, HIGH, 'wood'); c.rect(x + 1, 6, x + 3, 11, f % 4 < 2 ? 'bark' : 'barkDark')
        c.rect(x + 4, 6, x + 6, 9, 'orangeLit')
      } else {
        body(c, 10)
        c.rect(16, 6, 32, 10, 'skin'); c.rect(14, 6, 16, 10, 'bark'); c.rect(32, 6, 34, 10, 'bark'); c.rect(22, 6, 26, 10, 'red')
      }
    },
  },

  /** A quiet cup of tea between two turns. */
  tea: {
    length: 72,
    draw: (c, f) => {
      const isSip = between(f, 38, 50)
      head(c, 8, isSip || between(f, 20, 21) ? 'closed' : 'open', Math.floor(f / 6))
      body(c, 8)
      const y = isSip ? 4 : 7
      c.rect(22, y + 1, 24, y + 3, 'orangeLit')
      c.rect(24, y, 32, y + 4, 'edge'); c.rect(24, y, 32, y + 1, 'leaf'); c.rect(26, y + 4, 30, y + 5, 'smokeMid')
      if (!isSip) for (let k = 0; k < 2; k++) {
        const t = ((f / 18 + k / 2) % 1)
        dot(c, 26 + k * 3 + Math.sin(f * 0.35 + k * 2) * 1.2, 6 - t * 6, t < 0.6 ? 'smokeMid' : 'smokeDark', 1)
      }
    },
  },

  /** Kawarimi, when it is clicked: smoke, a log, smoke, and a laugh. */
  vanish: {
    length: 36,
    draw: (c, f) => {
      if (f < 2 || f > 23) stand(c, 12, f, f > 23 ? 'happy' : 'wide')
      else {
        c.rect(14, 1, 26, HIGH, 'bark'); c.rect(22, 1, 26, HIGH, 'barkDark')
        c.rect(14, 1, 26, 3, 'wood'); c.rect(17, 1, 21, 2, 'bark')
        for (const [x, y] of [[16, 5], [18, 9], [20, 6]] as const) c.rect(x, y, x + 1, y + 2, 'barkDark')
        c.rect(26, 4, 30, 6, 'bark'); c.rect(30, 2, 34, 5, 'leaf')
        if (between(f, 11, 17)) { c.rect(38, 0, 42, 2, 'gold'); c.rect(40, 2, 42, 4, 'gold'); c.rect(38, 4, 40, 6, 'gold'); c.rect(38, 7, 40, 9, 'gold') }
      }
      poof(c, 20, 6, f - 1, 11); poof(c, 20, 6, f - 22, 11)
      if (f > 26) { c.rect(26, 7, 28, 9, 'orange'); c.rect(28, 5, 32, 8, 'orangeLit'); c.rect(28, 2, 29, 5, 'orangeLit'); c.rect(31, 2, 32, 5, 'orangeLit') }
    },
  },

  /** Hello. */
  wave: {
    length: 18,
    draw: (c, f) => {
      stand(c, 10, f, 'happy')
      const x = f % 6 < 3 ? 27 : 29
      c.line(24, 8, x + 1, 5, 2, 'orange'); c.rect(x, 1, x + 4, 4, 'orangeLit')
      if (f % 6 < 3) { c.rect(34, 0, 35, 2, 'gold'); c.rect(35, 4, 37, 5, 'gold') } else { c.rect(36, 1, 38, 2, 'gold'); c.rect(35, 5, 36, 7, 'gold') }
    },
  },
} satisfies Record<WorkName, Work>

export const CLONE = { columns: 5, rows: 3 } as const

/** A shadow clone, one for each helper Claude sent out: its head over the border, and what it works with. 10 by 9 dots. */
export function clone(c: Canvas, busy: Busy, frame: number): void {
  const at = frame % 9
  c.rect(0, 0, 10, 1, 'eye'); c.rect(0, 1, 10, 3, 'redDark'); c.rect(4, 1, 6, 3, 'plateMid')
  c.rect(0, 3, 10, 5, 'orangeDark'); c.rect(0, 5, 10, 6, 'eye')
  if (frame % 36 > 33) { c.rect(2, 4, 4, 5, 'eye'); c.rect(6, 4, 8, 5, 'eye') }
  else { c.rect(2, 3, 4, 5, 'eye'); c.rect(6, 3, 8, 5, 'eye'); c.rect(2, 4, 3, 5, 'smokeMid'); c.rect(6, 4, 7, 5, 'smokeMid') }
  c.rect(0, 6, 10, 9, 'orangeDark')
  if (busy === 'read') { c.rect(0, 6, 10, 9, 'skin'); for (let k = 0; k < 2; k++) c.rect(1 + k * 5, 7, 4 + k * 5, 8, k === (at < 5 ? 0 : 1) ? 'red' : 'eye') }
  else if (busy === 'search') { c.rect(4, 6, 8, 9, 'bark'); c.rect(8, 6, 10, 9, at > 5 ? 'air' : 'gold') }
  else if (busy === 'cut') { if (at < 5) c.line(8.5, 0, 8.5, 8, 1.4, 'edge'); else c.rect(2, 7, 10, 8, at === 5 ? 'white' : 'edge') }
  else if (busy === 'crane') { const y = at < 5 ? 6 : 5; c.rect(2, y + 1, 8, y + 2, 'white'); c.rect(4, at < 5 ? y : y + 2, 6, at < 5 ? y + 1 : y + 3, 'white'); c.rect(8, y, 10, y + 1, 'white') }
  else if (busy === 'stamp' || busy === 'fan') { c.rect(0, 6, 10, 9, 'skin'); if (at > 4) c.rect(6, 6, 10, 9, 'red') }
  else if (busy === 'seal') { c.rect(4, 6, 6, 9, 'orange'); for (let k = 0; k < 3; k++) dot(c, (k * 5 + frame * 2) % 10, 6 + ((k * 2 + frame) % 3), k % 2 === 0 ? 'air' : 'aura', 2) }
  else c.rect(0, 7, 10, 8, 'redDark')
}

/** The cloud in which someone comes and goes, 0 to 4 frames old, in a place `wide` dots across. */
export const puff = (c: Canvas, age: number, wide: number): void => poof(c, wide / 2, 5, age, wide * 0.42)

export const WORK_NAMES = Object.keys(WORKS) as WorkName[]
export const lengthOf = (name: WorkName): number => WORKS[name].length
export const work = (c: Canvas, name: WorkName, frame: number, isLow = false): void => (WORKS[name] as Work).draw(c, frame % WORKS[name].length, isLow)
