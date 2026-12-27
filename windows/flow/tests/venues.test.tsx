// The dojos there are: one that windows share, a camp for each that is at war, and the ways between.
import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Tab } from '../types'
import { widthOf } from '../hooks/dojo/page'
import { placed, tabAt } from '../hooks/dojo/tabs'
import { gather, MOST_CLANS, roll } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
import { quiet, turned } from '../hooks/hall/deeds'
import type { WarNews } from '../hooks/hall/deeds'
import { FIRST } from '../hooks/war/plan'
import { heeded, postOf, sessionOf, written } from '../hooks/hall/posts'
import { SHARED, tabsOf, venueBeside, venueFor, venuesOf } from '../hooks/hall/venues'
import type { Files, Session } from '../hooks/hall/watch'
import { chooser } from '../viewer/choose'
import { plain } from './paths'

const NOON = Date.UTC(2026, 11, 24, 12)
const fight = (): WarNews => ({ stage: 'fighting', parts: new Map([['one', 'soldier' as const]]) })
/** Windows by their names; those in capitals are at war, and the first is this one. */
const windows = (...names: string[]): Clan[] =>
  names.map((name, i) => ({
    id: i === 0 ? 'own' : name,
    number: i + 1,
    name,
    isOwn: i === 0,
    news: { ...quiet(), war: name === name.toUpperCase() ? fight() : null },
  }))
const ids = (clans: Clan[], isShown = true) =>
  venuesOf(clans, isShown).map(v => `${v.id}: ${v.clans.map(c => c.name).join(' ')}`)

test('who is at war has a camp of its own, and the others share the dojo', () => {
  expect(ids(windows('here', 'api', 'site'))).toEqual(['dojo: here api site'])
  expect(ids(windows('here', 'API', 'site'))).toEqual(['dojo: here site', 'API: API'])
  expect(ids(windows('HERE', 'API'))).toEqual(['own: HERE', 'API: API'])
  expect(ids([])).toEqual(['dojo: '])
  // with the look of it switched off all are together, as in peace
  expect(ids(windows('HERE', 'API', 'site'), false)).toEqual(['dojo: HERE API site'])
})

test('one looks at the own war first, then at the shared dojo, or at what was picked', () => {
  const at = (clans: Clan[], wanted: string | null) => venueFor(venuesOf(clans, true), wanted).id
  expect(at(windows('HERE', 'API', 'site'), null)).toBe('own')
  expect(at(windows('HERE', 'API', 'site'), SHARED)).toBe(SHARED)
  expect(at(windows('HERE', 'API', 'site'), 'API')).toBe('API')
  // of another window's war nothing is shown unasked, and one that is over is left
  expect(at(windows('here', 'API'), null)).toBe(SHARED)
  expect(at(windows('here', 'api'), 'api')).toBe(SHARED)
  const all = venuesOf(windows('HERE', 'API', 'site'), true)
  expect(venueBeside(all, SHARED)).toBe('own')
  expect([venueBeside(all, 'API'), venueBeside(all, SHARED, -1)]).toEqual([SHARED, 'API'])
})

test('there are tabs only where there is a choice, and they fit the line', () => {
  expect(tabsOf(venuesOf(windows('here', 'api'), true), SHARED)).toEqual([])
  expect(tabsOf(venuesOf(windows('HERE'), true), 'own')).toEqual([])
  const clans = windows('here', 'A LONG NAME OF A SESSION', 'API', 'SITE', 'SHOP')
  clans[2]!.news.needs = 'an answer'
  const all = venuesOf(clans, true)
  for (const here of all.map(v => v.id)) for (const columns of [200, 90, 60, 40, 24, 12]) {
    const tabs = tabsOf(all, here), line = placed(tabs, columns)
    expect(line.some(t => t.id === here)).toBe(true)
    for (const [i, { id, x, columns: wide, text }] of line.entries()) {
      expect(widthOf(text)).toBe(wide)
      expect(x + wide).toBeLessThanOrEqual(columns)
      expect(x).toBeGreaterThanOrEqual(i === 0 ? 0 : line[i - 1]!.x + line[i - 1]!.columns)
      expect([tabAt(line, x), tabAt(line, x + wide - 1)]).toEqual([id, id])
    }
  }
  // a camp from which somebody calls is marked
  const texts = placed(tabsOf(all, SHARED), 200).map(t => t.text.trim())
  expect(texts).toEqual([
    '道 Shared', '戦 2 A LONG NAME OF A SESSION', '戦 3 API ?', '戦 4 SITE', '戦 5 SHOP',
  ])
})

test('what a window tells of its war is read whole, whoever wrote it', () => {
  expect(heeded(JSON.parse(JSON.stringify(written(fight()))))).toEqual(fight())
  for (const odd of [undefined, null, 7, 'war', {}, { stage: 'over' }]) expect(heeded(odd)).toBe(null)
  const torn = heeded({ stage: 'armed', parts: [['a', 'soldier'], ['b', 'cook'], 'c', [1, 'metsuke']] })
  expect(torn).toEqual({ stage: 'armed', parts: new Map([['a', 'soldier']]) })
  expect([sessionOf(postOf('s-1')), sessionOf('war'), sessionOf('choices')]).toEqual(['s-1', null, null])
})

test('the war of another window begins and ends with its word, whatever its files say', async () => {
  const dir = '/c/projects/-w-shop/s/subagents'
  const kept: Record<string, string> = {
    [`${dir}/agent-one.meta.json`]: JSON.stringify({ description: 'the wall', agentType: 'flow:soldier' }),
    [`${dir}/agent-one.jsonl`]: `${JSON.stringify({ type: 'user', message: { content: 'go' } })}\n`,
  }
  const files: Files = {
    list: async folder => Object.keys(kept)
      .filter(path => path.startsWith(`${folder}/`)).map(path => path.slice(folder.length + 1)),
    stat: async path => (kept[path] === undefined ? null : { size: kept[path].length, mtimeMs: 1000 }),
    read: async (path, at, length) => (kept[path] ?? '').slice(at, at + length),
  }
  const session: Session = {
    pid: 7, id: 's', cwd: '/w/shop', folder: 'shop', title: '', status: 'busy', since: 500,
    began: 0, needs: '', isBackground: false, job: '', procStart: '',
  }
  const known = roll()
  const look = async (war: WarNews | null) => {
    const wars = new Map(war === null ? [] : [['s', war]])
    const [clan] = await gather(known, files, '/c', [session], 2000, null, 1 << 20, wars)
    return [clan?.news.war?.stage ?? null, clan?.news.helpers.size]
  }
  expect(await look(null)).toEqual([null, 1])
  // before its task is written there is nothing of it in the files
  expect(await look({ stage: 'armed', parts: new Map() })).toEqual(['armed', 1])
  expect(await look(fight())).toEqual(['fighting', 1])
  // its soldier was stopped and never said so: it goes with the war
  expect(await look(null)).toEqual([null, 0])
  expect(await look(null)).toEqual([null, 0])
})

test('a camp takes nobody\'s room in the shared dojo', async () => {
  const files: Files = { list: async () => [], stat: async () => null, read: async () => '' }
  const sessions = Array.from({ length: 12 }, (_, i): Session => ({
    pid: i, id: `s${i}`, cwd: '/w', folder: 'w', title: '', status: 'idle', since: 0, began: i,
    needs: '', isBackground: false, job: '', procStart: '',
  }))
  const wars = new Map([['s0', fight()], ['s11', fight()]])
  const clans = await gather(roll(), files, '/c', sessions, 0, null, 1, wars)
  const [shared, ...camps] = venuesOf(clans, true)
  expect([shared?.clans.length, camps.map(v => v.id)]).toEqual([MOST_CLANS, ['s0', 's11']])
  // where there are more than it holds, whoever waits for the person is let in before those at rest
  const late = sessions.map((s, i): Session => (
    i === 10 ? { ...s, status: 'waiting', needs: 'a word' } : s))
  const [full] = venuesOf(await gather(roll(), files, '/c', late, 0, null, 1, wars), true)
  expect(full?.clans.map(c => c.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's10'])
})

test('the page to choose on has a card for each, in every window', () => {
  const all = venuesOf(windows('here', 'API', 'site', 'SHOP'), true)
  turned('working', NOON - 5000, all[1]!.clans[0]!.news)
  const drawn = (columns: number, rows: number, focus: string) => {
    const look = { columns, rows, focus, tick: 3, now: NOON, outfit: 'shadow' as const }
    const { sheet, spots } = chooser(all, look)
    expect([sheet.length, sheet.every(row => row.length === columns)]).toEqual([rows, true])
    return { text: sheet.map(row => row.map(c => c?.ch ?? ' ').join('')).join('\n'), spots }
  }
  const { text, spots } = drawn(110, 36, 'API')
  for (const part of ['2 wars are on', 'The shared dojo', '1 here · 3 site', '戦 API', '戦 SHOP', 'At war'])
    expect(text).toContain(part)
  expect(spots.map(s => s.id)).toEqual([SHARED, 'API', 'SHOP'])
  // what is chosen is always among those that are seen
  for (const [columns, rows] of [[110, 12], [40, 14], [30, 10], [171, 41]] as const)
    for (const { id } of all) expect(drawn(columns, rows, id).spots.some(s => s.id === id)).toBe(true)
})

type Drawn = { children?: unknown[] }
const textOf = (node: unknown): string =>
  typeof node === 'string' ? node : ((node as Drawn).children ?? []).map(textOf).join('')
const pane = (view: 'full' | 'dock') => ({
  plugin: 'flow', surface: 'terminal', component: 'Pane', requestId: 'dojo',
  viewport: { columns: 171, rows: 41, isFullscreen: true },
  props: {
    title: 'Dojo', isFocused: view === 'full', bodyColumns: 100, placement: view,
    scroll: { offset: 0, bodyRows: 34 }, view: {},
  },
}) as const

/** A window in mid-war, its dojo docked, beside another at war and one at peace. */
async function atWar($: Parameters<TestBody>[0], on: Parameters<TestBody>[1]) {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { KITTY_WINDOW_ID: '1', HOME: '/home/me' })
  mock.store(on, { [postOf('api')]: written(fight()) })
  // this window came back from a reload in mid-war
  let campaign: unknown = { stage: 'armed', plan: FIRST, aids: [] }, version = 1
  on('state.get', { plugin: 'flow', key: 'campaign' }, () => ({ value: { value: campaign, version } }) as never)
  on('state.set', { plugin: 'flow', key: 'campaign' }, (_, e) => {
    campaign = e.value
    return { value: { isSet: true, version: (version += 1) } } as never
  })
  on('agent.register', (_, e) => ({ value: { agent: `flow:${e.name}` } }) as never)
  on('agent.list', () => ({ value: [] }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__flow__reinforce' } }) as never)
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.id', () => ({ value: 'own' }) as never)
  on('ui.close', () => ({ value: undefined }) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.panes', () => ({ value: [] }))
  on('ui.blit', () => ({ value: {} }))
  on('state.get', { plugin: 'engine', key: 'cellPixels' }, () => (
    { value: { value: { width: 8, height: 18 }, version: 1 } }
  ))
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  const of = (pid: number, sessionId: string) =>
    JSON.stringify({ pid, sessionId, cwd: `/home/me/${sessionId}`, status: 'busy', startedAt: pid })
  const kept: Record<string, string> = { 1: of(1, 'own'), 2: of(2, 'api'), 3: of(3, 'site') }
  const found = (path: string) => kept[/sessions\/(\d)\.json$/.exec(path)?.[1] ?? ''] ?? ''
  on('fs.list', (_, e) => ({
    value: plain(e.path).endsWith('/sessions') ? Object.keys(kept).map(n => ({ name: `${n}.json`, kind: 'file' })) : [],
  }) as never)
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => ({ value: { size: found(plain(e.path)).length, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: found(plain(e.path)) }))
  await $.session.start({ cwd: '/home/me/own', surface: 'terminal', isInteractive: true })
  const dojo = (args: string) =>
    $.command.run({
      command: 'dojo', args, origin: { kind: 'composer' },
      presentation: { isFullscreen: true, columns: 171 },
    } as never)
  await clock.advance(1000)
  await dojo('dock')
  const ui = await $.ui.mount(pane('dock'))
  const pass = async () => { for (let i = 0; i < 12; i++) await clock.advance(125) }
  const line = async () => textOf(await ui.drawn({ in: 'foot' }))
  const tabs = async () => textOf(await ui.drawn({ in: 'venues' })).replace(/\s+/g, ' ')
  await pass()
  return { ui, dojo, pass, line, tabs }
}

test('in a window at war the dojo is its camp', async ($, on) => {
  const { ui, line, tabs } = await atWar($, on)
  // nobody else is in the picture, and there is a way to the others
  expect(await tabs()).toContain('道 Shared 戦 1 own 戦 2 api')
  expect(await line()).toContain('At war · the general waits for the task')
  expect(await line()).not.toContain('windows')
  await ui.unmount()
})

test('the tabs lead from a camp to the shared dojo, and back', async ($, on) => {
  const { ui, dojo, pass, line } = await atWar($, on)
  // to the shared one by a click, where who is at war is not
  await ui.pointer({ type: 'down', x: 2, y: 0, button: 'left', in: 'venues' } as never)
  await pass()
  expect(await line()).toContain('Claude is working')
  // opened anew, it is the own war again
  await dojo('dock')
  await pass()
  expect(await line()).toContain('At war')
  await ui.unmount()
})

test('when the war is over the window is back in the shared dojo', async ($, on) => {
  const { ui, dojo, pass, line, tabs } = await atWar($, on)
  // everybody is together, but for the one that still has a war of its own
  await dojo('war off')
  await pass()
  expect(await line()).toContain('1 of 2 windows working')
  expect(await tabs()).toContain('道 Shared 戦 2 api')
  await ui.unmount()
})
