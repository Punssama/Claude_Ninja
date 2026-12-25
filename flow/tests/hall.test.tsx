import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Busy, Hall, OutfitName } from '../types'
import { act, lengthOf } from '../hooks/hall/acts'
import { advance, cast, greet, please, resettle, scene, touched } from '../hooks/hall/cast'
import type { ActName } from '../hooks/hall/acts'
import type { Cast, Guest } from '../hooks/hall/cast'
import { about, began, called, ended, news, turned } from '../hooks/hall/deeds'
import { hourOf } from '../hooks/hall/garden'
import { latest } from '../hooks/hall/guests'
import { build, put } from '../hooks/hall/show'
import type { Show, Size } from '../hooks/hall/show'
import { words } from '../hooks/hall/words'
import { plates } from '../hooks/dojo/hall'
import { widthOf } from '../hooks/dojo/page'
import { ticker } from '../hooks/ticker'
import { under } from '../hooks/touch'

const NOON = Date.UTC(2026, 11, 24, 12)
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const SIZES: Size[] = [[90, 19, 8, 18], [90, 19, 12, 27], [136, 31, 8, 18], [230, 55, 8, 18], [62, 14, 9, 19], [40, 9, 8, 18], [24, 5, 8, 18], [300, 90, 6, 13]].map(([columns, rows, width, height]) => ({ columns, rows, cell: { width, height } }) as Size)
const NIGHT = SIZES[0] as Size

/** The width and height a PNG says it has, after a look at every part of it. */
function sizeOf(text: string): { width: number; height: number } {
  const bytes = Uint8Array.from(atob(text), ch => ch.charCodeAt(0)), word = (at: number) => ((bytes[at] as number) * 2 ** 24) + ((bytes[at + 1] as number) << 16) + ((bytes[at + 2] as number) << 8) + (bytes[at + 3] as number)
  expect([...bytes.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  const names: string[] = []
  for (let at = 8; at < bytes.length; at += 12 + word(at)) names.push(String.fromCharCode(...bytes.slice(at + 4, at + 8)))
  expect(names).toEqual(['IHDR', 'PLTE', 'IDAT', 'IEND'])
  return { width: word(16), height: word(20) }
}

function fresh(): void { news.deeds = []; news.helpers.clear(); turned('idle', 0); news.used = news.startedAt = 0; news.isRolling = false }
/** A hall somebody has just looked into. */
function opened(size = NIGHT, seed = 7, show = build(size, 'night', 'snow')): { show: Show; on: Cast; pass: (steps: number, guests?: Guest[], isDrawn?: boolean) => void } {
  const on = cast(dice(seed))
  resettle(on, show)
  // drawing it is only needed where that is what is looked at
  const pass = (steps: number, guests: Guest[] = [], isDrawn = false) => { for (let i = 0; i < steps; i++) { advance(on, show, news, 'shadow', ['fox', 'owl'], guests); if (isDrawn) put(show, scene(on, show)) } }
  return { show, on, pass }
}
const master = (on: Cast) => on.people.find(p => p.who === 'master')
const does = (id: string, busy: Busy, what = 'a.ts', agent: string | null = null, isTest = false) => began(id, agent, busy === 'read' ? 'Read' : 'Bash', busy, { file_path: `/x/${what}` }, isTest)

test('the pictures of the hall cover every window, cell by cell', () => {
  for (const size of SIZES) {
    const { tiles, plan } = build(size, 'dusk', 'maple')
    const seen = new Set<string>()
    for (const tile of tiles) {
      expect(sizeOf(tile.png)).toEqual({ width: tile.columns * size.cell.width, height: tile.rows * size.cell.height })
      for (let c = 0; c < tile.columns; c++) for (let r = 0; r < tile.rows; r++) seen.add(`${tile.column + c},${tile.row + r}`)
    }
    expect(seen.size).toBe(size.columns * size.rows)
    expect(tiles.length < 90).toBe(true)
    // everybody has a place of their own, inside
    const places = plan.stations.map(s => `${s.x},${s.y}`)
    expect(new Set(places).size).toBe(places.length)
    for (const s of plan.stations) expect(s.x > 0 && s.x < plan.width && s.y > 0 && s.y < plan.height).toBe(true)
  }
})

test('only what changed is sent, and what was drawn before is not drawn again', () => {
  fresh()
  const { show, on, pass } = opened()
  pass(400, [], true)
  expect(put(show, scene(on, show))).toEqual([]) // the same moment again
  let sent = 0, bytes = 0
  const kept = show.kept.size
  for (let i = 0; i < 200; i++) { advance(on, show, news, 'shadow', ['fox', 'owl'], []); for (const { png } of put(show, scene(on, show))) { sent += 1; bytes += png.length } }
  expect(sent / 200 < 8).toBe(true)
  expect(bytes / 200 < 24_000).toBe(true)
  expect(show.kept.size - kept < 600).toBe(true)
})

test('Claude\'s ninja does what Claude does, with shadows where one pair of hands is not enough', () => {
  fresh()
  const { on, pass } = opened()
  pass(20)
  expect(master(on)?.act).toBe('think')
  expect(master(on)?.at?.kind).toBe('cushion')
  turned('working', 1000)
  does('1', 'read')
  pass(20)
  expect(master(on)?.act).toBe('read')
  expect(master(on)?.at?.kind).toBe('desk')
  // one after the other it does by itself, and leaves out what went by too fast to be seen
  ended('1', true)
  for (const id of ['a', 'b', 'c']) { does(id, 'search', id); ended(id, true) }
  does('d', 'seal', 'd')
  pass(24)
  expect(on.people.length).toBe(1)
  expect(master(on)?.deed?.id).toBe('d')
  expect(master(on)?.act).toBe('seal')
  // seven beside it: they are done by copies, but not by more than five
  for (let i = 2; i < 9; i++) does(String(i), 'read', `${i}.ts`)
  pass(20)
  expect(on.people.filter(p => p.who === 'copy').length).toBe(5)
  for (const id of ['d', '2', '3', '4', '5', '6', '7', '8']) ended(id, true)
  pass(60)
  expect(on.people.length).toBe(1)
  // what went wrong trips it once, and what waits for the person has it wave
  does('9', 'cut')
  ended('9', false)
  const seen = new Set<string>()
  for (let i = 0; i < 80; i++) { pass(1); seen.add(master(on)?.act ?? '') }
  expect(seen.has('cut') && seen.has('tumble') && seen.has('ponder')).toBe(true)
  does('10', 'seal')
  news.needs = 'permission prompt'
  pass(30)
  expect(master(on)?.act).toBe('wait')
  news.needs = null
  pass(30)
  expect(master(on)?.act).toBe('seal')
  ended('10', true)
  // tests that pass are worth a star
  does('11', 'seal', 'x', null, true)
  ended('11', true)
  seen.clear()
  for (let i = 0; i < 60; i++) { pass(1); seen.add(master(on)?.act ?? '') }
  expect(seen.has('target')).toBe(true)
  turned('done', 9000)
  pass(2)
  expect(master(on)?.act).toBe('cheer')
  pass(200)
  expect(master(on)?.deed).toBe(null)
})

test('whoever looks in while work goes on sees all of it, and nothing that is over', () => {
  fresh()
  const { on, pass } = opened()
  turned('working', 0)
  news.helpers.set('h1', 'look around')
  does('0', 'read', 'old.ts')
  ended('0', true)
  does('1', 'seal', 'long', 'h1')
  does('2', 'cut', 'a.ts')
  ended('2', false) // over, though it began later than the helper's
  does('3', 'search', 'b.ts')
  does('4', 'read', 'c.ts')
  pass(20)
  const deeds = () => on.people.map(p => [p.who, p.deed?.id ?? null]).sort()
  expect(deeds()).toEqual([['copy', '4'], ['helper', '1'], ['master', '3']])
  // it goes on while nobody looks: the next look finds what is left of it, and nobody twice
  ended('3', true)
  for (let i = 5; i < 12; i++) { does(String(i), 'cut'); ended(String(i), true) }
  on.isFresh = true
  pass(20)
  expect(deeds()).toEqual([['copy', '4'], ['helper', '1'], ['master', null]])
})

test('helpers and guests come, and go', () => {
  fresh()
  const { on, pass } = opened()
  turned('working', 0)
  news.helpers.set('h1', 'look around')
  pass(10)
  does('1', 'search', 'x', 'h1')
  pass(20)
  expect(on.people.find(p => p.id === 'h1')?.deed?.busy).toBe('search')
  expect(news.used).toBe(0) // what a helper uses is its own
  news.helpers.delete('h1')
  pass(60)
  expect(on.people.some(p => p.id === 'h1')).toBe(false)
  const guest: Guest = { id: 'g', folder: 'shop', title: '', status: 'busy', since: 0, busy: 'cut', what: 'Edit a.ts' }
  pass(20, [guest])
  expect(on.people.find(p => p.id === 'g')?.act).toBe('cut')
  expect(on.people.find(p => p.id === 'g')?.look.outfit).not.toBe('shadow')
  pass(20, [{ ...guest, status: 'waiting', busy: null }])
  expect(on.people.find(p => p.id === 'g')?.act).toBe('wait')
  pass(20)
  expect(on.people.some(p => p.id === 'g')).toBe(false)
})

test('whoever wants less motion gets a hall that stands still', () => {
  fresh()
  const { show, on, pass } = opened()
  on.isCalm = true
  pass(5)
  turned('working', 0)
  does('1', 'cut')
  pass(5)
  expect(master(on)?.act).toBe('cut')
  put(show, scene(on, show))
  let sent = 0
  for (let i = 0; i < 40; i++) { advance(on, show, news, 'shadow', ['fox', 'owl'], []); sent += put(show, scene(on, show)).length }
  expect(sent).toBe(0)
})

test('the words stay in the window, and never lie on one another', { timeoutMs: 20_000 }, () => {
  for (const size of SIZES) {
    const built = build(size, 'night', 'snow')
    for (const seed of [3, 11]) {
      fresh()
      const { show, on, pass } = opened(size, seed, built)
      turned('working', 0)
      for (let i = 0; i < 4; i++) news.helpers.set(`h${i}`, `helper number ${i} with a rather long name`)
      for (let i = 0; i < 4; i++) does(`a${i}`, 'read', `a-file-with-a-long-name-${i}.ts`)
      const guests = ['shop', 'a-very-long-folder-name-indeed', '日本語のフォルダ'].map((folder, i): Guest => ({ id: folder, folder, title: 'x', status: (['busy', 'waiting', 'idle'] as const)[i] ?? 'idle', since: 0, busy: null, what: '' }))
      for (let round = 0; round < 12; round++) {
        pass(9, guests)
        const { labels, board, lines } = words(on, show, news, 60_000), used = new Set<string>()
        for (const { x, y, text } of labels) for (let c = x; c < x + widthOf(text); c++) {
          expect(c >= 0 && c < size.columns && y >= 0 && y < size.rows).toBe(true)
          expect(used.has(`${c},${y}`)).toBe(false)
          used.add(`${c},${y}`)
        }
        if (board) { expect(lines.length <= board.height).toBe(true); for (const { text } of lines) expect(widthOf(text) <= board.width).toBe(true) }
      }
      expect(words(on, show, news, 0).labels.some(l => l.tone === 'gold')).toBe(true)
    }
  }
})

test('every act shows somebody at any moment of it', () => {
  const ACTS: ActName[] = ['think', 'fan', 'read', 'search', 'crane', 'stamp', 'cut', 'seal', 'roll', 'ponder', 'scout', 'hello', 'target', 'tumble', 'cheer', 'wait', 'kata', 'dummy', 'tea', 'sleep', 'sweep', 'stand']
  for (const name of ACTS) for (let frame = 0; frame < lengthOf(name) * 2; frame++) {
    const items = act(name, frame, { outfit: 'wave' as OutfitName, isShadow: false }, { kind: 'floor', x: 100, y: 100 })
    expect(items.length > 0).toBe(true)
    for (const { x, y, z, sprite } of items) expect([x, y, z].every(Number.isFinite) && sprite.width > 0 && sprite.pixels.length === sprite.width * sprite.height).toBe(true)
  }
  expect([4, 6, 12, 18, 23].map(hourOf)).toEqual(['night', 'dawn', 'day', 'dusk', 'night'])
})

test('a deed is told in a few words, and only the last are kept', () => {
  fresh()
  expect(about('Read', { file_path: '/home/me/app/main.ts' })).toBe('main.ts')
  expect(about('Bash', { command: 'cd /home/me && npm test' })).toBe('npm test')
  expect(about('Bash', { command: 'for f in a b c; do\n  echo $f\ndone', description: 'Count files' })).toBe('Count files')
  expect(about('Grep', { pattern: 'x+', path: '/a' })).toBe('x+')
  expect(about('WebFetch', { url: 'https://www.example.com/a/b', prompt: 'x' })).toBe('example.com')
  expect(about('Odd', {})).toBe('')
  expect(called('mcp__drive__read_file')).toBe('read_file')
  for (let i = 0; i < 99; i++) does(String(i), 'read')
  expect(news.deeds.length).toBe(30)
  ended('98', false)
  expect(news.deeds.at(-1)?.state).toBe('bad')
  turned('done', 5)
  expect(news.deeds.some(d => d.state === 'on')).toBe(false)
})

test('a transcript tells what a guest is at', () => {
  const row = (type: string, content: unknown[], isSidechain = false) => JSON.stringify({ type, isSidechain, message: { content } })
  const read = row('assistant', [{ type: 'text', text: 'Now.' }, { type: 'tool_use', name: 'Read', input: { file_path: '/a/b.ts' } }])
  expect(latest(`half a li\n${read}\n{"type":"mode"}\n`)).toEqual({ busy: 'read', what: 'Read b.ts' })
  expect(latest(`x\n${read}\n${row('user', [{ type: 'tool_result', content: 'ok' }])}\n`)?.busy).toBe('think')
  expect(latest(`x\n${read}\n${row('assistant', [{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }], true)}\n{"message": brok`)?.what).toBe('Read b.ts')
  // a running call shows first in a row of its own, before the answer that holds it is written
  const started = JSON.stringify({ type: 'call-started', toolUseId: 't9', name: 'Bash', input: { command: 'sleep 9' } })
  expect(latest(`x\n${read}\n${started}\n`)?.what).toBe('Bash sleep 9')
  expect(latest(`x\n${started}\n${row('user', [{ type: 'tool_result', content: 'ok' }])}\n`)?.busy).toBe('think')
  expect(latest('nothing here')).toBe(null)
})

test('a ninja greets back, and a companion is glad of a hand', () => {
  fresh()
  const { on, pass } = opened()
  pass(30)
  const ninja = master(on), fox = on.pets[0]
  expect(touched(on, (ninja?.x ?? 0), (ninja?.y ?? 0) - 8)).toBe(ninja ?? null)
  expect(touched(on, 2, 2)).toBe(null)
  if (ninja) greet(on, ninja)
  expect(ninja?.act).toBe('hello')
  please(on, 'fox')
  expect(fox?.mood).toBe('joy')
  pass(40)
  expect(fox?.mood).not.toBe('joy')
})

const PANE = {
  plugin: 'flow', surface: 'terminal', component: 'Pane', requestId: 'dojo',
  props: { title: '道場 Dojo', isFocused: true, bodyColumns: 90, placement: 'full', scroll: { offset: 0, bodyRows: 22 }, view: {} },
} as const
const textOf = (node: unknown): string => (typeof node === 'string' ? node : ((node as { children?: unknown[] }).children ?? []).map(textOf).join(''))

test('the hall comes to life while it is looked at, and rests when it is left', async ($, on) => {
  fresh()
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { KITTY_WINDOW_ID: '1', HOME: '/home/me' })
  mock.store(on, {})
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let isImmediate: boolean | undefined
  on('command.register', (_, e) => { isImmediate = e.immediate; return { value: { command: 'dojo' } } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.panes', () => ({ value: [] }))
  on('state.get', { plugin: 'engine', key: 'cellPixels' }, () => ({ value: { value: { width: 8, height: 18 }, version: 1 } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  const looked: string[] = []
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/1.json': JSON.stringify({ pid: 1, sessionId: 'own', cwd: '/home/me/here', status: 'busy' }),
    '/home/me/.claude/sessions/2.json': JSON.stringify({ pid: 2, sessionId: 'other', cwd: '/home/me/shop', status: 'busy', name: 'fix the till' }),
    '/home/me/.claude/projects/-home-me-shop/other.jsonl': `x\n${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: '/a/till.ts' } }] } })}\n`,
  }
  on('fs.list', (_, e) => { looked.push(e.path); return { value: [{ name: '1.json', kind: 'file' }, { name: '2.json', kind: 'file' }, { name: '2.key', kind: 'file' }] } as never })
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => ({ value: { size: FILES[e.path]?.length ?? 0 } }) as never)
  on('fs.read', (_, e) => { looked.push(e.path); return { value: FILES[e.path] ?? '' } })
  const sent: string[] = []
  on('ui.blit', (_, e) => { sent.push(e.key); return { value: {} } })
  await $.session.start({ cwd: '/home/me/here', surface: 'terminal', isInteractive: true })
  expect(isImmediate).toBe(true)

  await $.command.run({ command: 'dojo', args: 'võ đường', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
  const ui = await $.ui.mount(PANE)
  const tree = JSON.stringify(await ui.drawn())
  expect(tree.split('"Image"').length - 1 >= 20 || tree.split('t0-').length > 5).toBe(true)
  for (let i = 0; i < 40; i++) await clock.advance(125)
  expect(sent.length > 20).toBe(true)
  // the other window's Claude is there, by the name of its folder; keys beside the sessions are never opened
  const seen = async () => textOf(await ui.drawn())
  expect(await seen()).toContain('shop · Edit till.ts')
  expect(looked.some(path => path.endsWith('.key'))).toBe(false)
  expect(textOf(await ui.drawn({ in: 'foot' }))).toContain('Claude rests')

  // away from the hall nothing is drawn, nothing is read
  await ui.key({ key: '2', in: 'dojo' })
  await clock.advance(125)
  const before = [sent.length, looked.length]
  for (let i = 0; i < 40; i++) await clock.advance(125)
  expect([sent.length, looked.length]).toEqual(before)
  await ui.key({ key: '5', in: 'dojo' })
  for (let i = 0; i < 8; i++) await clock.advance(125)
  expect(sent.length > (before[0] ?? 0)).toBe(true)
  await ui.unmount()
})

test('a clock stands still, and changes its pace, without a tick too many', () => {
  const running = new Map<number, number>()
  let ids = 0, ticks = 0
  const { pace } = ticker({ every: (ms: number) => { const id = (ids += 1); running.set(id, ms); return () => running.delete(id) } }, () => { ticks += 1 })
  expect(running.size).toBe(0)
  pace(110); pace(110)
  expect([ids, ...running.values()]).toEqual([1, 110])
  pace(1000)
  expect([...running.values()]).toEqual([1000])
  pace(null); pace(null)
  expect(running.size).toBe(0)
  expect(ticks).toBe(0)
})

test('the pointer finds who it is on, by the plate first', () => {
  const props = { columns: 90, rows: 19, spots: [{ id: 'a', x: 10, y: 8, columns: 6, spot: { x: 11, y: 5, columns: 4, rows: 3 } }, { id: 'b', x: 20, y: 6, columns: 9, spot: { x: 9, y: 7, columns: 5, rows: 2 } }] }
  expect([under(props, 10, 8), under(props, 12, 6), under(props, 28, 6), under(props, 9, 7), under(props, 29, 6), under(props, 0, 0)]).toEqual(['a', 'a', 'b', 'b', null, null])
})

test('the words over the picture have their place, and the one pointed at is told in full', () => {
  const spot = { x: 0, y: 0, columns: 1, rows: 1 }
  const hall: Hall = {
    labels: [{ id: 'a', x: 2, y: 5, columns: 6, text: ' a.ts ', more: ` ${'long '.repeat(9)}`, tone: 'gold', spot }, { id: 'b', x: 50, y: 5, columns: 6, text: ' b.ts ', more: ' b ', tone: 'violet', spot }],
    pointed: null, board: { x: 3, y: 1, width: 20, height: 3 }, lines: [], crew: [], claude: 'idle', needs: null, used: 0, startedAt: 0, endedAt: 0, helpers: 0, guests: 0,
  }
  const empty = plates(hall, 60)
  expect(empty.map(p => p.text)).toEqual(['道場 Dojo', 'Give Claude a task,', 'then come and watch', ' a.ts ', ' b.ts '])
  const on = plates({ ...hall, pointed: 'a', lines: [{ text: '✓ Read a.ts', tone: 'faint' }] }, 60)
  expect(on.map(p => p.text.trim())).toEqual(['✓ Read a.ts', 'b.ts', 'long '.repeat(9).trim()])
  for (const { x, columns, text } of [...empty, ...on]) expect(x >= 0 && x + columns <= 60 && columns === widthOf(text)).toBe(true)
})

/** The dojo in a window of its own, with what the terminal says to each picture. */
async function entered($: Parameters<TestBody>[0], on: Parameters<TestBody>[1], answer: () => { deny?: string }) {
  fresh()
  const clock = mock.clock(on, { now: NOON }), sent: string[] = [], opened: unknown[] = []
  mock.env(on, { KITTY_WINDOW_ID: '1', HOME: '/home/me' })
  mock.store(on, {})
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('ui.open', (_, e) => { opened.push(e.placement); return { value: { isPlaced: true } } })
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.panes', () => ({ value: [] }))
  on('state.get', { plugin: 'engine', key: 'cellPixels' }, () => ({ value: { value: { width: 8, height: 18 }, version: 1 } }))
  on('process.hookEnv', () => ({ value: {} }))
  on('fs.list', () => ({ value: [] }))
  on('ui.blit', (_, e) => { sent.push(e.key); return { value: answer() } })
  await $.session.start({ cwd: '/home/me/here', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'dojo', args: 'hall', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
  const ui = await $.ui.mount(PANE)
  const pass = async (steps: number) => { const from = sent.length; for (let i = 0; i < steps; i++) await clock.advance(125); return sent.length - from }
  return { ui, pass, opened, seen: async () => textOf(await ui.drawn()) }
}

test('out of sight the hall hardly draws, and goes on where it is seen again', async ($, on) => {
  let deny: string | undefined
  const { ui, pass } = await entered($, on, () => (deny === undefined ? {} : { deny }))
  const seen = await pass(40)
  deny = 'no Image of its own is mounted under key "t0-4" in dojo'
  await pass(10)
  const hidden = await pass(40)
  expect(hidden * 3 < seen).toBe(true)
  deny = undefined
  await pass(16)
  expect(await pass(40) > hidden * 3).toBe(true)
  await ui.unmount()
})

test('a terminal that shows no pictures gets everybody on a card', async ($, on) => {
  const { ui, pass, seen } = await entered($, on, () => ({ deny: 'the Image draws its alt there' }))
  expect(await seen()).toContain('Give Claude a task') // the board, for as long as the pictures may come
  await pass(6)
  expect(textOf(await ui.drawn({ in: 'dojo' }))).toContain('Claude rests')
  expect(await pass(20)).toBe(0)
  await ui.unmount()
})

test('when Claude asks something the dojo gives way, and one press leads back in', async ($, on) => {
  const { ui, pass, opened, seen } = await entered($, on, () => ({}))
  await pass(4)
  expect(opened).toEqual(['full'])
  await ui.redraw({ ...PANE.props, isFocused: false, placement: 'inline', bodyColumns: 88, scroll: { offset: 0, bodyRows: 3 } })
  expect(await seen()).toContain('Click here to go back in')
  await pass(2)
  expect(await pass(20)).toBe(0) // nobody sees it
  await ui.press({ key: 'back' })
  expect(opened).toEqual(['full', 'full'])
  await ui.redraw({ ...PANE.props })
  const again = await pass(20)
  // beside the chat of a wide window it lives on
  await ui.redraw({ ...PANE.props, isFocused: false, placement: 'dock', bodyColumns: 61, scroll: { offset: 0, bodyRows: 25 } })
  await pass(4)
  const beside = await pass(20)
  // whoever asks for less motion gets it
  await ui.setMotionReduced(true)
  await pass(4)
  // it may take up something else meanwhile, but nothing goes on moving
  expect(again > 5 && beside > 5 && await pass(20) * 3 < beside).toBe(true)
  await ui.unmount()
})

test('it comes to life however long its first drawing takes', async ($, on) => {
  // the pane is there before the picture is built: what follows from its place has to wait for the drawing
  const { ui, pass } = await entered($, on, () => ({}))
  await ui.redraw({ ...PANE.props, isFocused: false, placement: 'inline', bodyColumns: 88, scroll: { offset: 0, bodyRows: 3 } })
  await pass(2)
  expect(await pass(8)).toBe(0)
  await ui.redraw({ ...PANE.props, bodyColumns: 230, scroll: { offset: 0, bodyRows: 60 } })
  await pass(2)
  expect(await pass(20) > 5).toBe(true)
  await ui.unmount()
})
