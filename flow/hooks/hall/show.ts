// How the hall gets on screen cheaply. It is cut into tiles, and a tile is only sent when something on it
// changed. What a tile looked like before is remembered as the finished picture, and as everybody moves in
// short loops, nearly every picture has been seen before: then nothing is drawn or packed at all.
import type { SeasonName } from '../../types'
import { picture, stamp } from './brush'
import type { Picture } from './brush'
import type { Hour } from './garden'
import { png, text64 } from './png'
import { plan, room } from './room'
import type { Plan } from './room'
import type { Item } from './things'

const WIDE = 380, HIGH = 180 // pixels the hall is about; a larger window has larger pixels, not more of them
const TILE = 46 // pixels a tile is about, across and down
const MOST_KEPT = 3000

export type Size = { columns: number; rows: number; cell: { width: number; height: number } }
type Tile = { key: string; column: number; row: number; columns: number; rows: number; x: number; y: number; ground: Picture; shown: string; png: string; on: Item[] }
export type Show = {
  size: Size
  hour: Hour
  season: SeasonName
  /** The terminal's pixels in one of the hall's. */
  scale: number
  plan: Plan
  tiles: Tile[]
  /** The tiles by their row and column. */
  grid: Tile[][]
  /** Which tile a pixel is in, across and down. */
  across: Uint8Array
  down: Uint8Array
  kept: Map<string, string>
}

/** `length` cells in parts of about `each`. */
function parts(length: number, each: number): { from: number; count: number }[] {
  const many = Math.max(1, Math.round(length / each))
  return Array.from({ length: many }, (_, i) => { const from = Math.round((i * length) / many); return { from, count: Math.round(((i + 1) * length) / many) - from } })
}
const scaleOf = ({ columns, rows, cell }: Size): number => Math.max(1, Math.round(cell.width / 5), Math.round(Math.min((columns * cell.width) / WIDE, (rows * cell.height) / HIGH)))

/** The empty hall for a window of this size, cut up. */
export function build(size: Size, hour: Hour, season: SeasonName): Show {
  const { columns, rows, cell } = size, scale = scaleOf(size)
  const width = Math.ceil((columns * cell.width) / scale), height = Math.ceil((rows * cell.height) / scale)
  const planned = plan(width, height, { width: cell.width / scale, height: cell.height / scale }), ground = room(planned, hour, season)
  const across = new Uint8Array(width), down = new Uint8Array(height), kept = new Map<string, string>()
  const wide = parts(columns, (TILE * scale) / cell.width), high = parts(rows, (TILE * scale) / cell.height)
  const grid = high.map((line, r) => wide.map((column, c) => {
    const x = Math.floor((column.from * cell.width) / scale), y = Math.floor((line.from * cell.height) / scale)
    const own = picture(Math.min(width, Math.ceil(((column.from + column.count) * cell.width) / scale)) - x, Math.min(height, Math.ceil(((line.from + line.count) * cell.height) / scale)) - y)
    for (let i = 0; i < own.height; i++) own.pixels.set(ground.pixels.subarray((y + i) * width + x, (y + i) * width + x + own.width), i * own.width)
    across.fill(c, x); down.fill(r, y)
    const tile: Tile = { key: `t${r}-${c}`, column: column.from, row: line.from, columns: column.count, rows: line.count, x, y, ground: own, shown: '', png: '', on: [] }
    return tile
  }))
  const show: Show = { size, hour, season, scale, plan: planned, tiles: grid.flat(), grid, across, down, kept }
  for (const tile of show.tiles) tile.png = packed(show, tile)
  return show
}

let desk = picture(1, 1)
/** The tile with what is on it, as the terminal takes it. */
function packed({ size: { cell }, scale }: Show, { ground, on, x, y, column, row, columns, rows }: Tile): string {
  let from = ground
  if (on.length > 0) {
    if (desk.width !== ground.width || desk.height !== ground.height) desk = picture(ground.width, ground.height)
    desk.pixels.set(ground.pixels)
    for (const item of on) stamp(desk, item.sprite, item.x - x, item.y - y)
    from = desk
  }
  return text64(png(from, column * cell.width - x * scale, row * cell.height - y * scale, columns * cell.width, rows * cell.height, scale))
}

/** Puts everything on, from the back to the front, and gives the tiles that look different now. */
export function put(show: Show, items: Item[]): Tile[] {
  const { grid, tiles, across, down, kept } = show
  for (const tile of tiles) if (tile.on.length > 0) tile.on = []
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
