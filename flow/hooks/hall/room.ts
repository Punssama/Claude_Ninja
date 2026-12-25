// The hall when nobody is in it: which things stand where in a window of this size, and how they look.
import type { SeasonName } from '../../types'
import { dot, letters, line, lit, mixed, noise, oval, picture, rect, ring } from './brush'
import type { Picture } from './brush'
import type { Kind, Station } from './acts'
import { garden, turned } from './garden'
import type { Hour } from './garden'

const WOOD = { line: 0x24140f, deep: 0x3a2118, dark: 0x52301f, base: 0x6d432b, lit: 0x8c5b39, glow: 0xb07a4c }
const WALL = { base: 0xd9c69e, lit: 0xe6d6b2, shade: 0xc2ab80, deep: 0xa08a63 }
const MAT = { base: 0xbcb27c, lit: 0xc8be8a, shade: 0xa89e6c, edge: 0x3c5140, edgeLit: 0x587258 }
const RED = 0xc4323f, GOLD = 0xf0bd62, GOLD_DARK = 0xb9853a, PAPER = 0xf3ead2, PAPER_SHADE = 0xd9cba6, INK = 0x15101a

export const SLATE = 0x2a1a16

type Box = { x: number; y: number; width: number; height: number }
type WallThing = 'board' | 'shelf' | 'window' | 'alcove' | 'rack' | 'cabinet' | 'armor' | 'drum' | 'moon'
/** From left to right, with the width each takes; the lower `need`, the sooner it gets a place. */
const THINGS: readonly { name: WallThing; width: number; need: number }[] = [
  { name: 'drum', width: 40, need: 7 }, { name: 'board', width: 140, need: 4 }, { name: 'shelf', width: 44, need: 5 }, { name: 'window', width: 92, need: 2 }, { name: 'alcove', width: 58, need: 1 },
  { name: 'rack', width: 48, need: 6 }, { name: 'moon', width: 48, need: 9 }, { name: 'cabinet', width: 44, need: 3 }, { name: 'armor', width: 34, need: 8 },
]
export type Plan = {
  width: number; height: number; wall: number
  things: Partial<Record<WallThing, Box>>
  /** What is seen of the garden. */
  view: Box | null
  /** Lanterns on the posts, and lamps on the floor. */
  lamps: { x: number; y: number }[]
  stands: { x: number; y: number }[]
  /** The part of the board that whole characters fit on, in characters. */
  board: Box | null
  /** The mats, and the places to work at, the best first. */
  mats: Box
  stations: Station[]
}

/** What fits into a hall of this size; `cell` is a character in its pixels. */
export function plan(width: number, height: number, cell: { width: number; height: number }): Plan {
  const wall = Math.max(40, Math.min(84, Math.round(height * 0.345)))
  const chosen: (typeof THINGS)[number][] = []
  const gap = 9
  for (const thing of [...THINGS].sort((a, b) => a.need - b.need)) if (chosen.reduce((n, t) => n + t.width + gap, gap) + thing.width + gap <= width) chosen.push(thing)
  const row = THINGS.filter(thing => chosen.includes(thing))
  const free = width - row.reduce((n, t) => n + t.width, 0), each = free / (row.length + 1)
  const things: Plan['things'] = {}, lamps: Plan['lamps'] = []
  let x = each
  row.forEach((thing, i) => {
    things[thing.name] = { x: Math.round(x), y: 11, width: thing.width, height: wall - 11 }
    if (i > 0) lamps.push({ x: Math.round(x - each / 2), y: 20 })
    x += thing.width + each
  })
  const w = things.window
  const mats = { x: 8, y: wall + 12, width: width - 16, height: height - wall - 18 }
  const b = things.board, slate = b ? { x: Math.ceil((b.x + 3) / cell.width), y: Math.ceil((b.y + 3) / cell.height) } : null
  const board = b && slate ? { ...slate, width: Math.floor((b.x + b.width - 3) / cell.width) - slate.x, height: Math.floor((b.y + b.height - 6) / cell.height) - slate.y } : null
  return { width, height, wall, board, things, view: w ? { x: w.x + 17, y: w.y + 3, width: w.width - 34, height: w.height - 3 } : null, lamps, stands: [{ x: 14, y: wall + 9 }, ...(things.cabinet && things.cabinet.x + things.cabinet.width > width - 26 ? [] : [{ x: width - 14, y: wall + 9 }])], mats, stations: stations(width, wall, things, mats) }
}

const PITCH = { x: 62, y: 28 } // what a place takes
/** What stands in the gaps behind the first row, from the left; a longer row starts over. */
const ROWS: readonly (readonly Kind[])[] = [['bamboo', 'circle', 'post', 'dummy', 'table', 'circle', 'dummy'], ['circle', 'table', 'floor', 'post', 'bamboo', 'floor']]
function stations(width: number, wall: number, things: Plan['things'], mats: Box): Station[] {
  const out: Station[] = []
  const { alcove, cabinet, window: open } = things
  const seat = alcove ? alcove.x + (alcove.width >> 1) : width >> 1
  if (cabinet) out.push({ kind: 'cabinet', x: cabinet.x + (cabinet.width >> 1), y: wall + 9 })
  if (open) out.push({ kind: 'window', x: open.x + 9, y: wall + 8 })
  const rows = Math.max(1, Math.min(4, Math.floor(mats.height / PITCH.y))), high = mats.height / rows, across = Math.max(2, Math.floor(mats.width / PITCH.x)), wide = mats.width / across
  const at = (column: number) => Math.round(mats.x + wide * column)
  // the desks stay by the wall however far down the floor goes, and the rows behind them share the rest
  const first = Math.min(high, PITCH.y * 1.7), apart = rows > 1 ? (mats.height - first) / (rows - 1) : 0
  for (let r = 0; r < rows; r++) {
    const y = Math.round(mats.y + first + apart * r - 7)
    if (r === 0) {
      out.push({ kind: 'cushion', x: seat, y })
      for (let c = 0; c < across; c++) { const x = at(c + 0.5); if (Math.abs(x - seat) > wide * 0.7) out.push({ kind: x > seat ? 'stamp' : 'desk', x, y }) }
    } else if (r === rows - 1) {
      out.push({ kind: 'hearth', x: at(0.5) + 10, y })
      if (across > 3) out.push({ kind: 'target', x: width - 88, y })
      for (let c = 1; c < across - (across > 3 ? 2 : 0); c++) out.push({ kind: 'floor', x: at(c + 0.5), y })
    } else {
      // between the desks, so that nothing tall stands before them
      const kinds = ROWS[(r - 1) % ROWS.length] ?? [], shift = r % 2 === 1 ? 1 : 0.5
      // and nobody works behind the target
      for (let c = 0; c < across - (shift === 1 || (r === rows - 2 && across > 3) ? 1 : 0); c++) { const kind = kinds[c % kinds.length] as Kind; out.push({ kind, x: at(c + shift) - (kind === 'bamboo' || kind === 'dummy' || kind === 'post' ? 14 : 0), y }) }
    }
  }
  return out
}

/** Timber: light along its upper edge, dark along the lower, and a little grain. */
function timber(on: Picture, x: number, y: number, wide: number, high: number, tone = WOOD.base): void {
  rect(on, x, y, wide, high, tone)
  if (wide >= high) {
    for (let i = 0; i < (wide * high) / 60; i++) rect(on, x + Math.floor(noise(i, x) * wide * 0.9), y + 1 + Math.floor(noise(i, y + 1) * (high - 2)), Math.min(6, wide), 1, mixed(tone, 0x000000, 0.14))
    rect(on, x, y, wide, 1, mixed(tone, 0xffd9a0, 0.25)); rect(on, x, y + high - 1, wide, 1, WOOD.line)
  } else {
    rect(on, x, y, 1, high, mixed(tone, 0xffd9a0, 0.25)); rect(on, x + wide - 1, y, 1, high, WOOD.line)
    if (wide > 3) rect(on, x + wide - 2, y, 1, high, mixed(tone, 0x000000, 0.25))
  }
}

const WAY = [
  '...#.......#...', '...##.#...##...', '....#.########.', '......#..#.....', '.......#######.', '.......#.....#.', '.##....#######.', '####...#.....#.',
  '...#...#######.', '...#...#.....#.', '...#...#######.', '..###..........', '.#..##########.', '#.....#######..',
]

const PAINT: Record<WallThing, (on: Picture, box: Box, wall: number) => void> = {
  board: (on, { x, y, width, height }) => {
    const high = height - 3
    timber(on, x - 1, y - 1, width + 2, high + 2, WOOD.dark)
    for (const cx of [x + 1, x + width - 3]) for (const cy of [y + 1, y + high - 3]) rect(on, cx, cy, 2, 2, GOLD_DARK)
  },
  window: (on, { x, y, width, height }) => {
    timber(on, x - 3, y - 3, width + 6, 4, WOOD.dark); timber(on, x - 3, y, 4, height, WOOD.dark); timber(on, x + width - 1, y, 4, height, WOOD.dark)
    for (const left of [x + 1, x + width - 17]) {
      rect(on, left, y + 1, 16, height - 1, PAPER)
      rect(on, left, y + 1, 16, 2, PAPER_SHADE)
      for (let gx = 0; gx <= 15; gx += 5) rect(on, left + gx, y + 1, 1, height - 1, WOOD.lit)
      for (let gy = 8; gy < height - 10; gy += 8) rect(on, left, y + gy, 16, 1, WOOD.lit)
      rect(on, left, y + height - 10, 16, 10, WOOD.base); rect(on, left, y + height - 10, 16, 1, WOOD.glow); rect(on, left + 2, y + height - 7, 12, 4, WOOD.lit)
      rect(on, left, y, 1, height, WOOD.dark); rect(on, left + 15, y, 1, height, WOOD.dark)
    }
  },
  alcove: (on, { x, y, width, height }) => {
    timber(on, x - 3, y - 3, width + 6, 4, WOOD.dark); timber(on, x - 3, y, 4, height, WOOD.lit); timber(on, x + width - 1, y, 4, height, WOOD.lit)
    rect(on, x + 1, y + 1, width - 2, height - 8, 0x7f7a58); rect(on, x + 1, y + 1, width - 2, 3, 0x5c5840); rect(on, x + 1, y + 4, 3, height - 12, 0x6a6549)
    timber(on, x + 1, y + height - 8, width - 2, 8, WOOD.lit); rect(on, x + 1, y + height - 8, width - 2, 2, WOOD.glow)
    // the way, on silk
    const wide = 23, left = x + ((width - wide) >> 1), high = height - 14
    rect(on, left + 2, y + 3, wide, high, 0x55503a)
    rect(on, left, y + 2, wide, high, 0x8a6b3f); rect(on, left + 1, y + 2, wide - 2, high, 0x3d5a4c); rect(on, left + 2, y + 5, wide - 4, high - 7, PAPER); rect(on, left + 2, y + 5, wide - 4, 1, PAPER_SHADE)
    rect(on, left - 1, y + 1, wide + 2, 2, WOOD.deep); rect(on, left - 1, y + high, wide + 2, 2, WOOD.deep); rect(on, left - 2, y + high, 1, 2, GOLD); rect(on, left + wide + 1, y + high, 1, 2, GOLD)
    letters(on, WAY, left + 4, y + 5 + Math.max(1, (high - 7 - WAY.length) >> 1), { '#': INK })
    rect(on, left + wide - 6, y + high - 6, 3, 3, RED)
    // a pine in a bowl, and a flower
    const floor = y + height - 8
    rect(on, x + 4, floor - 3, 10, 3, 0x2f4a6a); rect(on, x + 4, floor - 3, 10, 1, 0x5b80a8); line(on, x + 9, floor - 4, x + 7, floor - 9, 0x4a3024, 2)
    oval(on, x + 6, floor - 11, 4, 2, 0x2f6b43); oval(on, x + 11, floor - 8, 3, 1.5, 0x3f8556); oval(on, x + 5, floor - 12, 2, 1, 0x5fae6b)
    rect(on, x + width - 11, floor - 6, 4, 6, 0xd8dbe6); rect(on, x + width - 8, floor - 6, 1, 6, 0xa7adc2); line(on, x + width - 9, floor - 7, x + width - 7, floor - 14, 0x4c7a48); oval(on, x + width - 7, floor - 15, 2, 2, RED); dot(on, x + width - 7, floor - 15, GOLD)
  },
  rack: (on, { x, y, width, height }) => {
    const top = y + 4, high = height - 14
    timber(on, x + 3, top, 4, high, WOOD.dark); timber(on, x + width - 7, top, 4, high, WOOD.dark); timber(on, x, top + high - 3, width, 4, WOOD.dark); timber(on, x + 1, top - 1, width - 2, 3, WOOD.dark)
    const swords = [[RED, 0x7a1f2b], [0x22253a, 0x0f1020], [0x2f5d8c, 0x1b3654]] as const
    swords.forEach(([color, under], i) => {
      const sy = top + 6 + i * Math.max(7, Math.floor((high - 10) / 3))
      if (sy > top + high - 6) return
      for (let sx = 0; sx < width - 4; sx++) {
        const bend = Math.round(((sx - width / 2) / (width / 2)) ** 2 * 2)
        const isGrip = sx > width - 17
        rect(on, x + 2 + sx, sy + bend, 1, 2, isGrip ? (sx % 3 === 0 ? 0xe9dcc0 : 0x2a2030) : color); if (!isGrip) dot(on, x + 2 + sx, sy + bend + 2, under)
      }
      rect(on, x + width - 16, sy - 1, 2, 5, GOLD)
      rect(on, x + 3, sy + 4, 4, 2, WOOD.glow); rect(on, x + width - 7, sy + 4, 4, 2, WOOD.glow)
    })
  },
  cabinet: (on, { x, y, width, height }) => {
    const top = y + 4, high = height - 2
    rect(on, x - 1, top - 1, width + 2, high + 2, WOOD.line); timber(on, x, top, width, high, WOOD.dark); timber(on, x - 2, top - 2, width + 4, 3, WOOD.base)
    const rows = Math.floor((high - 6) / 9), wide = (width - 4) / 4
    for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) {
      const dx = Math.round(x + 2 + c * wide), dy = top + 3 + r * 9
      rect(on, dx, dy, Math.round(wide) - 1, 8, WOOD.line); rect(on, dx + 1, dy + 1, Math.round(wide) - 3, 6, WOOD.lit); rect(on, dx + 1, dy + 1, Math.round(wide) - 3, 1, WOOD.glow)
      rect(on, dx + 2, dy + 2, 4, 2, PAPER); rect(on, dx + (wide >> 1) - 1, dy + 5, 2, 1, GOLD)
    }
    for (const cx of [x, x + width - 3]) for (const cy of [top, top + high - 3]) rect(on, cx, cy, 3, 3, 0x2a2d38)
  },
  shelf: (on, { x, y, width, height }) => {
    const top = y + 2, high = height
    rect(on, x - 1, top - 1, width + 2, high, WOOD.line); timber(on, x, top, width, high, WOOD.dark); rect(on, x + 3, top + 3, width - 6, high - 4, 0x2a1711)
    const rolls = [0xf3ead2, 0xe8c9a0, 0xd9e2c4, 0xf0d4c8], bands = [RED, 0x2f5d8c, 0x3f7d55, GOLD_DARK]
    for (let r = 0; r * 13 + 14 < high; r++) {
      const base = top + 14 + r * 13
      rect(on, x + 2, base, width - 4, 2, WOOD.lit); rect(on, x + 2, base, width - 4, 1, WOOD.glow)
      if (r % 2 === 1) { // books
        for (let bx = x + 4, i = r; bx < x + width - 6; i++) { const wide = 2 + Math.floor(noise(i, 3) * 2), tall = 7 + Math.floor(noise(i, 4) * 3); rect(on, bx, base - tall, wide, tall, [0x7a2f38, 0x2f4f7a, 0x47663f, 0x8a6a35, 0x5a3b6b][i % 5] as number); rect(on, bx, base - tall + 2, wide, 1, GOLD); bx += wide + (noise(i, 5) > 0.8 ? 2 : 0) }
      } else for (let i = 0; i * 7 + 8 < width - 4; i++) { // scrolls, seen from their ends
        const cx = x + 7 + i * 7
        oval(on, cx, base - 3, 3, 3, rolls[(i + r) % 4] as number); oval(on, cx, base - 3, 1, 1, 0x8a6b3f); if (noise(i, r) > 0.45) { oval(on, cx - 0, base - 8, 3, 2, rolls[(i + r + 1) % 4] as number); dot(on, cx, base - 8, 0x8a6b3f) }
        rect(on, cx - 1, base - 1, 2, 1, bands[(i + r) % 4] as number)
      }
    }
  },
  drum: (on, { x, y, width, height }) => {
    const cx = x + (width >> 1), r = Math.min(16, (height >> 1) - 4), cy = y + height - r - 8
    timber(on, x + 4, cy + r - 6, 4, 14, WOOD.dark); timber(on, x + width - 8, cy + r - 6, 4, 14, WOOD.dark); timber(on, x + 2, cy + r + 4, width - 4, 4, WOOD.dark)
    oval(on, cx, cy, r + 2, r + 2, WOOD.line); oval(on, cx, cy, r + 1, r + 1, 0x8e2c2c); oval(on, cx, cy, r - 1, r - 1, PAPER_SHADE); oval(on, cx - 1, cy - 1, r - 2, r - 2, PAPER)
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; dot(on, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), GOLD) }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - 0.6; oval(on, cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 2.4, 2.4, 0x2a1711); line(on, Math.round(cx + Math.cos(a) * 5), Math.round(cy + Math.sin(a) * 5), Math.round(cx + Math.cos(a + 0.9) * 8), Math.round(cy + Math.sin(a + 0.9) * 8), 0x2a1711) }
  },
  armor: (on, { x, y, width, height }) => {
    const cx = x + (width >> 1), base = y + height
    timber(on, cx - 9, base - 9, 18, 9, WOOD.dark); rect(on, cx - 9, base - 9, 18, 2, WOOD.lit)
    const top = base - 9
    oval(on, cx, top - 9, 11, 10, 0x7a1f2b); rect(on, cx - 8, top - 8, 17, 8, 0x9c2a34)
    for (let r = 0; r < 4; r++) rect(on, cx - 8, top - 8 + r * 2, 17, 1, r % 2 === 0 ? GOLD_DARK : 0x5a1620)
    for (const side of [-1, 1]) { rect(on, cx + side * 10 - 3, top - 17, 6, 9, 0x8e2632); for (let r = 0; r < 4; r++) rect(on, cx + side * 10 - 3, top - 16 + r * 2, 6, 1, 0x5a1620) }
    oval(on, cx, top - 23, 7, 6, 0x23263a); rect(on, cx - 8, top - 21, 17, 2, 0x3b4060); rect(on, cx - 5, top - 19, 11, 5, 0x15101a); rect(on, cx - 3, top - 18, 2, 1, 0xd8dbe6); rect(on, cx + 2, top - 18, 2, 1, 0xd8dbe6)
    line(on, cx - 2, top - 25, cx - 8, top - 33, GOLD, 2); line(on, cx + 2, top - 25, cx + 8, top - 33, GOLD, 2); oval(on, cx, top - 25, 2, 2, GOLD)
  },
  moon: (on, { x, y, width, height }) => {
    const r = Math.min(width >> 1, (height - 14) >> 1), cx = x + (width >> 1), cy = y + r + 3
    oval(on, cx, cy, r + 2, r + 2, WOOD.line); oval(on, cx, cy, r + 1, r + 1, WOOD.lit); oval(on, cx, cy, r - 1, r - 1, PAPER)
    for (let i = -2; i <= 2; i++) { const at = Math.round((i * r) / 2.6), half = Math.round(Math.sqrt(Math.max(0, (r - 1) ** 2 - at * at))); rect(on, cx + at, cy - half, 1, half * 2, WOOD.lit); rect(on, cx - half, cy + at, half * 2, 1, WOOD.lit) }
    ring(on, cx, cy, r, r, WOOD.dark)
  },
}

/** Where light comes from after dark: how far it reaches, and how strong it is. */
type Lamp = { x: number; y: number; reach: number; power: number }
const AMBIENT: Record<Hour, readonly [number, number, number]> = { dawn: [0.86, 0.82, 0.88], day: [1, 1, 1], dusk: [0.86, 0.74, 0.72], night: [0.56, 0.5, 0.66] }

/** Light and dark, in steps, with their edges in a pattern as old games had it. */
export function illumine(on: Picture, lamps: readonly Lamp[], hour: Hour, view: Box | null): void {
  if (hour === 'day') return
  const [r, g, b] = AMBIENT[hour], STEPS = 5
  const known = Array.from({ length: STEPS + 1 }, () => new Map<number, number>())
  const { width, height, pixels } = on
  const power = new Float32Array(width)
  for (let y = 0; y < height; y++) {
    power.fill(0)
    for (const lamp of lamps) {
      const dy = ((y - lamp.y) * 1.25) / lamp.reach
      if (dy * dy >= 1) continue
      const half = Math.floor(Math.sqrt(1 - dy * dy) * lamp.reach)
      for (let x = Math.max(0, lamp.x - half); x < Math.min(width, lamp.x + half); x++) { const dx = (x - lamp.x) / lamp.reach; power[x] = (power[x] as number) + lamp.power * (1 - dx * dx - dy * dy) }
    }
    for (let x = 0; x < width; x++) {
      if (view && x >= view.x && x < view.x + view.width && y >= view.y && y < view.y + view.height) { x = view.x + view.width - 1; continue }
      // flat for the most part, with a narrow pattern where one step meets the next
      const at = Math.min(1, power[x] as number) * STEPS, step = Math.floor(at), level = step + (step < STEPS && turned(x, y, (at - step - 0.32) * 2.8) ? 1 : 0)
      const color = pixels[y * width + x] as number, to = known[level] as Map<number, number>
      let shown = to.get(color)
      if (shown === undefined) { const s = level / STEPS; shown = lit(color, r + (1.16 - r) * s, g + (0.98 - g) * s, b + (0.76 - b) * s); to.set(color, shown) }
      pixels[y * width + x] = shown
    }
  }
}

/** The hall, empty. */
export function room({ width, height, wall, things, view, lamps, stands, mats, stations }: Plan, hour: Hour, season: SeasonName): Picture {
  const on = picture(width, height, WOOD.base)
  // the wall: plaster over boards, between posts
  rect(on, 0, 0, width, wall, WALL.base)
  for (let i = 0; i < width / 2; i++) dot(on, Math.floor(noise(i, 11) * width), 9 + Math.floor(noise(i, 12) * (wall - 30)), i % 2 === 0 ? WALL.lit : WALL.shade)
  rect(on, 0, 8, width, 2, WALL.deep); for (let x = 0; x < width; x++) { if (turned(x, 10, 0.6)) dot(on, x, 10, WALL.shade); if (turned(x, 11, 0.4)) dot(on, x, 11, WALL.shade) }
  const boards = Math.max(12, Math.round(wall * 0.27))
  rect(on, 0, wall - boards, width, boards, WOOD.base)
  for (let x = 0; x < width; x += 9) { rect(on, x, wall - boards, 1, boards, WOOD.deep); rect(on, x + 1, wall - boards, 1, boards, WOOD.lit); if (noise(x, 2) > 0.5) rect(on, x + 4, wall - boards + 3 + Math.floor(noise(x, 3) * 5), 1, 5, WOOD.dark) }
  timber(on, 0, wall - boards - 2, width, 3, WOOD.lit); timber(on, 0, wall - 3, width, 3, WOOD.dark)
  timber(on, 0, 0, width, 8, WOOD.dark); rect(on, 0, 2, width, 1, WOOD.base)
  for (const { x } of lamps) timber(on, x - 3, 0, 6, wall, WOOD.dark)
  // the floor: boards, and mats to train on
  for (let y = wall, r = 0; y < height; y += 7, r++) {
    rect(on, 0, y, width, 7, r % 2 === 0 ? 0x7d5034 : 0x764a30); rect(on, 0, y + 6, width, 1, 0x57341f)
    for (let x = Math.floor(noise(r, 4) * 40); x < width; x += 58) rect(on, x, y, 1, 6, 0x57341f)
    for (let i = 0; i < width / 26; i++) rect(on, Math.floor(noise(i, r) * width), y + 1 + Math.floor(noise(r, i) * 4), 7, 1, i % 2 === 0 ? 0x86583a : 0x6d442c)
  }
  const { x: side, y: top } = mats, rows = Math.max(1, Math.round(mats.height / 24)), across = Math.max(1, Math.round(mats.width / 72)), wide = mats.width / across
  rect(on, side - 2, top - 2, mats.width + 4, mats.height + 4, WOOD.line)
  for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) {
    const x0 = Math.round(side + c * wide), x1 = Math.round(side + (c + 1) * wide), y0 = Math.round(top + (r * mats.height) / rows), high = Math.round(top + ((r + 1) * mats.height) / rows) - y0, tone = (r + c) % 2 === 0 ? MAT.base : mixed(MAT.base, MAT.shade, 0.45)
    rect(on, x0, y0, x1 - x0, high, tone)
    for (let y = y0 + 3; y < y0 + high - 2; y += 2) rect(on, x0, y, x1 - x0, 1, mixed(tone, MAT.lit, 0.45))
    rect(on, x0, y0, x1 - x0, 2, MAT.edge); rect(on, x0, y0 + high - 1, x1 - x0, 1, MAT.edge); for (let x = x0 + 2; x < x1 - 2; x += 6) rect(on, x, y0, 2, 1, MAT.edgeLit)
    rect(on, x0, y0, 1, high, mixed(tone, 0x000000, 0.35))
  }
  // the hearth, let into the floor
  for (const { kind, x, y } of stations) if (kind === 'hearth') { rect(on, x - 17, y - 11, 34, 17, WOOD.line); timber(on, x - 16, y - 10, 32, 15, WOOD.lit); rect(on, x - 13, y - 8, 26, 10, 0x2b2320); rect(on, x - 11, y - 6, 22, 7, 0x6b625c); for (let i = 0; i < 12; i++) dot(on, x - 10 + Math.floor(noise(i, 21) * 20), y - 6 + Math.floor(noise(i, 22) * 7), i % 3 === 0 ? 0xd8432c : 0x8d847c) }
  // the shadow of the wall
  for (let y = 0; y < 7; y++) for (let x = 0; x < width; x++) if (turned(x, y, 0.9 - y * 0.13)) { const i = (wall + y) * width + x; on.pixels[i] = mixed(on.pixels[i] as number, 0x1a0d08, 0.45) }
  const shown = Object.entries(things) as [WallThing, Box][]
  for (const [name, box] of shown) PAINT[name](on, box, wall)
  if (view) { const out = garden(view.width, view.height, hour, season); for (let y = 0; y < view.height; y++) on.pixels.set(out.pixels.subarray(y * view.width, (y + 1) * view.width), (view.y + y) * width + view.x) }
  // paper lanterns between the things on the wall
  const isDark = hour === 'night' || hour === 'dusk'
  illumine(on, [...lamps.map(({ x, y }) => ({ x, y: y + 6, reach: 58, power: 0.8 })), ...stands.map(({ x, y }) => ({ x, y: y - 10, reach: 70, power: 0.9 })), ...stations.flatMap(({ kind, x, y }) => (kind === 'hearth' ? [{ x, y: y - 8, reach: 64, power: 0.95 }] : kind === 'desk' || kind === 'stamp' ? [{ x: x + 16, y: y - 8, reach: 30, power: 0.6 }] : kind === 'cushion' ? [{ x, y: y - 8, reach: 60, power: 0.7 }] : []))], hour, view)
  for (const { x, y } of lamps) {
    rect(on, x, 8, 1, y - 13, WOOD.line)
    oval(on, x, y, 6, 7, isDark ? 0xd8402f : 0xb5362c); oval(on, x - 1, y, 4, 6, isDark ? 0xff7a4a : 0xd04a3a); if (isDark) oval(on, x, y, 2, 4, 0xffd98a)
    for (const r of [-4, -1, 2, 5]) for (let dx = -6; dx <= 6; dx++) if ((dx / 6.5) ** 2 + (r / 7.5) ** 2 < 1 && on.pixels[(y + r) * width + x + dx] !== undefined) on.pixels[(y + r) * width + x + dx] = mixed(on.pixels[(y + r) * width + x + dx] as number, 0x5a1010, 0.28)
    rect(on, x - 3, y - 8, 7, 2, INK); rect(on, x - 3, y + 7, 7, 2, INK); rect(on, x, y + 9, 1, 3, GOLD)
  }
  // the board is dark at any hour, for words are written on it
  if (things.board) { const { x, y, width: wide, height: high } = things.board; rect(on, x + 2, y + 2, wide - 4, high - 7, SLATE) }
  // lamps of paper on the floor
  for (const { x, y } of stands) {
    rect(on, x - 5, y - 20, 11, 19, WOOD.line); rect(on, x - 4, y - 19, 9, 15, isDark ? 0xffe2a0 : 0xe9dcc0); rect(on, x - 4, y - 19, 9, 2, isDark ? 0xffc86a : 0xd9cba6); rect(on, x, y - 19, 1, 15, WOOD.lit); rect(on, x - 4, y - 12, 9, 1, WOOD.lit); rect(on, x - 4, y - 4, 9, 3, WOOD.dark)
  }
  return on
}
