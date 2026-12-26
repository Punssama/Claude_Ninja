// The war council: six lines, four plans, and what can be pressed on the page.
import { expect, test } from 'claude-code/testing'

import type { WarPlan } from '../types'
import Council from '../hooks/council'
import { spotAt } from '../hooks/dojo/page'
import type { Page, Spot } from '../hooks/dojo/page'
import { beside, FIELDS, FIRST, forces, isOpen, MODES, MOST, stepped } from '../hooks/war/plan'
import type { Field } from '../hooks/war/plan'
import { council } from '../hooks/war/table'

const SIZES = [
  [40, 8],
  [60, 12],
  [80, 21],
  [80, 24],
  [93, 38],
  [171, 38],
] as const

const lineOf = (on: Page, y: number) =>
  (on.sheet[y] ?? []).map(cell => (cell === null ? ' ' : cell.ch)).join('')
const allOf = (on: Page) => on.sheet.map((_, y) => lineOf(on, y)).join('\n')
const laid = (plan: WarPlan, more: Partial<Parameters<typeof council>[0]> = {}) =>
  council({
    plan,
    isGit: true,
    isDirty: false,
    focus: 'mode',
    columns: 80,
    rows: 24,
    down: 3,
    ...more,
  })
const lies = (a: Spot, b: Spot) =>
  a.x < b.x + b.columns && b.x < a.x + a.columns && a.y < b.y + b.rows && b.y < a.y + a.rows

// one test for each window: all of them in one would take longer than a test may
for (const [columns, rows] of SIZES)
  test(`every plan and every open field fits a window of ${columns}x${rows}`, () => {
    let pages = 0
    for (const mode of MODES)
      for (const reviewer of ['opus', ''])
        for (const [isGit, isApart, isDirty] of [
          [true, false, false],
          [true, true, false],
          [true, true, true],
          [false, false, false],
        ] as const) {
          const plan = { ...FIRST, mode, reviewer, isApart }
          const open = FIELDS.filter(field => isOpen(plan, field, isGit))
          // every field with the whole troop, and the smallest troops once each
          for (const [focus, count] of [
            ...open.map(field => [field, MOST] as const),
            ['mode', 1] as const,
            ['count', 4] as const,
          ]) {
            const at = `${mode} ${focus} ${count} '${reviewer}' ${isGit}${isApart}${isDirty}`
            const on = laid({ ...plan, count }, { isGit, isDirty, focus, columns, rows })
            pages += 1
            expect(on.sheet.length, at).toBe(rows)
            for (const row of on.sheet) expect(row.length, at).toBe(columns)
            expect(lineOf(on, rows - 1), at).toContain('Enter march')
            if (columns >= 80) expect(allOf(on), at).not.toContain('…')
            const march = on.spots.find(spot => spot.id === 'march')
            if (rows >= 21) expect(march, at).toBeDefined()
            if (march) expect(march.y + march.rows, at).toBeLessThanOrEqual(rows - 1)
            const arrows = on.spots.filter(spot => /^(less|more)\//.test(spot.id))
            expect(arrows.map(spot => spot.id).sort(), at).toEqual(
              open.flatMap(field => [`less/${field}`, `more/${field}`]).sort(),
            )
            for (const [i, one] of arrows.entries())
              for (const other of [...arrows.slice(i + 1), ...(march ? [march] : [])])
                expect(lies(one, other), `${at} ${one.id} ${other.id}`).toBe(false)
            // an arrow wins over the line it stands on, and is where it is drawn
            for (const spot of arrows) {
              const x = spot.x + (spot.id.startsWith('less') ? 1 : 2)
              expect(spotAt(on.spots, x, spot.y), at).toBe(spot.id)
              if (x < columns)
                expect(on.sheet[spot.y]?.[x]?.ch, `${at} ${spot.id}`).toBe(
                  spot.id.startsWith('less') ? '‹' : '›',
                )
            }
          }
        }
    expect(pages).toBeGreaterThan(100)
  })

const bare = (value: string) => value.replace(/[‹›]/g, '').trim()

test('a ready plan shows what it picks, and a role with nobody has no effort', () => {
  const picked = { ...FIRST, general: 'fable', soldier: 'fable', reviewer: '' }
  const shown = (plan: WarPlan) => {
    const on = laid(plan)
    // the second cell of a kanji is empty: kept as a mark, so that an index stays a column
    const lines = on.sheet.map(row => row.map(cell => (cell === null ? ' ' : cell.ch || '\u0000')))
    return (label: string) => {
      const line = lines.find(cells => cells.join('').slice(6).startsWith(label)) ?? []
      const part = (from: number, to: number) =>
        bare(line.slice(from, to).join('').replace(/\u0000/g, ''))
      return { line: line.join(''), model: part(18, 35), effort: part(37, 49) }
    }
  }
  const eco = shown({ ...picked, mode: 'eco' })
  expect(eco('General')).toMatchObject({ model: 'Sonnet', effort: 'medium' })
  expect(eco('Soldiers')).toMatchObject({ model: 'Haiku', effort: 'medium' })
  expect(eco('Metsuke')).toMatchObject({ model: 'Sonnet', effort: 'medium' })
  expect(eco('General').line).not.toContain('‹')
  const max = shown({ ...picked, mode: 'max' })
  expect(max('Plan').line).toContain('Oni')
  expect(max('Soldiers')).toMatchObject({ model: 'Opus', effort: 'xhigh' })
  const own = shown({ ...picked, general: '', mode: 'advanced' })
  expect(own('General')).toMatchObject({ model: 'This window', effort: 'as window' })
  expect(own('Soldiers')).toMatchObject({ model: 'Fable', effort: 'as window' })
  expect(own('Metsuke')).toMatchObject({ model: 'None', effort: '' })
  expect(own('Metsuke').line).toContain('the general reviews alone')
  const lines = allOf(laid(FIRST))
  const order = ['Plan', 'General', 'Metsuke', 'Soldiers', 'How many', 'Ground'].map(label =>
    lines.indexOf(` ${label}`),
  )
  expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(order).not.toContain(-1)
})

test('the troop and the march keep their places as the window grows', () => {
  const marchAt = (rows: number) => laid(FIRST, { rows }).spots.find(s => s.id === 'march')?.y
  expect(marchAt(11)).toBeUndefined()
  for (let rows = 12; rows <= 45; rows++) expect(marchAt(rows), `${rows}`).toBeDefined()
  expect(marchAt(21)).toBe(13) // one line each, with the troop
  expect(marchAt(22)).toBe(18) // two lines each
})

test('while a war is on the table offers to apply and to retreat, in every window', () => {
  for (const stage of ['armed', 'fighting'] as const)
    for (const [columns, rows] of [[40, 8], [60, 12], [80, 21], [80, 24], [171, 38]] as const)
      for (const isSure of [false, true]) {
        const on = laid(FIRST, { columns, rows, stage, isSure })
        const said = allOf(on)
        for (const line of on.sheet) expect(line.length).toBe(columns)
        expect(said).not.toContain('March')
        if (columns >= 80) expect(said).not.toContain('…')
        if (rows < 21) continue
        expect(said).toContain('Apply')
        expect(said).toContain(isSure ? 'Sure?' : 'Retreat')
        expect(on.spots.filter(s => s.id === 'march' || s.id === 'retreat').length).toBe(2)
      }
})

const open = (plan: WarPlan, from: Field, by: 1 | -1) => {
  const seen: Field[] = [from]
  for (;;) {
    const next = beside(plan, seen.at(-1) as Field, by, true)
    if (next === seen.at(-1)) return seen
    seen.push(next)
  }
}

test('the steps skip what is closed, and the own picks are kept', () => {
  expect(open({ ...FIRST, mode: 'eco' }, 'mode', 1)).toEqual(['mode', 'count', 'isApart'])
  expect(open({ ...FIRST, mode: 'advanced' }, 'mode', 1)).toEqual([...FIELDS])
  expect(open({ ...FIRST, mode: 'advanced', reviewer: '' }, 'isApart', -1)).toEqual(
    FIELDS.filter(field => field !== 'reviewerEffort').reverse(),
  )
  const eco: WarPlan = { ...FIRST, mode: 'eco' }
  for (const field of ['general', 'soldier', 'soldierEffort', 'reviewer'] as const)
    expect(stepped(eco, field, 1, true)).toEqual(eco)
  let plan: WarPlan = { ...FIRST, mode: 'advanced' }
  plan = stepped(plan, 'soldier', 1, true)
  plan = stepped(plan, 'soldierEffort', 1, true)
  const mine = forces(plan)
  for (let i = 0; i < MODES.length; i++) plan = stepped(plan, 'mode', 1, true)
  expect(plan.mode).toBe('advanced')
  expect(forces(plan)).toEqual(mine)
  expect(mine.soldier).toEqual({ model: 'haiku', effort: 'low' })
})

/** The table with a plan, and what is needed to work it. Lines stand at 2, 4, 6, 8, 10, 12. */
function seated(plan: unknown) {
  const posted: unknown[] = []
  let key: (e: { key: string }) => void = () => {}
  let pointer: (e: { type: string; x: number; y: number }) => void = () => {}
  const surface = {
    setState: () => {},
    post: (data: unknown) => posted.push(data),
    onKey: (hear: typeof key) => (key = hear),
    onPointer: (hear: typeof pointer) => (pointer = hear),
    elements: { Box: 'Box', Text: 'Text' },
  } as never
  const props = { plan, isGit: true, isDirty: false, columns: 80, rows: 24, down: 3 as const }
  const draw = () => (Council as unknown as (p: unknown, s: unknown) => unknown)(props, surface)
  draw()
  const click = (x: number, y: number) => {
    pointer({ type: 'down', x, y })
    draw()
  }
  const press = (...keys: string[]) => {
    for (const each of keys) key({ key: each })
    draw()
  }
  return { posted, click, press }
}

test('a table left open by the version before modes is drawn, and marches as it was', () => {
  const old = { general: '', soldier: 'opus', count: 2, reviewer: '', isApart: false }
  const { posted, press } = seated(old)
  press('return')
  expect(posted).toEqual([{ kind: 'march', plan: { ...FIRST, ...old, mode: 'advanced' } }])
})

test('a click beside a reviewer that is none picks the reviewer, not the plan', () => {
  const { posted, click, press } = seated({ ...FIRST, mode: 'advanced', reviewer: '' })
  click(60, 6)
  press('right', 'return')
  expect(posted).toEqual([
    { kind: 'march', plan: { ...FIRST, mode: 'advanced', reviewer: 'fable' } },
  ])
})

test('keys and mouse work the table, and the march posts the plan once', () => {
  const { posted, click, press } = seated(FIRST)
  press('left') // the focus begins on the plan: medium to eco
  click(20, 4) // a role the plan picks: the plan is picked instead
  press('right') // eco to medium
  click(47, 2) // the plan's right arrow: max
  click(47, 2) // advanced
  press('down', 'down', 'right') // general, its effort: as window to low
  press('j', 'j', 'j', 'l') // past the reviewer to the soldiers: sonnet to haiku
  click(36, 8) // the soldiers' effort, its left arrow: round to max
  click(33, 4) // the general's model, its right arrow: fable
  click(20, 6) // the reviewer's left arrow: opus to fable
  click(5, 10) // how many, picked by its line
  press('h')
  click(10, 19)
  press('return')
  expect(posted).toEqual([
    {
      kind: 'march',
      plan: {
        ...FIRST,
        mode: 'advanced',
        general: 'fable',
        generalEffort: 'low',
        soldier: 'haiku',
        soldierEffort: 'max',
        reviewer: 'fable',
        count: 3,
      },
    },
  ])
})
