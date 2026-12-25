// What the ninja does. An act is a number of frames and a way to draw each one; every length is a
// multiple of 9, the frames in one wave of the headband, so acts follow each other without a jump.
import type { OutfitName, PetName } from '../../types'
import { flames, foe, GROUND, log, mark, ninja, shadow, shuriken, smoke } from './actors'
import type { Foe, Pose } from './actors'
import { canvas } from './canvas'
import type { Canvas, Ink, Run, Size } from './canvas'
import { dyeOf } from './outfits'
import { arrow, bigToad, companion, love, moon, noodles, splash, TOAD_BACK, tongue, waterDragon } from './summons'

type Draw = (c: Canvas, frame: number, who: Foe, friend: PetName) => void
/** `hasFoe` and `hasFriend`: it looks different with another enemy, or another companion. */
type Act = { length: number; hasFoe?: true; hasFriend?: true; draw: Draw }

const MIDDLE = 72 // where the ninja stands
const FRONT = 150 // where an enemy stops
const beatOf = (frame: number) => (frame * Math.PI * 2) / 9
const between = (frame: number, from: number, to: number) => frame >= from && frame <= to
/** 0 before `from`, 1 after `to`, and evenly between. */
const part = (frame: number, from: number, to: number) => Math.max(0, Math.min(1, (frame - from) / (to - from)))
const all = (ink: Ink) => () => ink
const charred = (ink: Ink): Ink => (ink === 'white' || ink === 'gold' || ink === 'fireYellow' ? 'fireOrange' : 'ash')
/** Before the moon only the headband keeps its color. */
const LIT: ReadonlySet<Ink> = new Set<Ink>(['red', 'redDark', 'plate', 'plateMid', 'plateDark', 'white', 'edge', 'air', 'airFaint', 'none'])
const darkened = (ink: Ink): Ink => (LIT.has(ink) ? ink : 'eye')
const DIMMER: Partial<Record<Ink, Ink>> = {
  orange: 'orangeDark', orangeLit: 'orange', red: 'redDark', plate: 'plateMid', plateMid: 'plateDark', white: 'smokeMid', gold: 'goldDark', skin: 'smokeMid', edge: 'spine', lacquerLit: 'lacquer',
}
const dimmed = (ink: Ink): Ink => DIMMER[ink] ?? ink

/** Standing: breathe, blink, let the blade catch the light. `gaze` is where the pointer is, if it is on the stage. */
function rest(frame: number, gaze: Gaze = 0): Pose {
  return {
    gaze,
    beat: beatOf(frame), crouch: Math.floor(frame / 6) % 2,
    eyes: frame === 14 || frame === 15 || frame === 38 || frame === 39 ? 'closed' : 'open',
    glint: between(frame, 24, 32) ? (frame - 23) / 9 : 0,
  }
}

/** A cut that starts at frame 0 and lands at frame 4. */
function cut(frame: number): Partial<Pose> {
  if (frame < 0 || frame > 13) return {}
  if (frame <= 2) return { sword: -56 - (frame + 1) * 21, crouch: 1 }
  if (frame === 3) return { sword: -66, crouch: 0, stretch: 2, arc: 1 }
  if (frame === 4) return { sword: 8, crouch: 0, stretch: 1, arc: 2 }
  if (frame <= 6) return { sword: 34, crouch: 1, arc: frame - 2 }
  if (frame <= 10) return { sword: 34, crouch: 1 }
  return { sword: 34 - (frame - 10) * 30, crouch: 0 }
}

/** The ninja on its shadow, in its resting pose except for `pose`. */
function hero(c: Canvas, frame: number, pose: Partial<Pose> = {}): void {
  shadow(c, MIDDLE, 40 - (pose.stretch ?? 0) * 6 - (pose.lift ?? 0) * 0.5)
  ninja(c, { beat: beatOf(frame), crouch: Math.floor(frame / 6) % 2, ...pose })
}

/** An enemy hops in from the right between frames 0 and 11, then waits. */
function arrive(c: Canvas, frame: number, who: Foe): void {
  const x = 200 - (200 - FRONT) * part(frame, 0, 11)
  shadow(c, x, 17)
  c.wear({ dy: frame < 11 ? -Math.abs(Math.sin(frame * 1.1)) * 7 : 0 }, () => foe(c, who, x, Math.floor(frame / 3)))
}

/** An enemy cut in two: a flash, the halves slide apart, and nothing but smoke is left. */
function halves(c: Canvas, frame: number, who: Foe): void {
  if (frame === 0) { c.wear({ tint: all('white') }, () => foe(c, who, FRONT, 0)); return }
  if (frame <= 6) {
    const isAbove = (x: number, y: number) => y < 92 - (x - FRONT) * 0.45
    c.wear({ dx: frame * 1.4, dy: -frame * 5.4 + frame * frame * 0.6, clip: isAbove }, () => foe(c, who, FRONT, 0))
    c.wear({ dx: -frame * 1.2, clip: (x, y) => !isAbove(x, y) }, () => foe(c, who, FRONT, 0))
    if (frame <= 2) c.line(FRONT - 26, 104, FRONT + 26, 80, frame === 1 ? 3 : 1.6, 'white', 0.8)
  }
  smoke(c, FRONT + 2, 88, frame - 6, 22)
}

const ACTS = {
  rest: { length: 72, draw: (c, f) => { shadow(c, MIDDLE, 40); ninja(c, rest(f)) } },

  cut: { length: 18, draw: (c, f) => hero(c, f, cut(f)) },

  /** One enemy, one cut. */
  duel: {
    length: 45, hasFoe: true,
    draw: (c, f, who) => {
      if (f < 21) arrive(c, f, who); else halves(c, f - 21, who)
      hero(c, f, cut(f - 17))
      if (between(f, 8, 14)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Three throwing stars, one after another. */
  stars: {
    length: 45, hasFoe: true,
    draw: (c, f, who) => {
      const throws = [15, 19, 23]
      const hits = throws.map(t => t + 3)
      const taken = hits.filter(h => f >= h).length
      if (f < 27) c.wear({ dx: taken * 2.5, ...(hits.includes(f) ? { tint: all('white') } : {}) }, () => arrive(c, f, who))
      else if (f < 31) c.wear({ dx: 8 + (f - 27) * 2, dy: (f - 27) * 3 - 6, clip: (_, y) => y < GROUND + 6 }, () => foe(c, who, FRONT, 0))
      smoke(c, FRONT + 10, 94, f - 29, 22)
      hero(c, f, { sword: between(f, 11, 35) ? null : -56, arms: throws.some(t => between(f, t, t + 1)) ? 'throw' : 'down', ...(throws.some(t => f === t - 1) ? { crouch: 1 } : {}) })
      throws.forEach((t, i) => { if (between(f, t, t + 2)) shuriken(c, 130 + (f - t) * 8, 74 + (i - 1) * 7, f * 1.1) })
      if (between(f, 7, 12)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Katon: hand signs, a deep breath, and fire. */
  fire: {
    length: 54, hasFoe: true,
    draw: (c, f, who) => {
      if (f < 29) arrive(c, f, who)
      hero(c, f, {
        sword: between(f, 10, 45) ? null : -56, arms: between(f, 12, 22) ? 'sign' : 'down',
        ...(between(f, 20, 23) ? { crouch: 0, stretch: 1 } : between(f, 24, 38) ? { crouch: 1 } : {}),
        eyes: between(f, 14, 21) ? 'closed' : 'open',
      })
      // sparks gather while the signs are made
      if (between(f, 13, 23)) for (let k = 0; k < 7; k++) {
        const t = ((f - 13) * 0.16 + k / 7) % 1, a = k * 2.4 + 0.6
        c.oval(MIDDLE + Math.cos(a) * 46 * (1 - t), 78 + Math.sin(a) * 34 * (1 - t), 2.4 - t, 2.4 - t, k % 2 === 0 ? 'fireYellow' : 'fireOrange')
      }
      if (between(f, 24, 39)) flames(c, 104, 76, 66 * Math.min(1, part(f, 23, 27)) * (f > 36 ? 1 - (f - 36) * 0.22 : 1), beatOf(f))
      if (between(f, 29, 40)) c.wear({ dx: f % 2 === 0 ? 1 : -1, tint: charred, ...(f > 36 ? { clip: (_, y) => y > 76 + (f - 36) * 9 } : {}) }, () => foe(c, who, FRONT, 0))
      smoke(c, FRONT, 96, f - 39, 18)
      if (between(f, 7, 11)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Kawarimi: the enemy pounces, and finds a log. */
  log: {
    length: 63, hasFoe: true,
    draw: (c, f, who) => {
      const isGone = between(f, 16, 33)
      if (f < 12) arrive(c, f, who)
      else if (f < 41) {
        // a pounce that stops at the log, a puzzled look, and two steps back
        const x = f < 16 ? FRONT - (f - 11) * 6 : f < 33 ? FRONT - 26 : Math.min(FRONT, FRONT - 26 + (f - 32) * 5)
        shadow(c, x, 17)
        c.wear({ dy: f < 16 ? -Math.sin(((f - 11) / 5) * Math.PI) * 20 : f < 33 ? 0 : -Math.abs(Math.sin(f)) * 4 }, () => foe(c, who, x, f < 33 ? 0 : f))
        if (between(f, 21, 31)) mark(c, '?', x, 40)
      } else halves(c, f - 41, who)
      if (isGone) { shadow(c, MIDDLE, 22); log(c, MIDDLE) } else hero(c, f, cut(f - 37))
      smoke(c, MIDDLE, 80, f - 14, 40)
      smoke(c, MIDDLE, 80, f - 32, 40)
      if (between(f, 8, 12)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Kage bunshin: two shadow clones, hopping in turn. */
  clones: {
    length: 54,
    draw: (c, f) => {
      const isThere = between(f, 13, 41)
      const hop = (turn: number) => (between(f, 18, 38) ? Math.max(0, Math.sin(((f - 18) / 7 - turn / 3) * Math.PI * 2)) * 14 : 0)
      const pose = (turn: number): Pose => ({ beat: beatOf(f + turn * 3), crouch: 0, sword: null, arms: f < 18 || f > 38 ? 'sign' : 'down', lift: hop(turn) })
      if (isThere) for (const [turn, dx] of [[1, -42], [2, 50]] as const) {
        // a little behind the ninja, so higher up
        c.wear({ dx, dy: c.snap(-11), tint: dimmed }, () => { shadow(c, MIDDLE, 34 - hop(turn) * 0.6); ninja(c, pose(turn)) })
      }
      if (between(f, 6, 42)) hero(c, f, pose(0)); else hero(c, f)
      for (const dx of [-42, 50]) { smoke(c, MIDDLE + dx, 72, f - 11, 30); smoke(c, MIDDLE + dx, 72, f - 40, 30) }
    },
  },

  /** A moment of calm, a little above the ground. */
  meditate: {
    length: 63,
    draw: (c, f) => {
      const up = part(f, 8, 18) * (1 - part(f, 48, 56))
      const lift = up * (13 + Math.sin(beatOf(f) / 2) * 2.5)
      if (up > 0.2) for (let ring = 0; ring < 2; ring++) {
        const t = (f / 18 + ring / 2) % 1, rx = 46 + t * 26, ry = 6 + t * 5, y = GROUND - 2 - t * 62
        c.fill(MIDDLE - rx, y - ry, MIDDLE + rx, y + ry, t < 0.55 ? 'aura' : 'auraFaint', (px, py) => {
          const r = ((px - MIDDLE) / rx) ** 2 + ((py - y) / ry) ** 2
          return r <= 1 && r > 0.74 - 0.1 * (1 - t)
        })
      }
      hero(c, f, { crouch: up > 0 ? 0 : Math.floor(f / 6) % 2, sword: between(f, 5, 57) ? null : -56, arms: between(f, 7, 55) ? 'sign' : 'down', eyes: between(f, 8, 54) ? 'closed' : 'open', lift })
      if (up > 0.6) for (let k = 0; k < 8; k++) {
        const t = (f / 27 + k * 0.37) % 1, x = MIDDLE + Math.cos(k * 2.3) * (40 + (k % 3) * 10)
        c.oval(x, GROUND - t * 96, 2 * (1 - t) + 0.6, 2.6 * (1 - t) + 0.6, k % 2 === 0 ? 'air' : 'aura')
      }
    },
  },

  /** Kuchiyose: a toad as big as a house, and it is hungry. */
  toad: {
    length: 72, hasFoe: true,
    draw: (c, f, who) => {
      const isThere = between(f, 17, 56)
      const lift = isThere ? TOAD_BACK * part(f, 16, 19) * (1 - part(f, 53, 56)) : 0
      const out = between(f, 28, 31) ? part(f, 27, 30) : between(f, 32, 35) ? 1 - part(f, 31, 35) : 0
      const caught = f >= 30
      if (f < 30) arrive(c, f, who)
      if (isThere) {
        shadow(c, MIDDLE, 58)
        bigToad(c, MIDDLE, between(f, 36, 46) ? Math.abs(Math.sin((f - 35) * 0.8)) : 0, between(f, 38, 46) || f === 24)
      }
      if (out > 0) {
        const end = MIDDLE + 40 + (FRONT - 12 - MIDDLE - 40) * out
        tongue(c, MIDDLE, end)
        if (caught) c.wear({ dx: end - FRONT + 12, clip: x => x > MIDDLE + 46 - (end - FRONT + 12) }, () => foe(c, who, FRONT, f))
      }
      const pose: Partial<Pose> = {
        sword: between(f, 8, 60) ? null : -56, arms: between(f, 9, 14) ? 'sign' : 'down', lift,
        ...(between(f, 15, 17) ? { crouch: 2 } : {}), eyes: between(f, 10, 13) || between(f, 37, 47) ? 'closed' : 'open',
      }
      if (isThere) ninja(c, { beat: beatOf(f), crouch: 0, ...pose }); else hero(c, f, pose)
      smoke(c, MIDDLE - 34, 98, f - 15, 30); smoke(c, MIDDLE + 36, 98, f - 15, 30)
      smoke(c, MIDDLE - 34, 98, f - 55, 30); smoke(c, MIDDLE + 36, 98, f - 55, 30)
      if (between(f, 5, 9)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Suiton: a dragon of water rises behind it, and comes down on the enemy. */
  dragon: {
    length: 63, hasFoe: true,
    draw: (c, f, who) => {
      const t = part(f, 20, 40) * 1.02
      if (f < 41) arrive(c, f, who)
      else if (f < 50) c.wear({ dx: (f - 40) * 5, dy: -Math.sin(((f - 40) / 9) * Math.PI) * 10, tint: ink => (ink === 'none' ? ink : f % 2 === 0 ? 'aura' : 'air') }, () => foe(c, who, FRONT, f))
      if (between(f, 21, 41)) waterDragon(c, t, beatOf(f))
      hero(c, f, {
        sword: between(f, 9, 50) ? null : -56, arms: between(f, 10, 44) ? 'sign' : 'down',
        ...(between(f, 19, 40) ? { crouch: 0, stretch: 1 } : {}), eyes: between(f, 12, 19) ? 'closed' : 'open',
      })
      // water comes up out of the ground while the signs are made
      if (between(f, 11, 23)) for (let k = 0; k < 9; k++) {
        const age = ((f - 11) * 0.12 + k / 9) % 1
        c.oval(16 + ((k * 37) % 120), GROUND - age * 40, 2.6 * (1 - age) + 0.7, 3.4 * (1 - age) + 0.7, k % 2 === 0 ? 'air' : 'aura')
      }
      splash(c, FRONT, 100, f - 40)
      if (between(f, 6, 10)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** A leap before the full moon, and one cut too many. */
  moon: {
    length: 63,
    draw: (c, f) => {
      const rise = 1 - part(f, 0, 12), x = MIDDLE + 6, y = 50 + rise * 110
      const isCut = f >= 25
      const lift = 26 * Math.sin(Math.min(1, part(f, 14, 40)) * Math.PI)
      const isAbove = (px: number, py: number) => py < y - (px - x) * 0.42
      if (!isCut) moon(c, x, y, 47)
      else if (f < 52) {
        const age = f - 25
        const fall = age * age * 0.1
        c.wear({ dx: age * 0.8, dy: -age * 0.35 + fall * 0.25, clip: isAbove }, () => moon(c, x, 50, 47))
        c.wear({ dx: -age * 0.7, dy: fall, clip: (px, py) => !isAbove(px, py) }, () => moon(c, x, 50, 47))
        if (age < 3) c.line(x - 58, 50 + 24, x + 58, 50 - 24, 3.4 - age, 'white', 1)
      }
      const isBefore = f > 6 && f < 48
      c.wear(isBefore ? { tint: darkened } : {}, () => ninja(c, {
        beat: beatOf(f), crouch: between(f, 11, 13) || between(f, 41, 43) ? 2 : 0, lift,
        ...(f < 20 || f > 34 ? { sword: -56 } : f < 25 ? { sword: -110 } : { sword: 20, arc: f < 27 ? 2 : f < 29 ? 3 : 0 }),
      }))
      if (!isBefore) shadow(c, MIDDLE, 40)
      if (between(f, 44, 58)) mark(c, '?', MIDDLE + 48, 24)
    },
  },

  /** Arrows out of the dark, and a blade that is there first. */
  arrows: {
    length: 54,
    draw: (c, f) => {
      const shots = [[12, 66], [20, 84], [28, 58], [34, 78]] as const
      const swing = shots.find(([t]) => between(f, t - 1, t + 3))
      const since = swing === undefined ? -1 : f - swing[0]
      const isDown = shots.findIndex(s => s === swing) % 2 === 0
      hero(c, f, swing === undefined
        ? { sword: -56, ...(between(f, 41, 49) ? { eyes: 'closed' as const } : {}), glint: between(f, 42, 50) ? (f - 41) / 9 : 0 }
        : { crouch: 0, stretch: since === 0 ? 1 : 0, sword: (isDown ? [-96, 8, 14, 14, -20] : [14, -84, -90, -84, -60])[since + 1] ?? -56, arc: isDown && since >= 0 && since < 3 ? since + 2 : 0 })
      shots.forEach(([t, y], i) => {
        if (between(f, t - 5, t - 1)) arrow(c, 128 + (t - f) * 13, y, Math.PI)
        const age = f - t
        if (between(age, 0, 8)) arrow(c, 132 + age * (3 + (i % 3)), y - age * 9 + age * age * 0.9, Math.PI + age * (1.1 + (i % 2) * 0.5))
        if (between(age, 0, 2)) for (let k = 0; k < 6; k++) c.oval(128 + Math.cos(k + i) * (4 + age * 7), y + Math.sin(k + i) * (4 + age * 7), 2, 2.2, k % 2 === 0 ? 'fireYellow' : 'white')
      })
      if (between(f, 4, 9)) mark(c, '!', MIDDLE, 4)
    },
  },

  /** Even a shadow has to eat. */
  noodles: {
    length: 81,
    draw: (c, f) => {
      const isOut = between(f, 7, 72)
      const bite = (f - 9) % 21 // up, slurp, chew
      const up = !isOut ? 0 : bite < 7 ? bite / 7 : bite < 12 ? 1 : 0
      hero(c, f, { sword: between(f, 4, 76) ? null : -56, crouch: isOut ? 1 : Math.floor(f / 6) % 2, eyes: isOut && bite > 7 ? 'closed' : 'open' })
      if (isOut) noodles(c, MIDDLE, 92, up, beatOf(f))
      if (between(f, 56, 74)) love(c, MIDDLE + 46, 50, part(f, 56, 74))
      smoke(c, MIDDLE, 96, f - 5, 18); smoke(c, MIDDLE, 96, f - 71, 18)
    },
  },

  /** One of its companions comes to say hello. */
  friend: {
    length: 81, hasFriend: true,
    draw: (c, f, _, friend) => {
      const x = f < 24 ? 180 - 58 * part(f, 0, 22) : f < 60 ? 122 : 122 + 60 * part(f, 59, 80)
      const isGlad = between(f, 24, 46)
      hero(c, f, { sword: between(f, 14, 64) ? null : -56, arms: 'down', eyes: isGlad ? 'closed' : 'open', gaze: 1 })
      shadow(c, x + 18, 17)
      companion(c, friend, x, isGlad && f % 6 < 3 ? 1 : 0, Math.floor(f / 2), f < 59, f < 23 || f > 59 ? 'walk' : isGlad ? 'joy' : 'sit')
      for (const start of [27, 33, 39]) if (between(f, start, start + 12)) love(c, 134 + (start % 4) * 4, 78, part(f, start, start + 12))
    },
  },
} satisfies Record<string, Act>

export type ActName = keyof typeof ACTS
export type Gaze = -1 | 0 | 1
export type Moment = { act: ActName; foe: Foe; frame: number; friend?: PetName; gaze?: Gaze }

export const lengthOf = (act: ActName): number => ACTS[act].length
export const ACT_NAMES = Object.keys(ACTS) as ActName[]
export const START: Moment = { act: 'rest', foe: 'bug', frame: 0 }

/** Something to do other than rest and what it did last, against either enemy or with one of `friends`. `random` is 0 to 1. */
export function choose(last: ActName, random: () => number, friends: readonly PetName[] = ['fox']): Moment {
  const others = ACT_NAMES.filter(name => name !== 'rest' && name !== last && (name !== 'friend' || friends.length > 0))
  const friend = friends[Math.floor(random() * friends.length)]
  return { act: others[Math.floor(random() * others.length)] ?? 'cut', foe: random() < 0.5 ? 'bug' : 'oni', frame: 0, ...(friend === undefined ? {} : { friend }) }
}

const drawn = new Map<string, Run[][]>()
const MOST_KEPT = 900 // pictures, of some ten kilobytes each

/** A moment as rows of text, in an outfit. Each is drawn once and kept for a while. */
export function picture({ act, foe: who, frame, friend = 'fox', gaze = 0 }: Moment, size: Size, outfit: OutfitName = 'shadow'): Run[][] {
  const { length, draw, hasFoe, hasFriend } = ACTS[act] as Act
  const at = Math.min(length - 1, Math.max(0, frame))
  const key = `${act}/${hasFoe ? who : hasFriend ? friend : act === 'rest' ? gaze : ''}/${at}/${size.columns}/${size.down}/${outfit}`
  const known = drawn.get(key)
  if (known) return known
  const c = canvas(size, undefined, undefined, dyeOf(outfit))
  if (act === 'rest') { shadow(c, MIDDLE, 40); ninja(c, rest(at, gaze)) } else draw(c, at, who, friend)
  const rows = c.rows()
  if (drawn.size >= MOST_KEPT) drawn.clear()
  drawn.set(key, rows)
  return rows
}
