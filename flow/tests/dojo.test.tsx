import { expect, mock, test } from 'claude-code/testing'

import { split, talk, typed, wrap } from '../hooks/dojo/chat'
import type { Said } from '../hooks/dojo/chat'
import type { Choices, Hall, OutfitName, PetName, Room } from '../types'
import { bonded, grown, heartsOf, MOST_HEARTS } from '../hooks/bond'
import { beyond, page, spotAt } from '../hooks/dojo/page'
import type { Page, Way } from '../hooks/dojo/page'
import { chosen, companions, doors, isWhole, outfits, ROOMS, scrolls, season, settings } from '../hooks/dojo/rooms'
import type { Sight } from '../hooks/dojo/rooms'
import { cards, standing } from '../hooks/dojo/hall'
import { parade } from '../hooks/dojo/parade'
import { ACT_NAMES, choose, lengthOf, picture, START } from '../hooks/mascot/acts'
import { SIZES } from '../hooks/mascot/canvas'
import { born, crowd, drift, looked } from '../hooks/mascot/drift'
import { OUTFIT_NAMES } from '../hooks/mascot/outfits'
import { PET_NAMES } from '../hooks/mascot/pets'
import { SEASON_NAMES } from '../hooks/season'
import { nothing } from '../hooks/tally'
import { changed, FEATURES, FIRST, has, isAllOff, isAllOn, shaped } from '../hooks/taste'

const NOON = Date.UTC(2026, 11, 24, 12)
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const textOf = (node: unknown): string => (typeof node === 'string' ? node : ((node as { children?: unknown[] }).children ?? []).map(textOf).join(''))

test('the big ninja is whole in every outfit, with every companion, wherever it looks', () => {
  const size = { ...SIZES.small, down: 3 } as const
  for (const outfit of OUTFIT_NAMES) for (const act of ACT_NAMES) {
    const frame = Math.floor(lengthOf(act) / 2)
    const rows = picture({ act, foe: 'oni', frame, friend: 'owl', gaze: 1 }, size, outfit)
    expect(rows.length).toBe(size.rows)
    for (const row of rows) expect(row.reduce((n, run) => n + [...run.text].length, 0)).toBe(size.columns)
  }
  const looks = ([-1, 0, 1] as const).map(gaze => JSON.stringify(picture({ ...START, gaze }, size)))
  expect(new Set(looks).size).toBe(3)
  const friends = new Set(PET_NAMES.map(friend => JSON.stringify(picture({ act: 'friend', foe: 'bug', frame: 45, friend }, size))))
  expect(friends.size).toBe(PET_NAMES.length)
  // only who walks along is called
  for (let i = 0; i < 50; i++) { const { act, friend } = choose('rest', dice(i * 7919), ['cat']); if (act === 'friend') expect(friend).toBe('cat') }
})

const sight = (over: Partial<Sight> = {}): Sight => ({ tick: 3, down: 3, focus: null, choices: FIRST, now: 'snow', tally: nothing(), hearts: heartsOf(bonded(null)), motes: [], moment: START, ...over })
const HALL: Hall = {
  labels: [], pointed: null, board: null, lines: [{ text: '✓ Read main.ts', tone: 'faint' }], claude: 'working', needs: null, used: 3, startedAt: 0, endedAt: 0, helpers: 1, guests: 0,
  crew: [{ id: 'master', act: 'cut', text: 'Edit main.ts', tone: 'gold' }, { id: 'a', act: 'ponder', text: 'look around', tone: 'violet' }],
}
const PAGES = [[134, 33], [88, 23], [76, 21], [60, 16], [44, 12], [30, 8]] as const
/** A room as the dojo draws it. */
function shown(room: Room, columns: number, rows: number, over: Partial<Sight> = {}): Page {
  const on = page(columns, rows), all = sight(over)
  if (room === 'companions') companions(on, all, 3)
  else if (room === 'outfit') outfits(on, all, 2)
  else if (room === 'season') season(on, all, 2)
  else if (room === 'scrolls') scrolls(on, all, 3)
  else if (room === 'settings') settings(on, all, 3)
  else cards(on, HALL, 3, 3, 'gold', 2)
  doors(on, room, all.focus)
  return on
}

test('every room fits every window, and what can be chosen can be reached by arrow keys', () => {
  for (const [columns, rows] of PAGES) for (const { room } of ROOMS) {
    const { spots } = shown(room, columns, rows)
    for (const { id } of spots) {
      const { sheet } = shown(room, columns, rows, { focus: id })
      expect(sheet.length).toBe(rows)
      for (const row of sheet) expect(row.length).toBe(columns)
    }
    // breadth first from the open door
    const reached = new Set([`room/${room}`])
    for (const id of reached) for (const way of ['up', 'down', 'left', 'right'] as Way[]) { const next = beyond(spots, id, way); if (next !== null) reached.add(next) }
    const inside = spots.filter(s => s.y + s.rows <= rows)
    for (const { id } of inside) expect(reached.has(id)).toBe(true)
    if (columns >= 76) for (const spot of spots) expect(spotAt(spots, spot.x + 1, spot.y)).toBe(spot.id)
  }
  const wide = shown('companions', 134, 33)
  parade(wide, { tick: 9, down: 3, outfit: 'gold', pets: PET_NAMES.slice(0, 3) })
  expect(wide.sheet.at(-5)?.every(cell => cell !== null)).toBe(true)
})

test('a pick changes one thing, and up to three walk along', () => {
  const four = (['owl', 'cat', 'toad'] as PetName[]).reduce((now, pet) => changed(now, { pet }), { ...FIRST, pets: ['fox'] } as Choices)
  expect(four.pets).toEqual(['owl', 'cat', 'toad'])
  expect(changed(FIRST, { outfit: 'gold' })).toEqual({ ...FIRST, outfit: 'gold' })
  expect(changed(FIRST, { outfit: 'nothing' as OutfitName })).toEqual(FIRST)
  expect(changed(changed(FIRST, { speech: true }), { speech: true })).toEqual(FIRST)
  expect(changed(FIRST, { panel: true }).isLively).toBe(false)
})

test('every part can be switched off on its own, and all of them at once', () => {
  for (const feature of FEATURES) {
    const without = changed(FIRST, { flip: feature })
    expect([has(without, feature), without.off]).toEqual([false, [feature]])
    expect(changed(without, { flip: feature })).toEqual(FIRST)
    expect(chosen(`set/${feature}`)).toEqual({ flip: feature })
  }
  const plain = changed(FIRST, { everything: false })
  expect([isAllOff(plain), isAllOn(plain)]).toEqual([true, false])
  expect(changed(plain, { everything: true })).toEqual(FIRST)
  expect(chosen('set/all', true)).toEqual({ everything: false })
  expect(chosen('set/all', false)).toEqual({ everything: true })
  expect([chosen('set/talk'), chosen('set/motion'), chosen('set/theme'), chosen('set/nothing')]).toEqual([{ speech: true }, { panel: true }, { theme: true }, null])
  expect(isWhole({ choices: FIRST, isThemed: false })).toBe(false)
  // to pick a companion or a sky is to want to see it
  expect(changed(plain, { pet: 'owl' }).off.includes('pets')).toBe(false)
  expect(changed(plain, { season: 'snow' }).off.includes('weather')).toBe(false)
  expect(changed(plain, { season: 'off' }).off.includes('weather')).toBe(true)
  // what another version stored is read with care
  expect(shaped({ off: ['ninja', 'ninja', 'moon', 3] }).off).toEqual(['ninja'])
  expect(shaped({ off: 'all' }).off).toEqual([])
  expect(has(null, 'ninja')).toBe(true)
  expect(has({ pets: [] } as unknown as Choices, 'ninja')).toBe(true) // kept by the version before
})

test('the settings show every switch in every window that has the rows for them', () => {
  for (const [columns, rows] of PAGES) {
    const on = shown('settings', columns, rows)
    const switches = on.spots.filter(s => s.id.startsWith('set/'))
    if (rows >= 21) expect(switches.length).toBe(14) // the one for all and thirteen more
    for (const s of switches) expect(s.x + s.columns <= columns && s.y < rows - 1).toBe(true)
  }
})

test('a few petals drift through the window and stay in it', () => {
  for (const name of SEASON_NAMES) {
    const random = dice(77)
    const motes = Array.from({ length: crowd(92, 17) }, () => born(name, 92, 17, random, true))
    expect(motes.length > 4 && motes.length < 20).toBe(true)
    let shown = 0
    for (let tick = 0; tick < 300; tick++) for (const mote of motes) {
      if (!drift(mote, name, 92, 17, random)) Object.assign(mote, born(name, 92, 17, random, false))
      const spot = looked(mote, name, 1)
      if (spot === null) continue
      shown += 1
      expect(spot.x >= 0 && spot.x < 92 && spot.y >= 0 && spot.y < 17 && [...spot.ch].length === 1).toBe(true)
    }
    expect(shown > 500).toBe(true)
  }
})

test('companions grow closer, a heart at a time', () => {
  expect(bonded({ fox: 7, cat: -2, unicorn: 5, owl: 'x' })).toEqual({ ...bonded(null), fox: 7 })
  const hearts = [0, 5, 40, 150, 500, 1500, 9999].map(n => heartsOf(grown(bonded(null), ['fox'], n)).fox)
  expect(hearts).toEqual([0, 1, 2, 3, 4, 5, MOST_HEARTS])
  expect(grown(bonded({ cat: 1 }), ['fox', 'cat'], 2)).toEqual({ ...bonded(null), fox: 2, cat: 3 })
})

const PANE = {
  plugin: 'flow', surface: 'terminal', component: 'Pane', requestId: 'dojo',
  props: { title: '道場 Dojo', isFocused: true, bodyColumns: 88, placement: 'full', scroll: { offset: 0, bodyRows: 23 }, view: {} },
} as const

test('the dojo opens at a word, hears keys and pointer, and keeps what is picked', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  const stored: Record<string, unknown> = { tally: { edits: 99 } }
  let version = 0
  on('store.get', (_, e) => ({ value: stored[e.key], version }))
  on('store.set', (_, e) => { stored[e.key] = e.value; version += 1; return { value: { isSet: true, version } } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  const opened: unknown[] = []
  on('ui.open', (_, e) => { opened.push(e); return { value: { isPlaced: true } } })
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(JSON.stringify(e)); return { value: undefined } as never })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const answer = await $.command.run({ command: 'dojo', args: 'outfit', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
  expect(answer.text).toBeUndefined() // nothing stays in the chat
  expect(opened.length).toBe(1)
  const ui = await $.ui.mount(PANE)
  const seen = async () => textOf(await ui.drawn({ in: 'dojo' }))
  expect(await seen()).toContain('Arrows try it on')
  const kept = () => stored.choices as Choices
  await ui.key({ key: 'down', in: 'dojo' })
  await ui.key({ key: 'down', in: 'dojo' })
  await ui.key({ key: 'return', in: 'dojo' })
  expect(kept().outfit).not.toBe(FIRST.outfit)
  await ui.key({ key: '1', in: 'dojo' })
  expect(await seen()).toContain('Up to three walk along')
  await ui.pointer({ type: 'move', x: 5, y: 5 })
  await ui.pointer({ type: 'down', x: 5, y: 5, button: 'left' })
  expect(kept().pets).toEqual([...FIRST.pets, 'deshi'])
  await ui.key({ key: '3', in: 'dojo' })
  await ui.key({ key: 'down', in: 'dojo' })
  await ui.key({ key: ' ', in: 'dojo' })
  expect(kept().season).toBe('sakura')
  await ui.key({ key: '4', in: 'dojo' })
  expect(await seen()).toContain('99/100')
  // no pictures here: everybody in the hall is on a card, and the line below says how it goes
  await ui.key({ key: '5', in: 'dojo' })
  expect(await seen()).toContain('Claude rests')
  await ui.key({ key: 'right', in: 'dojo' })
  expect(await seen()).toContain('6 Prompt')
  await ui.key({ key: 'right', in: 'dojo' })
  expect(await seen()).toContain('kept for every session')
  expect((stored.tally as { edits?: number }).edits).toBe(99)
  await ui.unmount()
})

test('the line under the hall says how it goes', () => {
  const said = (over: Partial<Hall>, now = 65_000) => standing({ ...HALL, ...over }, now, true).text
  expect(said({})).toBe('✶ Claude is working · 1m 05s · 3 tools · 1 clone')
  expect(said({ needs: 'permission prompt' })).toContain('Claude needs you')
  expect(said({ claude: 'done', startedAt: 1000, endedAt: 13_000, used: 1, helpers: 0, guests: 2 })).toBe('✓ Claude is done · 12s · 1 tool · 2 guests')
  expect(said({ claude: 'idle', helpers: 0 })).toContain('Claude rests')
  expect(said({ claude: 'done', helpers: 2, guests: 1 })).toBe('✶ 2 clones still at work · 1 guest')
})

test('the prompt tab keeps the hall beside the window in a wide pane, over it in a narrow one', () => {
  const wide = split(156, 35, 2, true)
  expect(wide.hall).toEqual({ x: 0, y: 2, columns: 87, rows: 32 })
  expect(wide.chat).toEqual({ x: 89, y: 2, columns: 67, rows: 33 })
  const narrow = split(92, 25, 2, true)
  expect(narrow.hall?.rows).toBe(11)
  expect(narrow.chat.y + narrow.chat.rows).toBe(25)
  // too low for a hall, or a terminal without pictures: the window has it all
  expect(split(92, 16, 2, true).hall).toBe(null)
  expect(split(156, 35, 2, false)).toEqual({ hall: null, foot: null, chat: { x: 0, y: 2, columns: 156, rows: 33 } })
})

test('the window reads the talk as plain lines, the newest at the bottom', () => {
  const messages: Said[] = [
    { role: 'user', text: '<command-name>/dojo</command-name>', toolUses: [] },
    { role: 'user', text: 'fix the **till** please <system-reminder>secret</system-reminder>', toolUses: [] },
    { role: 'assistant', text: '## Done\n\nThe `till` adds up.', toolUses: [{ tool: 'Bash', input: { command: 'npm test' }, text: 'ok' }, { tool: 'Read', input: { file_path: '/a/till.ts' } }] },
    { role: 'user', text: '', toolUses: [] },
  ]
  expect(talk(messages, '', ['and the tests'], 40, 20).map(line => line.text)).toEqual(['❯ fix the **till** please', '', '● Done', '  ', '  The till adds up.', '  ✓ Bash npm test', '  ▸ Read till.ts', '', '❯ and the tests  (queued)'])
  // only the last rows that fit, and words as they stream in
  expect(talk(messages, 'Looking', [], 40, 2).map(line => line.text)).toEqual(['', '● Looking▌'])
  expect(wrap('một hai ba bốn năm sáu bảy tám chín mười', 12)).toEqual(['một hai ba', 'bốn năm sáu', 'bảy tám chín', 'mười'])
  expect(typed('<bash-input>ls</bash-input>')).toBe(null)
})
