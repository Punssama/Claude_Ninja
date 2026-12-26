// What everybody does in the hall, picture by picture: a loop for each kind of work, and some that are
// played once. A step is an eighth of a second. Loops are short, for every picture is kept and used again.
import type { Busy } from '../../types'
import { ninja } from './ninja'
import type { Look, Pose } from './ninja'
import * as things from './things'
import { floating, standing } from './things'
import type { Item } from './things'

export type Kind = 'cushion' | 'desk' | 'stamp' | 'cabinet' | 'window' | 'bamboo' | 'circle' | 'target' | 'dummy' | 'post' | 'hearth' | 'table' | 'floor'
/** A place to work at: where the ninja stands, between its feet. */
export type Station = { kind: Kind; x: number; y: number }
export type ActName = Busy | 'ponder' | 'scout' | 'hello' | 'roll' | 'target' | 'tumble' | 'cheer' | 'wait' | 'kata' | 'dummy' | 'tea' | 'sleep' | 'sweep' | 'stand'
  | 'muster' | 'guard' // in a war

const place = (pose: Pose, look: Look, x: number, y: number, z = y): Item => { const { sprite, dx, dy } = ninja(pose, look); return { sprite, x: Math.round(x + dx), y: Math.round(y + dy), z } }
const wave = (f: number) => Math.floor(f / 2) % 4
const within = (f: number, from: number, to: number) => f >= from && f <= to

/** What stands at a station while nobody uses it. */
export function atRest({ kind, x, y }: Station, frame: number): Item[] {
  switch (kind) {
    case 'cushion': return [standing(things.cushion(), x, y + 3, y - 1)]
    // a seat behind each desk
    case 'desk': return [standing(things.cushion(), x, y - 7, y + 7), standing(things.desk('scroll', 0), x, y + 8)]
    case 'stamp': return [standing(things.cushion(), x, y - 7, y + 7), standing(things.desk('paper', 0), x, y + 8)]
    case 'bamboo': return [standing(things.bamboo(0), x + 20, y + 3)]
    case 'circle': return [floating(things.circle(0), x, y, 0)]
    case 'target': return [standing(things.target(0), x + 58, y + 1)]
    case 'dummy': return [standing(things.dummy(0), x + 20, y + 3)]
    case 'post': return [standing(things.post(0), x + 20, y + 3)]
    case 'table': return [standing(things.table(), x, y + 2)]
    case 'hearth': return [standing(things.fire(frame), x, y - 6, y - 4)]
    default: return []
  }
}

type Act = { length: number; draw: (f: number, look: Look, at: Station) => Item[] }
const signs: readonly Pose[] = [{ left: [-2, 0], right: [2, 0] }, { left: [-1, -3], right: [2, 1] }, { left: [-3, 1], right: [1, -2] }]

const ACTS: Record<ActName, Act> = {
  /** Sits before the scroll and thinks; it rises a little from its cushion. */
  think: {
    length: 48,
    draw: (f, look, { x, y }) => {
      const up = [0, 1, 2, 1][(f >> 1) % 4] as number
      return [
        standing(things.cushion(), x, y + 3, y - 1), floating(things.aura(f >> 1), x, y - 14, y - 0.5),
        place({ legs: 'sit', eyes: 'closed', left: [-2, 1], right: [2, 1], wave: wave(f) }, look, x, y - 1 - up, y),
        ...(f % 24 < 18 ? [things.said(things.bubble(String(1 + Math.floor((f % 24) / 6)) as '1'), x + 17, y - 21)] : []),
      ]
    },
  },
  /** Between two tools: it stands where it is and thinks. */
  ponder: {
    length: 24,
    draw: (f, look, { x, y }) => [place({ wave: wave(f), eyes: f === 21 ? 'closed' : 'open', right: [3, -5], left: [-3, 1] }, look, x, y), things.said(things.bubble(String(1 + Math.floor(f / 8)) as '1'), x + 15, y - 21)],
  },
  /** Looks for something with a spyglass, where no cabinet is free. */
  scout: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const isLeft = f >= 12, hand = [12, -7 - (f % 12 > 5 ? 2 : 0)] as const
      return [place({ face: isLeft ? 'left' : 'right', hold: 'glass', right: isLeft ? [-14, hand[1]] : hand, left: isLeft ? [-8, 1] : [2, 1], wave: wave(f) }, look, x, y), ...(f % 12 > 8 ? [things.said(things.bubble('!'), x + (isLeft ? -14 : 14), y - 23)] : [])]
    },
  },
  read: {
    length: 36,
    draw: (f, look, { x, y }) => [
      place({ eyes: f % 18 === 17 ? 'closed' : 'down', wave: wave(f), left: [-8, 4], right: [f % 6 < 3 ? 6 : 3, 4], face: f % 18 < 9 ? 'front' : 'left' }, look, x, y - 5),
      standing(things.desk('scroll', Math.floor(f / 3)), x, y + 8),
    ],
  },
  /** Pulls out one small drawer after another. */
  search: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const turn = Math.floor(f / 6), g = f % 6, [dx, dy] = [[-9, -32], [10, -24], [-10, -23], [9, -33]][turn] as [number, number]
      const isOut = g > 1 && g < 5
      return [
        ...(isOut ? [standing(things.drawer(), x + dx, y + dy + 8, y - 9)] : []),
        place({ face: 'back', left: dx < 0 ? [-9, g < 5 ? -11 : -4] : [-10, 2], right: dx > 0 ? [9, g < 5 ? -11 : -4] : [10, 2], wave: wave(f) }, look, x + (dx > 0 ? 2 : -2), y),
        ...(isOut ? [floating(things.sheetOfPaper(g), x + dx * (1.2 + (g - 2) * 0.35), y + dy - 2 + (g - 2) * (g - 2) * 3, y + 2)] : []),
        ...(turn === 3 && g > 1 ? [things.said(things.bubble('!'), x - 16, y - 20)] : []),
      ]
    },
  },
  /** An edit is a cut through bamboo. */
  cut: {
    length: 12,
    draw: (f, look, { x, y }) => {
      const pose: Pose = f < 3 ? { legs: 'wide', left: [5, -9], right: [9, -10], sword: 125 - f * 5 } : f < 6 ? { legs: 'wide', left: [6, 0], right: [11, -1], sword: 24, dip: 1 } : { left: [5, 1], right: [10, 1], sword: f < 10 ? 8 : 60 }
      return [
        place({ face: 'right', wave: wave(f), ...pose }, look, x - 6 + (within(f, 3, 5) ? 3 : 0), y, y + 4),
        standing(things.bamboo(f < 3 ? 0 : f < 9 ? f - 2 : f - 2), x + 20, y + 3),
        ...(within(f, 3, 5) ? [floating(things.slash(f - 3), x + 14, y - 14, y + 5)] : []),
      ]
    },
  },
  /** A command is lightning out of the circle. */
  seal: {
    length: 16,
    draw: (f, look, { x, y }) => {
      const isLoose = f >= 9 && f < 14, glow = isLoose ? 3 : f < 4 || f > 14 ? 1 : 2
      return [
        floating(things.circle(glow), x, y, 0),
        ...(isLoose ? [standing(things.bolts(f), x, y - 2, y - 3)] : []),
        place(isLoose ? { left: [-13, -7], right: [13, -7], eyes: 'wide', legs: 'wide', wave: f % 4 } : { ...signs[Math.floor(f / 3) % 3], eyes: 'closed', wave: wave(f) }, look, x, y - (isLoose ? 2 : 0)),
        ...(isLoose && f % 2 === 0 ? [floating(things.spark(f, 0x8fd8f5), x, y - 34, y + 2)] : []),
      ]
    },
  },
  /** The web: a paper crane flies out of the window, and comes back with an answer. */
  crane: {
    length: 32,
    draw: (f, look, { x, y }) => {
      const isBack = f > 17, t = within(f, 4, 11) ? (f - 4) / 7 : within(f, 18, 25) ? 1 - (f - 18) / 7 : -1
      const isHeld = f < 4 || f > 25
      return [
        place({ face: isHeld ? 'right' : 'back', eyes: f > 25 ? 'happy' : 'open', right: isHeld ? [12, -8] : f < 7 ? [11, -13] : [10, 2], left: [-10, 2], wave: wave(f) }, look, x, y),
        ...(isHeld ? [floating(things.crane(0, f % 4 < 2, f > 25), x + 14, y - 22, y + 2)] : t >= 0 ? [floating(things.crane(t < 0.4 ? 0 : t < 0.75 ? 1 : 2, f % 2 === 0, isBack), x + 14 + Math.sin(t * 2.6) * 12, y - 22 - t * 22, y - 8 + (1 - t) * 10)] : []),
        ...(f > 26 ? [things.said(things.bubble('!'), x - 12, y - 22)] : []),
      ]
    },
  },
  /** A commit gets its red seal. */
  stamp: {
    length: 20,
    draw: (f, look, { x, y }) => {
      const isDown = within(f, 7, 9), isDone = f > 7, lift = f < 5 ? 14 : f < 7 ? 20 : isDown ? 0 : 16
      return [
        place({ eyes: f > 10 ? 'happy' : f > 4 && f < 10 ? 'closed' : 'open', right: [6, f < 5 ? -2 : f < 7 ? -12 : isDown ? 3 : -4], left: [-8, 4], wave: wave(f) }, look, x, y - 5 + (isDown ? 1 : 0)),
        standing(things.desk(isDone ? 'sealed' : 'paper', Math.floor(f / 2)), x, y + 8 + (f === 7 ? 1 : 0)),
        ...(f < 14 ? [standing(things.seal(), x + 6, y - 1 - lift, y + 9)] : []),
        ...(within(f, 7, 9) ? [floating(things.spark(f - 7), x + 6, y - 4, y + 10)] : []),
      ]
    },
  },
  /** Sends out helpers: it points, and they go. */
  fan: {
    length: 16,
    draw: (f, look, { x, y }) => [
      standing(things.cushion(), x, y + 3, y - 1),
      place({ ...(f < 6 ? { left: [-2, -1], right: [2, -1], eyes: 'closed' as const } : f < 11 ? { right: [15, -4], left: [-10, 1] } : { left: [-15, -4], right: [10, 1] }), face: f < 6 ? 'front' : f < 11 ? 'right' : 'left', wave: wave(f) }, look, x, y - 1),
      ...(within(f, 6, 7) || within(f, 11, 12) ? [floating(things.puff(f % 2 === 0 ? 3 : 4, true), x + (f < 10 ? 18 : -18), y - 12, y + 2)] : []),
    ],
  },
  /** The conversation is made shorter: a long scroll is rolled up. */
  roll: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const far = f < 18 ? Math.floor(f / 3) : 6
      return [
        standing(things.longScroll(far), x - 6, y + 9, 1),
        place(far < 6 ? { face: 'left', left: [-10, 5], right: [-6, 5], legs: f % 2 === 0 ? 'one' : 'two', dip: 1, wave: f % 4 } : { eyes: 'happy', left: [-12, -8], right: [12, -8], wave: f % 4 }, look, x + 40 - far * 9, y + 5),
      ]
    },
  },
  /** The tests passed: a star in the middle of the target. */
  target: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const isHit = f >= 7
      return [
        place(f < 3 ? { face: 'right', right: [-4, -10], left: [6, 0], legs: 'wide' } : f < 6 ? { face: 'right', right: [15, -2], left: [-8, 2], legs: 'wide' } : { face: 'right', eyes: 'happy', left: [-12, -9], right: [12, -9], legs: f % 6 < 3 ? 'air' : 'stand' }, look, x - 6, y - (isHit && f % 6 < 3 ? 4 : 0)),
        standing(things.target(isHit ? 1 : 0, within(f, 7, 10) ? (f % 2) * 2 - 1 : 0), x + 58, y + 1),
        ...(within(f, 3, 6) ? [floating(things.star(f), x + 12 + (f - 3) * 14, y - 16 - (f - 3) * 2, y + 3)] : []),
        ...(within(f, 7, 12) ? [floating(things.spark(f), x + 58, y - 23, y + 3)] : []),
        ...(isHit ? [things.said(things.bubble('v'), x + 8, y - 24)] : []),
      ]
    },
  },
  /** A tool failed: it falls, sees stars, and gets up again. */
  tumble: {
    length: 24,
    draw: (f, look, { x, y }) => {
      if (f < 3) return [place({ eyes: 'wide', left: [-13, -6], right: [13, -6], legs: 'air' }, look, x, y - 4 - f), things.said(things.bubble('x'), x + 15, y - 22)]
      if (f < 16) return [place({ isLying: true, eyes: 'dizzy', legs: f % 4 < 2 ? 'one' : 'two' }, look, x, y + 1), floating(things.dizzy(f), x, y - 4, y + 2), ...(f < 6 ? [floating(things.puff(f, false), x, y - 2, y + 3)] : []), things.said(things.bubble('x'), x + 16, y - 20)]
      return [place(f < 19 ? { eyes: 'closed', legs: 'sit', wave: wave(f) } : { eyes: 'open', right: [12, -9], left: [-10, 2], wave: wave(f) }, look, x, y)]
    },
  },
  cheer: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const up = [0, 3, 5, 5, 3, 0][f % 6] as number
      return [place({ eyes: 'happy', left: [-12, -10], right: [12, -10], legs: up > 0 ? 'air' : 'stand', wave: f % 4 }, look, x, y - up), floating(things.confetti(f), x, y - 22, y + 2)]
    },
  },
  /** Claude needs the person. */
  wait: {
    length: 16,
    draw: (f, look, { x, y }) => [
      place({ eyes: f % 16 === 15 ? 'closed' : 'open', right: f % 4 < 2 ? [12, -11] : [15, -8], left: [-10, 2], wave: wave(f) }, look, x, y),
      things.said(things.bubble('?', f % 8 < 4), x - 13, y - 21),
    ],
  },
  hello: {
    length: 16,
    draw: (f, look, { x, y }) => [place({ eyes: 'happy', right: f % 4 < 2 ? [12, -11] : [15, -8], left: [-10, 2], wave: wave(f) }, look, x, y - (f < 4 ? 2 : 0)), things.said(things.bubble('heart', f % 8 < 4), x - 13, y - 21)],
  },
  /** Alone on the mats: punches, a kick, a block and a bow. */
  kata: {
    length: 48,
    draw: (f, look, { x, y }) => {
      const g = f % 24, side = f < 24 ? 1 : -1, face = side > 0 ? 'right' as const : 'left' as const
      const hands = (near: readonly [number, number], far: readonly [number, number]): Pose => (side > 0 ? { right: near, left: far } : { left: [-near[0], near[1]], right: [-far[0], far[1]] })
      const pose: Pose = g < 4 ? { legs: 'wide', ...hands([7, 0], [3, 2]) } : g < 6 ? { legs: 'wide', ...hands([16, -1], [0, 2]) } : g < 8 ? { legs: 'wide', ...hands([7, 1], [3, 0]) } : g < 10 ? { legs: 'wide', ...hands([16, -3], [0, 1]) } : g < 12 ? { ...hands([8, -2], [2, 0]) }
        : g < 15 ? { legs: 'kick', ...hands([9, -6], [-3, 0]) } : g < 18 ? { ...hands([10, -9], [2, 1]), legs: 'wide' } : { left: [-2, 0], right: [2, 0], eyes: g > 19 ? 'closed' : 'open', dip: g > 19 ? 1 : 0 }
      const isBow = g >= 18
      return [place({ ...(isBow ? {} : { face }), wave: g < 18 ? f % 4 : wave(f), ...pose }, look, x + (g < 4 ? 0 : g < 18 ? side * 3 : 0), y), ...(g === 4 || g === 8 || g === 12 ? [floating(things.spark(1, 0xffffff), x + side * 24, y - (g === 12 ? 3 : 9), y + 2)] : [])]
    },
  },
  dummy: {
    length: 16,
    draw: (f, look, { x, y, kind }) => {
      const g = f % 8, isKick = f >= 8, isHit = g === 3 || g === 4 || (!isKick && g === 6)
      return [
        place(isKick ? (isHit ? { face: 'right', legs: 'kick', right: [8, -4], left: [0, 0] } : { face: 'right', legs: 'wide', right: [8, -3], left: [3, 0] }) : g === 3 || g === 4 ? { face: 'right', legs: 'wide', right: [14, -2], left: [2, 1] } : g === 6 ? { face: 'right', legs: 'wide', right: [4, 1], left: [13, -1] } : { face: 'right', legs: 'wide', right: [7, -1], left: [4, 1], wave: wave(f) }, look, x - 2, y),
        standing(kind === 'post' ? things.post(isHit ? 1 : 0) : things.dummy(isHit ? 1 : 0), x + 22, y + 3), ...(isHit ? [floating(things.spark(g), x + 15, y - (isKick ? 6 : 12), y + 5)] : []),
      ]
    },
  },
  tea: {
    length: 32,
    draw: (f, look, { x, y, kind }) => {
      const isSip = within(f, 16, 21)
      return [kind === 'table' ? standing(things.table(), x, y + 2) : standing(things.fire(f), x, y - 6, y - 4), place({ legs: 'sit', hold: 'cup', right: isSip ? [2, -4] : [4, 0], left: isSip ? [-2, -3] : [-2, 1], eyes: isSip || f > 24 ? 'happy' : 'open', wave: wave(f) }, look, x - 27, y), ...(isSip ? [] : [floating(things.steam(Math.floor(f / 2)), x - 20, y - 19, y + 1)])]
    },
  },
  sleep: { length: 12, draw: (f, look, { x, y }) => [place({ legs: 'sit', eyes: 'closed', left: [-3, 2], right: [3, 2], dip: f % 12 < 6 ? 0 : 1, wave: 0 }, look, x, y), floating(things.snore(Math.floor(f / 4)), x + 17, y - 22, y + 1)] },
  sweep: {
    length: 16,
    draw: (f, look, { x, y }) => {
      const go = Math.round(Math.sin((f / 16) * Math.PI * 2) * 5)
      return [place({ hold: 'broom', right: [11 + (f % 4 < 2 ? 0 : 3), 0], left: [6, 1], legs: f % 4 < 2 ? 'one' : 'two', wave: wave(f), face: 'right' }, look, x + go, y), ...(f % 4 > 1 ? [floating(things.steam(f), x + 21 + go, y - 3, y + 1)] : [])]
    },
  },
  /** A war begins: the general raises the sword. */
  muster: {
    length: 24,
    draw: (f, look, { x, y }) => {
      const isUp = f >= 6 && f < 20
      const pose: Pose = f < 3 ? { left: [-3, 2], right: [4, 1] }
        : isUp ? { legs: 'wide', eyes: 'wide', left: [-11, 2], right: [12, -9], sword: 82 }
        : { left: [-6, 2], right: [12, 0], sword: f < 6 ? 30 : 60 }
      const isLit = f >= 6 && f < 12
      return [
        place({ wave: f % 4, ...pose }, look, x, y),
        ...(isLit ? [floating(things.spark(f), x + 15, y - 38, y + 2)] : []),
      ]
    },
  },
  /** Stands ready, the sword at its side, and looks about now and then. */
  guard: {
    length: 48,
    draw: (f, look, { x, y }) => {
      const pose: Pose = {
        face: within(f, 24, 31) ? 'left' : within(f, 36, 43) ? 'right' : 'front',
        eyes: f % 16 === 13 ? 'closed' : 'open',
        left: [-10, 3], right: [12, 2], sword: 80, wave: wave(f),
      }
      return [place(pose, look, x, y)]
    },
  },
  stand: { length: 16, draw: (f, look, { x, y }) => [place({ wave: wave(f), eyes: f === 13 ? 'closed' : 'open' }, look, x, y)] },
}
export const lengthOf = (name: ActName): number => ACTS[name].length
export const act = (name: ActName, frame: number, look: Look, at: Station): Item[] => ACTS[name].draw(frame % ACTS[name].length, look, at)
/** On its way from one place to another. */
export const running = (frame: number, look: Look, x: number, y: number, isLeft: boolean): Item[] => [place({ face: isLeft ? 'left' : 'right', legs: frame % 2 === 0 ? 'one' : 'two', left: isLeft ? [5, -1] : [-13, 0], right: isLeft ? [13, 0] : [-5, -1], wave: frame % 4, dip: frame % 2 }, look, x, y)]
