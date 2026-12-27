// Whoever waits for the person, answered from another window: that nothing is allowed by accident, that both
// windows may answer, and that nothing is left behind.
import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Ask, Needs } from '../types'
import {
  answerIn, answerTo, askerOf, asksOf, heededAsks, isSame, permission, plain, question,
} from '../hooks/hall/asks'
import { desk, folded, follow, needs, press, step } from '../hooks/dojo/needs'
import type { Desk } from '../hooks/dojo/needs'
import { page } from '../hooks/dojo/page'
import { still } from '../hooks/alert'
import type { Session } from '../hooks/hall/watch'
import { plain as posix } from './paths'

const NOON = Date.UTC(2026, 11, 24, 12)
const ask = (over: Partial<Ask> = {}): Ask => ({
  id: 'b/1', number: 2, name: 'shop', place: '/w/shop', kind: 'permission', tool: 'Bash', helper: '',
  text: '$ npm run deploy', options: [], since: NOON - 60_000, ...over,
})
const all = (...asks: Ask[]): Needs => ({ asks, now: NOON, note: '', isOff: false })
function drawn(list: Needs, on: Desk, size: readonly [number, number] = [115, 30], focus: string | null = null, time = NOON) {
  const sheet = page(...size)
  needs(sheet, { needs: list, desk: on, focus, time }, 2)
  return {
    text: sheet.sheet.map(row => row.map(cell => cell?.ch ?? ' ').join('')).join('\n'),
    spots: sheet.spots, ids: sheet.spots.map(s => s.id),
  }
}

test('a row with no room for its words tells them whole while the pointer is on it', () => {
  const title = 'Move every order of the shop to the new table, then drop the old one'
  const list = all(ask({ kind: 'other', tool: 'Plan', text: `# ${title}\n\n1. Copy` }), ask({ id: 'c/1', name: 'till' }))
  const top = (focus: string | null, of = list) => drawn(of, desk(), [90, 30], focus).text.split('\n')[2] ?? ''
  expect(top(null)).toContain('2 wait for you')
  expect(top('need/b/1')).toContain(`2 shop · ${title}`)
  expect(top('need/c/1')).toContain('2 wait for you') // it is all there to read
  expect(top('need/b/1', { ...list, note: 'Sent.' })).toContain('Sent.')
})

test('an ask is told whole, and nothing can hide in it', () => {
  expect(permission('Bash', { command: 'rm -rf build\nnpm i', description: 'Start anew' }))
    .toEqual({ kind: 'permission', tool: 'Bash', options: [], text: '$ rm -rf build\nnpm i\n\nStart anew' })
  // what is set besides is not left out
  expect(permission('Bash', { command: 'ls', dangerouslyDisableSandbox: true }).text)
    .toContain('dangerouslyDisableSandbox: true')
  expect(permission('Edit', { file_path: '/a', old_string: 'x\ny', new_string: 'z' }).text)
    .toBe('/a\n\n- x\n- y\n+ z')
  expect(permission('Write', { file_path: '/a', content: 'one' }).text).toBe('/a\n\none')
  expect(plain('ls\u202e txt.sr\u200b\u001b[2K\ta\r\nb')).toBe('ls\\u{202e} txt.sr\\u{200b}\\u{1b}[2K  a\nb')
  expect(plain('chào, 道場 👍')).toBe('chào, 道場 👍')
  // what is too long to be shown cannot be allowed from afar, and a plan has more answers than two
  expect(permission('Bash', { command: 'x'.repeat(40_000) }).kind).toBe('other')
  expect(permission('ExitPlanMode', { plan: 'First this' })).toEqual({ kind: 'other', tool: 'Plan', text: 'First this', options: [] })
  const two = [{ label: 'Tea', description: 'hot' }, { label: 'Coffee' }]
  expect(question([{ question: 'Which?', options: two }]).options.map(o => o.label)).toEqual(['Tea', 'Coffee'])
  expect(question([{ question: 'Which?', options: two, multiSelect: true }]).kind).toBe('other')
  expect(question([{ question: 'A?', options: two }, { question: 'B?', options: two }]).kind).toBe('other')
  expect(isSame({ a: 1, b: { c: [1, 2], d: 2 } }, { b: { d: 2, c: [1, 2] }, a: 1 })).toBe(true)
  expect(isSame({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
})

test('a post or an answer of another shape is no ask and no answer', () => {
  expect([asksOf('s'), answerTo('s/1'), askerOf('needs/s'), askerOf('answer/s/1'), askerOf('at-war/s')])
    .toEqual(['needs/s', 'answer/s/1', 's', 's', null])
  expect(heededAsks(null, 's')).toEqual([])
  expect(heededAsks([{ id: 'other/1', text: 'x' }, { id: 's/1' }, 7], 's')).toEqual([])
  const [one] = heededAsks([{ id: 's/1', kind: 'question', text: 'a\u202eb', options: [{ label: 'x' }] }], 's')
  expect([one?.kind, one?.text]).toEqual(['other', 'a\\u{202e}b'])
  const may: Pick<Ask, 'kind' | 'options'> = { kind: 'permission', options: [] }
  expect([answerIn({ say: 'allow' }, may), answerIn({ say: 'yes' }, may), answerIn(true, may)])
    .toEqual([{ say: 'allow' }, null, null])
  const which: typeof may = { kind: 'question', options: [{ label: 'Tea', description: '' }] }
  expect(answerIn({ say: 'choose', label: 'Tea' }, which)).toEqual({ say: 'choose', label: 'Tea' })
  expect(answerIn({ say: 'choose', label: 'Milk' }, which)).toBe(null)
  expect(answerIn({ say: 'allow' }, which)).toBe(null)
})

test('to allow takes another key, the whole text, and the same ask', () => {
  const on = desk(), asks = [ask()]
  follow(on, asks)
  expect(on.ask).toBe('b/1') // the first in line is open at once
  expect(press(on, asks, 'yes', NOON)).toBe(null)
  expect(press(on, asks, 'allow', NOON)).toBe(null) // it was not even drawn yet
  expect(on.armed).toBe(null)
  expect(drawn(all(...asks), on).text).toContain('$ npm run deploy')
  // the same key held down never gets there
  for (let i = 0; i < 50; i++) expect(press(on, asks, 'allow', NOON + i * 33)).toBe(null)
  const sure = drawn(all(...asks), on)
  expect(sure.ids.filter(id => id.startsWith('say/'))).toEqual(['say/no', 'say/yes'])
  expect(press(on, asks, 'no', NOON + 2000)).toBe(null)
  expect(press(on, asks, 'yes', NOON + 2100)).toBe(null)
  press(on, asks, 'allow', NOON)
  expect(press(on, asks, 'yes', NOON + 60_000)).toBe(null) // too long ago
  press(on, asks, 'deny', NOON)
  expect(press(on, asks, 'yes', NOON + 500)).toEqual({ say: 'deny' })
  expect(drawn(all(...asks), on, [115, 30], null, NOON + 1000).text).toContain('Sent.')
  // it was not taken: it can be answered again
  expect(drawn(all(...asks), on, [115, 30], null, NOON + 20_000).ids).toContain('say/allow')
})

test('a question is answered by another key too', () => {
  const options = ['Tea', 'Coffee', 'Water'].map(label => ({ label, description: '' }))
  const on = desk(), asks = [ask({ kind: 'question', tool: 'Question', text: 'Which?', options })]
  follow(on, asks)
  const before = drawn(all(...asks), on)
  // Enter held down stands on the first choice
  for (let i = 0; i < 50; i++) expect(press(on, asks, '0', NOON + i * 33)).toBe(null)
  for (const size of [[115, 30], [30, 14]] as const) {
    const sure = drawn(all(...asks), on, size, null, NOON + 2000)
    expect(sure.text).toContain('Answer “Tea”?')
    expect(sure.ids.filter(id => id.startsWith('say/'))).toEqual(['say/no', 'say/yes'])
    for (const { x, columns } of sure.spots) expect(x + columns <= size[0]).toBe(true)
  }
  // and a second click on a choice hits nothing that would send it
  const yes = drawn(all(...asks), on, [115, 30], null, NOON + 2000).spots.find(s => s.id === 'say/yes')
  expect(before.spots.filter(s => /^say\/\d$/.test(s.id)).some(s => s.y === yes?.y)).toBe(false)
  expect(press(on, asks, 'no', NOON + 2000)).toBe(null)
  expect(press(on, asks, 'yes', NOON + 2100)).toBe(null)
  press(on, asks, '1', NOON)
  expect(press(on, asks, 'yes', NOON + 60_000)).toBe(null) // too long ago
  press(on, asks, '1', NOON)
  expect(press(on, asks, 'yes', NOON + 500)).toEqual({ say: 'choose', label: 'Coffee' })
})

test('a long ask is read to its end before it can be allowed', () => {
  const text = `$ ${Array.from({ length: 60 }, (_, i) => `step ${i}`).join('\n')}; rm -rf ~`
  const on = desk(), asks = [ask({ text })]
  follow(on, asks)
  let seen = drawn(all(...asks), on)
  expect(seen.ids.includes('say/allow') || seen.text.includes('rm -rf ~')).toBe(false)
  expect(seen.text).toContain('read to the end to allow')
  for (let i = 0; i < 9 && !seen.ids.includes('say/allow'); i++) {
    press(on, asks, 'more', NOON)
    seen = drawn(all(...asks), on)
  }
  expect(seen.text).toContain('rm -rf ~')
  expect(seen.ids).toContain('say/allow')
  expect(folded('道場道場', 5)).toEqual(['道場', '道場'])
  expect(folded('abcdef\n\ng', 4)).toEqual(['abcd', 'ef', '', 'g'])
})

test('when an ask is gone no other takes its place, and stray keys answer nobody', () => {
  const on = desk(), first = ask(), second = ask({ id: 'c/1', number: 3, name: 'api' })
  follow(on, [first, second])
  drawn(all(first, second), on)
  press(on, [first, second], 'allow', NOON)
  expect(follow(on, [second])).toBe(true)
  expect([on.ask, on.armed]).toEqual([null, null])
  for (const key of ['yes', 'allow', 'yes', 'deny', 'yes']) expect(press(on, [second], key, NOON + 1000)).toBe(null)
  expect(follow(on, [second])).toBe(false)
  expect(on.ask).toBe(null)
  expect(drawn(all(second), on).text).toContain('None is open')
})

test('the room fits every window, and the arrow keys reach all of it', () => {
  const options = ['Tea', 'Coffee', 'Water'].map(label => ({ label, description: `a cup of ${label}` }))
  const many = [ask(), ask({ id: 'c/1', kind: 'question', tool: 'Question', text: 'Which?', options }),
    ask({ id: 'd/-', kind: 'other', tool: '', text: 'dialog open' }), ...Array.from({ length: 9 }, (_, i) => ask({ id: `e/${i}` }))]
  for (const size of [[230, 55], [134, 33], [115, 30], [88, 23], [60, 16], [44, 12], [30, 8]] as const)
    for (const open of ['b/1', 'c/1', 'd/-', 'e/8']) {
      const on = desk()
      Object.assign(on, { ask: open, hasChosen: true })
      const { text, spots, ids } = drawn(all(...many), on, size)
      const lines = text.split('\n')
      expect(lines.length).toBe(size[1])
      for (const spot of spots) expect(spot.x >= 0 && spot.x + spot.columns <= size[0] && spot.y < size[1] - 1).toBe(true)
      if (size[1] >= 16) expect(ids).toContain('say/go')
      const reached = new Set([`need/${open}`]), todo = [`need/${open}`]
      for (let at = todo.pop(); at !== undefined; at = todo.pop()) for (const way of ['up', 'down', 'left', 'right'] as const) {
        const next = step(spots, at, way, open)
        if (next !== null && !reached.has(next)) { reached.add(next); todo.push(next) }
      }
      for (const id of ids) expect(reached.has(id)).toBe(true)
    }
  expect(drawn(all(), desk()).text).toContain('All quiet')
  expect(drawn({ ...all(), isOff: true }, desk()).text).toContain('switched off')
})

test('who still waits is named again every five minutes', () => {
  const named = new Map<string, number>(), who = [{ id: 'b' }, { id: 'c' }] as Session[]
  expect(still(named, who, NOON)).toEqual([]) // the first word is another's
  expect(still(named, who, NOON + 60_000)).toEqual([])
  expect(still(named, who, NOON + 301_000).map(s => s.id)).toEqual(['b', 'c'])
  expect(still(named, who, NOON + 302_000)).toEqual([])
  expect(still(named, [], NOON + 700_000)).toEqual([])
  expect(named.size).toBe(0)
})

/** A session that may ask, with a store that others write to, and a program that waits until it is closed. */
async function asking($: Parameters<TestBody>[0], on: Parameters<TestBody>[1], isInteractive = true) {
  const clock = mock.clock(on, { now: NOON }), kept: Record<string, unknown> = { 'needs/gone': [], 'answer/gone/1': {} }
  mock.env(on, { HOME: '/home/me' })
  let version = 1
  on('store.get', (_, e) => ({ value: kept[e.key], version }) as never)
  on('store.set', (_, e) => { kept[e.key] = e.value; return { value: { isSet: true, version: (version += 1) } } as never })
  on('store.delete', (_, e) => { delete kept[e.key]; return { value: undefined } as never })
  on('store.keys', () => ({ value: Object.keys(kept) }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'own' }) as never)
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.panes', () => ({ value: [] }))
  on('fs.exists', () => ({ value: false }))
  on('fs.list', (_, e) => ({ value: posix(e.path).endsWith('sessions') ? [{ name: '1.json', kind: 'file' }] : [] }) as never)
  const own = JSON.stringify({ pid: 1, sessionId: 'own', cwd: '/w', status: 'waiting' })
  on('fs.stat', () => ({ value: { size: own.length, mtimeMs: 1 } }) as never)
  on('fs.read', () => ({ value: own }))
  const open = new Map<string, () => void>(), ran: string[][] = [], quits: (() => void)[] = []
  on('process.open', (_, e) => { ran.push([...e.argv]); return { value: { token: `t${ran.length}` } } as never })
  on('process.read', (_, e) => new Promise((done, fail) => {
    quits.push(() => fail(new Error('aborted')))
    open.set(e.token as string, () => done({ value: { exit: 1 } } as never))
  }))
  on('process.close', (_, e) => { open.get(e.token as string)?.(); open.delete(e.token as string); return { value: undefined } as never })
  on('classic.PermissionRequest', () => ({}))
  const calls: ((done: unknown) => void)[] = []
  on('tool.call', () => new Promise(done => { calls.push(done as never) }) as never)
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive })
  const post = () => kept['needs/own'] as { id: string; text: string; kind: string }[] | undefined
  return { clock, kept, open, ran, post, calls, quits }
}
const request = ($: Parameters<TestBody>[0], input: Record<string, unknown>) =>
  $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: input } as never)

test('a permission is posted, and an answer from another window settles it', async ($, on) => {
  const { clock, kept, open, ran, post } = await asking($, on)
  await clock.advance(10)
  expect(Object.keys(kept).filter(k => k.includes('gone'))).toEqual([]) // of a window that was closed
  for (const [say, behavior] of [['allow', 'allow'], ['deny', 'deny']] as const) {
    const asked = request($, { command: 'npm run deploy' })
    await clock.advance(50)
    expect(post()?.map(one => [one.kind, one.text])).toEqual([['permission', '$ npm run deploy']])
    kept[answerTo('own/nobody')] = { say: 'allow' } // meant for another ask
    await clock.advance(1500)
    expect(open.size).toBe(1)
    kept[answerTo(post()?.[0]?.id ?? '')] = { say }
    await clock.advance(1500)
    expect((await asked).decision?.behavior).toBe(behavior)
    expect(post()).toBe(undefined)
    expect(open.size).toBe(0)
    expect(Object.keys(kept).filter(k => k.startsWith('answer/'))).toEqual(['answer/own/nobody'])
  }
  expect(ran).toEqual([['cat'], ['cat']])
})

test('answered at its own window, it is off the list, and nothing goes on waiting', async ($, on) => {
  const { clock, open, post, calls } = await asking($, on)
  const call = $.tool.call({ tool: 'Bash', command: 'npm run deploy' } as never)
  await clock.advance(20)
  const asked = request($, { command: 'npm run deploy' })
  await clock.advance(50)
  expect([post()?.length, open.size]).toEqual([1, 1])
  calls[0]?.({ deny: 'no' }) // the person pressed Esc there
  await call
  await clock.advance(50)
  expect((await asked).decision).toBe(undefined)
  expect([post(), open.size]).toEqual([undefined, 0])
})

test('given up with Esc over there, the program that waited is closed too', async ($, on) => {
  const { clock, open, post, quits } = await asking($, on)
  const asked = request($, { command: 'npm run deploy' })
  await clock.advance(50)
  expect([post()?.length, open.size]).toEqual([1, 1])
  quits[0]?.() // Claude Code lets go of the hook, but not of what it opened
  expect((await asked).decision).toBe(undefined)
  await clock.advance(50)
  expect([post(), open.size]).toEqual([undefined, 0])
})

test('a helper keeps its dialog, and an answer from elsewhere sends it through the checks once more', async ($, on) => {
  const { clock, kept, open, post, calls } = await asking($, on)
  const input = { command: 'npm test' }
  const asked = () => $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: input, agent_id: 'h1' } as never)
  for (const say of ['allow', 'deny'] as const) {
    calls.length = 0
    const call = $.tool.call({ tool: 'Bash', ...input, agentId: 'h1' } as never) as Promise<{ deny?: string; text?: string }>
    await clock.advance(20)
    expect((await asked()).decision).toBe(undefined) // let go at once, or its dialog would never come up
    await clock.advance(50)
    expect([open.size, post()?.map(one => one.text)]).toEqual([0, ['$ npm test']])
    kept[answerTo(post()?.[0]?.id ?? '')] = { say }
    await clock.advance(1500)
    if (say === 'deny') {
      expect((await call).deny).toContain('said no')
      expect(calls.length).toBe(1)
    } else {
      expect(calls.length).toBe(2)
      expect(post()).toEqual([]) // its old dialog still stands there, and needs nobody
      expect((await asked()).decision?.behavior).toBe('allow')
      calls[0]?.({ deny: 'pressed No in the old dialog' })
      await clock.advance(20)
      calls[1]?.({ result: { stdout: 'ok' }, text: 'ok' })
      expect((await call).deny).toBe(undefined)
    }
    await clock.advance(50)
    expect(post()).toBe(undefined)
    expect((await asked()).decision).toBe(undefined) // allowed once is not allowed for good
    await clock.advance(50)
  }
})

test('nobody at the keys, or the part switched off: nothing is held', async ($, on) => {
  const { ran, post } = await asking($, on, false)
  expect((await request($, { command: 'ls' })).decision).toBe(undefined)
  expect([ran, post()]).toEqual([[], undefined])
})
