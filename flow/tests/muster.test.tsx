import { expect, test } from 'claude-code/testing'

import type { WarPart } from '../types'
import { act, lengthOf } from '../hooks/hall/acts'
import type { ActName } from '../hooks/hall/acts'
import { advance, cast, resettle, scene } from '../hooks/hall/cast'
import type { Cast } from '../hooks/hall/cast'
import type { Clan } from '../hooks/hall/clans'
import { began, ended, quiet, turned } from '../hooks/hall/deeds'
import type { News } from '../hooks/hall/deeds'
import { ninja } from '../hooks/hall/ninja'
import type { Look } from '../hooks/hall/ninja'
import { build, isSamePlace } from '../hooks/hall/show'
import type { Size } from '../hooks/hall/show'
import { Watch } from '../hooks/hall/watch'
import type { Files, Session } from '../hooks/hall/watch'
import { words } from '../hooks/hall/words'
import { standing } from '../hooks/dojo/hall'
import { stateOf } from '../hooks/gate'

const SIZE: Size = { columns: 136, rows: 31, cell: { width: 8, height: 18 } }
const show = build(SIZE, 'day', 'snow')
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}
type Parts = Map<string, Exclude<WarPart, 'general'>>

/** A hall with these windows, `seen` for so many steps already. */
function hall(seen = 40, others: readonly string[] = [], seed = 7) {
  const news = quiet(), on = cast(dice(seed)), parts: Parts = new Map()
  const clans: Clan[] = [
    { id: 'own', number: 1, name: 'Claude', news, isOwn: true },
    ...others.map(
      (name, i): Clan => ({ id: name, number: i + 2, name, news: quiet(), isOwn: false }),
    ),
  ]
  resettle(on, show)
  const acts = new Set<ActName>()
  /** What the general did meanwhile. */
  const pass = (steps: number): Set<ActName> => {
    acts.clear()
    for (let i = 0; i < steps; i++) {
      advance(on, show, clans, 'shadow', [])
      acts.add(of(on, 'own')?.act ?? 'stand')
    }
    return new Set(acts)
  }
  pass(seen)
  return { news, on, parts, clans, pass, other: clans[1]?.news ?? quiet() }
}
const of = (on: Cast, id: string) => on.people.find(p => p.id === id)
const arm = (news: News, parts: Parts, stage: 'armed' | 'fighting' = 'armed') => {
  news.war = { stage, parts }
}

test('everybody at war wears what they are, and takes it off when it is over', () => {
  const { news, on, parts, pass, other } = hall(40, ['shop'])
  turned('working', 0, news)
  other.helpers.set('h', 'look around')
  arm(news, parts, 'fighting')
  news.helpers.set('s', 'paint the gate')
  news.helpers.set('m', 'review')
  parts.set('m', 'metsuke')
  pass(3)
  const worn = () => ['own', 'own/s', 'own/m', 'shop', 'shop/h'].map(id => of(on, id)?.look.part)
  // a soldier may be there a moment before it is known for one
  expect(worn()).toEqual(['general', undefined, 'metsuke', undefined, undefined])
  parts.set('s', 'soldier')
  pass(1)
  expect(worn()).toEqual(['general', 'soldier', 'metsuke', undefined, undefined])
  expect(of(on, 'own/s')?.look)
    .toEqual({ outfit: 'shadow', isShadow: true, isKin: true, part: 'soldier' })
  // a look that is right already is left as it is
  const look = of(on, 'own')?.look
  pass(5)
  expect(of(on, 'own')?.look === look).toBe(true)
  // the master's own shadows are nobody in it
  began('1', null, 'Read', 'read', {}, false, news)
  began('2', null, 'Read', 'read', {}, false, news)
  pass(2)
  expect(on.people.find(p => p.who === 'copy')?.look.part).toBe(undefined)
  // somebody would rather not see it
  on.isWarShown = false
  pass(1)
  expect(worn()).toEqual([undefined, undefined, undefined, undefined, undefined])
  on.isWarShown = true
  pass(1)
  expect(worn().slice(0, 3)).toEqual(['general', 'soldier', 'metsuke'])
  news.war = null
  pass(1)
  expect(worn()).toEqual([undefined, undefined, undefined, undefined, undefined])
  expect(Object.keys(of(on, 'own')?.look ?? {}).includes('part')).toBe(false)
})

test('a soldier that is done keeps its armor until it has left', () => {
  const { news, on, parts, pass } = hall()
  turned('working', 0, news)
  arm(news, parts, 'fighting')
  news.helpers.set('s', 'paint the gate')
  parts.set('s', 'soldier')
  pass(20)
  news.helpers.delete('s')
  parts.delete('s')
  pass(4)
  expect([of(on, 'own/s')?.act, of(on, 'own/s')?.look.part]).toEqual(['cheer', 'soldier'])
  pass(60)
  expect(of(on, 'own/s')).toBe(undefined)
})

test('the general musters as a war begins, and cheers when it is over', () => {
  const { news, on, parts, pass } = hall()
  arm(news, parts)
  expect(pass(2).has('muster')).toBe(true)
  expect(on.smoke.length > 0).toBe(true)
  expect(of(on, 'own')?.at?.kind).toBe('floor')
  // called off before it began: nothing to cheer about
  pass(40)
  news.war = null
  expect(pass(60).has('cheer')).toBe(false)
  arm(news, parts, 'fighting')
  pass(60)
  // a turn may end while soldiers are out: that is not the victory yet
  turned('working', 0, news)
  pass(5)
  news.used = 3
  turned('done', 9, news)
  expect(pass(40).has('cheer')).toBe(false)
  news.war = null
  expect(pass(2).has('cheer')).toBe(true)
})

test('nobody is called away from work for it, nor for who has only just looked in', () => {
  const busy = hall()
  turned('working', 0, busy.news)
  began('1', null, 'Edit', 'cut', {}, false, busy.news)
  busy.pass(20)
  arm(busy.news, busy.parts, 'fighting')
  expect([...busy.pass(40)]).toEqual(['cut'])
  busy.news.war = null
  expect([...busy.pass(40)]).toEqual(['cut'])
  // it was there before anybody looked
  const early = hall(0)
  arm(early.news, early.parts)
  expect(early.pass(60).has('muster')).toBe(false)
  expect(of(early.on, 'own')?.look.part).toBe('general')
  // it began, or was over, while nobody looked
  const away = hall()
  arm(away.news, away.parts, 'fighting')
  away.on.isFresh = true
  expect(away.pass(60).has('muster')).toBe(false)
  away.news.war = null
  away.on.isFresh = true
  expect(away.pass(30).has('cheer')).toBe(false)
  // and for who asked for less motion
  const calm = hall()
  calm.on.isCalm = true
  arm(calm.news, calm.parts, 'fighting')
  expect(calm.pass(30).has('muster')).toBe(false)
  calm.news.war = null
  expect(calm.pass(30).has('cheer')).toBe(false)
  // nor where the war is not to be seen
  const plain = hall()
  plain.on.isWarShown = false
  arm(plain.news, plain.parts, 'fighting')
  expect(plain.pass(30).has('muster')).toBe(false)
})

test('a general that waits for the task stands ready; in peace all is as it was', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { news, parts, pass } = hall(200 * seed, [], seed)
    arm(news, parts)
    pass(40) // time to get up, and to be there
    const did = pass(4000)
    for (const name of ['sleep', 'tea', 'sweep', 'think'] as const) expect(did.has(name)).toBe(false)
    expect(did.has('guard')).toBe(true)
    news.war = null
    pass(30)
    expect(pass(6000).has('guard')).toBe(false)
  }
  const { pass } = hall()
  const did = pass(12_000)
  expect(did.has('guard') || did.has('muster')).toBe(false)
  for (const name of ['sleep', 'tea', 'sweep'] as const) expect(did.has(name)).toBe(true)
})

test('soldiers stand guard between two pieces of work, and the metsuke watches', () => {
  const { news, on, parts, pass } = hall()
  turned('working', 0, news)
  arm(news, parts, 'fighting')
  for (const id of ['s', 'm', 'h']) news.helpers.set(id, id)
  parts.set('s', 'soldier')
  parts.set('m', 'metsuke')
  const acts = () => ['own/s', 'own/m', 'own/h'].map(id => of(on, id)?.act)
  pass(30)
  expect(acts()).toEqual(['guard', 'scout', 'ponder'])
  began('1', 's', 'Edit', 'cut', {}, false, news)
  pass(30)
  expect(acts()[0]).toBe('cut')
  ended('1', true, news)
  pass(30)
  expect(acts()[0]).toBe('guard')
  news.war = null
  pass(2)
  expect(acts()).toEqual(['ponder', 'ponder', 'ponder'])
})

test('each part has its own looks in everything it may do', () => {
  const acts: ActName[] = [
    'think', 'read', 'search', 'cut', 'seal', 'crane', 'stamp', 'fan', 'ponder', 'scout',
    'hello', 'roll', 'target', 'tumble', 'cheer', 'wait', 'kata', 'dummy', 'tea', 'sleep',
    'sweep', 'stand', 'muster', 'guard',
  ]
  const looks: Look[] = [
    { outfit: 'snow', isShadow: false, part: 'general' },
    { outfit: 'gold', isShadow: true, isKin: true, part: 'soldier' },
    { outfit: 'shadow', isShadow: true, part: 'metsuke' },
  ]
  for (const look of looks) for (const name of acts) for (let f = 0; f < lengthOf(name); f++) {
    for (const { sprite } of act(name, f, look, { kind: 'floor', x: 100, y: 100 })) {
      const { width, height } = sprite
      expect(width > 0 && height > 0 && width < 80 && height < 60).toBe(true)
    }
  }
  // what is on the head goes over it, and the feet stay on the floor
  const plain = ninja({}, { outfit: 'shadow', isShadow: true })
  for (const part of ['general', 'soldier', 'metsuke'] as const) {
    const worn = ninja({}, { outfit: 'shadow', isShadow: true, part })
    expect(worn.dy < plain.dy).toBe(true)
    expect(worn.dy + worn.sprite.height).toBe(plain.dy + plain.sprite.height)
  }
  // who fell has lost its hat, which lies beside it
  const fell = ninja({ isLying: true }, { outfit: 'shadow', isShadow: true, part: 'soldier' })
  const bare = ninja({ isLying: true }, { outfit: 'shadow', isShadow: true })
  expect(fell.dx < bare.dx).toBe(true)
  expect(fell.sprite.height).toBe(bare.sprite.height)
})

test('the words say who is who, and how the war goes', () => {
  const { news, on, parts, clans, pass } = hall()
  const said = (id: string) => words(on, show, clans, 60_000).labels.find(l => l.id === id)
  const line = () => standing(stateOf(words(on, show, clans, 60_000)), 60_000, true).text
  expect([said('own'), line()]).toEqual([undefined, 'Claude rests, and its ninja trains by itself'])
  expect(Object.keys(words(on, show, clans, 0)).includes('war')).toBe(false)
  arm(news, parts)
  pass(40)
  expect([said('own')?.text, said('own')?.more])
    .toEqual(['General', 'General · ready, waits for the task'])
  expect(line()).toBe('✶ At war · the general waits for the task')
  arm(news, parts, 'fighting')
  turned('working', 1000, news)
  for (const id of ['s', 's2', 'm', 'h']) news.helpers.set(id, `job ${id}`)
  parts.set('s', 'soldier').set('s2', 'soldier').set('m', 'metsuke').set('gone', 'soldier')
  began('1', 's', 'Edit', 'cut', { file_path: '/a/gate.ts' }, false, news)
  began('2', null, 'Read', 'read', { file_path: '/a/plan.ts' }, false, news)
  pass(40)
  expect([said('own/s')?.text, said('own/s')?.more])
    .toEqual(['Edit gate.ts', 'Soldier · job s · Edit gate.ts'])
  expect([said('own/m')?.text, said('own/m')?.more]).toEqual(['job m', 'Metsuke · job m'])
  expect(said('own/h')?.more).toBe('job h')
  expect([said('own')?.text, said('own')?.more]).toEqual(['Read plan.ts', 'General · Read plan.ts'])
  expect(line()).toBe('✶ At war · 2 soldiers out · metsuke at work · 1 clone · 59s · 1 tool')
  news.needs = 'permission prompt'
  expect(line()).toBe('? The general needs you: permission prompt')
  expect(said('own')?.text).toBe('General needs you')
  // where it is not to be seen, and when it is over, not a word of it
  for (const isOver of [false, true]) {
    on.isWarShown = isOver
    if (isOver) news.war = null
    pass(1)
    const all = JSON.stringify(words(on, show, clans, 60_000))
    expect(/general|soldier|metsuke|war/i.test(all)).toBe(false)
    expect(line()).toBe('? Claude needs you: permission prompt')
  }
})

test('with several windows the general keeps the name of its own', () => {
  const { on, parts, clans, pass, other } = hall(40, ['shop'])
  arm(other, parts, 'fighting')
  turned('working', 1000, other)
  other.helpers.set('s', 'paint the gate')
  parts.set('s', 'soldier')
  pass(40)
  const told = words(on, show, clans, 60_000)
  const said = (id: string) => told.labels.find(l => l.id === id)
  expect([said('shop')?.text, said('shop')?.more])
    .toEqual(['2 shop', '2 shop · General · at work · just now'])
  expect(said('own')?.more).toBe('1 Claude · resting')
  expect([said('shop/s')?.text, said('shop/s')?.more])
    .toEqual(['2↳ paint the gate', '2↳ Soldier · paint the gate'])
  expect(standing(told, 60_000, true).text)
    .toBe('✶ At war · 1 of 2 windows working · 1 soldier out · 59s · 0 tools')
  expect(scene(on, show).length > 0).toBe(true)
})

/** Another window, by the files it keeps: `look` reads them a second after the last time. */
function followed() {
  const line = (type: string, content: unknown, more = {}, row = {}) =>
    `${JSON.stringify({ type, message: { content, ...more }, ...row })}\n`
  const talk = '/c/projects/-w-shop/s.jsonl', dir = '/c/projects/-w-shop/s/subagents'
  const kept: Record<string, string> = { [talk]: '' }
  let now = Date.now(), status: Session['status'] = 'busy', since = now
  const files: Files = {
    list: async folder => Object.keys(kept)
      .filter(path => path.startsWith(`${folder}/`)).map(path => path.slice(folder.length + 1)),
    stat: async path => {
      const text = kept[path]
      return text === undefined ? null : { size: text.length, mtimeMs: now }
    },
    read: async (path, at, length) => (kept[path] ?? '').slice(at, at + length),
  }
  const news = quiet(), watch = new Watch(files, '/c', news, 1 << 20)
  return {
    news,
    /** The person asks for something, or a soldier reports, which is a row of the talk too. */
    ask: (kind = 'human') => {
      kept[talk] += line('user', 'go on', {}, { origin: { kind }, timestamp: new Date(now).toISOString() })
    },
    send: (id: string, agentType: string) => {
      kept[`${dir}/agent-${id}.meta.json`] = JSON.stringify({ description: id, agentType })
      kept[`${dir}/agent-${id}.jsonl`] = line('user', 'go')
    },
    tell: (id: string) => { kept[`${dir}/agent-${id}.jsonl`] += line('user', 'one thing more') },
    back: (id: string) => {
      const said = [{ type: 'text', text: 'done' }]
      kept[`${dir}/agent-${id}.jsonl`] += line('assistant', said, { stop_reason: 'end_turn' })
    },
    is: (next: Session['status']) => { status = next; since = now },
    /** Nobody looks for a while. */
    pass: (seconds: number) => { now += seconds * 1000 },
    look: async () => {
      now += 1000
      await watch.read({
        pid: 7, id: 's', cwd: '/w/shop', folder: 'shop', title: '', status, since,
        began: 0, needs: '', isBackground: false, job: '', procStart: '',
      }, now)
      return news.war === null ? null : [...news.war.parts].map(([id, part]) => `${id} ${part}`)
    },
  }
}

test('the war of another window is seen by whom it sent out, until it rests', async () => {
  const { news, ask, send, tell, back, is, look } = followed()
  ask()
  send('looker', 'Explore')
  send('old', 'flow:soldier') // of an earlier war, and back long ago
  back('old')
  expect(await look()).toBe(null)
  send('one', 'flow:soldier')
  expect(await look()).toEqual(['one soldier'])
  expect(news.war?.stage).toBe('fighting')
  // between two soldiers it goes on, and a report is not a new task
  back('one')
  ask('task-notification')
  for (let i = 0; i < 9; i++) expect(await look()).toEqual(['one soldier'])
  expect([...news.helpers.keys()]).toEqual(['looker'])
  send('eye', 'flow:metsuke')
  expect(await look()).toEqual(['one soldier', 'eye metsuke'])
  // something written while they are out does not end it
  ask()
  expect(await look()).toEqual(['one soldier', 'eye metsuke'])
  // at rest for a moment, a general may still be woken by a report
  back('eye')
  is('idle')
  expect(await look()).not.toBe(null)
  for (let i = 0; i < 3; i++) await look()
  expect(news.war).toBe(null)
  // one that is spoken to again is out once more, and at war
  is('busy')
  tell('one')
  expect(await look()).toEqual(['one soldier'])
  // stopped, it says nothing of its end; the window that rests does
  is('idle')
  for (let i = 0; i < 4; i++) await look()
  expect(news.war).toBe(null)
  // the next one knows nothing of it
  is('busy')
  ask()
  send('two', 'flow:soldier')
  expect(await look()).toEqual(['two soldier'])
})

test('a war that ended while nobody looked is over at the first look', async () => {
  // at another task since
  const busy = followed()
  busy.ask()
  busy.send('one', 'flow:soldier')
  expect(await busy.look()).toEqual(['one soldier'])
  busy.back('one')
  busy.is('idle')
  busy.pass(600)
  busy.is('busy')
  busy.ask()
  expect(await busy.look()).toBe(null)
  // or at rest since
  const still = followed()
  still.ask()
  still.send('one', 'flow:soldier')
  await still.look()
  still.back('one')
  still.is('idle')
  still.pass(600)
  expect(await still.look()).toBe(null)
})

test('the hall changes its look around those who are in it', () => {
  const { on, pass } = hall(60)
  const at = on.people.map(p => p.at), was = JSON.stringify([on.people, on.pets])
  const dressed = build(SIZE, 'night', 'snow', 0, true, show)
  expect([dressed.plans === show.plans, isSamePlace(SIZE, show)]).toEqual([true, true])
  expect(isSamePlace({ ...SIZE, rows: 20 }, show)).toBe(false)
  expect(build({ ...SIZE, rows: 20 }, 'night', 'snow', 0, true, show).plans).not.toBe(show.plans)
  expect(at.every(a => a !== null && dressed.plan.stations.includes(a))).toBe(true)
  expect(JSON.stringify([on.people, on.pets])).toBe(was)
  pass(1)
})
