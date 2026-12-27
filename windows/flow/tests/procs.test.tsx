// Ending and opening sessions: the commands used, the table of `/plist`, and the ninja carried out.
import { expect, mock, test } from 'claude-code/testing'

import type { Proc } from '../types'
import { exitOf } from '../hooks/hall/areas'
import { advance, carry, cast, grabbed, lift, putDown, resettle } from '../hooks/hall/cast'
import type { Clan } from '../hooks/hall/clans'
import { quiet } from '../hooks/hall/deeds'
import { build } from '../hooks/hall/show'
import type { Size } from '../hooks/hall/show'
import { stopping } from '../hooks/hall/stop'
import type { Session } from '../hooks/hall/watch'
import { widthOf } from '../hooks/dojo/page'
import { askedIn, ending, laid, memories, opening } from '../hooks/procs'
import { TASKS, tasksIn } from '../hooks/windows'
import { plain } from './paths'

const NOON = Date.UTC(2026, 11, 24, 12)
const SESSION: Session = {
  pid: 4242, id: 'a', cwd: '/w/shop', folder: 'shop', title: '', status: 'idle', since: 1, began: 1,
  needs: '', isBackground: false, job: '', procStart: '99',
}

test('a background session is stopped by its job, another only if it is still itself', () => {
  expect(stopping({ ...SESSION, isBackground: true, job: 'ab12cd' })).toEqual(['claude', 'stop', 'ab12cd'])
  // a job that could pass for an option is not handed to the command
  for (const job of ['--all', '', 'a b']) {
    expect(stopping({ ...SESSION, isBackground: true, job })?.[0]).toBe('sh')
  }
  expect(stopping(SESSION)?.slice(3)).toEqual(['sh', '4242', '99'])
  expect(stopping({ ...SESSION, procStart: '$(rm)' })?.slice(3)).toEqual(['sh', '4242', ''])
  for (const pid of [0, 1, -4, 2.5, NaN]) expect(stopping({ ...SESSION, pid })).toBe(null)
  const open = opening({ pid: 4242, isBackground: true, job: 'ab12cd', cwd: '/w/shop' })
  expect(open?.slice(3)).toEqual(['sh', 'ab12cd', '/w/shop'])
  expect(opening({ pid: 4242, isBackground: false, job: '', cwd: '/w' })?.slice(3)).toEqual(['sh', '4242'])
  expect(memories(' 12  2048\n 13 100\nbad\n')).toEqual(new Map([[12, 2048], [13, 100]]))
})

test('on Windows a session is ended by its own console, and only if it is still itself', () => {
  const argv = stopping({ ...SESSION, procStart: '134427922046070955' }, true)
  expect(argv?.[0]).toBe('pwsh')
  expect(argv?.at(-1)).toContain('ToFileTimeUtc() -eq 134427922046070955')
  expect(argv?.at(-1)).not.toContain('"')
  const unsure = stopping({ ...SESSION, procStart: '$(rm)' }, true)?.at(-1)
  expect(unsure).toContain("ProcessName -eq 'claude'")
  expect(unsure).not.toContain('rm')
  expect(stopping({ ...SESSION, isBackground: true, job: 'ab12cd' }, true)).toEqual(['claude', 'stop', 'ab12cd'])
  for (const pid of [0, 1, -4, 2.5, NaN]) expect(stopping({ ...SESSION, pid }, true)).toBe(null)
  expect(tasksIn([
    '"claude.exe","14520","Console","1","312,456 K"', '"node.exe","7","Console","1","1.024 K"',
    '"explorer.exe","9","Console","1","90,000 K"', 'INFO: No tasks are running', '',
  ].join('\r\n'))).toEqual(new Map([[14520, 312456], [7, 1024]]))
})

test('on Windows /plist leaves out who was ended by force, and knows the memory', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, { OS: 'Windows_NT', USERPROFILE: '/home/me' })
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/11.json': JSON.stringify({ pid: 11, sessionId: 'own', cwd: '/home/me/here', startedAt: 1 }),
    '/home/me/.claude/sessions/22.json': JSON.stringify({ pid: 22, sessionId: 'gone', cwd: '/home/me/ghost', startedAt: 2 }),
  }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }) as never)
  on('fs.list', () => ({ value: Object.keys(FILES).map(p => ({ name: p.split('/').at(-1), kind: 'file' })) } as never))
  on('fs.exists', () => ({ value: false }))
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? { deny: 'no such file' } : { value: { size: FILES[plain(e.path)]?.length ?? 0, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const ran: string[][] = []
  on('process.run', (_, e) => {
    ran.push([...(e.argv as string[])])
    return { value: { exitCode: 0, stdout: '"claude.exe","11","Console","1","204,800 K"\r\n', stderr: '' } } as never
  })
  on('ui.open', () => ({ value: { isPlaced: false } }) as never)
  const { text } = await $.command.run({ command: 'plist', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } } as never)
  expect(text).toContain('here')
  expect(text).not.toContain('ghost')
  expect(ran).toEqual([[...TASKS]])
})

test('what was last asked is read, not what Claude Code puts in by itself', () => {
  const row = (content: unknown, more = {}) => JSON.stringify({ type: 'user', message: { content }, ...more })
  expect(askedIn([
    row('fix the till'),
    row([{ type: 'tool_result', content: 'ok' }]),
    row('<system-reminder>be brief</system-reminder>'),
    row([{ type: 'text', text: 'hidden' }], { isMeta: true }),
    row([{ type: 'text', text: '[Request interrupted by user]' }]),
    'cut {"user"',
  ])).toBe('fix the till')
  expect(askedIn([])).toBe('')
  expect(askedIn([row('old'), JSON.stringify({ type: 'last-prompt', lastPrompt: 'count the coins' })])).toBe('count the coins')
  expect([ending('~/w/shop', 20), ending('/home/me/very/long/way/to/the/shop', 12)]).toEqual(['~/w/shop', '…to/the/shop'])
})

const proc = (n: number, more: Partial<Proc> = {}): Proc => ({
  id: `s${n}`, number: n, name: `session number ${n} with quite a long name to cut`, place: '~/w/shop',
  isBackground: n % 2 === 0, isOwn: n === 1, isStopping: false, status: n === 3 ? 'busy' : 'idle',
  since: NOON - 90_000, needs: '', memory: 300 * 1024, asked: 'làm cho tôi cái bảng', ...more,
})
const textOf = (segments: { text: string }[]) => segments.map(s => s.text).join('')

test('the table fits its pane, scrolls to what is chosen and asks before it stops', () => {
  for (const [columns, rows] of [[120, 30], [80, 14], [60, 10], [200, 50]] as const) {
    const procs = Array.from({ length: 9 }, (_, i) => proc(i + 1))
    const { lines } = laid({ procs, now: NOON, note: '' }, { selected: 's9', asking: null, top: 0 }, columns, rows)
    expect(lines.length).toBe(rows)
    for (const line of lines) expect(widthOf(textOf(line.segments)) < columns).toBe(true)
    expect(lines.some(l => l.id === 's9')).toBe(true)
  }
  const procs = [proc(1), proc(2)]
  const drawn = (selected: string, asking: string | null = null) =>
    laid({ procs, now: NOON, note: '' }, { selected, asking, top: 0 }, 100, 30).lines
      .flatMap(l => l.segments).filter(s => s.does !== undefined).map(s => s.does)
  expect(drawn('s2')).toEqual(['open', 'stop'])
  expect(drawn('s2', 's2')).toEqual(['stop'])
  expect(drawn('s1')).toEqual([]) // this window is neither opened nor stopped from here
})

test('a ninja carried out of the door is gone, put down elsewhere it stays', () => {
  const show = build({ columns: 90, rows: 19, cell: { width: 8, height: 18 } } as Size, 'night', 'snow')
  const clans: Clan[] = [1, 2].map(n => ({
    id: n === 1 ? 'own' : 'other', number: n, name: `c${n}`, news: quiet(), isOwn: n === 1,
  }))
  const on = cast(() => 0.5)
  resettle(on, show)
  const step = (n: number) => { for (let i = 0; i < n; i++) advance(on, show, clans, 'shadow', []) }
  step(60)
  const masters = () => on.people.filter(p => p.who === 'master' && !p.isLeaving).map(p => p.id)
  expect(masters()).toEqual(['own', 'other'])
  expect(lift(on, 'nobody')).toBe(false)
  expect(lift(on, 'other')).toBe(true)
  carry(on, show, 100, 100)
  step(20)
  const held = on.people.find(p => p.id === 'other')
  expect([held?.x, on.carried?.isOver]).toEqual([100, false]) // it stays in the hand
  expect(putDown(on, show)).toBe(null)
  expect(masters()).toEqual(['own', 'other'])
  lift(on, 'other')
  const way = exitOf(show.plan)
  carry(on, show, way.x + way.width / 2, way.y + way.height / 2)
  expect(on.carried?.isOver).toBe(true)
  expect(putDown(on, show)).toBe('other')
  step(30)
  expect(masters()).toEqual(['own']) // kept out while its session ends
  step(70)
  expect(masters()).toEqual(['own', 'other']) // it did not end, and is let in again
  // in a heap the pointer takes another window's ninja before one's own, though that one stands lower
  const [own, other] = ['own', 'other'].map(id => on.people.find(p => p.id === id && p.who === 'master' && !p.isLeaving))
  if (own && other) {
    Object.assign(other, { x: 200, y: 150, area: 0, hiddenTo: 0 })
    Object.assign(own, { x: 204, y: 153, area: 0, hiddenTo: 0 })
  }
  expect(grabbed(on, 202, 145)?.id).toBe('other')
  expect(grabbed(on, 215, 145)?.id).toBe('own')
  // the way out is the sliding door in the wall
  expect([way.x, way.y, way.width]).toEqual([show.plan.things.window?.x, show.plan.things.window?.y, show.plan.things.window?.width])
})

const PANE = {
  plugin: 'flow', surface: 'terminal', component: 'Pane', requestId: 'plist',
  props: { title: 'Claude sessions', isFocused: true, bodyColumns: 100, placement: 'full', scroll: { offset: 0, bodyRows: 24 }, view: {} },
} as const

test('/plist shows every session, stops only after a second k, and opens with Enter', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { HOME: '/home/me' })
  mock.store(on, {})
  const row = (content: string) => `${JSON.stringify({ type: 'user', message: { content } })}\n`
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/1.json': JSON.stringify({ pid: 11, sessionId: 'own', cwd: '/home/me/here', startedAt: 1, kind: 'interactive' }),
    '/home/me/.claude/sessions/2.json': JSON.stringify({ pid: 22, sessionId: 'b', cwd: '/home/me/shop', startedAt: 2, kind: 'bg', jobId: 'ab12cd', name: 'fix the till' }),
    '/home/me/.claude/projects/-home-me-shop/b.jsonl': row('count the coins'),
  }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('fs.list', () => ({ value: Object.keys(FILES).filter(p => p.includes('/sessions/')).map(p => ({ name: p.split('/').at(-1), kind: 'file' })) } as never))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? { deny: 'no such file' } : { value: { size: FILES[plain(e.path)]?.length ?? 0, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const ran: string[][] = []
  on('process.run', (_, e) => {
    const argv = e.argv as string[]
    if (argv[0] !== 'ps') ran.push(argv)
    if (argv[1] === 'stop') delete FILES['/home/me/.claude/sessions/2.json']
    return { value: { exitCode: 0, stdout: argv[0] === 'ps' ? '22 307200\n' : '', stderr: '' } } as never
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  let closed = 0
  on('ui.close', () => { closed += 1; return { value: undefined } as never })
  const run = () => $.command.run({ command: 'plist', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } } as never)
  await run()
  const ui = await $.ui.mount(PANE)
  const seen = async () => textOf2(await ui.drawn({ in: 'list' }))
  expect(await seen()).toContain('fix the till')
  expect(await seen()).toContain('asked: count the coins')
  expect(await seen()).toContain('300 MB')
  expect(await seen()).toContain('[ open ]  [ stop ]')

  await ui.key({ key: 'k', in: 'list' })
  expect(ran.length).toBe(0)
  expect(await seen()).toContain('press k again')
  await ui.key({ key: 'up', in: 'list' }) // moving away keeps it
  await ui.key({ key: 'down', in: 'list' })
  await ui.key({ key: 'return', in: 'list' })
  expect(ran.at(-1)?.slice(3)).toEqual(['sh', 'ab12cd', '/home/me/shop'])
  expect(closed).toBe(1)

  await run()
  await ui.key({ key: 'k', in: 'list' })
  await ui.key({ key: 'k', in: 'list' })
  expect(ran.at(-1)).toEqual(['claude', 'stop', 'ab12cd'])
  await clock.advance(2000)
  expect(await seen()).toContain('Stopped fix the till')
  expect(await seen()).toContain('1 running')
  await ui.unmount()
})

test('on Windows Enter opens a background session in a tab of Windows Terminal', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, { OS: 'Windows_NT', USERPROFILE: '/home/me' })
  mock.store(on, {})
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/1.json': JSON.stringify({ pid: 11, sessionId: 'own', cwd: '/home/me/here', startedAt: 1, kind: 'interactive' }),
    '/home/me/.claude/sessions/2.json': JSON.stringify({ pid: 22, sessionId: 'b', cwd: '/home/me/shop; old', startedAt: 2, kind: 'bg', jobId: 'ab12cd', name: 'fix the till' }),
  }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('fs.list', () => ({ value: Object.keys(FILES).map(p => ({ name: p.split('/').at(-1), kind: 'file' })) } as never))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? { deny: 'no such file' } : { value: { size: 9, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const ran: string[][] = []
  on('process.run', (_, e) => {
    if (e.argv[0] !== 'tasklist') ran.push([...e.argv])
    const stdout = ['11', '22'].map(pid => `"claude.exe","${pid}","Console","1","9 K"`).join('\n')
    return { value: { exitCode: 0, stdout, stderr: '' } } as never
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  await $.command.run({ command: 'plist', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } } as never)
  const ui = await $.ui.mount(PANE)
  expect(textOf2(await ui.drawn({ in: 'list' }))).toContain('fix the till')
  await ui.key({ key: 'return', in: 'list' })
  expect(ran).toEqual([
    ['wt.exe', '-w', '0', 'new-tab', '-d', '/home/me/shop\\; old', 'claude', 'attach', 'ab12cd'],
  ])
  await ui.unmount()
})

const textOf2 = (node: unknown): string => (typeof node === 'string' ? node
  : ((node as { children?: unknown[] }).children ?? []).map(textOf2).join(''))

test('when the chosen session has ended, no other is chosen, and the same keys once more stop nothing', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { HOME: '/home/me' })
  mock.store(on, {})
  const FILES: Record<string, string> = {}
  for (const [n, id] of ['own', 'b', 'c', 'd'].entries()) {
    FILES[`/home/me/.claude/sessions/${n + 1}.json`] = JSON.stringify({
      pid: 11 * (n + 1), sessionId: id, cwd: `/home/me/${id}`, startedAt: n + 1, name: `talk ${id}`,
      ...(id === 'own' ? { kind: 'interactive' } : { kind: 'bg', jobId: `job-${id}` }),
    })
  }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('fs.list', () => ({ value: Object.keys(FILES).map(p => ({ name: p.split('/').at(-1), kind: 'file' })) } as never))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? { deny: 'no such file' } : { value: { size: 9, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const ran: string[] = []
  on('process.run', (_, e) => {
    const [, what, job] = e.argv as string[]
    if (what === 'stop') {
      ran.push(job ?? '')
      for (const path of Object.keys(FILES)) if (FILES[path]?.includes(`"${job}"`)) delete FILES[path]
    }
    return { value: { exitCode: 0, stdout: '', stderr: '' } } as never
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.command.run({ command: 'plist', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } } as never)
  const ui = await $.ui.mount(PANE)
  const seen = async () => textOf2(await ui.drawn({ in: 'list' }))
  const press = async (...keys: string[]) => { for (const key of keys) await ui.key({ key, in: 'list' }) }
  await press('down', 'k', 'k')
  await clock.advance(2000)
  expect(ran).toEqual(['job-c'])
  expect(await seen()).toContain('Stopped talk c')
  expect(await seen()).not.toContain('▸')
  await press('k', 'k', 'return')
  await clock.advance(2000)
  expect(ran).toEqual(['job-c'])
  // from there the arrows go to its neighbours
  await press('down', 'k', 'k')
  await clock.advance(2000)
  expect(ran).toEqual(['job-c', 'job-d'])
  await press('up')
  expect(await seen()).toMatch(/▸ .*talk b/)
  await ui.unmount()
})

test('a flick of which only the last message arrives still carries the ninja out of the door', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { HOME: '/home/me', KITTY_WINDOW_ID: '1' })
  mock.store(on, {})
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/1.json': JSON.stringify({ pid: 11, sessionId: 'own', cwd: '/home/me/here', startedAt: 1 }),
    '/home/me/.claude/sessions/2.json': JSON.stringify({ pid: 22, sessionId: 'b', cwd: '/home/me/shop', startedAt: 2, kind: 'bg', jobId: 'ab12cd' }),
  }
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('fs.list', () => ({ value: Object.keys(FILES).map(p => ({ name: p.split('/').at(-1), kind: 'file' })) } as never))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? { deny: 'no such file' } : { value: { size: FILES[plain(e.path)]?.length ?? 0, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const ran: string[][] = []
  on('process.run', (_, e) => { ran.push([...(e.argv as string[])]); return { value: { exitCode: 0, stdout: '', stderr: '' } } as never })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.panes', () => ({ value: [] }))
  on('state.get', { plugin: 'engine', key: 'cellPixels' }, () => ({ value: { value: { width: 8, height: 18 }, version: 1 } }))
  on('ui.blit', () => ({ value: {} }))
  await $.session.start({ cwd: '/home/me/here', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'dojo', args: 'hall', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } } as never)
  const ui = await $.ui.mount({ ...PANE, requestId: 'dojo' })
  for (let i = 0; i < 80; i++) await clock.advance(125)
  type Node = { props?: Record<string, unknown>; children?: Node[] }
  const find = (node: Node): Node | null => (String(node?.props?.module).endsWith('touch.tsx') ? node
    : (node?.children ?? []).reduce<Node | null>((hit, child) => hit ?? (typeof child === 'string' ? null : find(child)), null))
  const touch = find(await ui.drawn() as Node)?.props as { props: { columns: number; rows: number; spots: { id: string; spot: { x: number; y: number; columns: number; rows: number } }[] } }
  const { columns, rows, spots } = touch.props
  const other = spots.find(s => s.id !== 'own' && s.spot.rows > 0)?.spot
  if (other === undefined) throw new Error('nobody to take hold of')
  const show = build({ columns, rows, cell: { width: 8, height: 18 } } as Size, 'night', 'snow')
  const way = exitOf(show.plan)
  const cell = (x: number, y: number) => ({ x: Math.floor((x * show.scale.x) / 8), y: Math.floor((y * show.scale.y) / 18) })
  const from = { x: other.x + (other.columns >> 1), y: other.y + (other.rows >> 1) }
  const hand = { n: 7, from, at: cell(way.x + way.width / 2, way.y + way.height / 2), isMoved: true, isUp: true }
  await ui.post({ kind: 'hand', hand, on: null }, { in: 'touch' })
  expect(ran).toEqual([['claude', 'stop', 'ab12cd']])
  // the same press told again does nothing more
  await ui.post({ kind: 'hand', hand, on: null }, { in: 'touch' })
  expect(ran.length).toBe(1)
  await ui.unmount()
})
