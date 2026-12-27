// The calls a session makes to a person who looks elsewhere, and `/go`.
import { expect, mock, test } from 'claude-code/testing'

import { newly, wording } from '../hooks/alert'
import { calling, closing } from '../hooks/procs'
import { plain } from './paths'

const NOON = Date.UTC(2026, 11, 24, 12)

test('a call says who, what for and where', () => {
  expect(wording('2 api', 'me/api', { needs: 'permission prompt' })).toEqual({ title: '2 api needs you', body: 'Waiting for permission prompt · me/api' })
  expect(wording('2 api', 'me/api', { lasted: 190_000 }).body).toBe('After 3m of work · me/api')
  expect(wording('a', 'b', { lasted: 3_900_000 }).body).toBe('After 1h 5m of work · b')
})

test('its words are handed over as arguments, never as script', () => {
  const argv = calling('-x "$(rm)"', 'a <b> & c', ['sh', '-c', 'true'])
  expect(argv.slice(5)).toEqual(['"-x \\"$(rm)\\""', '"a &lt;b&gt; &amp; c"', 'sh', '-c', 'true'])
  expect(argv[2]).not.toContain('rm')
  expect(closing(7).at(-1)).toBe('7')
})

const FILES: Record<string, object> = {
  '/c/sessions/1.json': { pid: 11, sessionId: 'own', cwd: '/home/me/shop', status: 'waiting', statusUpdatedAt: 5, startedAt: 1, procStart: '9' },
  '/c/sessions/2.json': { pid: 12, sessionId: 'api', cwd: '/home/me/api', status: 'waiting', statusUpdatedAt: 3, startedAt: 2, procStart: '9', waitingFor: 'input needed' },
}

test('it calls only when the person looks elsewhere, takes the call back, and /go goes to who waits', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/c', HOME: '/home/me' })
  let focus = 'focused'
  const ran: string[][] = []
  on('state.get', { plugin: 'engine', key: 'focus' }, () => ({ value: { value: focus, version: 1 } }) as never)
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }) as never)
  on('process.run', (_, e) => { ran.push([...(e.argv as string[])]); return { value: { exitCode: 0, stdout: '77\n', stderr: '' } } as never })
  on('fs.exists', () => ({ value: true }))
  on('fs.list', (_, e) => ({ value: plain(e.path) === '/c/sessions' ? [{ name: '1.json' }, { name: '2.json' }] : [] }) as never)
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? (() => { throw new Error('missing') })() : { value: { size: 999, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: JSON.stringify(FILES[plain(e.path)] ?? {}) }) as never)
  on('store.get', () => ({ value: undefined }) as never)
  on('session.state', (_, e) => ({ status: e.status }))
  const go = (args: string) => $.command.run({ command: 'go', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 92 } } as never)
  const sent = () => ran.filter(argv => argv.includes('sh') && argv[2]?.includes('.Notify '))
  const state = async (status: 'busy' | 'waiting' | 'idle', waitingFor?: 'permission prompt') => {
    await $.session.state({ status, ...(waitingFor ? { waitingFor } : {}) })
    await clock.advance(0)
  }

  await state('busy')
  await state('waiting', 'permission prompt')
  await clock.advance(3000)
  expect(sent()).toHaveLength(0) // they see it
  focus = 'blurred'
  await clock.advance(5000) // they walked off without answering
  expect(sent()).toHaveLength(1)
  expect(sent()[0]?.slice(5, 7)).toEqual(['"1 shop needs you"', '"Waiting for permission prompt · me/shop"'])
  await state('busy')
  expect(ran.some(argv => argv[0] === 'gdbus' && argv.at(-1) === '77')).toBe(true)

  // a short piece of work ends in silence, a long one calls
  await state('idle')
  await state('busy'); await clock.advance(5000); await state('idle')
  expect(sent()).toHaveLength(1)
  await state('busy'); await clock.advance(120_000); await state('idle')
  expect(sent()[1]?.[5]).toBe('"1 shop is done"')

  ran.length = 0
  const answer = await go('')
  expect(answer.text).toBe('Gone to 2 api.')
  expect(ran.at(-1)?.slice(3)).toEqual(['sh', '12'])
  expect((await go('9')).text).toContain('There is no window 9.')
  expect((await go('1')).text).toBe('You are in that window.')
})

test('on Windows the call is a notification of Windows, taken back once it is answered', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/c', USERPROFILE: '/home/me', OS: 'Windows_NT' })
  const ran: { argv: string[]; stdin: unknown }[] = []
  on('state.get', { plugin: 'engine', key: 'focus' }, () => ({ value: { value: 'blurred', version: 1 } }) as never)
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }) as never)
  on('process.run', (_, e) => {
    const argv = [...(e.argv as string[])], stdin = (e as { init?: { stdin?: unknown } }).init?.stdin
    if (argv[0] !== 'tasklist') ran.push({ argv, stdin })
    const stdout = ['11', '12'].map(pid => `"claude.exe","${pid}","Console","1","9 K"`).join('\n')
    return { value: { exitCode: 0, stdout, stderr: '' } } as never
  })
  on('fs.exists', () => ({ value: true }))
  on('fs.list', (_, e) => ({ value: plain(e.path) === '/c/sessions' ? [{ name: '1.json' }, { name: '2.json' }] : [] }) as never)
  on('fs.stat', (_, e) => (FILES[plain(e.path)] === undefined ? (() => { throw new Error('missing') })() : { value: { size: 999, mtimeMs: 1 } }) as never)
  on('fs.read', (_, e) => ({ value: JSON.stringify(FILES[plain(e.path)] ?? {}) }) as never)
  on('store.get', () => ({ value: undefined }) as never)
  on('session.state', (_, e) => ({ status: e.status }))
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.advance(4000)
  expect(ran.map(one => one.argv[0])).toEqual(['powershell.exe'])
  // the words are never part of the command
  expect(ran[0]?.argv.join(' ')).not.toContain('needs you')
  expect(JSON.parse(String(ran[0]?.stdin))).toEqual({
    tag: 'own', title: '1 shop needs you', body: 'Waiting for permission prompt · me/shop',
  })
  await $.session.state({ status: 'busy' })
  await clock.advance(10)
  expect(ran[1]?.argv.at(-1)).toContain('History.Remove')
})

test('the window that is looked at tells once of each wait and of long work that ended', () => {
  const at = (id: string, status: 'busy' | 'waiting' | 'idle', since: number) => ({
    pid: 1, id, cwd: '/w', folder: 'w', title: '', status, since, began: 1, needs: '', isBackground: false, job: '', procStart: '',
  })
  const seen = { busy: new Map<string, number>(), told: new Map<string, number>() }
  const ids = (now: number, ...list: ReturnType<typeof at>[]) => { const { needs, done } = newly(seen, list, now); return [needs.map(s => s.id), done.map(s => s.id)] }
  expect(ids(1000, at('a', 'busy', 500), at('b', 'waiting', 900))).toEqual([[], []]) // b may yet answer itself
  expect(ids(6000, at('a', 'busy', 500), at('b', 'waiting', 900))).toEqual([['b'], []])
  expect(ids(11000, at('a', 'busy', 500), at('b', 'waiting', 900))).toEqual([[], []])
  expect(ids(70000, at('a', 'idle', 69000), at('b', 'waiting', 60000))).toEqual([['b'], ['a']]) // b asks anew
  expect(ids(80000, at('a', 'idle', 69000))).toEqual([[], []])
  expect([seen.busy.size, seen.told.size]).toEqual([0, 0])
})
