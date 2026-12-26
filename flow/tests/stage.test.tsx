import { expect, mock, test } from 'claude-code/testing'

import type { PetName } from '../types'
import { shaped, toggled } from '../hooks/taste'
import { bonded, heartsOf } from '../hooks/bond'
import { busyWith, isTest } from '../hooks/doing'
import { FIELD, figure, HOME, isFree, lanes, pictured, put, seats, sheet, taken } from '../hooks/mascot/field'
import type { Mood, Shape } from '../hooks/mascot/field'
import * as ninjas from '../hooks/mascot/life'
import * as parties from '../hooks/mascot/party'
import type { Guests } from '../hooks/mascot/party'
import { PET, PET_NAMES, PETS } from '../hooks/mascot/pets'
import { HUSH, LEAVE, look, veil, watch } from '../hooks/mascot/veil'
import { scribe, SCRIBE } from '../hooks/mascot/scribe'
import { seasonOf } from '../hooks/season'
import { counted, freshly, joined, nothing, SCROLLS } from '../hooks/tally'
import { lengthOf, WORK_NAMES } from '../hooks/mascot/work'
import { cells } from '../hooks/dashboard'
import { BUBBLE, fullScroll, greeting, SAYINGS } from '../hooks/words'

const NOON = Date.UTC(2026, 11, 24, 12)
const WIDE = {
  plugin: 'flow', surface: 'terminal', component: 'BesidePrompt', requestId: 'site:beside', viewport: { columns: 92, rows: 26, isFullscreen: true },
  props: { maxColumns: 30, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const
const textOf = (node: unknown): string => (typeof node === 'string' ? node : ((node as { children?: unknown[] }).children ?? []).map(textOf).join(''))
const linesOf = (drawn: unknown) => ((drawn as { children?: unknown[] }).children ?? []).map(textOf)
/** Whatever shows left of the ninja. */
const home = (drawn: unknown) => linesOf(drawn).map(line => [...line].slice(0, HOME).join('')).join('\n').trim()

// numbers that look random and are the same in every run
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }

test('every scene shows somebody at both heights, and is a whole number of waves long', () => {
  for (const name of WORK_NAMES) {
    expect(lengthOf(name) % 9).toBe(0)
    for (const down of [2, 3] as const) for (const rows of [2, SCRIBE.rows]) for (let frame = 0; frame < lengthOf(name); frame++) {
      const lines = scribe({ kind: 'work', name, frame }, down, rows)
      expect(lines.length).toBe(rows)
      for (const line of lines) expect(line.reduce((n, run) => n + [...run.text].length, 0)).toBe(SCRIBE.columns)
      expect(lines.some(line => line.some(run => run.text.trim() !== ''))).toBe(true)
    }
  }
})

test('every companion is whole in every mood, and all its letters have a color', () => {
  const moods: Mood[] = ['sit', 'stand', 'walk', 'sleep', 'trick', 'joy', 'held', 'fall']
  for (const name of PET_NAMES) {
    const { legend, body, legs, steps, tails, sit, sleep, trick } = PETS[name]
    for (const art of [body, legs, ...steps, ...tails, ...sit, sleep, ...trick]) for (const row of art) for (const letter of row) {
      expect('._Ee~'.includes(letter) || letter in legend).toBe(true)
    }
    for (const mood of moods) for (let tick = 0; tick < 100; tick += 3) for (const isLeft of [true, false]) {
      const shape = figure({ ...walker(name), mood, isLeft }, tick)
      const picture = pictured(name, shape, 3)
      expect(picture.length).toBe(PET.rows)
      expect(picture.every(row => row.length >= PET.columns && row.length === picture[0]?.length)).toBe(true)
      expect(picture.some(row => row.some(cell => cell.ch !== ' '))).toBe(true)
    }
  }
})
const walker = (name: PetName) => ({ name, x: 0, goal: 0, up: 0, perchedAt: null, isLeft: false, mood: 'sit' as Mood, since: 0, until: 0, isHidden: false, hiddenAt: -99, cameAt: -99, lovedAt: -999, loves: 0 })

test('companions find seats next to the ninja, with every face free', () => {
  const free = lanes(taken([], FIELD.columns), 0, HOME)
  expect(free).toEqual([{ from: 0, to: HOME - PET.columns }])
  for (const count of [1, 2, 3]) {
    const places = seats(free, count)
    expect(places.length).toBe(count)
    expect(places[0]).toBe(HOME - PET.columns) // the first is nearest
    for (let i = 1; i < count; i++) expect((places[i - 1] ?? 0) - (places[i] ?? 0) >= 4).toBe(true)
  }
  // words in their rows take the place away; words above, and the border itself, do not
  expect(lanes(taken([{ x: 3, y: 6, columns: 8, rows: 1 }], FIELD.columns), 0, HOME)).toEqual([])
  expect(lanes(taken([{ x: 0, y: 0, columns: 38, rows: 5 }, { x: 0, y: 7, columns: 38, rows: 1 }], FIELD.columns), 0, HOME)).toEqual(free)
})

const GUESTS: Guests = { pets: ['fox', 'shiba', 'cat'], hearts: heartsOf(bonded(null)), clones: [], cheers: 0, scares: 0, say: null }
test('whatever happens, nobody stands in front of words', { timeoutMs: 20_000 }, () => {
  const random = dice(7)
  const party = parties.gathered(GUESTS, false, 3)
  let guests = GUESTS, isWorking = false
  let beneath: Shape[] = []
  let seen = 0
  for (let tick = 0; tick < 2500; tick++) {
    if (tick % 40 === 0) {
      beneath = Array.from({ length: Math.floor(random() * 4) }, () => ({ x: Math.floor(random() * 38), y: Math.floor(random() * 7), columns: 1 + Math.floor(random() * 30), rows: 1 }))
      isWorking = random() < 0.6
      guests = {
        ...guests, cheers: guests.cheers + (random() < 0.2 ? 1 : 0), scares: guests.scares + (random() < 0.2 ? 1 : 0),
        clones: Array.from({ length: Math.floor(random() * 5) }, (_, i) => ({ id: `c${i}`, busy: 'read' as const, name: 'Look around' })),
        say: { id: tick, text: '的中 · All green.' },
      }
      parties.hear(party, guests, isWorking, 3)
    }
    if (tick % 97 === 0 && parties.grab(party, 'fox', 8, 5)) parties.carry(party, Math.floor(random() * 38), Math.floor(random() * 8))
    if (tick % 97 === 11) parties.release(party)
    const host = { top: 4, isStill: !isWorking }
    parties.pass(party, host, beneath, random)
    const page = sheet(FIELD.columns, FIELD.rows)
    const { back, front } = parties.items(party, host, beneath)
    for (const { picture, x, y } of [...back, ...front]) put(page, picture, x, y, beneath)
    page.forEach((row, y) => row.forEach((cell, x) => {
      if (cell === null) return
      seen += 1
      if (y < FIELD.rows - 1) expect(isFree(beneath, x, y, 1)).toBe(true)
    }))
  }
  expect(seen > 10000).toBe(true)
})

test('a companion is petted at a click, lifted by a pull, and finds its way home', () => {
  const party = parties.gathered(GUESTS, false, 3)
  parties.hear(party, GUESTS, false, 3)
  const host = { top: 4, isStill: false }
  const pass = (ticks: number, on = host) => { for (let i = 0; i < ticks; i++) parties.pass(party, on, [], dice(i)) }
  pass(40)
  const fox = party.pets[0]!
  const seat = fox.x
  expect([fox.isHidden, fox.mood]).toEqual([false, 'sit'])
  parties.grab(party, 'fox', 10, 5)
  expect(parties.carry(party, 11, 5)).toBe(false) // a hand that shakes is no pull
  expect(parties.release(party)).toBe('fox')
  expect(fox.mood).toBe('joy')
  parties.grab(party, 'fox', 10, 5)
  expect(parties.carry(party, 30, 1)).toBe(true)
  expect([fox.mood, fox.x, fox.up]).toEqual(['held', 26, 4])
  expect(parties.release(party)).toBe(null) // lifted, not petted
  pass(120)
  expect([fox.up, fox.x, fox.mood]).toEqual([0, seat, 'sit'])
  // set down on the ninja's head it stays a while, and leaves when there is work
  parties.grab(party, 'fox', 10, 5)
  parties.carry(party, 24, 0)
  parties.release(party)
  pass(30, { top: 4, isStill: true })
  expect([fox.perchedAt !== null, fox.up]).toEqual([true, 4])
  pass(120, host)
  expect([fox.perchedAt, fox.up, fox.x]).toEqual([null, 0, seat])
})

test('the ninja takes up the scene of a tool, and keeps it for a moment', () => {
  const told: ninjas.Told = { keys: 0, sent: 0, isWorking: true, isSeated: true, down: 3, doing: { id: 1, busy: 'think' }, beat: null, outfit: 'shadow' }
  const ninja = ninjas.born({ ...told, isWorking: false })
  const kind = () => { const scene = ninjas.sceneOf(ninja); return scene.kind === 'work' ? scene.name : scene.kind }
  ninjas.hear(ninja, told)
  expect(kind()).toBe('forge')
  ninjas.hear(ninja, { ...told, doing: { id: 2, busy: 'read' } })
  expect(kind()).toBe('read')
  ninjas.hear(ninja, { ...told, doing: { id: 3, busy: 'think' } })
  expect(kind()).toBe('read') // the tool was too quick to be seen
  for (let i = 0; i < 9; i++) ninjas.live(ninja, [])
  expect(kind()).toBe('forge')
  ninjas.hear(ninja, { ...told, doing: { id: 3, busy: 'think' }, beat: { id: 1, name: 'tumble' } })
  expect(kind()).toBe('tumble')
  for (let i = 0; i < 27; i++) ninjas.live(ninja, [])
  expect(kind()).toBe('forge')
})

test('companions come when a session starts, answer the pointer, and count what they are given', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  const stored: Record<string, unknown> = {}
  let version = 0
  on('store.get', (_, e) => ({ value: stored[e.key], version }))
  on('store.set', (_, e) => { stored[e.key] = e.value; version += 1; return { value: { isSet: true, version } } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  await ui.resize(FIELD)
  await ui.advance(110 * 40)
  const calm = home(await ui.drawn({ in: 'stage' }))
  expect(calm).not.toBe('')
  // the greeting
  await clock.advance(1500)
  await ui.advance(110 * 3)
  expect(textOf(await ui.drawn({ in: 'stage' }))).toContain(' · ')
  await ui.advance(110 * 90)
  expect(textOf(await ui.drawn({ in: 'stage' }))).not.toContain(' · ')
  // a hand on the first companion's head: a heart
  await ui.pointer({ type: 'move', x: 13, y: 5 })
  expect(textOf(await ui.drawn({ in: 'stage' }))).toContain(PETS.fox.name)
  await ui.pointer({ type: 'down', x: 13, y: 5, button: 'left' })
  await ui.pointer({ type: 'up', x: 13, y: 5, button: 'left' })
  await ui.advance(110)
  expect(textOf(await ui.drawn({ in: 'stage' }))).toContain('\uf004')
  expect((stored.tally as { pets?: number } | undefined)?.pets).toBe(1)
  // words come where they sit: they are gone, and come back when it is free again
  await ui.setBeneath([{ x: 0, y: 5, columns: 15, rows: 1, kind: 'conversation' }])
  await ui.advance(110 * 2)
  expect(home(await ui.drawn({ in: 'stage' }))).toBe('')
  await ui.setBeneath([])
  await ui.advance(110 * 20)
  expect(home(await ui.drawn({ in: 'stage' }))).not.toBe('')
})

test('tools, failures and helpers show on the stage', async ($, on) => {
  let isFailing = false
  let during: string | undefined
  let look = async () => {}
  on('tool.call', async () => { await look(); return isFailing ? { isError: true, result: 'no' } as never : { result: {} } as never })
  mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...WIDE, props: { ...WIDE.props, isWorking: true } })
  await ui.resize(FIELD)
  const drawn = async () => textOf(await ui.drawn({ in: 'stage' }))
  look = async () => { await ui.advance(110 * 10); during = await drawn() }
  const thinking = await drawn()
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(during).not.toBe(thinking)
  isFailing = true
  await $.tool.call({ tool: 'Bash', command: 'false' } as never)
  await ui.advance(110 * 4)
  expect(home(await ui.drawn({ in: 'stage' }))).toContain('!')
})

test('each tool has its scene, and a command is known by its first words', () => {
  const scene = (command: string) => busyWith('Bash', command)
  expect([busyWith('Read'), busyWith('Edit'), busyWith('Grep'), busyWith('WebSearch'), busyWith('Agent'), busyWith('mcp__any__thing'), busyWith('Unheard')]).toEqual(['read', 'cut', 'search', 'crane', 'fan', 'crane', 'seal'])
  expect([scene('git commit -m "x"'), scene('cd /tmp && git push'), scene('git -C app -c user.name=me commit'), scene('FOO="a b" git status'), scene('sudo cat /etc/hosts'), scene('npm run build'), scene('')]).toEqual(['stamp', 'stamp', 'stamp', 'search', 'read', 'seal', 'seal'])
  expect([isTest('npm test'), isTest('cd app && pnpm run test'), isTest('go test ./...'), isTest('npm run build'), isTest(undefined)]).toEqual([true, true, true, false, false])
})

test('stored choices are made whole, whatever another version wrote', () => {
  expect(shaped(undefined).pets.length > 0).toBe(true)
  expect(shaped({ pets: ['fox', 'unicorn', 'fox', 'cat'], outfit: 'armor', season: 'off', isChatty: 'yes' })).toEqual({ pets: ['fox', 'cat'], outfit: 'shadow', season: 'off', isChatty: true, isLively: true, off: [] })
  expect(shaped({ pets: [] }).pets).toEqual([]) // nobody is a choice too
  expect(toggled(['fox', 'cat', 'owl'], 'toad')).toEqual(['cat', 'owl', 'toad'])
  expect(toggled(['fox', 'cat'], 'fox')).toEqual(['cat'])
})

test('counts add up, records stand, and a scroll is handed over once', () => {
  const before = counted({ edits: 99, streak: 3, junk: 5, reads: 'many', commands: -4 })
  expect([before.edits, before.streak, before.reads, before.commands]).toEqual([99, 3, 0, 0])
  const after = joined(before, { ...nothing(), edits: 2, streak: 2 })
  expect([after.edits, after.streak]).toEqual([101, 3])
  expect(freshly(before, after).map(s => s.id)).toEqual(['bamboo'])
  expect(freshly(after, joined(after, { ...nothing(), edits: 1 }))).toEqual([])
  expect(new Set(SCROLLS.map(s => s.id)).size).toBe(SCROLLS.length)
})

test('all the ninja says fits its bubble', () => {
  const all = [...Array.from({ length: 24 }, (_, hour) => greeting(hour)), ...Object.values(SAYINGS).flat(), fullScroll(100)]
  for (const text of all) expect(cells(text).length <= BUBBLE).toBe(true)
  expect(BUBBLE + 2).toBe(FIELD.columns)
})

test('every month has its season', () => {
  expect([0, 2, 5, 8, 11].map(seasonOf)).toEqual(['snow', 'sakura', 'fireflies', 'maple', 'snow'])
})

test('a limit that comes near is told once, and the dashboard moves only while there is work', async ($, on) => {
  let used = 50
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('session.usage', () => ({ value: { startedAt: NOON, context: { window: 200000, percent: 10 }, rateLimits: [{ kind: 'five_hour', percentUsed: used, resetsAt: new Date(NOON + 2 * 3600000).toISOString() }] } }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: 'done' }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  await ui.resize(FIELD)
  await clock.advance(9000)
  await ui.advance(110 * 120)
  const said = async () => { await clock.advance(200); await ui.advance(110 * 3); const text = textOf(await ui.drawn({ in: 'stage' })); await clock.advance(9000); await ui.advance(110 * 120); return text }
  const turn = async (percent: number) => { used = percent; await $.turn.complete({ turnId: 't', reason: 'answer', answer: 'done', durationMs: 1000 } as never) }
  await turn(50)
  expect(await said()).not.toContain('5h limit')
  await turn(84)
  expect(await said()).toContain('5h limit 84%')
  await turn(86)
  expect(await said()).not.toContain('5h limit')
  await turn(96)
  expect(await said()).toContain('5h limit 96%')

  // the panel: still at rest, moving at work, still again a little after it
  const frames = async () => {
    const seen = new Set<string>()
    for (let i = 0; i < 6; i++) { await clock.advance(250); seen.add(JSON.stringify(await panel.drawn())) }
    return seen.size
  }
  const paint = (text: string) => `\x1b[38;2;105;110;150m${text}\x1b[0m`
  const line = (l: string, j: string, r: string) => paint(l + Array(3).fill('─'.repeat(16)).join(j) + r)
  const row = paint('│') + ' '.repeat(50) + paint('│')
  const text = `${[line('╭', '┬', '╮'), row, line('├', '┴', '┤'), row, line('╰', '─', '╯')].join('\n')}\x1b[38;2;0;0;60m\x1b[0m`
  const panel = await $.ui.mount({ plugin: 'flow', surface: 'terminal', component: 'StatusLine', requestId: 'site:status', viewport: { columns: 60, rows: 40, isFullscreen: true }, props: { text, isManaged: false, isWorking: true, maxRows: 5, columns: 56 } })
  expect(await frames()).toBe(1)
  await $.turn.start({ turnId: 'u', text: 'go' } as never)
  expect(await frames()).toBeGreaterThan(3)
  await turn(96)
  await clock.advance(8000)
  expect(await frames()).toBe(1)
})

test('where a session has its name on the border, everybody stands on the name and nobody behind it', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  await ui.resize(FIELD)
  await clock.advance(1500)
  await ui.advance(110 * 100) // past the greeting, everybody at rest
  const stage = async () => linesOf(await ui.drawn({ in: 'stage' }))
  const inked = (lines: string[]) => lines.filter(line => line.trim() !== '').length
  const bare = await stage()
  expect((bare[FIELD.rows - 1] ?? '').trim()).not.toBe('')
  // as a named session reports its border: the name to the right, the rest of the line beside it
  await ui.setBeneath([{ x: 2, y: 7, columns: 36, rows: 1, kind: 'interface' }, { x: 0, y: 7, columns: 2, rows: 1, kind: 'conversation' }])
  await ui.advance(110 * 4)
  const named = await stage()
  expect((named[FIELD.rows - 1] ?? '').trim()).toBe('')
  // nothing of anybody is lost: they are all one row higher, the ninja on the right as well
  const ninja = (lines: string[]) => lines.filter(line => [...line].slice(20).join('').trim() !== '').length
  expect(inked(named)).toBe(inked(bare))
  expect(ninja(bare)).toBeGreaterThan(1)
  expect(ninja(named)).toBe(ninja(bare))
  // their heads are where they were, a row up (tails may be in another frame of their wag)
  const heads = (lines: string[]) => lines.map(line => [...line].slice(0, HOME).join('')).join('\n').trim().split('\n')[0]
  expect(heads(named)).toBe(heads(bare))
  // the pointer still finds a companion where it is seen now
  await ui.pointer({ type: 'move', x: 13, y: 4 })
  expect(textOf(await ui.drawn({ in: 'stage' }))).toContain(PETS.fox.name)
  await ui.pointer({ type: 'leave', x: 13, y: 4 })
  // a notice on top of the name is stood upon in turn, and the name gone, down they come again
  await ui.setBeneath([{ x: 20, y: 6, columns: 18, rows: 1, kind: 'interface' }, { x: 2, y: 7, columns: 36, rows: 1, kind: 'interface' }])
  await ui.advance(110 * 40)
  const both = await stage()
  expect((both[FIELD.rows - 1] ?? '').trim()).toBe('')
  expect([...(both[FIELD.rows - 2] ?? '')].slice(20).join('').trim()).toBe('')
  expect(ninja(both)).toBeGreaterThan(1)
  // and so it is with the lines of the chat above, as after an answer
  await ui.setBeneath([{ x: 0, y: 3, columns: 38, rows: 1, kind: 'conversation' }, { x: 20, y: 6, columns: 18, rows: 1, kind: 'interface' }, { x: 2, y: 7, columns: 36, rows: 1, kind: 'interface' }])
  await ui.advance(110 * 40)
  expect(ninja(await stage())).toBeGreaterThan(1)
  // words on the row over the name, where the companions were: they move away, and nobody loses their feet
  await ui.setBeneath([{ x: 0, y: 6, columns: 15, rows: 1, kind: 'conversation' }, { x: 2, y: 7, columns: 36, rows: 1, kind: 'interface' }])
  await ui.advance(110 * 40)
  expect(home(await ui.drawn({ in: 'stage' }))).toBe('')
  await ui.setBeneath([])
  await ui.advance(110 * 40)
  expect(((await stage())[FIELD.rows - 1] ?? '').trim()).not.toBe('')
})

test('the jutsu: a seal, smoke, nothing; back only after a moment at the foot, or at once at a key', () => {
  const it = veil(false)
  expect(watch(it, 100, false, -99, false)).toBe(false)
  expect(watch(it, 101, true, -99, false)).toBe(true)
  expect(look(it, 101)).toEqual({ isThere: true, isSealing: true, cloud: null })
  expect(look(it, 104)).toEqual({ isThere: false, isSealing: false, cloud: 0 })
  expect(look(it, 101 + LEAVE)).toEqual({ isThere: false, isSealing: false, cloud: null })
  // at the foot: not at once, and not at all if the chat is scrolled up again first
  expect(watch(it, 200, false, -99, false)).toBe(false)
  expect(watch(it, 203, true, -99, false)).toBe(false)
  expect(watch(it, 210, false, -99, false)).toBe(false)
  expect(watch(it, 216, false, -99, false)).toBe(true)
  expect(look(it, 216)).toEqual({ isThere: false, isSealing: false, cloud: 0 })
  expect(look(it, 218).isThere).toBe(true)
  // a key brings them back though the chat is still up, and after a long silence they leave again
  watch(it, 300, true, -99, false)
  expect(watch(it, 320, true, 320, false)).toBe(true)
  expect(watch(it, 320 + HUSH - 1, true, 320, false)).toBe(false)
  expect(watch(it, 320 + HUSH, true, 320, false)).toBe(true)
  // a prompt sent just before the scrolling up does not hold them
  watch(it, 450, false, -99, false)
  watch(it, 456, false, -99, false)
  expect(watch(it, 460, true, 455, false)).toBe(true)
  // where nothing moves there is no smoke
  watch(it, 500, false, -99, true)
  expect(look(it, 500)).toEqual({ isThere: true, isSealing: false, cloud: null })
})

test('while the chat is read they are gone; a key or the foot of the chat brings them back', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { WT_SESSION: '1' })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: e.text.length + e.inputText.length }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  await ui.resize(FIELD)
  await clock.advance(1500)
  await ui.advance(110 * 100)
  const drawn = async () => textOf(await ui.drawn({ in: 'stage' })).trim()
  const read = (isScrolledBack: boolean) => ui.redraw({ ...WIDE.props, view: { isScrolledBack } })
  const there = await drawn()
  expect(there).not.toBe('')
  await read(true)
  await ui.advance(110)
  expect(await drawn()).not.toBe('') // the seal
  await ui.advance(110 * 20)
  expect(await drawn()).toBe('')
  // lines pass under the sheet, and nobody comes out to stand on them
  await ui.setBeneath([{ x: 0, y: 2, columns: 38, rows: 3, kind: 'conversation' }])
  await ui.advance(110 * 20)
  expect(await drawn()).toBe('')
  // a key: they are back, the lines beneath or not
  await ui.setBeneath([{ x: 0, y: 0, columns: 38, rows: 8, kind: 'conversation' }])
  const prompt = $.prompt as unknown as { edit: (e: object) => Promise<unknown> }
  await prompt.edit({ text: '', cursor: 0, start: 0, end: 0, inputText: 'a' })
  await ui.advance(110 * 20)
  expect(await drawn()).not.toBe('')
  await ui.advance(110 * (HUSH + 20))
  expect(await drawn()).toBe('')
  // down at the foot again
  await ui.setBeneath([])
  await read(false)
  await ui.advance(110 * 30)
  expect(await drawn()).not.toBe('')
})
