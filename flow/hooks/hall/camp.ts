// The dojo dressed for a war: what is hung up over the hall or the yard while one goes on, and taken
// down when it is over.
import { lit, NONE, picture, rect } from './brush'
import type { Picture } from './brush'
import type { Kind } from './acts'
import {
  banner,
  blades,
  cord,
  crest,
  curtain,
  kagaribi,
  nobori,
  POLE,
  stakes,
  swag,
  table,
  tassel,
  war,
  WAR_SIZE,
} from './campart'
import { turned } from './garden'
import type { Hour } from './garden'
import { illumine } from './room'
import type { Plan } from './room'
import { standing } from './things'
import type { Item } from './things'

type Box = { x: number; y: number; width: number; height: number }
type Spot = { x: number; y: number }
type Flag = Spot & { kind: 'war' | 'crest'; high: number }

/** What somebody at work takes, with the things used: how far left, up, right and down. */
const TAKEN: Record<Kind, readonly [number, number, number, number]> = {
  cushion: [18, 34, 18, 4],
  desk: [22, 30, 22, 9],
  stamp: [22, 30, 22, 9],
  bamboo: [14, 42, 34, 4],
  circle: [28, 34, 28, 11],
  target: [14, 36, 74, 4],
  dummy: [14, 36, 36, 4],
  post: [14, 34, 30, 4],
  table: [23, 30, 23, 4],
  hearth: [22, 30, 22, 7],
  cabinet: [16, 30, 16, 4],
  window: [14, 30, 14, 4],
  floor: [16, 32, 16, 4],
}

const CRIMSON = 0xae2735,
  PAPER = 0xf3ead2,
  INK = 0x15101a,
  GOLD = 0xf0bd62,
  EDGE = 0x140d10
/** From here on there is room for tall banners along the fence. */
const WIDE_YARD = 300
const meet = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** Whether something `wide` and `high` can stand there, out of the way of everybody who works. */
function isFree(
  { width, height, wall, stations, stands, things }: Plan,
  { x, y }: Spot,
  wide: number,
  high: number,
): boolean {
  const own = { x: x - wide / 2, y: y - high, width: wide, height: high }
  if (own.x < 0 || own.x + wide > width || own.y < 0 || y > height) return false
  // the signpost, and what words and the way out need
  const kept: Box[] = [{ x: width - 100, y: wall, width: 100, height: 24 }]
  for (const box of [things.board, things.window]) if (box) kept.push(box)
  for (const lamp of stands) kept.push({ x: lamp.x - 6, y: lamp.y - 21, width: 13, height: 22 })
  for (const s of stations) {
    const [left, up, right, down] = TAKEN[s.kind]
    kept.push({ x: s.x - left, y: s.y - up, width: left + right, height: up + down })
  }
  return !kept.some(box => meet(own, box))
}

/** The iron baskets with fires in them: at both sides of the general's place, or along the fence. */
function fires(plan: Plan, area: number): Spot[] {
  const {
    width,
    wall,
    things: { alcove },
  } = plan
  const spots =
    area > 0
      ? [0.255, 0.745].map(at => ({ x: Math.round(width * at), y: wall + 19 }))
      : alcove
        ? [
            { x: alcove.x - 3, y: wall + 12 },
            { x: alcove.x + alcove.width + 5, y: wall + 12 },
          ]
        : []
  return spots.filter(spot => isFree(plan, spot, 15, 36))
}
/** Where the general plans: a table with a map at the right, and the war banner behind it. */
function planning(plan: Plan): { map: Spot; flag: Flag } | null {
  const { width, mats } = plan
  if (width < 300) return null
  for (const share of [0.67, 0.62, 0.72, 0.56, 0.78, 0.5, 0.84]) {
    const map = { x: width - 38, y: Math.round(mats.y + mats.height * share) }
    const flag: Flag = { x: width - 24, y: map.y - 7, kind: 'war', high: 64 }
    if (isFree(plan, map, 48, 28) && isFree(plan, flag, 30, flag.high + 2)) return { map, flag }
  }
  return null
}
/** The banners that sway; the others are painted on. */
function flags(plan: Plan, area: number): Flag[] {
  if (area === 0) {
    const place = planning(plan)
    return place ? [place.flag] : []
  }
  const { width, wall } = plan,
    high = 72,
    y = wall + 6
  if (width < WIDE_YARD) return []
  return [
    { x: Math.round(width * 0.27), y, kind: 'war', high },
    { x: Math.round(width * 0.79), y, kind: 'crest', high },
  ]
}

/** The parts of the wall between its posts, and what is on each. */
function bays({ width, lamps, things }: Plan): { from: number; to: number; name: string | null }[] {
  const posts = [0, ...lamps.map(lamp => lamp.x), width]
  return posts.slice(1).map((to, i) => {
    const from = posts[i] as number
    const found = Object.entries(things).find(
      ([, box]) => box.x + box.width / 2 > from && box.x + box.width / 2 < to,
    )
    return { from, to, name: found ? found[0] : null }
  })
}

function hangings(on: Picture, plan: Plan): void {
  const { width, wall, lamps, things } = plan
  for (const { from, to, name } of bays(plan)) {
    const wide = to - from,
      x = from + (from === 0 ? 0 : 4),
      room = wide - (from === 0 ? 4 : 7),
      middle = x + (room >> 1)
    if (name === 'shelf' || name === 'rack' || name === 'drum') {
      // the whole bay is hung with cloth; over the drum it ends above it
      const foot = name === 'drum' ? wall - 45 : wall - 7
      if (foot > 24) {
        curtain(on, x, 4, room, swag(Math.ceil(room / 3), foot, foot + 3))
        const cy = 7 + ((foot - 8) >> 1)
        if (name === 'shelf' && foot > 50)
          war(on, middle - WAR_SIZE.width, cy - WAR_SIZE.height + 2, PAPER, 2)
        else if (name === 'rack' && foot > 50) {
          blades(on, middle, cy + 3, 20)
          crest(on, middle, cy + 2, 11, PAPER)
        } else crest(on, middle, cy, Math.min(9, (foot - 14) >> 1), PAPER)
      }
    }
    // the board and the door stay as they are, so there the cloth is short
    const isShort = name === 'board' || name === 'window' || name === 'alcove'
    const many = Math.max(1, Math.round(wide / 36)),
      each = Math.ceil(wide / many)
    curtain(on, from, 0, wide, swag(each, isShort ? 6 : 7, isShort ? 9 : 15))
  }
  cord(on, 0, 0, width)
  for (const { x } of lamps) tassel(on, x, 0, 6)
  // the scroll of the place of honor has another word on it
  const { alcove } = things
  if (alcove && alcove.height > 34) {
    const wide = 23,
      high = alcove.height - 14,
      left = alcove.x + ((alcove.width - wide) >> 1),
      top = alcove.y + 2
    rect(on, left, top, wide, high, 0x7c1a28)
    rect(on, left + 1, top, wide - 2, high, CRIMSON)
    rect(on, left + 2, top + 3, wide - 4, high - 7, PAPER)
    rect(on, left + 2, top + 3, wide - 4, 1, 0xd9cba6)
    rect(on, left - 1, top - 1, wide + 2, 2, EDGE)
    rect(on, left - 1, top + high - 2, wide + 2, 2, EDGE)
    for (const x of [left - 2, left + wide + 1]) rect(on, x, top + high - 2, 1, 2, GOLD)
    war(on, left + 4, top + 3 + ((high - 7 - WAR_SIZE.height) >> 1), INK)
  }
}

/** A cord of crimson and gold round the mats, in the light of the hour. */
function trim(on: Picture, { mats: { x, y, width, height } }: Plan, hour: Hour): void {
  if (height < 20) return
  const inks = picture(2, 1, CRIMSON)
  inks.pixels[1] = GOLD
  illumine(inks, [], hour, null)
  const crimson = inks.pixels[0] as number,
    gold = inks.pixels[1] as number
  const wide = 3
  for (const by of [y - 5, y + height + 2]) {
    rect(on, x - 5, by, width + 10, wide, crimson)
    for (let i = 4; i < width + 10; i += 12) rect(on, x - 5 + i, by + 1, 4, 1, gold)
  }
  for (const bx of [x - 5, x + width + 2]) {
    rect(on, bx, y - 5, wide, height + 10, crimson)
    for (let i = 4; i < height + 10; i += 12) rect(on, bx + 1, y - 5 + i, 1, 4, gold)
  }
}

/** A picture put on another, only where there is something on it. */
function lay(on: Picture, of: Picture, x: number, y: number): void {
  for (let r = 0; r < of.height; r++)
    for (let c = 0; c < of.width; c++) {
      const color = of.pixels[r * of.width + c] as number
      if (color !== NONE && x + c >= 0 && x + c < on.width && y + r >= 0 && y + r < on.height)
        on.pixels[(y + r) * on.width + x + c] = color
    }
}

/** Along the fence: cloth between banners, and stakes before the mountain and the gate. */
function rampart(on: Picture, { width, wall }: Plan): void {
  const at = (share: number) => Math.round(width * share),
    foot = wall + 3
  for (const [from, to] of [
    [0.27, 0.45],
    [0.62, 0.79],
  ] as const)
    stakes(on, at(from), foot, at(to) - at(from), 26)
  for (const [from, to] of [
    [0, 0.27],
    [0.45, 0.62],
    [0.79, 1],
  ] as const) {
    const x = at(from),
      wide = at(to) - x,
      top = wall - 27,
      many = Math.max(1, Math.round(wide / 44)),
      each = Math.ceil(wide / many)
    curtain(on, x, top, wide, swag(each, foot - 3, foot))
    for (let i = 0; i < many; i++) crest(on, x + each * i + (each >> 1), top + 12, 8, PAPER)
    cord(on, x, top - 2, wide)
    for (let i = 0; i <= many; i++) {
      const px = Math.min(width - 4, x + each * i - 1)
      rect(on, px - 1, top - 6, 5, foot - top + 8, EDGE)
      rect(on, px, top - 5, 3, foot - top + 6, 0x7a4e30)
      rect(on, px, top - 5, 1, foot - top + 6, 0xc08f5c)
    }
  }
  if (width < WIDE_YARD) return
  for (const [share, kind] of [
    [0.02, 'crest'],
    [0.45, 'crest'],
    [0.6, 'war'],
    [0.945, 'war'],
  ] as const) {
    const flag = banner(kind, 72)
    lay(on, flag, at(share) - POLE, wall + 4 - flag.height)
  }
}

type Tint = { mats: Box; burning: Spot[]; isDark: boolean; isIn: boolean; kept: Box[] }
/** The light of a camp is red, more so near its fires; `kept` are the parts that keep their own. */
function redden(on: Picture, { mats, burning, isDark, isIn, kept }: Tint): void {
  const { width, height, pixels } = on
  const steps = 3,
    reach = isDark ? 74 : 40,
    more = isDark ? 0.16 : 0.03
  const [red, green, blue] = isIn ? [1.05, 0.95, 0.88] : [1.02, 0.97, 0.94]
  const change = (color: number, level: number, isMat: boolean): number => {
    const by = level * more,
      r = (color >> 16) & 255,
      g = (color >> 8) & 255
    // the green borders of the mats become crimson: in any light they alone are greener than red
    const isBorder = isMat && g > r
    const own = isBorder
      ? (Math.min(255, Math.round(g * 1.75)) << 16) |
        (Math.round(r * 0.55) << 8) |
        Math.round(g * 0.55)
      : color
    return lit(own, red + by, green + by * 0.7, blue + by * 0.3)
  }
  // the floor and the wall change by themselves, for there is green on the wall too
  const known = Array.from({ length: (steps + 1) * 2 }, () => new Map<number, number>())
  for (let y = 0; y < height; y++) {
    const across = kept.filter(box => y >= box.y && y < box.y + box.height),
      isMat = isIn && y >= mats.y
    const near = burning.filter(fire => Math.abs((y - fire.y + 14) * 1.3) < reach)
    // rows have long runs of one color, and looking it up is what takes the time
    let last = -1,
      lastLevel = -1,
      shown = 0
    for (let x = 0; x < width; x++) {
      const box = across.length > 0 ? across.find(b => x >= b.x && x < b.x + b.width) : undefined
      if (box) {
        x = box.x + box.width - 1
        continue
      }
      let level = 0
      for (const fire of near) {
        const dx = (x - fire.x) / reach
        if (dx > 1 || dx < -1) continue
        const dy = ((y - fire.y + 14) * 1.3) / reach,
          at = (1 - Math.sqrt(dx * dx + dy * dy)) * steps
        if (at <= 0) continue
        const step = Math.floor(at)
        level = Math.max(
          level,
          Math.min(steps, step + (turned(x, y, (at - step - 0.3) * 2.5) ? 1 : 0)),
        )
      }
      const color = pixels[y * width + x] as number
      if (color !== last || level !== lastLevel) {
        last = color
        lastLevel = level
        const to = known[level + (isMat ? steps + 1 : 0)] as Map<number, number>,
          before = to.get(color)
        shown = before ?? change(color, level, isMat)
        if (before === undefined) to.set(color, shown)
      }
      pixels[y * width + x] = shown
    }
  }
}

/** Dresses the empty place, once, on top of what `room` or `yard` painted. */
export function camp(on: Picture, plan: Plan, hour: Hour, area: number): void {
  const { width, height, wall, view, things, lamps, stands, mats } = plan
  const isIn = area === 0,
    isDark = hour === 'night' || hour === 'dusk',
    burning = fires(plan, area)
  // words are written on the board, ninjas leave by the door, and the sky is the sky
  const kept = [things.board, things.window, view].filter(box => box !== undefined && box !== null)
  redden(on, { mats, burning, isDark, isIn, kept })
  if (isIn) trim(on, plan, hour)
  // what hangs is painted by itself, and lit as the place is
  const cloth = picture(width, Math.min(height, wall + 8))
  if (isIn) hangings(cloth, plan)
  else rampart(cloth, plan)
  const shown = { ...cloth, pixels: cloth.pixels.slice() }
  const lights = [
    ...lamps.map(({ x, y }) => ({ x, y: y + 6, reach: 58, power: 0.8 })),
    ...stands.map(({ x, y }) => ({ x, y: y - 10, reach: 70, power: 0.9 })),
    ...burning.map(({ x, y }) => ({ x, y: y - 24, reach: 90, power: 0.9 })),
  ]
  illumine(shown, lights, hour, null)
  for (let i = 0; i < cloth.pixels.length; i++) {
    if (cloth.pixels[i] !== NONE) on.pixels[i] = shown.pixels[i] as number
  }
}

/** What moves there, at this step. After 16 steps it starts over, so soon nothing is drawn anew. */
export function stir(plan: Plan, area: number, step: number, isCalm: boolean): Item[] {
  const at = isCalm ? 0 : step,
    items: Item[] = []
  fires(plan, area).forEach(({ x, y }, i) =>
    items.push(standing(kagaribi(((at >> 1) + i * 2) & 3), x, y)),
  )
  flags(plan, area).forEach(({ x, y, kind, high }, i) => {
    const flag = nobori(kind, high, ((at >> 2) + i) & 3)
    items.push(
      area === 0 ? standing(flag, x, y) : { sprite: flag, x: x - POLE, y: y - flag.height, z: y },
    )
  })
  const place = area === 0 ? planning(plan) : null
  if (place) items.push(standing(table(), place.map.x, place.map.y))
  return items
}
