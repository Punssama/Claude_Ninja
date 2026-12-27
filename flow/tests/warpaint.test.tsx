// The dashboard while a war is on: what is laid over the normal picture, and that nothing of it
// is left behind.
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { dashboard, rowsOf } from '../hooks/dashboard'
import type { Cell } from '../hooks/dashboard'
import { fresh, live } from '../hooks/live'
import type { Now } from '../hooks/live'
import { badge, JOLT, lacquer, lead } from '../hooks/warpaint'
import type { WarSight } from '../types'

const paint = (color: string, text: string) => `\x1b[38;2;${color}m${text}\x1b[0m`
const FRAME = '105;110;150', RED = '243;139;168', FAINT = '147;153;178'
const wall = paint(FRAME, '│')

/** What statusline.cjs prints: three columns of `col` cells, a task, and a second panel or none. */
function printed(col: number, task: string, hasSide = false): string {
  const line = (l: string, j: string, r: string) =>
    paint(FRAME, l + Array(3).fill('─'.repeat(col)).join(j) + r)
  const meter = (i: number) =>
    ` ${paint('1;2;3', `m${i}`)} ${paint(i === 2 ? RED : '9;9;9', '━━━●')}`
    + `${paint('88;91;112', '─'.repeat(col - 9))} `
  const who = `Opus${' '.repeat(col - 2)}`, inner = col * 3 + 2
  const free = inner - 2 - who.length - task.length - (task === '' ? 0 : 4) - 5
  const words = task === '' ? '' : `${paint('7;7;7', task)}  ${paint(FAINT, '9s')}`
  const rows = [
    line('╭', '┬', '╮'), wall + [0, 1, 2].map(meter).join(wall) + wall, line('├', '┴', '┤'),
    `${wall} ${who}${words}${' '.repeat(free)}$1.00 ${wall}`, line('╰', '─', '╯'),
  ]
  const rule = '─'.repeat(20), left = `${wall} flow${' '.repeat(10)}main ${wall}`
  const side = [
    paint(FRAME, `╭${rule}╮`), left, paint(FRAME, `├${rule}┤`), left, paint(FRAME, `╰${rule}╯`),
  ]
  return rows.map((row, i) => (hasSide ? `${row}  ${side[i]}` : row)).join('\n')
}
const drawing = (...of: Parameters<typeof printed>) => rowsOf(printed(...of))

const WAR: WarSight = {
  stage: 'fighting', mode: 'medium', out: 2, most: 4, hasMetsuke: true, isReviewed: false, aids: 0,
}
const NOW: Now = {
  frame: 100, isMoving: true, isWorking: true, cheers: 0, scares: 0, clones: 0,
  outfit: 'shadow', time: 1_000_000,
}
const REST: Now = { ...NOW, isMoving: false, isWorking: false }
const CALM: Now = { ...NOW, isWorking: false } // the clock runs, and Claude does nothing
const said = (rows: Cell[][]) => rows.map(row => row.map(c => c.ch).join(''))
const words = (war: Partial<WarSight>, room: number) =>
  badge({ ...WAR, ...war }, room)?.map(c => c.ch).join('')
/** Whether the frame is in the plain colors of a war, with no wave on it. */
const isPlain = (rows: Cell[][], drawn: Cell[][]) => rows.every((row, r) =>
  row.every((cell, c) => drawn[r]![c]!.color !== '#696e96' || cell.color === lacquer(cell.ch)))

/** The elements a hook draws with: they are handed out in a drawing alone. */
async function table($: Engine, on: On): Promise<Parameters<typeof dashboard>[0]> {
  let given: Parameters<typeof dashboard>[0] | undefined
  on('ui.render', { component: 'StatusLine' }, ($, e) => {
    if (e.surface === 'terminal') given = $.ui.resolve(e)
    const { Text } = $.ui.resolve(e)
    return <Text>another</Text>
  })
  await $.ui.mount({
    plugin: 'flow', surface: 'terminal', component: 'StatusLine', requestId: 'site:status',
    viewport: { columns: 60, rows: 40, isFullscreen: true },
    props: { text: 'another', isManaged: false, isWorking: false, maxRows: 5, columns: 56 },
  })
  return given!
}

test('without a war the dashboard is as ever, and the badge gives its place to the clones', () => {
  const drawn = drawing(30, 'Reading', true)
  expect(live(drawn, fresh(), { ...REST, war: null })).toEqual(drawn)
  const a = fresh(), b = fresh()
  for (let i = 0; i < 60; i++) {
    const now = { ...NOW, frame: 100 + i, clones: 2, cheers: i > 20 ? 1 : 0, scares: i > 40 ? 1 : 0 }
    const rows = live(drawn, a, { ...now, war: null })
    expect(rows).toEqual(live(drawn, b, now))
    expect(said(rows)[3]).toContain('影 2')
  }
  expect(said(live(drawn, fresh(), { ...NOW, clones: 2, war: WAR }))[3]).not.toContain('影')
})

test('at rest a war changes the color of the frame, adds its badge, and nothing else', () => {
  const drawn = drawing(30, 'Reading', true)
  const rows = live(drawn, fresh(), { ...REST, war: WAR })
  const place = said(rows)[3]!.indexOf('戦')
  expect(said(rows)[3]).toContain('9s   戦 侍 兵 2/4 目   ')
  const length = badge(WAR, 99)!.length
  rows.forEach((row, r) => row.forEach((cell, c) => {
    const was = drawn[r]![c]!
    if (r === 3 && c >= place && c < place + length) expect(was.ch).toBe(' ')
    else if (was.color === '#696e96') expect(cell).toEqual({ ...was, color: lacquer(was.ch) })
    else expect(cell).toEqual(was)
  }))
  expect(lacquer('╭')).not.toBe(lacquer('─'))
})

test('the badge tells how the war stands, in the room there is', () => {
  expect(words({ stage: 'armed', out: 0 }, 40)).toBe('戦 侍 ready')
  expect(words({ stage: 'armed', out: 0 }, 10)).toBe('戦 侍')
  expect(words({ mode: 'eco' }, 40)).toBe('戦 忍 兵 2/4 目')
  expect(words({ mode: 'max', aids: 1 }, 40)).toBe('戦 鬼 兵 2/4 目 +1')
  expect(words({ mode: 'advanced' }, 14)).toBe('戦 兵 2/4')
  expect(words({ isReviewed: true }, 12)).toBe('戦 兵 2/4 目')
  expect(words({}, 7)).toBe('戦 2/4')
  expect(words({}, 5)).toBe('戦 侍')
  expect(words({}, 2)).toBe('戦')
  expect(words({}, 1)).toBeUndefined()
  expect(words({}, -6)).toBeUndefined()
  // a war without one does not show its sign
  expect(words({ hasMetsuke: false }, 40)).toBe('戦 侍 兵 2/4')
  const eye = (isReviewed: boolean) => badge({ ...WAR, isReviewed }, 40)?.find(c => c.ch === '目')
  expect(eye(true)?.color).not.toBe(eye(false)?.color)
  // the cells of a wide character are two, so the length is what it takes on the screen
  expect(badge(WAR, 40)?.length).toBe(15)
})

test('rows keep their length, words are whole, and dashboard() takes each picture', async ($, on) => {
  const Table = await table($, on)
  const stages = [
    { ...WAR, stage: 'armed' as const, out: 0 }, { ...WAR, out: 0 }, WAR,
    { ...WAR, mode: 'max' as const, out: 9, most: 12, isReviewed: true, aids: 2 }, null,
  ]
  const seen = new Set<boolean>(), TASKS = ['', 'Reading', 'A longer name']
  for (let col = 12; col < 60; col += 13) for (const task of TASKS) {
    if (col * 2 - 8 < task.length + 8) continue
    const hasSide = col % 2 === 0, drawn = drawing(col, task, hasSide), memory = fresh()
    const widths = drawn.map(row => row.length), before = structuredClone(drawn)
    for (let i = 0; i < 100; i += 5) {
      const war = stages[Math.floor(i / 20)]!
      const now = { ...NOW, frame: 100 + i, war, isWorking: i % 20 > 6, scares: i > 50 ? 1 : 0 }
      const rows = live(drawn, memory, now), row = said(rows)[3]!
      expect(rows.map(each => each.length)).toEqual(widths)
      expect(dashboard(Table, rows, widths[0]!, null)).not.toBeNull()
      expect(row).toContain('Opus ')
      expect(row).toContain(task)
      expect(row).toContain('   $1.00 │')
      const badged = row.indexOf('戦')
      if (badged >= 0) expect(row.slice(badged - 3, badged)).toBe('   ')
      if (war !== null) seen.add(badged >= 0)
    }
    expect(drawn).toEqual(before) // what was read is never painted over
  }
  expect([...seen].sort()).toEqual([false, true])
})

test('as many blades fly round the main frame as soldiers are out, from one to four', () => {
  const drawn = drawing(30, 'Reading', true), width = said(drawn)[0]!.indexOf('╮') + 1
  const most = (out: number) => {
    const memory = fresh()
    let count = 0
    for (let i = 0; i < 100; i++) {
      const rows = live(drawn, memory, { ...NOW, frame: 100 + i, war: { ...WAR, out, most: 12 } })
      const text = said(rows).join('')
      count = Math.max(count, [...text].filter(ch => ch === '┿').length)
      expect(rows.map(row => row.slice(width).map(c => c.ch).join(''))).toEqual(
        drawn.map(row => row.slice(width).map(c => c.ch).join('')),
      )
    }
    return count
  }
  expect([0, 1, 2, 3, 4, 9].map(most)).toEqual([1, 1, 2, 3, 4, 4])
})

test('a wave goes out when a war begins and when it ends, and leaves the normal picture', () => {
  const drawn = drawing(30, 'Reading', true), memory = fresh()
  const at = (frame: number, now: Partial<Now>) => live(drawn, memory, { ...CALM, frame, ...now })
  const peace = (frame: number) => {
    const other = fresh()
    for (let i = 0; i < 60; i++) live(drawn, other, { ...CALM, frame: frame - 60 + i })
    return live(drawn, other, { ...CALM, frame })
  }

  for (let f = 0; f < 60; f++) at(f, {})
  // at rest the change itself is drawn before the clock starts, and the wave comes with the clock
  expect(isPlain(at(60, { war: WAR, isMoving: false }), drawn)).toBe(true)
  expect(isPlain(at(63, { war: WAR }), drawn)).toBe(false)
  for (let f = 64; f < 84; f++) at(f, { war: WAR })
  expect(isPlain(at(85, { war: WAR }), drawn)).toBe(true)

  expect(at(86, { isMoving: false })).toEqual(drawn)
  expect(at(89, {})).not.toEqual(peace(89))
  for (let f = 90; f < 112; f++) at(f, {})
  expect(at(112, {})).toEqual(peace(112)) // well within the four seconds the clock runs
  expect(at(113, { isMoving: false })).toEqual(drawn)
})

test('the first drawing in a war plays no wave, nor does one that stands still', () => {
  const drawn = drawing(30, 'Reading'), memory = fresh()
  for (let i = 0; i < 40; i++)
    expect(isPlain(live(drawn, memory, { ...CALM, frame: 100 + i, war: WAR }), drawn)).toBe(true)

  // motion switched off: the clock ticks once, says so, and nothing is kept for later
  const still = fresh()
  live(drawn, still, REST)
  live(drawn, still, { ...REST, frame: 101, war: WAR })
  live(drawn, still, { ...REST, frame: 102, war: WAR })
  expect(isPlain(live(drawn, still, { ...CALM, frame: 104, war: WAR }), drawn)).toBe(true)
})

test('the badge glows for a moment when a soldier comes or goes', () => {
  const drawn = drawing(30, 'Reading'), memory = fresh()
  const sign = (frame: number, out: number) =>
    live(drawn, memory, { ...CALM, frame, war: { ...WAR, out } })[3]!.find(c => c.ch === '戦')?.color
  const plain = sign(100, 1)
  expect(sign(101, 1)).toBe(plain)
  expect(sign(102, 2)).not.toBe(plain)
  expect(sign(105, 2)).not.toBe(plain)
  expect(sign(110, 2)).toBe(plain)
})

test('a failure still shows on the crimson frame, and a meter in need keeps its color', () => {
  const drawn = drawing(30, 'Reading'), memory = fresh()
  live(drawn, memory, { ...CALM, frame: 100, war: WAR })
  const jolted = live(drawn, memory, { ...CALM, frame: 101, war: WAR, scares: 1 })
  expect(jolted[0]!.slice(0, 32).every(c => c.color === JOLT)).toBe(true)
  const rest = live(drawn, fresh(), { ...REST, war: WAR })
  expect(rest[1]!.filter(c => c.color === '#f38ba8')).toHaveLength(4)
})

test('it says with what the general really thinks, not what the window is set to', () => {
  const row = (who: string, rest: string) => rowsOf(`│ ${who}${rest} │`)[0]!
  const as = (who: string, rest: string, model: string, effort: string) => {
    const line = row(who, rest), { length } = line
    lead(line, { model, effort })
    expect(line).toHaveLength(length)
    return line.map(c => c.ch).join('')
  }
  const own = '\u{f0774} Opus 5.6   \u{f0787} xhigh', task = '\u{f046e} Reading      $1.00'
  const far = `${' '.repeat(12)}${task}`
  expect(as(own, far, 'opus', 'medium')).toContain('│ \u{f0774} Opus 5.6   \u{f1841} medium   ')
  expect(as(own, far, 'sonnet', 'medium')).toContain('│ \u{f0680} Sonnet   \u{f1841} medium   ')
  expect(as(own, far, 'opus', 'max')).toContain('Opus 5.6   \uf06d max   ')
  // what the plan leaves to the window is the window's
  expect(as(own, far, '', '')).toBe(row(own, far).map(c => c.ch).join(''))
  expect(as(own, far, '', 'low')).toContain('Opus 5.6   \u{f09fc} low   ')
  expect(as(own, `   ${task}`, '', 'medium')).toContain('│ \u{f0774} Opus   \u{f1841} medium')
  // a model without an effort of its own, and what follows is no effort
  expect(as('\u{f0774} Opus 5.6', `${' '.repeat(9)}${far}`, 'opus', 'medium')).toContain('Opus 5.6   \u{f1841} medium   ')
  // where it is tight the version goes first, and what follows stays where it is
  const tight = as(own, `   ${task}`, 'opus', 'medium')
  expect(tight).toContain('│ \u{f0774} Opus   \u{f1841} medium')
  expect(tight.indexOf('Reading')).toBe(row(own, `   ${task}`).map(c => c.ch).join('').indexOf('Reading'))
})

/** A dashboard with a war on, as the engine asks for it, and the parts switched off in the dojo. */
const mounted = (on: On, off: string[]) => {
  mock.clock(on, { now: 1_000_000 })
  mock.env(on, {})
  mock.store(on, { choices: { off } })
  on('state.get', { plugin: 'flow', key: 'warSight' }, () =>
    ({ value: { value: WAR, version: 1 } }) as never)
  const columns = 30 * 3 + 4
  return {
    plugin: 'flow', surface: 'terminal', component: 'StatusLine', requestId: 'site:status',
    viewport: { columns: columns + 4, rows: 40, isFullscreen: true },
    props: {
      text: `${printed(30, 'Reading')}\x1b[38;2;0;0;${columns + 4}m\x1b[0m`,
      isManaged: false, isWorking: false, maxRows: 5, columns,
    },
  } as const
}
test('whoever waits is counted beside the task, in peace and in war, and first where it is tight', () => {
  const row = (over: Partial<Now>, col = 30) =>
    said(live(drawing(col, 'Reading'), fresh(), { ...REST, war: null, ...over }))[3]!
  expect(row({ asking: 2 })).toContain('用 2')
  expect(row({ asking: 0 })).not.toContain('用')
  expect(row({ asking: 2, clones: 3 })).toMatch(/用 2 {3}影 3/)
  expect(row({ asking: 2, war: WAR })).toMatch(/用 2 {3}戦/)
})
test('the dashboard asks for the war', async ($, on) => {
  const ui = await $.ui.mount(mounted(on, []))
  expect(JSON.stringify(await ui.drawn())).toContain('戦')
})
test('and leaves it out when its look is switched off', async ($, on) => {
  const ui = await $.ui.mount(mounted(on, ['war']))
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn).toContain('Reading')
  expect(drawn).not.toContain('戦')
})

test('the badge keeps its distance where the words have grown and no task is there', () => {
  const line = `│ \u{f0680} Sonnet 5   \u{f09fc} low${' '.repeat(26)}$1.00 │`, wide = [...line].length
  const rule = '─'.repeat(9), rest = '─'.repeat(wide - 22)
  const rows = rowsOf([`╭${rule}┬${rule}┬${rest}╮`, `│${' '.repeat(wide - 2)}│`, `├${rule}┴${rule}┴${rest}┤`, line, `╰${'─'.repeat(wide - 2)}╯`].join('\n'))
  const general = { model: '', effort: 'medium' }
  const drawn = said(live(rows, fresh(), { ...REST, war: { ...WAR, general } }))[3]
  expect(drawn).toContain('medium   戦')
})
