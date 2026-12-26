import type { On } from 'claude-code'
import { describe, expect, mock, test } from 'claude-code/testing'

import { gradient } from '../hooks/paint'
import { count, dayOf, promptTimes } from '../hooks/stats'
import { standing } from '../hooks/rank'
import { ACT_NAMES, choose, lengthOf, picture } from '../hooks/mascot/acts'
import { SIZES } from '../hooks/mascot/canvas'
import { SCRIBE, scribe, settle, STAGE } from '../hooks/mascot/scribe'
import type { Scene } from '../hooks/mascot/scribe'
import { cells, drawnFor, rowsOf } from '../hooks/dashboard'
import { fold } from '../hooks/fold'
import { fresh, live } from '../hooks/live'
import { footing } from '../hooks/mascot/life'
import { BUBBLE, example, finished, proverb, runningLow, working } from '../hooks/words'

/** Rows of the drawn stage in which something shows in the ninja's own columns. */
const textOf = (node: unknown): string => (typeof node === 'string' ? node : ((node as { children?: unknown[] }).children ?? []).map(textOf).join(''))
const ninjaRows = (drawn: unknown) => ((drawn as { children?: unknown[] }).children ?? []).filter(row => [...textOf(row)].slice(STAGE.columns - SCRIBE.columns).join('').trim() !== '').length

const HOUR = 3600000
const NOON = Date.UTC(2026, 11, 24, 12)

describe('streak', () => {
  test('counts days in a row up to today', () => {
    const times = [NOON, NOON - HOUR, NOON - 24 * HOUR, NOON - 72 * HOUR]
    expect(count(times, NOON, 0)).toEqual({ streak: 2, today: 2, total: 4, days: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 2] })
  })
  test('still stands before the first prompt of the day, and is 0 after a missed day', () => {
    expect(count([NOON - 24 * HOUR], NOON, 0).streak).toBe(1)
    expect(count([NOON - 48 * HOUR], NOON, 0).streak).toBe(0)
    expect(count([], NOON, 0).streak).toBe(0)
  })
  test('uses the person\'s own midnight', () => {
    const late = Date.UTC(2026, 11, 23, 18) // 01:00 on the 24th at UTC+7
    expect(dayOf(late, -420)).toBe(dayOf(NOON, -420))
  })
  test('reads times only from the history\'s own field', () => {
    const line = JSON.stringify({ display: 'look: {"timestamp":1111111111111}', timestamp: NOON })
    expect(promptTimes(line + '\nnot json\n')).toEqual([NOON])
  })
})

const SMALL = { ...SIZES.small, down: 3 } as const

// one test for each size: all of them in one take longer than a test may on a busy computer
const EVERY = [SIZES.small, SIZES.large].flatMap(s => [{ ...s, down: 2 }, { ...s, down: 3 }] as const)
for (const size of EVERY) test(`every act is whole at ${size.columns} by ${size.rows}, ${size.down} dots down`, () => {
  for (const act of ACT_NAMES) {
    for (let frame = 0; frame < lengthOf(act); frame += 13) {
      const rows = picture({ act, foe: frame % 2 === 0 ? 'bug' : 'oni', frame }, size)
      expect(rows.length).toBe(size.rows)
      for (const row of rows) expect(row.reduce((n, run) => n + [...run.text].length, 0)).toBe(size.columns)
    }
  }
})

test('acts follow each other without a jump in the headband, and do not repeat', () => {
  for (const act of ACT_NAMES) expect(lengthOf(act) % 9).toBe(0)
  for (const last of ACT_NAMES) {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) seen.add(choose(last, () => (i + 0.5) / 40).act)
    expect(seen.has('rest') || (last !== 'rest' && seen.has(last))).toBe(false)
    expect(seen.size).toBe(ACT_NAMES.length - (last === 'rest' ? 1 : 2))
  }
})

test('daylight shows between its legs, standing and cutting', () => {
  for (const act of ['rest', 'cut'] as const) for (let frame = 0; frame < Math.min(40, lengthOf(act)); frame++) {
    // the row above the feet, between the middle legs
    const cells = (picture({ act, foe: 'bug', frame }, SMALL)[13] ?? []).flatMap(run => [...run.text].map(ch => ({ ch, color: run.color, back: run.backgroundColor })))
    for (const { ch, color, back } of cells.slice(17, 19)) {
      expect(back).toBeUndefined()
      expect(ch === ' ' || color === '#12131b').toBe(true)
    }
  }
})

test('the ninja acts by itself and at a click, and rests out of focus', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, {})
  on('fs.stat', () => { throw new Error('missing') })
  const ui = await $.ui.mount({ ...WELCOME, viewport: { columns: 100, rows: 40, isFullscreen: true } })
  const seen = async () => JSON.stringify(await ui.drawn({ in: 'hero' }))
  const standing = new Set<string>()
  for (let frame = 0; frame < 26; frame++) { standing.add(await seen()); await ui.advance(110) }
  await ui.advance(110 * 12)
  expect(standing.has(await seen())).toBe(false) // it started something by itself
  await ui.setWindowFocused(false)
  const away = await seen()
  await ui.advance(2000)
  expect(await seen()).toBe(away)
  await ui.setWindowFocused(true)
  await ui.pointer({ type: 'down', x: 5, y: 5, button: 'left' })
  await ui.advance(110 * 9)
  expect(await seen() === away || standing.has(await seen())).toBe(false)
})

const BESIDE = {
  plugin: 'flow', surface: 'terminal', component: 'BesidePrompt', requestId: 'site:beside',
  props: { maxColumns: 30, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const

test('every scene of the small ninja is whole', () => {
  const scenes: Scene[] = [{ kind: 'rest', strokes: 0, isBlinking: true }]
  for (let i = 0; i < 27; i++) scenes.push({ kind: 'write', strokes: i * 2, age: i % 7 }, { kind: 'forge', frame: i % 9 }, { kind: 'done', frame: i }, { kind: 'sleep', strokes: i, frame: i * 3 })
  for (const down of [2, 3] as const) for (const scene of scenes) {
    for (const height of [SCRIBE.rows, 3, 2]) {
      const rows = scribe(scene, down, height)
      expect(rows.length).toBe(height)
      for (const row of rows) expect(row.reduce((n, run) => n + [...run.text].length, 0)).toBe(SCRIBE.columns)
    }
  }
})

test('with little room the scroll gets narrow and is never cut', () => {
  const paper = (strokes: number, height: number) => JSON.stringify(scribe({ kind: 'rest', strokes, isBlinking: false }, 3, height).at(-1))
  const cut = JSON.stringify(scribe({ kind: 'rest', strokes: 22, isBlinking: false }, 3)[2])
  for (const height of [3, 2]) {
    expect(paper(22, height) === cut).toBe(false)
    expect(paper(22, height)).toBe(paper(22, 3)) // one and the same scroll
    for (let strokes = 0; strokes < 12; strokes++) expect(paper(strokes, height) === paper(strokes + 1, height)).toBe(false) // each stroke shows
  }
})

test('a full scroll looks the same with its strokes counted down', () => {
  for (let strokes = 0; strokes < 200; strokes++) {
    expect(settle(strokes)).toBeLessThan(50)
    expect(scribe({ kind: 'write', strokes: settle(strokes), age: 0 }, 3)).toEqual(scribe({ kind: 'write', strokes, age: 0 }, 3))
  }
})

test('the small ninja writes at a key, and counts it without its text', async ($, on) => {
  mock.env(on, { WT_SESSION: '1' })
  const stored: unknown[] = []
  on('state.set', (_, e, next) => { stored.push(e.value); return next(e) })
  on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: e.text.length + e.inputText.length }))
  const ui = await $.ui.mount(BESIDE)
  const seen = async () => JSON.stringify(await ui.drawn({ in: 'stage' }))
  const still = await seen()
  // the test raises what the engine raises; a mod itself has no such call
  const prompt = $.prompt as unknown as { edit: (e: object) => Promise<{ text: string }> }
  const box = await prompt.edit({ text: 'secre', cursor: 5, start: 5, end: 5, inputText: 't' })
  expect(box.text).toBe('secret')
  expect(await seen() === still).toBe(false)
  expect(stored).toEqual([1])
  await ui.advance(110 * 12)
  expect(await seen() === still).toBe(false) // the ink stays on the paper
})

test('it stays in the rows the chat never reaches, and ducks where there are words', async ($, on) => {
  mock.env(on, { WT_SESSION: '1' })
  const shape = (y: number, kind: 'conversation' | 'interface' = 'conversation') => [{ x: 0, y, columns: 9, rows: 1, kind }]
  const ui = await $.ui.mount({ ...BESIDE, viewport: { columns: 92, rows: 40, isFullscreen: true }, props: { ...BESIDE.props, isWorking: true } })
  const height = async () => ninjaRows(await ui.drawn({ in: 'stage' }))
  const see = async (beneath: Parameters<typeof ui.setBeneath>[0]) => { await ui.setBeneath(beneath); await ui.advance(110 * 24) }
  await ui.resize(STAGE)
  await see([])
  const whole = await height()
  // chat right above its rows does not move it
  await ui.setBeneath([{ x: 0, y: 0, columns: 26, rows: STAGE.rows - SCRIBE.rows, kind: 'conversation' }])
  expect(await height()).toBe(whole)
  // words in its own rows after all: only its head shows
  await ui.setBeneath(shape(4))
  const peeking = await height()
  expect(peeking < whole && peeking > 0).toBe(true)
  // words in the lowest rows: it is gone
  await ui.setBeneath([{ x: 0, y: 3, columns: 9, rows: 3, kind: 'conversation' }])
  expect(await height()).toBe(0)
  await see([])
  expect(await height()).toBe(whole)
})

test('it finds the tallest free place, and keeps to the lowest rows while Claude works', () => {
  expect(footing([])).toEqual({ floor: 7, rows: 4 })
  expect(footing([{ y: 6, rows: 1 }], 4)).toEqual({ floor: 7, rows: 4 }) // the border itself
  expect(footing([{ y: 5, rows: 1 }])).toEqual({ floor: 5, rows: 4 }) // on top of a tip
  expect(footing([{ y: 5, rows: 1 }], 4)).toEqual({ floor: 5, rows: 2 })
  expect(footing([{ y: 4, rows: 1 }], 4)).toEqual({ floor: 7, rows: 2 })
  expect(footing([{ y: 0, rows: 3 }], 4)).toEqual({ floor: 7, rows: 4 })
  expect(footing([], 2)).toEqual({ floor: 7, rows: 2 }) // a narrow window: it peeks
  expect(footing([{ y: 0, rows: 7 }]).rows).toBeLessThan(2)
  // a notice in the footer's corner stands on the border: it stands on top of that, as tall as before
  expect(footing([{ y: 5, rows: 1, kind: 'interface' }], 4)).toEqual({ floor: 5, rows: 4 })
  expect(footing([{ y: 5, rows: 2, kind: 'interface' }], 4)).toEqual({ floor: 5, rows: 4 })
  expect(footing([{ y: 6, rows: 1, kind: 'interface' }], 4)).toEqual({ floor: 7, rows: 4 }) // the border itself
  expect(footing([{ y: 5, rows: 1, kind: 'interface' }, { y: 3, rows: 1, kind: 'conversation' }], 4)).toEqual({ floor: 3, rows: 2 })
  // a name is written on the border: it stands on the name, and on a notice that lies on the name
  expect(footing([], 4, 1)).toEqual({ floor: 7, rows: 4 })
  expect(footing([{ y: 6, rows: 1, kind: 'interface' }], 4, 1)).toEqual({ floor: 6, rows: 4 })
  expect(footing([{ y: 6, rows: 1, kind: 'conversation' }], 4, 1)).toEqual({ floor: 6, rows: 3 })
})

test('the ninja is drawn finely in every terminal that draws the dots itself', async ($, on) => {
  let env: Record<string, string> = {}
  on('env.get', (_, e) => ({ value: env[(e as unknown as { name: string }).name] }) as never)
  const fine = async (given: Record<string, string>) => {
    env = given
    const ui = await $.ui.mount({ ...BESIDE, viewport: { columns: 92, rows: 40, isFullscreen: true } })
    await ui.resize(STAGE)
    const text = JSON.stringify(await ui.drawn({ in: 'stage' }))
    await ui.unmount()
    return /[\u{1FB00}-\u{1FB3B}]/u.test(text)
  }
  expect(await fine({ WT_SESSION: '1' })).toBe(true)
  expect(await fine({ TERM: 'xterm-kitty' })).toBe(true)
  expect(await fine({ TERM: 'tmux-256color', KITTY_WINDOW_ID: '1' })).toBe(true)
  expect(await fine({ TERM: 'xterm-256color', TERM_PROGRAM: 'WezTerm' })).toBe(true)
  expect(await fine({ TERM: 'xterm-256color', TERM_PROGRAM: 'vscode' })).toBe(false)
  expect(await fine({})).toBe(false)
})

test('a recap breaks its lines before the small ninja, word for word', () => {
  const text = 'Mục tiêu là làm giao diện 蔵人 đậm chất ninja; viền đã về bản cũ, icon vẫn giữ. (turn off recaps in /config)'
  for (let room = 20; room < 130; room += 7) {
    const lines = fold(text, room - 9, room).split('\n')
    expect(lines.join(' ')).toBe(text)
    expect(cells(lines[0] ?? '').length <= room - 9 && lines.slice(1).every(line => cells(line).length <= room)).toBe(true)
  }
  expect(fold('one two', 80, 80)).toBe('one two')
  expect(fold('averyveryverylongword b', 5, 5)).toBe('averyveryverylongword\nb')
  expect(fold('a b\nc d', 1, 3)).toBe('a\nb\nc d')
})

test('in a narrow window it only peeks while Claude works', async ($, on) => {
  mock.env(on, { WT_SESSION: '1' })
  const height = async (columns: number, isWorking: boolean) => {
    const ui = await $.ui.mount({ ...BESIDE, viewport: { columns, rows: 40, isFullscreen: true }, props: { ...BESIDE.props, isWorking } })
    await ui.resize(STAGE)
    const rows = ninjaRows(await ui.drawn({ in: 'stage' }))
    await ui.unmount()
    return rows
  }
  expect([await height(70, true), await height(70, false), await height(80, true)]).toEqual([2, SCRIBE.rows, SCRIBE.rows])
})

test('the status line keeps clear of the small ninja where there is room', async ($, on) => {
  let word = ''
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    word = e.props.word
    const { Text } = $.ui.resolve(e)
    return e.surface === 'terminal' ? <Text>{e.props.word}</Text> : next(e)
  })
  const at = async (columns: number, isFullscreen = true) => {
    const ui = await $.ui.mount({ plugin: 'flow', surface: 'terminal', component: 'Spinner', requestId: 'site:spinner', viewport: { columns, rows: 40, isFullscreen }, props: { word: 'Baking', message: null, suffix: '…', mode: 'thinking' } } as const)
    const { type, props } = (await ui.drawn()) as unknown as { type: string; props?: { paddingRight?: number; paddingTop?: number } }
    await ui.unmount()
    return { type, right: props?.paddingRight, top: props?.paddingTop, word }
  }
  expect(await at(188)).toEqual({ type: 'Box', right: SCRIBE.columns + 3, top: 1, word: working('Baking') })
  expect(await at(92)).toEqual({ type: 'Box', right: SCRIBE.columns + 3, top: 1, word: working('Baking', true) })
  expect(await at(79)).toMatchObject({ type: 'Text', word: working('Baking', true) })
  expect(await at(92, false)).toMatchObject({ type: 'Text', word: working('Baking') }) // no small ninja there
  for (const seed of ['', 'a', 'Sautéing', 'xyz', 'Whirring']) expect(working(seed, true).length).toBeLessThan(12)
})

test('ranks rise at their own numbers', () => {
  expect(standing(0)).toMatchObject({ level: 0, left: 500, progress: 0 })
  expect(standing(499).rank.name).toBe('Ashigaru')
  expect(standing(500).rank.name).toBe('Samurai')
  expect(standing(1398)).toMatchObject({ left: 102, next: { name: 'Hatamoto' } })
  expect(standing(99999)).toMatchObject({ rank: { name: 'Shogun' }, left: 0, progress: 1 })
})

test('words hold still for one seed and are never empty', () => {
  expect(working('Baking')).toBe(working('Baking'))
  for (const seed of ['', 'a', 'Sautéing', 'xyz']) {
    expect(working(seed) && finished(seed) && example(seed, null) && example(seed, 'a.ts')).toBeTruthy()
  }
  for (let day = -3; day < 30; day++) expect(proverb(day).join('').length).toBeGreaterThan(5)
  expect([gradient(-1), gradient(0), gradient(1), gradient(2)]).toEqual(['#c4604f', '#c4604f', '#ffd98a', '#ffd98a'])
})

const WELCOME = {
  plugin: 'flow', surface: 'terminal', component: 'Welcome', requestId: 'site:welcome',
  props: { version: '2.1.0', model: 'Opus', plan: 'Pro', cwd: '~/x', agent: null, isLive: true },
} as const

test('the welcome shows the streak and the version', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, { USERPROFILE: 'C:/me' })
  on('fs.stat', () => ({ value: { size: 90 } as never }))
  on('fs.read', (_, e) => {
    expect(e.path.replaceAll('\\', '/').endsWith('/me/.claude/history.jsonl')).toBe(true) // Linux takes C:/me for a folder of its own
    return { value: `{"timestamp":${NOON}}\n{"timestamp":${NOON - 24 * HOUR}}` as never }
  })
  const ui = await $.ui.mount(WELCOME)
  expect(await ui.find({ type: 'Text', text: /▀/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^蔵人$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Ashigaru/ })).toBeUndefined() // the rank held is not a title
  expect(await ui.find({ type: 'Text', text: /^2$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /days in a row/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Claude Code 2\.1\.0 · Pro/ })).toBeDefined()
})

test('the welcome still draws with no history', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, {})
  on('fs.stat', () => { throw new Error('missing') })
  const ui = await $.ui.mount(WELCOME)
  expect(await ui.find({ type: 'Text', text: /Claude Code/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /streak|in a row/ })).toBeUndefined()
})

/** The store as it stands after parts were switched off in the dojo. */
const switchedOff = (on: On, off: string[]) =>
  on('store.get', (_, e) => ({ value: e.key === 'choices' ? { off } : undefined, version: 1 }) as never)

test('a welcome switched off leaves the one Claude Code draws', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, {})
  switchedOff(on, ['welcome'])
  on('ui.render', { component: 'Welcome' }, ($, e) => { const { Text } = $.ui.resolve(e); return <Text>stock welcome</Text> })
  const ui = await $.ui.mount(WELCOME)
  expect(await ui.find({ type: 'Text', text: /stock welcome/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /dojo|蔵人/ })).toBeUndefined()
})

test('a small ninja switched off draws nothing beside the prompt', async ($, on) => {
  mock.env(on, {})
  switchedOff(on, ['ninja'])
  on('ui.render', { component: 'BesidePrompt' }, ($, e) => { const { Text } = $.ui.resolve(e); return <Text>nothing here</Text> })
  const ui = await $.ui.mount({ ...BESIDE, viewport: { columns: 92, rows: 40, isFullscreen: true } })
  expect(await ui.find({ type: 'Text', text: /nothing here/ })).toBeDefined()
})

// what statusline.cjs prints for a window of 60 columns, with its unseen stamp
const paint = (color: string, text: string) => `\x1b[38;2;${color}m${text}\x1b[0m`
const FRAME = '105;110;150'
const bar = (l: string, j: string, r: string) => paint(FRAME, l + Array(3).fill('─'.repeat(16)).join(j) + r)
const wall = paint(FRAME, '│')
const meters = [0, 1, 2].map(i => ` ${paint('1;2;3', `m${i} 41%`)} ${paint('9;9;9', '━━●')}${paint('88;91;112', '─'.repeat(4))} `)
const DRAWN = [bar('╭', '┬', '╮'), wall + meters.join(wall) + wall, bar('├', '┴', '┤'), `${wall} ${paint('5;5;5', 'Opus 蔵人')}${' '.repeat(34)}23:58 ${wall}`, bar('╰', '─', '╯')].join('\n')

test('the dashboard is read cell by cell, and only when statusline.cjs drew it', () => {
  expect(cells(`a${paint('255;0;16', '蔵b')}`)).toEqual([{ ch: 'a' }, { ch: '蔵', color: '#ff0010' }, { ch: '', color: '#ff0010' }, { ch: 'b', color: '#ff0010' }])
  expect(cells('\u{f0774} O').map(c => c.ch)).toEqual(['\u{f0774}', ' ', 'O']) // an icon from the font's far end is one column
  expect(drawnFor(`${DRAWN}\x1b[38;2;0;1;44m\x1b[0m`)).toBe(300)
  expect(drawnFor(DRAWN)).toBeNull()
})

test('the dashboard is asked for again when the window has another width', async ($, on) => {
  const asked: unknown[] = []
  on('settings.read', () => ({ value: { statusLine: { type: 'command', command: 'node "C:/me/.claude/statusline.cjs"' } } as never }))
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 's1' } }) as never)
  on('process.run', (_, e) => { asked.push([e.argv, e.init?.env]); return { value: { exitCode: 0, stdout: `${DRAWN}\x1b[38;2;0;0;60m\x1b[0m\n`, stderr: '' } as never } })
  const at = (width: number) => ({ plugin: 'flow', surface: 'terminal', component: 'StatusLine', requestId: 'site:status', viewport: { columns: 60, rows: 40, isFullscreen: true }, props: { text: `${DRAWN}\x1b[38;2;0;0;${width}m\x1b[0m`, isManaged: false, isWorking: false, maxRows: 5, columns: 56 } }) as const
  const same = await $.ui.mount(at(60))
  expect(asked).toEqual([])
  expect(await same.find({ type: 'Text', text: /m1 41%/ })).toBeDefined()
  await same.unmount()
  await $.ui.mount(at(90))
  expect(asked).toEqual([[['node', 'C:/me/.claude/statusline.cjs', '--redraw', 's1'], { COLUMNS: '60' }]])
})

const RED = '243;139;168'
// a panel as statusline.cjs draws it: three meters, one of them nearly out, and a task that runs for 9s
const panel = (task: string, knob = 5) => rowsOf([
  bar('╭', '┬', '╮'), wall + [0, 1, 2].map(i => ` ${paint('1;2;3', `m${i}`)} ${paint(i === 2 ? RED : '9;9;9', `${'━'.repeat(knob)}●`)}${paint('88;91;112', '─'.repeat(10 - knob))} `).join(wall) + wall,
  bar('├', '┴', '┤'), `${wall} ${paint('5;5;5', 'Opus')}${' '.repeat(13)}${paint('7;7;7', task)}  ${paint('147;153;178', '9s')}${' '.repeat(23 - task.length)}$1.00 ${wall}`, bar('╰', '─', '╯'),
].join('\n'))
const NOW = { frame: 100, isMoving: true, isWorking: true, cheers: 0, scares: 0, clones: 0, outfit: 'shadow' as const, time: 1_000_000 }
const said = (rows: ReturnType<typeof live>) => rows.map(row => row.map(c => c.ch).join(''))

test('at rest the dashboard is exactly what statusline.cjs drew', () => {
  const drawn = panel('Reading')
  expect(live(drawn, fresh(), { ...NOW, isMoving: false, isWorking: false })).toEqual(drawn)
})

test('in motion no word of the dashboard moves or goes missing', () => {
  const drawn = panel('Reading'), memory = fresh(), widths = drawn.map(row => row.length)
  const words = (rows: ReturnType<typeof live>) => rows.map(row => row.map(c => (/[\w$.]/.test(c.ch) ? c.ch : ' ')).join('').replace(/\d+s/, '#s'))
  const pictures = new Set<string>()
  for (let i = 0; i < 80; i++) {
    const rows = live(drawn, memory, { ...NOW, frame: 100 + i, scares: i > 30 ? 1 : 0, cheers: i > 50 ? 1 : 0 })
    expect(rows.map(row => row.length)).toEqual(widths)
    expect(words(rows)).toEqual(words(drawn))
    pictures.add(JSON.stringify(rows))
  }
  expect(pictures.size).toBeGreaterThan(70)
  expect(drawn).toEqual(panel('Reading')) // what was read is never painted over
})

test('a meter glides to its value, and the seconds go on between two drawings', () => {
  const memory = fresh()
  const knob = (rows: ReturnType<typeof live>) => said(rows)[1]!.indexOf('●')
  const first = knob(live(panel('Reading'), memory, NOW))
  const rows = live(panel('Reading'), memory, { ...NOW, frame: 108, time: NOW.time + 3000 })
  expect(knob(rows)).toBeGreaterThan(first)
  expect(said(rows)[3]).toContain('Reading  12s')
  expect(knob(live(panel('Reading', 8), memory, { ...NOW, frame: 109 }))).toBe(knob(rows) + 1)
})

test('clones are counted beside the task, where there is room', () => {
  expect(said(live(panel('Reading'), fresh(), { ...NOW, clones: 3 }))[3]).toContain('9s   影 3')
  expect(said(live(panel('Reading a long name'), fresh(), { ...NOW, clones: 3 }))[3]).not.toContain('影')
})

test('a warning about a limit fits its bubble', () => {
  for (const left of [null, 40 * 60000, 4.6 * 3600000, 6.9 * 86400000]) for (const limit of ['5h', 'wk']) expect(cells(runningLow(limit, 100, left)).length).toBeLessThanOrEqual(BUBBLE)
  expect(runningLow('5h', 92.4, 40 * 60000)).toBe('兵糧 · 5h limit 92%, back in 40m')
})
