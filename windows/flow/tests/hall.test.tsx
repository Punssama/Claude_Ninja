import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Busy, Hall, OutfitName } from '../types'
import { act, lengthOf } from '../hooks/hall/acts'
import { advance, cast, greet, please, resettle, scene, touched } from '../hooks/hall/cast'
import type { ActName } from '../hooks/hall/acts'
import type { Cast } from '../hooks/hall/cast'
import { doorOf, roomIn } from '../hooks/hall/areas'
import { number, numbered, outfitOf } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
import { about, began, called, ended, news, quiet, turned } from '../hooks/hall/deeds'
import { hourOf } from '../hooks/hall/garden'
import { measure, MIDDLE, written } from '../hooks/hall/font'
import { png, text64 } from '../hooks/hall/png'
import { build, put, ROOM } from '../hooks/hall/show'
import type { Show, Size } from '../hooks/hall/show'
import { tags, words } from '../hooks/hall/words'
import { sessionsIn, Watch } from '../hooks/hall/watch'
import type { Files, Session } from '../hooks/hall/watch'
import { plates } from '../hooks/dojo/hall'
import { widthOf } from '../hooks/dojo/page'
import { ticker } from '../hooks/ticker'
import { under } from '../hooks/touch'
import { BLANK, forget } from '../hooks/easel'
import { plain } from './paths'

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
/** This window alone in the hall, and with others. */
const SOLO: Clan[] = [{ id: 'own', number: 1, name: 'Claude', news, isOwn: true }]
const beside = (names: readonly string[]): Clan[] => [...SOLO, ...names.map((name, i): Clan => ({ id: name, number: i + 2, name, news: quiet(), isOwn: false }))]
/** A hall somebody has just looked into. */
function opened(size = NIGHT, seed = 7, show = build(size, 'night', 'snow')): { show: Show; on: Cast; pass: (steps: number, clans?: Clan[], isDrawn?: boolean) => void } {
  const on = cast(dice(seed))
  resettle(on, show)
  // drawing it is only needed where that is what is looked at
  const pass = (steps: number, clans: Clan[] = SOLO, isDrawn = false) => { for (let i = 0; i < steps; i++) { advance(on, show, clans, 'shadow', ['fox', 'owl']); if (isDrawn) put(show, scene(on, show)) } }
  return { show, on, pass }
}
const master = (on: Cast) => on.people.find(p => p.who === 'master')
const does = (id: string, busy: Busy, what = 'a.ts', agent: string | null = null, isTest = false) => began(id, agent, busy === 'read' ? 'Read' : 'Bash', busy, { file_path: `/x/${what}` }, isTest)

test('the pictures of the hall cover every window, cell by cell', () => {
  for (const size of SIZES) {
    const { tiles, plan, size: shown, left, top } = build(size, 'dusk', 'maple')
    expect(left >= 0 && top >= 0 && left + shown.columns <= size.columns && top + shown.rows <= size.rows).toBe(true)
    const seen = new Set<string>()
    for (const tile of tiles) {
      expect(sizeOf(tile.png)).toEqual({ width: tile.columns * size.cell.width, height: tile.rows * size.cell.height })
      for (let c = 0; c < tile.columns; c++) for (let r = 0; r < tile.rows; r++) seen.add(`${tile.column + c},${tile.row + r}`)
    }
    expect(seen.size).toBe(shown.columns * shown.rows)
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
  for (let i = 0; i < 200; i++) { advance(on, show, SOLO, 'shadow', ['fox', 'owl']); for (const { png } of put(show, scene(on, show))) { sent += 1; bytes += png.length } }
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

test('helpers come, and go', () => {
  fresh()
  const { on, pass } = opened()
  turned('working', 0)
  news.helpers.set('h1', 'look around')
  pass(10)
  does('1', 'search', 'x', 'h1')
  pass(20)
  expect(on.people.find(p => p.id === 'own/h1')?.deed?.busy).toBe('search')
  expect(news.used).toBe(0) // what a helper uses is its own
  news.helpers.delete('h1')
  pass(60)
  expect(on.people.some(p => p.id === 'own/h1')).toBe(false)
})

test('every window has its ninja, and whoever it sends out is dressed like it', () => {
  fresh()
  const { on, show, pass } = opened()
  const two = beside(['shop']), other = (two[1] as Clan).news
  turned('working', 0, other)
  began('9', null, 'Edit', 'cut', { file_path: '/a/till.ts' }, false, other)
  other.helpers.set('h1', 'look around')
  pass(30, two)
  const of = (id: string) => on.people.find(p => p.id === id)
  expect([of('own')?.act, of('shop')?.act]).toEqual(['think', 'cut'])
  expect(of('shop')?.look.outfit).not.toBe(of('own')?.look.outfit)
  expect(of('shop/h1')?.look).toEqual({ ...of('shop')?.look, isShadow: true })
  const told = words(on, show, two, 60_000)
  expect(told.labels.find(l => l.id === 'shop')?.text).toContain('2 shop · Edit till.ts')
  expect(told.labels.find(l => l.id === 'shop/h1')?.text).toContain('2↳ look around')
  // its plates are written in its own color
  expect(told.labels.find(l => l.id === 'shop')?.color).toBe(told.labels.find(l => l.id === 'shop/h1')?.color)
  expect(told.labels.find(l => l.id === 'shop')?.color).not.toBe(told.labels.find(l => l.id === 'own')?.color)
  expect(told.lines.at(-1)?.text.startsWith('2 ▸')).toBe(true)
  expect([told.windows, told.working, told.helpers]).toEqual([2, 1, 1])
  other.needs = 'permission prompt'
  pass(20, two)
  expect(of('shop')?.act).toBe('wait')
  expect(words(on, show, two, 60_000).needs).toBe('2 shop needs you: permission prompt')
  // its window is closed: it leaves, and takes its own along
  pass(20)
  expect(on.people.map(p => p.clan)).toEqual(['own'])
})

test('a window keeps its number and its color', () => {
  const known = new Map<string, number>(), open = (...ids: string[]) => number(known, ids.map(id => ({ id }) as Session))
  open('a', 'b', 'c')
  open('a', 'c', 'd')
  expect([...known]).toEqual([['a', 1], ['b', 2], ['c', 3], ['d', 4]])
  expect([1, 2, 3].map(n => outfitOf(n, 'shadow'))).toEqual(['shadow', 'wave', 'bamboo'])
  expect([1, 2].map(n => outfitOf(n, 'wave'))).toEqual(['wave', 'shadow'])
})

test('all windows go by the same numbers, through /clear and after one was closed', () => {
  const one = (id: string, pid: number, more: Partial<Session> = {}) => ({
    pid, id, cwd: '/w', folder: 'w', title: '', status: 'idle', since: 0, began: pid * 10, needs: '',
    isBackground: false, job: '', procStart: '', ...more,
  }) as Session
  const minute = 60_000, a = one('a', 1), b = one('b', 2), c = one('c', 3), d = one('d', 4)
  const first = numbered(undefined, [a, b, c], 0)
  expect([[...first.known.values()], first.isNews]).toEqual([[1, 2, 3], true])
  // one that is opened later, when another is gone, sees them by the same numbers
  const later = numbered(first.plates, [a, c, d], minute)
  expect([...later.known]).toEqual([['a', 1], ['c', 3], ['d', 4]])
  // it is not written all the time
  expect(numbered(later.plates, [a, c, d], 2 * minute).isNews).toBe(false)
  // after /clear it is another session in the same window
  expect(numbered(later.plates, [a, one('new', 3), d], minute).known.get('new')).toBe(3)
  // what is left open is not forgotten; a number is free half an hour after its window went
  let plates = later.plates
  for (let t = 5; t < 60; t += 6) plates = numbered(plates, [a, c, d], t * minute).plates
  expect([...numbered(plates, [a, c, d, one('e', 5)], 60 * minute).known.values()]).toEqual([1, 3, 4, 2])
  // in the background it is the job that stays, and its process may be another
  const job = (pid: number) => one('j', pid, { isBackground: true, job: 'ab12' })
  const night = numbered(first.plates, [a, job(9)], minute)
  const again = numbered(night.plates, [a, job(77)], minute)
  expect(again.known.get('j')).toBe(night.known.get('j') as number)
  // two that were given the same, or words of somebody else
  const two = { number: 2, at: 0 }, odd = { '1 10': two, '2 20': two, x: 7, y: { number: -1, at: 0 } }
  expect([...numbered(odd, [a, b], 0).known.values()].sort()).toEqual([1, 2])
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
  for (let i = 0; i < 40; i++) { advance(on, show, SOLO, 'shadow', ['fox', 'owl']); sent += put(show, scene(on, show)).length }
  expect(sent).toBe(0)
})

test('the names and the board stay in the window, and no name lies on another', { timeoutMs: 20_000 }, () => {
  for (const size of SIZES) {
    const built = build(size, 'night', 'snow')
    for (const seed of [3, 11]) {
      fresh()
      const { show, on, pass } = opened(size, seed, built)
      turned('working', 0)
      for (let i = 0; i < 4; i++) news.helpers.set(`h${i}`, `helper number ${i} with a rather long name`)
      for (let i = 0; i < 4; i++) does(`a${i}`, 'read', `a-file-with-a-long-name-${i}.ts`)
      const clans = beside(['shop', 'a-very-long-folder-name-indeed', '日本語のフォルダ'])
      turned('working', 0, clans[1]!.news)
      clans[2]!.news.needs = 'permission prompt'
      for (let round = 0; round < 12; round++) {
        pass(9, clans)
        const { labels, board, lines } = words(on, show, clans, 60_000)
        for (const { x, y, columns } of labels) expect(x >= 0 && x + columns <= size.columns && y >= 0 && y < size.rows).toBe(true)
        // the names themselves, in the terminal's pixels
        const [, ...names] = tags(on, show, clans, 60_000) // the signpost comes first, under them all
        expect(names.length).toBe(labels.length)
        names.forEach((a, i) => {
          expect(a.x >= 0 && a.x + a.width * a.size <= size.columns * size.cell.width).toBe(true)
          for (const b of names.slice(i + 1)) expect(Math.abs(a.y - b.y) >= 11 * a.size - 1 || a.x + a.width * a.size <= b.x || b.x + b.width * b.size <= a.x).toBe(true)
        })
        if (board) { expect(lines.length <= board.height).toBe(true); for (const { text } of lines) expect(widthOf(text) <= board.width).toBe(true) }
      }
      expect(words(on, show, clans, 0).labels.some(l => l.tone === 'gold')).toBe(true)
    }
  }
})

test('when indoors is crowded, helpers train in the yard, and the windows keep their ninjas inside', () => {
  const built = build(NIGHT, 'day', 'snow')
  fresh()
  const { on, pass } = opened(NIGHT, 5, built)
  turned('working', 0)
  const clans = beside(['shop', 'web', 'api'])
  for (const [c, clan] of clans.entries()) for (let i = 0; i < 6; i++) clan.news.helpers.set(`h${c}${i}`, `helper ${i}`)
  pass(40, clans)
  const inside = on.people.filter(p => p.area === 0), out = on.people.filter(p => p.area > 0)
  expect(out.length > 0).toBe(true)
  // indoors takes its share; the windows' own ninjas come in however full it is
  expect(inside.filter(p => p.who !== 'master').length <= roomIn(built.plans, 0)).toBe(true)
  expect(on.people.filter(p => p.who === 'master').every(p => p.area === 0)).toBe(true)
  // the signpost says how many are out there, and the way round ends indoors again
  expect(doorOf(on, built).text).toContain(`Yard · ${on.people.filter(p => p.area === 1).length}`)
  const yard = build(NIGHT, 'day', 'snow', 1)
  expect(doorOf(on, yard).to === 0 || doorOf(on, yard).to === 2).toBe(true)
  const told = words(on, yard, clans, 60_000)
  expect([told.area, told.outside, told.board]).toEqual([1, out.length, null])
  expect(told.labels.every(l => on.people.find(p => p.id === l.id)?.area === 1)).toBe(true)
  // whoever is in the yard is found there, and not indoors
  const one = out[0]!
  expect(touched(on, one.x, one.y - 8, one.area)?.name).toBe(one.name)
})

test('the yard is drawn whole in every size, hour and season', { timeoutMs: 30_000 }, () => {
  for (const size of SIZES) for (const [hour, season] of [['day', 'sakura'], ['night', 'fireflies'], ['dusk', 'maple'], ['dawn', 'snow']] as const) {
    const show = build(size, hour, season, 1), on = cast(dice(9))
    for (const tile of show.tiles) sizeOf(tile.png)
    for (let i = 0; i < 24; i++) advance(on, show, SOLO, 'shadow', ['fox'])
    const items = scene(on, show)
    expect(items.every(({ x, y, sprite }) => Number.isFinite(x) && Number.isFinite(y) && sprite.width > 0)).toBe(true)
    for (const { x, y } of show.plan.stations) expect(x >= 0 && x < show.plan.width && y >= 0 && y <= show.plan.height).toBe(true)
    put(show, items)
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

test('another window is followed through the files it keeps, and only read', async () => {
  const line = (type: string, content: unknown, more = {}) => `${JSON.stringify({ type, message: { content, ...more } })}\n`
  const kept: Record<string, string> = {
    '/c/sessions/7.json': JSON.stringify({ pid: 7, sessionId: 's', cwd: '/w/shop', name: 'shop-9f', nameSource: 'derived', status: 'busy', statusUpdatedAt: 500 }),
    '/c/sessions/7.key': 'never read',
    '/c/sessions/8.json': JSON.stringify({ pid: 8, sessionId: 'gone', cwd: '/w/old', status: 'idle' }),
    '/c/projects/-w-shop/s.jsonl': line('user', 'fix the till') + line('assistant', [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: '/a/till.ts' } }]),
    '/c/projects/-w-shop/s/subagents/agent-x.meta.json': JSON.stringify({ description: 'look around' }),
    '/c/projects/-w-shop/s/subagents/agent-x.jsonl': line('assistant', [{ type: 'tool_use', id: 't2', name: 'Grep', input: { pattern: 'total' } }]),
  }
  const opened: string[] = []
  const files: Files = {
    list: async dir => [...new Set(Object.keys(kept).filter(path => path.startsWith(`${dir}/`)).map(path => path.slice(dir.length + 1).split('/')[0] as string))],
    stat: async path => (kept[path] === undefined ? null : { size: kept[path].length, mtimeMs: 1000 }),
    read: async (path, at, length) => { opened.push(path); return (kept[path] ?? '').slice(at, at + length) },
  }
  const [session, ...others] = await sessionsIn(files, '/c', async pid => pid === 7)
  expect([session?.id, session?.folder, session?.title, others.length]).toEqual(['s', 'shop', '', 0]) // a name made from the folder says nothing more
  const of = quiet(), watch = new Watch(files, '/c', of, 1 << 20)
  await watch.read(session as Session, 2000)
  expect([of.claude, of.deeds.map(d => `${d.tool} ${d.what} ${d.agent} ${d.state}`)]).toEqual(['working', ['Read till.ts null on', 'Grep total x on']])
  expect([...of.helpers]).toEqual([['x', 'look around']])
  kept['/c/projects/-w-shop/s.jsonl'] += line('user', [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }])
  kept['/c/projects/-w-shop/s/subagents/agent-x.jsonl'] += line('assistant', [{ type: 'text', text: 'done' }], { stop_reason: 'end_turn' })
  await watch.read({ ...(session as Session), status: 'idle', since: Date.now() + 1000 }, 3000)
  expect([of.claude, of.deeds.map(d => d.state), of.helpers.size]).toEqual(['done', ['good', 'good'], 0])
  expect(opened.some(path => path.endsWith('.key'))).toBe(false)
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
    '/home/me/.claude/projects/-home-me-shop/other.jsonl': `x\n${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'w1', name: 'Edit', input: { file_path: '/a/till.ts' } }] } })}\n`,
  }
  on('fs.list', (_, e) => { looked.push(plain(e.path)); return { value: [{ name: '1.json', kind: 'file' }, { name: '2.json', kind: 'file' }, { name: '2.key', kind: 'file' }] } as never })
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => ({ value: { size: FILES[plain(e.path)]?.length ?? 0 } }) as never)
  on('fs.read', (_, e) => { looked.push(plain(e.path)); return { value: FILES[plain(e.path)] ?? '' } })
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
  expect(await seen()).toContain('Edit till.ts') // on the board; the names are in the picture
  expect(looked.some(path => path.endsWith('.key'))).toBe(false)
  expect(textOf(await ui.drawn({ in: 'foot' }))).toContain('1 of 2 windows working')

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

test('only the board is written in characters, for a character brings a box of its own with it', () => {
  const spot = { x: 0, y: 0, columns: 1, rows: 1 }
  const hall: Hall = {
    labels: [{ id: 'a', x: 2, y: 5, columns: 6, text: 'a.ts', more: 'long '.repeat(9), tone: 'gold', spot }],
    pointed: 'a', board: { x: 3, y: 1, width: 20, height: 3 }, lines: [], crew: [], claude: 'idle', needs: null, used: 0, startedAt: 0, endedAt: 0, helpers: 0, windows: 1, working: 0, area: 0, outside: 0,
  }
  expect(plates(hall).map(p => p.text)).toEqual(['道場 Dojo', 'Give Claude a task,', 'then come and watch'])
  expect(plates({ ...hall, lines: [{ text: '✓ Read a.ts', tone: 'faint' }] }).map(p => p.text)).toEqual(['✓ Read a.ts'])
  expect(plates({ ...hall, board: null })).toEqual([])
})

test('names are written in pixels, Vietnamese with its marks, and put into the picture', () => {
  const inked = (text: string) => written(text, 0xff0000).pixels.filter(color => color === 0xff0000).length
  // a mark is more ink than the letter alone
  for (const [bare, marked] of [['a', 'ắ'], ['o', 'ộ'], ['u', 'ữ'], ['D', 'Đ'], ['e', 'ể']] as const) expect(inked(marked) > inked(bare)).toBe(true)
  // what has no picture of its own is one dot-dot-dot, however long
  expect(measure('日本語')).toBe(measure('…'))
  expect(written('Đường dẫn', 0xff0000).width).toBe(measure('Đường dẫn'))
  expect(MIDDLE > 0).toBe(true)
  // letters laid over a picture change its file, and only where they are
  const floor = { width: 8, height: 8, pixels: new Uint32Array(64).fill(0x808080) }
  const name = { ...written('a', 0xff0000), x: 2, y: 2, size: 2 }
  const four = { out: 4, art: 1 }, from = { x: 0, y: 0 }
  const plain = text64(png(floor, 0, 0, 32, 32, four, four, from))
  expect(text64(png(floor, 0, 0, 32, 32, four, four, from, [name]))).not.toBe(plain)
  expect(sizeOf(text64(png(floor, 0, 0, 32, 32, four, four, from, [name])))).toEqual({ width: 32, height: 32 })
  // a hall shown a number of times that is not whole has a piece of the asked size all the same
  expect(sizeOf(text64(png(floor, 5, 5, 27, 22, { out: 27, art: 8 }, { out: 22, art: 8 }, from)))).toEqual({ width: 27, height: 22 })
})

/** The dojo in a window of its own, with what the terminal says to each picture. */
async function entered($: Parameters<TestBody>[0], on: Parameters<TestBody>[1], answer: () => { deny?: string }, env: Record<string, string> = { KITTY_WINDOW_ID: '1', HOME: '/home/me' }, args = 'hall', kept?: Record<string, unknown>) {
  fresh()
  const clock = mock.clock(on, { now: NOON }), sent: string[] = [], opened: unknown[] = []
  mock.env(on, env)
  if (kept === undefined) mock.store(on, {})
  else {
    let version = 1
    on('store.get', (_, e) => ({ value: kept[e.key], version }) as never)
    on('store.set', (_, e) => { kept[e.key] = e.value; return { value: { isSet: true, version: (version += 1) } } as never })
    on('store.delete', (_, e) => { delete kept[e.key]; return { value: undefined } as never })
    on('store.keys', () => ({ value: Object.keys(kept) }))
  }
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('ui.open', (_, e) => { opened.push(e.placement); return { value: { isPlaced: true } } })
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.panes', () => ({ value: [] }))
  on('state.get', { plugin: 'engine', key: 'cellPixels' }, () => ({ value: { value: { width: 8, height: 18 }, version: 1 } }))
  const isKnown = env.OS !== undefined, own = JSON.stringify({ pid: 1, sessionId: 'own', cwd: '/home/me/here' })
  const ids: Record<string, string> = isKnown ? { CLAUDE_CODE_SESSION_ID: 'own' } : {}
  on('process.hookEnv', () => ({ value: ids }))
  on('fs.list', (_, e) => ({ value: isKnown && e.path.endsWith('sessions') ? [{ name: '1.json', kind: 'file' }] : [] }) as never)
  on('fs.stat', (_, e) => (e.path.endsWith('1.json') ? { value: { size: own.length, mtimeMs: 1 } } : { deny: 'no such file' }) as never)
  on('fs.read', () => ({ value: own }))
  on('ui.blit', (_, e) => { sent.push(e.key); return { value: answer() } })
  await $.session.start({ cwd: '/home/me/here', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'dojo', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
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

test('a terminal that shows no pictures gets the hall in characters, a small one everybody on a card', async ($, on) => {
  const { ui, pass, seen } = await entered($, on, () => ({ deny: 'the Image draws its alt there' }))
  expect(await seen()).toContain('Give Claude a task') // the board, for as long as the pictures may come
  await pass(6)
  const drawn = async () => {
    const bands: string[] = []
    for (const i of [0, 1, 2]) bands.push(textOf(await ui.drawn({ in: `ink${i}` })))
    return bands.join('')
  }
  const first = await drawn()
  expect(first).toMatch(/[\u{1fb00}-\u{1fb3b}▌▐█]/u)
  expect(first).toContain('Give Claude a task')
  expect(first).toContain('Yard')
  expect(textOf(await ui.drawn({ in: 'foot' }))).toContain('Claude rests')
  // no picture is sent any more, and the ninja moves all the same
  expect(await pass(40)).toBe(0)
  expect(await drawn()).not.toBe(first)
  await ui.redraw({ ...PANE.props, bodyColumns: 40 })
  await pass(4)
  expect(textOf(await ui.drawn({ in: 'dojo' }))).toContain('Claude rests')
  await ui.unmount()
})

test('on Windows a helper paints the hall over cells left for it, and the hall is in characters where it fails', async ($, on) => {
  forget()
  const told: string[] = [], pieces: ((piece: object) => void)[] = []
  let isAsked = false
  on('process.open', (_, e) => { isAsked = e.argv[0] === 'pwsh'; return { value: { token: 'easel' } } as never })
  on('process.send', (_, e) => { told.push((e as { text: string }).text); return { value: undefined } as never })
  on('process.read', () => new Promise(done => { pieces.push(piece => done({ value: piece } as never)) }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '"claude.exe","1","Console","1","9 K"', stderr: '' } }) as never)
  const { ui, pass, seen } = await entered($, on, () => ({ deny: 'no pictures' }), { OS: 'Windows_NT', USERPROFILE: '/home/me' })
  await pass(4)
  expect(isAsked).toBe(true)
  expect(told.length).toBe(1) // its program, and no picture before it says that it is there
  expect(await seen()).toContain(BLANK.repeat(40))
  pieces.shift()?.({ stream: 'stdout', text: 'ready\n' })
  await pass(4)
  expect(told[1]).toMatch(/^S \d+ \d+ \d+\nT t0-0 /)
  expect(told[1]).toContain('\x1bP0;1;0q')
  await pass(30)
  const later = told.slice(2).join('')
  expect(later).toContain('\nT t') // only what has changed
  expect(later).not.toMatch(/^S /m)
  pieces.shift()?.({ exit: { exitCode: 1 } })
  await pass(4)
  expect(await seen()).not.toContain(BLANK)
  expect(textOf(await ui.drawn({ in: 'ink0' }))).toMatch(/[\u{1fb00}-\u{1fb3b}▌▐█]/u)
  await ui.unmount()
  forget()
})

/** Windows Terminal with the helper that paints in it: says how many of those there are. */
function stands(on: Parameters<TestBody>[1], ran: string[][]): () => number {
  // a helper that is sent away while it is being read from is no helper that has failed
  let isReady = false, end: (() => void) | undefined, helpers = 0
  on('process.open', () => { isReady = true; helpers += 1; return { value: { token: 'easel' } } as never })
  on('process.send', () => ({ value: undefined }) as never)
  on('process.close', () => { helpers -= 1; end?.(); return { value: undefined } as never })
  on('process.read', () => {
    if (isReady) { isReady = false; return { value: { stream: 'stdout', text: 'ready\n' } } as never }
    return new Promise(done => { end = () => done({ deny: 'closed' } as never) })
  })
  on('process.run', (_, e) => {
    ran.push([...e.argv])
    const stdout = '"claude.exe","1","Console","1","9 K"'
    return { value: { exitCode: 0, stdout, stderr: '' } } as never
  })
  on('fs.exists', (_, e) => ({ value: plain(e.path) === '/home/me/.claude/skills/flow/viewer/dojo.mjs' }))
  return () => helpers
}

test('on Windows the docked dojo is a pane of the terminal, and goes when it is closed', async ($, on) => {
  forget()
  const ran: string[][] = [], kept: Record<string, unknown> = { 'beside/99': 5, 'beside/1': 3 }
  const helpers = stands(on, ran)
  on('ui.close', () => ({ value: undefined }) as never)
  const env = { OS: 'Windows_NT', USERPROFILE: '/home/me' }
  const { ui, opened } = await entered($, on, () => ({}), env, 'dock', kept)
  const argv = ran.find(command => command[0] === 'wt.exe') ?? []
  expect(argv.slice(0, 5)).toEqual(['wt.exe', '-w', '0', 'split-pane', '--vertical'])
  expect(argv.slice(-6)).toEqual(['--beside', '1', String(NOON), ';', 'move-focus', 'left'])
  expect(opened).toEqual([]) // nothing is docked in here
  expect(kept['beside/1']).toBe(NOON)
  expect(kept['beside/99']).toBe(undefined) // nothing is left of one that has ended
  const dojo = (args: string) => $.command.run({
    command: 'dojo', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 },
  } as never)
  await dojo('close')
  expect(kept['beside/1']).toBe(undefined)
  await dojo('dock')
  expect(ran.filter(command => command[0] === 'wt.exe').length).toBe(2)
  expect(kept['beside/1']).toBe(NOON)
  expect(helpers()).toBe(0)
  await ui.unmount()
  forget()
})

test('on Windows `claude --dojo` with a prompt opens the pane, and leaves no helper behind', async ($, on) => {
  forget()
  const ran: string[][] = [], helpers = stands(on, ran)
  on('ui.close', () => ({ value: undefined }) as never)
  on('env.set', () => ({ value: undefined }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  const env = { OS: 'Windows_NT', USERPROFILE: '/home/me', FLOW_DOJO: '1' }
  const { ui } = await entered($, on, () => ({}), env, 'close', {})
  expect(ran.some(command => command[0] === 'wt.exe')).toBe(false)
  await $.prompt.submit({ text: 'Fix it', origin: { kind: 'composer' }, wait: false } as never)
  expect(ran.filter(command => command[0] === 'wt.exe').length).toBe(1)
  expect(helpers()).toBe(0) // it was only asked about the terminal
  await ui.unmount()
  forget()
})

test('on Windows a helper that is still starting goes too when nobody looks any more', async ($, on) => {
  forget()
  let helpers = 0, end: (() => void) | undefined
  on('process.open', () => { helpers += 1; return { value: { token: 'easel' } } as never })
  on('process.send', () => ({ value: undefined }) as never)
  on('process.close', () => { helpers -= 1; end?.(); return { value: undefined } as never })
  // it is long in coming, and never says that it is ready
  on('process.read', () => new Promise(done => { end = () => done({ deny: 'closed' } as never) }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '"claude.exe","1","Console","1","9 K"', stderr: '' } }) as never)
  on('ui.close', () => ({ value: undefined }) as never)
  const { ui, pass } = await entered($, on, () => ({}), { OS: 'Windows_NT', USERPROFILE: '/home/me' }, 'hall', {})
  await pass(4)
  expect(helpers).toBe(1)
  await $.command.run({ command: 'dojo', args: 'close', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
  await pass(8 * 31)
  expect(helpers).toBe(0)
  await ui.unmount()
  forget()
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

test('a drawing that ends after the dojo was closed does not wake the hall', async ($, on) => {
  on('ui.close', () => ({ value: undefined }) as never)
  let held: Promise<void> | undefined, letGo = () => {}
  on('state.get', { plugin: 'flow', key: 'room' }, async (_, e, next) => { await held; return next(e) })
  const { ui, pass } = await entered($, on, () => ({}))
  await pass(4)
  expect(await pass(40)).toBeGreaterThan(0)
  held = new Promise(done => { letGo = done })
  const late = ui.redraw({ ...PANE.props, bodyColumns: 91 })
  await $.command.run({ command: 'dojo', args: 'close', origin: { kind: 'composer' } } as never)
  held = undefined
  letGo()
  await late
  await pass(4)
  expect(await pass(40)).toBe(0)
  await ui.unmount()
})

test('docked, the hall stands beside the chat and leaves the keyboard to the prompt box', async ($, on) => {
  const { ui, pass, opened } = await entered($, on, () => ({}))
  await $.command.run({ command: 'dojo', args: 'dock', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 160 } } as never)
  expect(opened).toEqual(['full', undefined])
  await ui.redraw({ ...PANE.props, isFocused: false, placement: 'dock', bodyColumns: 72, scroll: { offset: 0, bodyRows: 30 } })
  await pass(4)
  const tree = JSON.stringify(await ui.drawn())
  expect([tree.includes('"Image"'), tree.includes('./dojo.tsx'), tree.includes('"Input"'), tree.includes('autoFocus')]).toEqual([true, false, false, false])
  expect(await pass(20) > 5).toBe(true)
  await ui.unmount()
})

test('words for another window go to it by its number, and only the person\'s own', async ($, on) => {
  mock.env(on, { HOME: '/home/me' })
  mock.store(on, {})
  const FILES: Record<string, string> = {
    '/home/me/.claude/sessions/1.json': JSON.stringify({ pid: 1, sessionId: 'own', cwd: '/home/me/here', startedAt: 1 }),
    '/home/me/.claude/sessions/2.json': JSON.stringify({ pid: 2, sessionId: 'other', cwd: '/home/me/shop', startedAt: 2 }),
  }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('fs.list', () => ({ value: [{ name: '1.json', kind: 'file' }, { name: '2.json', kind: 'file' }] } as never))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', (_, e) => ({ value: { size: FILES[plain(e.path)]?.length ?? 0, mtimeMs: 0 } }) as never)
  on('fs.read', (_, e) => ({ value: FILES[plain(e.path)] ?? '' }))
  const sent: { to: string; text: string }[] = []
  on('session.send', (_, e) => { sent.push({ to: e.to, text: e.text }); return { isDelivered: true } })
  const tell = async (args: string, kind = 'composer') => (await $.command.run({ command: 'tell', args, origin: { kind }, presentation: { isFullscreen: true, columns: 92 } } as never)).text ?? ''
  expect(await tell('')).toContain('2  shop')
  expect(await tell('2 run the tests')).toContain('Sent to 2 shop: “run the tests”')
  expect(sent.map(m => m.text)).toEqual(['run the tests'])
  expect(sent[0]?.to).toContain('other')
  expect(await tell('1 hello')).toContain('this window')
  expect(await tell('7 hello')).toContain('no window 7')
  expect(await tell('2 /compact')).toContain('only runs in the window')
  expect(await tell('2 hi', 'plugin')).toContain('for you to type')
  expect(sent.length).toBe(1)
})

test('a larger or smaller window shows the same hall, only larger or smaller', () => {
  const windows = [[174, 42, 11, 23], [87, 40, 11, 23], [87, 20, 11, 23], [75, 30, 11, 24], [136, 31, 8, 18], [62, 24, 9, 19], [230, 30, 8, 18]].map(([columns, rows, width, height]) => ({ columns, rows, cell: { width, height } }) as Size)
  const halls = windows.map(size => build(size, 'day', 'snow'))
  const things = ({ plan }: Show) => JSON.stringify([plan.width, plan.things, plan.lamps, plan.stations.map(s => `${s.kind} ${s.x}`)])
  for (const hall of halls) {
    // the same things, each as far from the left as ever; only how deep the floor is goes by the window's shape
    expect(things(hall)).toBe(things(halls[0] as Show))
    const { size: { columns, rows, cell }, region, plan, scale } = hall
    expect(plan.height >= ROOM.height).toBe(true)
    // no empty band above or below, except in a window taller than twice the hall
    expect(region.rows - rows <= 1 || plan.height === ROOM.height * 2).toBe(true)
    // nothing is squeezed: as many of the terminal's pixels to one of the hall's both ways, by half a cell at the most
    expect(Math.abs(scale.y - scale.x) * plan.height <= cell.height / 2 + 1 || region.rows === rows).toBe(true)
    expect(columns <= region.columns && rows <= region.rows).toBe(true)
  }
  // the dock of `claude --dojo`: tall and narrow, filled to the last row
  const dock = halls[3] as Show
  expect(dock.region.rows - dock.size.rows <= 1 && dock.plan.height > 400).toBe(true)
})
