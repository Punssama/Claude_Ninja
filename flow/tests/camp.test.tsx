import { expect, test } from 'claude-code/testing'

import type { SeasonName } from '../types'
import type { Picture } from '../hooks/hall/brush'
import { camp, stir } from '../hooks/hall/camp'
import type { Hour } from '../hooks/hall/garden'
import { plan as hallPlan, room } from '../hooks/hall/room'
import type { Plan } from '../hooks/hall/room'
import { build, framed, put } from '../hooks/hall/show'
import type { Show, Size } from '../hooks/hall/show'
import { yard, yardPlan } from '../hooks/hall/yard'

const sized = (columns: number, rows: number, width = 8, height = 18): Size => ({
  columns,
  rows,
  cell: { width, height },
})
const WINDOW = sized(171, 38),
  TALL = sized(171, 60)
const SIZES = [
  WINDOW,
  TALL,
  sized(93, 30),
  sized(60, 16),
  sized(40, 9),
  sized(24, 5),
  sized(300, 90, 6, 13),
]
const HOURS: Hour[] = ['dawn', 'day', 'dusk', 'night']
const SEASONS: SeasonName[] = ['sakura', 'fireflies', 'maple', 'snow']
const LOOP = 16

/** What `build` plans for a window, without painting it. */
function planFor(size: Size, area: number): Plan {
  const {
    size: { columns, rows, cell },
    width,
    height,
  } = framed(size)
  const each = {
    width: (cell.width * width) / (columns * cell.width),
    height: (cell.height * height) / (rows * cell.height),
  }
  return area === 0 ? hallPlan(width, height, each) : yardPlan(width, height)
}
/** The empty place before and after it is dressed. */
function both(
  plan: Plan,
  hour: Hour,
  season: SeasonName,
  area: number,
): { peace: Picture; war: Picture } {
  const empty = () => (area === 0 ? room(plan, hour, season) : yard(plan, hour, season))
  const war = empty()
  camp(war, plan, hour, area)
  return { peace: empty(), war }
}
/** How many pixels of a part differ. */
function differ(
  a: Picture,
  b: Picture,
  box = { x: 0, y: 0, width: a.width, height: a.height },
): number {
  let count = 0
  for (let y = box.y; y < box.y + box.height; y++)
    for (let x = box.x; x < box.x + box.width; x++) {
      if (a.pixels[y * a.width + x] !== b.pixels[y * a.width + x]) count += 1
    }
  return count
}
const looks = (plan: Plan, area: number, step: number, isCalm = false): string =>
  stir(plan, area, step, isCalm)
    .map(({ sprite, x, y, z }) => `${sprite.id},${x},${y},${z}`)
    .join(' ')
const pictures = (show: Show): string[] => show.tiles.map(tile => tile.png)

test('the dojo is dressed for a war, and as it was when the war is over', () => {
  for (const area of [0, 1]) {
    const before = pictures(build(WINDOW, 'day', 'snow', area))
    const during = pictures(build(WINDOW, 'day', 'snow', area, true))
    expect(during.filter((png, i) => png !== before[i]).length > before.length / 2).toBe(true)
    expect(pictures(build(WINDOW, 'day', 'snow', area))).toEqual(before)
  }
})

test('the board, the door and what is seen through it stay as they are', () => {
  for (const size of [WINDOW, sized(60, 16)])
    for (const hour of ['day', 'night'] as const) {
      const plan = planFor(size, 0),
        { peace, war } = both(plan, hour, 'maple', 0)
      expect(differ(peace, war) > 1000).toBe(true)
      for (const box of [plan.things.board, plan.things.window, plan.view])
        if (box) {
          expect(differ(peace, war, box)).toBe(0)
        }
    }
  // outside, the view is the sky: banners stand before it, but most of it is still seen
  const plan = planFor(WINDOW, 1),
    { peace, war } = both(plan, 'dusk', 'sakura', 1)
  const sky = plan.view as NonNullable<Plan['view']>
  expect(differ(peace, war, sky) < sky.width * sky.height * 0.4).toBe(true)
})

test('a camp fits into every window', () => {
  for (const size of SIZES)
    for (const area of [0, 1]) {
      const plan = planFor(size, area),
        { peace, war } = both(plan, 'night', 'snow', area)
      expect(differ(peace, war) > 0).toBe(true)
      for (let step = 0; step < LOOP; step++)
        for (const { sprite, x, y } of stir(plan, area, step, false)) {
          expect(x >= 0 && y >= 0).toBe(true)
          expect(x + sprite.width <= plan.width && y + sprite.height <= plan.height).toBe(true)
        }
    }
  // and is cut up where there is hardly any window
  for (const area of [0, 1]) expect(build(sized(24, 5), 'night', 'snow', area, true).isWar).toBe(true)
})

test('it is dressed at every hour and in every season', () => {
  for (const area of [0, 1])
    for (const hour of HOURS)
      for (const season of SEASONS) {
        const { peace, war } = both(planFor(sized(40, 9), area), hour, season, area)
        expect(differ(peace, war) > 1000).toBe(true)
      }
})

test('few things move in a camp, in a short loop, and none for who wants it calm', () => {
  for (const area of [0, 1]) {
    const show = build(WINDOW, 'dusk', 'maple', area, true),
      { plan } = show
    expect(stir(plan, area, 0, false).length <= 5).toBe(true)
    const seen = new Set<string>()
    for (let step = 0; step < LOOP; step++) {
      seen.add(looks(plan, area, step))
      expect(looks(plan, area, step + LOOP)).toBe(looks(plan, area, step))
      // no more often than every second step
      if (step % 2 === 1) expect(looks(plan, area, step)).toBe(looks(plan, area, step - 1))
      expect(looks(plan, area, step, true)).toBe(looks(plan, area, 0, true))
    }
    expect(seen.size > 1).toBe(true)
    // once round, every picture has been drawn
    const round = () => {
      let sent = 0
      for (let step = 0; step < LOOP; step++) sent += put(show, stir(plan, area, step, false)).length
      return sent
    }
    round()
    const { size } = show.kept
    round()
    expect(show.kept.size).toBe(size)
    // two seconds of it
    expect(round() / 2 < 40).toBe(true)
  }
})

test('nothing of the camp stands on the door, the board or a place to work', () => {
  for (const size of SIZES)
    for (const area of [0, 1]) {
      const plan = planFor(size, area)
      const kept = [plan.things.board, plan.things.window].filter(box => box !== undefined)
      for (const { sprite, x, y } of stir(plan, area, 0, true)) {
        const covers = (px: number, py: number) =>
          px >= x && px < x + sprite.width && py >= y && py < y + sprite.height
        for (const s of plan.stations) expect(covers(s.x, s.y - 4)).toBe(false)
        for (const b of kept) {
          const apart =
            x >= b.x + b.width ||
            x + sprite.width <= b.x ||
            y >= b.y + b.height ||
            y + sprite.height <= b.y
          expect(apart).toBe(true)
        }
      }
    }
})
