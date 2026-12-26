// How the hall gets on screen cheaply. It is cut into tiles, and a tile is only sent when something on it
// changed. What a tile looked like before is remembered as the finished picture, and as everybody moves in
// short loops, nearly every picture has been seen before: then nothing is drawn or packed at all.
import type { SeasonName } from '../../types'
import { picture, stamp } from './brush'
import type { Picture, Sprite } from './brush'
import { camp } from './camp'
import { falling } from './garden'
import type { Hour } from './garden'
import { png, text64 } from './png'
import type { Over, Ratio } from './png'
import { plan, room } from './room'
import type { Plan } from './room'
import type { Item } from './things'
import { yard, yardPlan } from './yard'

/**
 * The hall's own pixels: the same across in every window, whose size only says how large it is shown. A window
 * taller than the hall gets more floor below, up to `TALLEST`, with the same things on it further apart.
 */
export const ROOM = { width: 560, height: 290 }
const TALLEST = 580
const TILE = 46, MOST_TILES = 80 // pixels a tile is about, across and down; a deeper hall has larger ones, not many more
const MOST_KEPT = 3000

/** Makes a piece of the hall into what the terminal takes. */
export type Pack = (...piece: Parameters<typeof png>) => string
const asPng: Pack = (...piece) => text64(png(...piece))

/** Letters over the hall: where their upper left corner is in the terminal's pixels. */
export type Tag = Over & { id: number }

export type Size = { columns: number; rows: number; cell: { width: number; height: number } }
type Tile = { key: string; column: number; row: number; columns: number; rows: number; x: number; y: number; ground: Picture; shown: string; png: string; on: Item[]; tags: Tag[] }
export type Show = {
  /** The room in the window it was made for, and within it the picture's own cells and where they start. */
  region: Size
  size: Size
  left: number
  top: number
  hour: Hour
  season: SeasonName
  /** Whether it is dressed for a war. */
  isWar: boolean
  /** The terminal's pixels in one of the hall's, across and down; and the same as whole numbers. */
  scale: { x: number; y: number }
  ratio: { x: Ratio; y: Ratio }
  /** Which place is in the picture: 0 is indoors, the rest are yards. */
  area: number
  plan: Plan
  /** The plans indoors and of a yard, for whoever is where the picture is not. */
  plans: readonly [Plan, Plan]
  /** What is in the air over it, as a loop of pictures. */
  weather: Sprite[]
  tiles: Tile[]
  /** The tiles by their row and column. */
  grid: Tile[][]
  /** Which tile a pixel is in, across and down. */
  across: Uint8Array
  down: Uint8Array
  kept: Map<string, string>
  pack: Pack
}

/** `length` cells in parts of about `each`. */
function parts(length: number, each: number): { from: number; count: number }[] {
  const many = Math.max(1, Math.round(length / each))
  return Array.from({ length: many }, (_, i) => { const from = Math.round((i * length) / many); return { from, count: Math.round(((i + 1) * length) / many) - from } })
}

/**
 * The picture for this much of a window: the whole hall, as large as fits, in the middle, its floor going on
 * down where the window is taller. It is stretched to
 * whole cells, by half a cell at the most. A window too small to show nearly every pixel gets a smaller hall.
 */
export function framed({ columns, rows, cell }: Size): { size: Size; left: number; top: number; width: number; height: number } {
  const fit = Math.min((columns * cell.width) / ROOM.width, (rows * cell.height) / ROOM.height)
  if (fit < 0.9) {
    const each = Math.max(1, Math.round(cell.width / 5))
    return { size: { columns, rows, cell }, left: 0, top: 0, width: Math.ceil((columns * cell.width) / each), height: Math.ceil((rows * cell.height) / each) }
  }
  const height = Math.max(ROOM.height, Math.min(TALLEST, Math.floor((rows * cell.height) / fit)))
  const wide = Math.min(columns, Math.round((ROOM.width * fit) / cell.width)), high = Math.min(rows, Math.round((height * fit) / cell.height))
  return { size: { columns: wide, rows: high, cell }, left: Math.floor((columns - wide) / 2), top: Math.floor((rows - high) / 2), width: ROOM.width, height }
}

/** Whether a hall was built for a window of this very size. */
export const isSamePlace = (region: Size, last: Show | null): last is Show =>
  last !== null && JSON.stringify(last.region) === JSON.stringify(region)

/**
 * The empty hall for a window of this size, cut up. `last` is the one before it: where the window has
 * not changed the places are the same ones, and everybody can stay at theirs.
 */
export function build(region: Size, hour: Hour, season: SeasonName, area = 0, isWar = false, last: Show | null = null, pack = asPng): Show {
  const { size, left, top, width, height } = framed(region), { columns, rows, cell } = size
  const ratio = { x: { out: columns * cell.width, art: width }, y: { out: rows * cell.height, art: height } }
  const scale = { x: ratio.x.out / width, y: ratio.y.out / height }
  const plans = isSamePlace(region, last) ? last.plans
    : [plan(width, height, { width: cell.width / scale.x, height: cell.height / scale.y }), yardPlan(width, height)] as const
  const planned = plans[area === 0 ? 0 : 1], ground = area === 0 ? room(planned, hour, season) : yard(planned, hour, season)
  if (isWar) camp(ground, planned, hour, area)
  const across = new Uint8Array(width), down = new Uint8Array(height), kept = new Map<string, string>()
  const each = Math.max(TILE, Math.ceil(Math.sqrt((width * height) / MOST_TILES)))
  const wide = parts(columns, (each * scale.x) / cell.width), high = parts(rows, (each * scale.y) / cell.height)
  const grid = high.map((line, r) => wide.map((column, c) => {
    const x = Math.floor((column.from * width) / columns), y = Math.floor((line.from * height) / rows)
    const own = picture(Math.ceil(((column.from + column.count) * width) / columns) - x, Math.ceil(((line.from + line.count) * height) / rows) - y)
    for (let i = 0; i < own.height; i++) own.pixels.set(ground.pixels.subarray((y + i) * width + x, (y + i) * width + x + own.width), i * own.width)
    across.fill(c, x); down.fill(r, y)
    const tile: Tile = { key: `t${r}-${c}`, column: column.from, row: line.from, columns: column.count, rows: line.count, x, y, ground: own, shown: '', png: '', on: [], tags: [] }
    return tile
  }))
  const weather = planned.view ? falling(planned.view.width, planned.view.height, season, area === 0 ? 1 : 3) : []
  const show: Show = { region, size, left, top, hour, season, isWar, scale, ratio, area, plan: planned, plans, weather, tiles: grid.flat(), grid, across, down, kept, pack }
  for (const tile of show.tiles) tile.png = packed(show, tile)
  return show
}

let desk = picture(1, 1)
/** The tile with what is on it, as the terminal takes it. */
function packed({ size: { cell }, ratio, pack }: Show, { ground, on, tags, x, y, column, row, columns, rows }: Tile): string {
  let from = ground
  if (on.length > 0) {
    if (desk.width !== ground.width || desk.height !== ground.height) desk = picture(ground.width, ground.height)
    desk.pixels.set(ground.pixels)
    for (const item of on) stamp(desk, item.sprite, item.x - x, item.y - y)
    from = desk
  }
  const left = column * cell.width, top = row * cell.height
  return pack(from, left, top, columns * cell.width, rows * cell.height, ratio.x, ratio.y, { x, y }, tags.map(tag => ({ ...tag, x: tag.x - left, y: tag.y - top })))
}

/** Puts everything on, from the back to the front, the letters last, and gives the tiles that look different now. */
export function put(show: Show, items: Item[], tags: readonly Tag[] = []): Tile[] {
  const { grid, tiles, across, down, kept, size: { cell } } = show
  for (const tile of tiles) { if (tile.on.length > 0) tile.on = []; if (tile.tags.length > 0) tile.tags = [] }
  for (const tag of tags) {
    const right = tag.x + tag.width * tag.size, bottom = tag.y + tag.height * tag.size
    for (const tile of tiles) if (tag.x < (tile.column + tile.columns) * cell.width && right > tile.column * cell.width && tag.y < (tile.row + tile.rows) * cell.height && bottom > tile.row * cell.height) tile.tags.push(tag)
  }
  for (const item of items.sort((a, b) => a.z - b.z)) {
    const { sprite: { width, height }, x, y } = item
    if (x >= across.length || y >= down.length || x + width <= 0 || y + height <= 0) continue
    const left = across[x < 0 ? 0 : x] as number, right = across[Math.min(across.length, x + width) - 1] as number, bottom = down[Math.min(down.length, y + height) - 1] as number
    for (let r = down[y < 0 ? 0 : y] as number; r <= bottom; r++) for (let c = left; c <= right; c++) grid[r]?.[c]?.on.push(item)
  }
  const changed: Tile[] = []
  for (const tile of tiles) {
    let looks = ''
    for (const { sprite, x, y } of tile.on) looks += `${sprite.id},${x},${y} `
    for (const { id, x, y } of tile.tags) looks += `t${id},${x},${y} `
    if (looks === tile.shown) continue
    const name = `${tile.key} ${looks}`
    let made = kept.get(name)
    if (made === undefined) {
      made = packed(show, tile)
      // the oldest go first
      if (kept.size >= MOST_KEPT) { let n = MOST_KEPT / 4; for (const old of kept.keys()) { kept.delete(old); if ((n -= 1) <= 0) break } }
      kept.set(name, made)
    }
    tile.shown = looks
    if (made !== tile.png) { tile.png = made; changed.push(tile) }
  }
  return changed
}
