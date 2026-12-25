// The yard behind the dojo: the sky and the hills of the hour, a fence, trees, a pond, and grass, leaves or
// snow as the season has it. It is painted once, like the hall; whoever trains here is put on top.
import type { SeasonName } from '../../types'
import type { Kind, Station } from './acts'
import { dot, line, mixed, noise, oval, picture, rect, ring } from './brush'
import type { Picture } from './brush'
import { garden, LAND } from './garden'
import type { Hour } from './garden'
import { illumine } from './room'
import type { Plan } from './room'

const WOOD = { line: 0x24140f, deep: 0x3a2118, dark: 0x52301f, base: 0x7a4e30, lit: 0x9c6a42, glow: 0xc08f5c }
const STONE = { line: 0x3c3f4a, base: 0x8b909c, lit: 0xb4b9c4 }
const SNOW = 0xffffff
const PITCH = { x: 62, y: 42 } // what a place takes: more in depth than indoors, for everything here is tall

/** The pond, where the yard is large enough for one. */
const pondOf = ({ width, wall, mats }: Pick<Plan, 'width' | 'wall' | 'mats'>) => (width >= 260 && mats.height >= 56 ? { x: width - 94, y: wall + 30, width: 82, height: Math.min(40, mats.height - 36) } : null)

/** What stands in each row, from the left; a longer row starts over. */
const ROWS: readonly (readonly Kind[])[] = [
  ['cushion', 'bamboo', 'table', 'post', 'cushion', 'dummy', 'bamboo'],
  ['dummy', 'circle', 'post', 'floor', 'bamboo', 'table', 'circle'],
  ['floor', 'post', 'floor', 'dummy', 'circle', 'floor', 'bamboo'],
]
function stations(width: number, mats: Plan['mats'], pond: ReturnType<typeof pondOf>): Station[] {
  const out: Station[] = []
  const rows = Math.max(1, Math.min(4, Math.floor(mats.height / PITCH.y))), high = mats.height / rows, across = Math.max(2, Math.floor(mats.width / PITCH.x)), wide = mats.width / across
  for (let r = 0; r < rows; r++) {
    const y = Math.round(mats.y + high * (r + 1) - 7), kinds = ROWS[r % ROWS.length] as readonly Kind[], isFront = r === rows - 1
    for (let c = 0; c < across; c++) {
      let kind = kinds[c % kinds.length] as Kind
      let x = Math.round(mats.x + wide * (c + 0.5)) - (kind === 'bamboo' || kind === 'dummy' || kind === 'post' ? 14 : 0)
      // a fire in the near corner, and a target at the other end
      if (isFront && c === 0) { kind = 'hearth'; x = Math.round(mats.x + wide * 0.5) + 10 }
      else if (isFront && across > 3 && c >= across - 2) { if (c === across - 1) continue; kind = 'target'; x = width - 88 }
      // nobody stands in the water
      if (pond && x + 34 > pond.x && x - 14 < pond.x + pond.width && y + 2 > pond.y && y - 24 < pond.y + pond.height) continue
      out.push({ kind, x, y })
    }
  }
  return out
}

/** What fits into a yard of this size. */
export function yardPlan(width: number, height: number): Plan {
  const wall = Math.max(40, Math.min(84, Math.round(height * 0.345)))
  const mats = { x: 8, y: wall + 12, width: width - 16, height: height - wall - 18 }
  return { width, height, wall, things: {}, view: { x: 0, y: 0, width, height: wall - 12 }, lamps: [], stands: [], board: null, mats, stations: stations(width, mats, pondOf({ width, wall, mats })) }
}

/** A tree behind the fence, dressed for the season. */
function tree(on: Picture, x: number, foot: number, size: number, season: SeasonName, seed: number): void {
  const { leaves } = LAND[season]
  rect(on, x - 2, foot - size, 4, size, WOOD.dark); rect(on, x - 2, foot - size, 1, size, WOOD.base)
  if (season === 'snow') { // a pine under snow
    for (let i = 0; i < 4; i++) {
      const y = foot - size - 14 + i * 7, half = 5 + i * 3
      for (let r = 0; r < 8; r++) rect(on, x - Math.round((half * r) / 7), y + r, Math.round((half * r) / 7) * 2 + 1, 1, r < 3 ? SNOW : 0x3f6b5c)
    }
    return
  }
  const cy = foot - size - 4
  oval(on, x, cy + 2, size * 0.8, size * 0.55, leaves[0] as number); oval(on, x - 3, cy - 2, size * 0.6, size * 0.42, leaves[1] as number); oval(on, x + 5, cy, size * 0.42, size * 0.32, leaves[1] as number)
  for (let k = 0; k < size * 2; k++) dot(on, Math.round(x + (noise(seed, k) - 0.5) * size * 1.4), Math.round(cy + (noise(k, seed) - 0.6) * size * 0.8), leaves[2] as number)
}

/** What lies and grows on the ground. */
function litter(on: Picture, top: number, season: SeasonName): void {
  const { width, height } = on, { ground, leaves } = LAND[season]
  const many = Math.round((width * (height - top)) / 110)
  const darker = mixed(ground, 0x000000, 0.16), lighter = mixed(ground, 0xffffff, 0.22)
  for (let i = 0; i < many; i++) {
    const x = Math.floor(noise(i, 31) * width), y = top + Math.floor(noise(i, 32) * (height - top)), pick = noise(i, 33)
    if (season === 'snow') { if (pick < 0.5) rect(on, x, y, 3, 1, mixed(ground, 0x6f86b8, 0.22)); else dot(on, x, y, SNOW) }
    else if (pick < 0.62) { dot(on, x, y, darker); dot(on, x, y - 1, darker); dot(on, x + 2, y, lighter); dot(on, x + 2, y - 1, lighter); dot(on, x + 1, y, darker) } // a tuft
    else if (season === 'fireflies') { if (pick > 0.9) { const bloom = pick > 0.95 ? 0xfff3c4 : 0xf2a6c0; rect(on, x, y, 2, 2, bloom); dot(on, x, y + 2, darker) } }
    else if (pick > 0.68) { const color = leaves[i % leaves.length] as number; rect(on, x, y, 2, 1, color); if (season === 'maple') { dot(on, x + 1, y - 1, color); dot(on, x + 2, y + 1, color) } }
  }
}

function fence(on: Picture, wall: number, season: SeasonName): void {
  const { width } = on
  for (const y of [wall - 8, wall - 2]) { rect(on, 0, y, width, 3, WOOD.base); rect(on, 0, y, width, 1, season === 'snow' ? SNOW : WOOD.glow); rect(on, 0, y + 2, width, 1, WOOD.line) }
  for (let x = 4; x < width; x += 16) {
    rect(on, x, wall - 12, 4, 16, WOOD.dark); rect(on, x, wall - 12, 1, 16, WOOD.lit); rect(on, x + 3, wall - 12, 1, 16, WOOD.line)
    if (season === 'snow') rect(on, x - 1, wall - 13, 6, 2, SNOW); else rect(on, x, wall - 13, 4, 1, WOOD.glow)
  }
  rect(on, 0, wall + 4, width, 2, mixed(LAND[season].ground, 0x000000, 0.28))
}

function pond(on: Picture, at: NonNullable<ReturnType<typeof pondOf>>, season: SeasonName): void {
  const x = at.x + at.width / 2, y = at.y + at.height / 2, rx = at.width / 2 - 3, ry = at.height / 2 - 2
  oval(on, x, y, rx + 3, ry + 3, STONE.line)
  oval(on, x, y, rx + 2, ry + 2, STONE.base)
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; oval(on, x + Math.cos(a) * (rx + 1), y + Math.sin(a) * (ry + 1), 2.6, 1.8, i % 2 === 0 ? STONE.lit : STONE.base) }
  const water = season === 'snow' ? 0xbfe0f4 : season === 'maple' ? 0x3f7fa8 : 0x4ba3c7
  oval(on, x, y, rx - 1, ry - 1, mixed(water, 0x000000, 0.25)); oval(on, x, y + 1, rx - 2, ry - 2, water)
  if (season === 'snow') { // ice, with cracks
    line(on, Math.round(x - rx * 0.5), Math.round(y - 2), Math.round(x), Math.round(y + 3), SNOW); line(on, Math.round(x), Math.round(y + 3), Math.round(x + rx * 0.4), Math.round(y - 1), SNOW); line(on, Math.round(x), Math.round(y + 3), Math.round(x - 3), Math.round(y + ry * 0.6), SNOW)
    return
  }
  ring(on, x - rx * 0.3, y, 7, 3, mixed(water, 0xffffff, 0.45))
  if (season === 'fireflies') for (const [dx, dy] of [[0.35, -0.35], [0.5, 0.25], [-0.45, 0.35]] as const) { oval(on, x + rx * dx, y + ry * dy, 5, 2.5, 0x3f8f55); dot(on, Math.round(x + rx * dx), Math.round(y + ry * dy) - 1, 0xffb3d1) }
  else for (let i = 0; i < 9; i++) rect(on, Math.round(x + (noise(i, 41) - 0.5) * rx * 1.4), Math.round(y + (noise(i, 42) - 0.5) * ry * 1.2), 2, 1, LAND[season].leaves[i % 3] as number)
  // a fish
  oval(on, x + rx * 0.15, y + ry * 0.3, 3, 1.4, 0xff8a4c); dot(on, Math.round(x + rx * 0.15) - 4, Math.round(y + ry * 0.3), 0xff8a4c)
}

function lantern(on: Picture, x: number, foot: number, isLit: boolean, season: SeasonName): void {
  rect(on, x - 2, foot - 9, 5, 9, STONE.base); rect(on, x - 5, foot - 2, 11, 3, STONE.base); rect(on, x - 5, foot - 17, 11, 8, STONE.base); rect(on, x - 5, foot - 17, 11, 1, STONE.lit)
  rect(on, x - 2, foot - 15, 5, 5, isLit ? 0xffd27a : 0x4b5060); rect(on, x - 8, foot - 19, 17, 2, STONE.lit); rect(on, x - 5, foot - 21, 11, 2, season === 'snow' ? SNOW : STONE.base)
}

/** The yard, empty. */
export function yard(plan: Plan, hour: Hour, season: SeasonName): Picture {
  const { width, height, wall, mats, stations: places } = plan
  const on = picture(width, height, LAND[season].ground)
  const far = garden(width, wall, hour, season)
  on.pixels.set(far.pixels)
  // trees behind the fence
  const every = 118
  for (let i = 0, x = 74; x < width - 30; i++, x += every) if (Math.abs(x - width * 0.7) > 34) tree(on, x, wall - 4, 15 + Math.floor(noise(i, 51) * 6), season, i + 1)
  fence(on, wall, season)
  litter(on, wall + 7, season)
  // stepping stones from the dojo's side to the pond
  const water = pondOf(plan)
  for (let i = 0, x = 22; x < (water ? water.x - 12 : width - 40); i++, x += 21) oval(on, x, Math.round(mats.y + mats.height * 0.52 + Math.sin(i * 0.9) * 5), 6, 2.5, season === 'snow' ? mixed(STONE.lit, SNOW, 0.5) : STONE.base)
  if (water) pond(on, water, season)
  if (season === 'snow') { // somebody has been playing
    const x = 30, foot = wall + 26
    oval(on, x, foot - 6, 7, 6, 0xb9c8e2); oval(on, x - 1, foot - 7, 6, 5, SNOW); oval(on, x, foot - 16, 5, 5, 0xb9c8e2); oval(on, x - 1, foot - 17, 4, 4, SNOW)
    dot(on, x - 2, foot - 18, 0x15101a); dot(on, x + 1, foot - 18, 0x15101a); rect(on, x, foot - 16, 3, 1, 0xff8a4c); rect(on, x - 4, foot - 12, 9, 2, 0xd23a48); rect(on, x + 3, foot - 11, 2, 5, 0xd23a48)
  }
  // the fire has a ring of stones
  for (const { kind, x, y } of places) if (kind === 'hearth') { oval(on, x, y - 4, 19, 8, mixed(LAND[season].ground, 0x3a2118, 0.55)); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; oval(on, x + Math.cos(a) * 16, y - 4 + Math.sin(a) * 7, 3, 2, i % 2 === 0 ? STONE.lit : STONE.base) } }
  const isLit = hour === 'night' || hour === 'dusk'
  const lamps = [{ x: 58, y: wall + 24 }, ...(water ? [{ x: water.x - 10, y: water.y + 8 }] : [{ x: width - 18, y: wall + 24 }])]
  for (const { x, y } of lamps) lantern(on, x, y, isLit, season)
  illumine(on, [...lamps.map(({ x, y }) => ({ x, y: y - 10, reach: 72, power: 0.95 })), ...places.flatMap(({ kind, x, y }) => (kind === 'hearth' ? [{ x, y: y - 8, reach: 70, power: 0.95 }] : []))], hour, { x: 0, y: 0, width, height: wall - 12 })
  return on
}
