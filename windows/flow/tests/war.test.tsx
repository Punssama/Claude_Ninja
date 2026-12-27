// `/dojo war`: the plan, the limits, who is asked, and when it is over. The page of the table has
// its own tests, in council.test.tsx.
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { jobIn, reportIn, startsClaude, summoning } from '../hooks/war/aid'
import { changeOrders, generalOrders } from '../hooks/war/orders'
import { CALLED, FIRST, shapedPlan } from '../hooks/war/plan'
import { plain } from './paths'

const NOON = Date.UTC(2026, 11, 24, 12)
const text = (node: unknown): string =>
  typeof node === 'string'
    ? node
    : ((node as { children?: unknown[] }).children ?? []).map(text).join('')

test('a stored plan is made whole', () => {
  expect(shapedPlan(undefined)).toEqual(FIRST)
  expect(
    shapedPlan({ general: 'gpt', soldier: '', count: 99, reviewer: '', isApart: 'yes' }),
  ).toEqual({ ...FIRST, mode: 'advanced', reviewer: '' })
  expect(shapedPlan({ ...FIRST, mode: 'x', soldierEffort: 'ultra', generalEffort: 9 })).toEqual(FIRST)
})

test('the orders say the limits that were picked', () => {
  const own = { ...FIRST, mode: 'advanced' as const }
  const said = generalOrders({ ...own, count: 3, soldier: 'haiku' })
  expect(said).toContain('At most 3 soldiers at once')
  expect(said).toContain('(they run on haiku)')
  expect(said).toContain('(it runs on opus, and changes nothing)')
  expect(generalOrders({ ...own, reviewer: '' })).not.toContain('flow:metsuke')
  expect(generalOrders({ ...FIRST, isApart: true })).toContain('worktree')
  // a ready plan says its own, not what was picked by hand
  const eco = generalOrders({ ...FIRST, mode: 'eco', soldier: 'fable', reviewer: '' })
  expect(eco).toContain('(they run on haiku, medium effort)')
  expect(eco).toContain('(it runs on sonnet, medium effort, and changes nothing)')
})

test('another Claude is started by arguments, and its last word is its report', () => {
  const argv = summoning('/w', 'a; rm', { model: '', effort: '' }, '$(x)')
  expect(argv.slice(4, 8)).toEqual(['/w', 'a; rm', '', ''])
  expect(argv[2]).not.toContain('$(x)')
  const hard = summoning('/w', 'a', { model: 'opus', effort: 'xhigh' }, 't')
  expect(hard.slice(4, 8)).toEqual(['/w', 'a', 'opus', 'xhigh'])
  expect(hard[2]).toBe(argv[2]) // nothing of the plan is put into the shell's text
  expect(hard[2]).toContain('${3:+--model "$3"} ${4:+--effort "$4"} "$5"')
  expect(jobIn('\u001b[1mStarted\u001b[0m\n  claude attach \u001b[36mab12cd\u001b[0m')).toBe('ab12cd')
  expect(jobIn('no')).toBe(null)
  const said = (words: string, stop_reason: string | null) =>
    JSON.stringify({
      type: 'assistant',
      message: { stop_reason, content: [{ type: 'text', text: words }] },
    })
  const asked = JSON.stringify({ type: 'user', message: { content: 'go' } })
  expect(
    reportIn([asked, said('done', 'end_turn'), JSON.stringify({ type: 'last-prompt' }), '{"cut']),
  ).toBe('done')
  expect(reportIn([asked, said('let me look', 'tool_use')])).toBe('')
  expect(reportIn([said('old', 'end_turn'), asked])).toBe('')
})

test('the shell may ask about claude, and may not set another one to work', () => {
  const works = [
    'claude "do it"',
    'claude -p hi',
    'claude --bg "x"',
    'claude --model opus "x"',
    'claude attach ab12',
    'claude plugin eval x',
    'nohup claude "x" &',
    'cd a && claude -p hi',
    'echo go | claude -p',
    'timeout 60 claude -p hi',
    'timeout -k 5 -s KILL 1m claude -p hi',
    'CLAUDECODE= claude -p hi',
    'claude --version && claude -p hi',
    'claude plugin test x; timeout 9 claude "go"',
    'env -u CLAUDECODE claude -p hi',
    'env A=1 claude -p hi',
    'A="x y" claude -p hi',
    'for f in *; do claude -p "$f"; done',
    'if true; then claude -p hi; fi',
    '{ claude -p hi; }',
    'cat task.md | claude',
    'claude < task.md',
    '~/.local/bin/claude -p hi',
    'command claude -p hi',
    'ls | xargs -n 1 claude -p',
    'bash -c "claude -p hi"',
    'x="$(claude -p hi)"',
    'x=`claude -p hi`',
    "cat <<'EOF' | claude -p\ndo it\nEOF",
    'bash -c "make" && claude -p "go"',
    'python3 -c "print(1)" | claude -p "sum"',
    "# Let's list it\nclaude -p 'a b'",
    "echo it\\'s; claude -p 'a'",
    'ls | xargs -I {} claude -p {}',
    '"$HOME/.local/bin/claude" -p hi',
    'bash -lc \'cd a && claude -p "x"\'',
  ]
  const asks = [
    'claude --help',
    'claude -h',
    'claude --version',
    'claude -v',
    'claude plugin validate x',
    'claude plugin test x',
    'claude mcp list',
    'claude agents --json',
    'claude stop ab12',
    'claude rm ab12',
    'claude logs ab12',
    'claude doctor',
    'claude config list',
    'claude update',
    'cd a && timeout 100 claude plugin test x 2>&1 | grep pass',
    'cat .claude/settings.json',
    'grep claude README.md',
    'timeout 5 grep claude README.md',
    'echo claude',
    'X=claude make',
    'claude auth status',
    'command -v claude',
    'which claude; ls ~/.claude/skills',
    'grep -E "foo|claude -p" x',
    'git commit -m "Fix (claude code) x"',
    "cat > a.py <<'EOF'\nclaude -p hi\nEOF",
    'git commit -m "$(cat <<\'EOF\'\nclaude does it\nEOF\n)"',
    'ls # next time claude -p hi',
    'ls ${HOME}/.local/share/claude',
    'cd ${ROOT}/claude && make',
    'grep -c "claude --bg" run.log',
    'git commit -m "Document \\`claude --bg\\` in the README"',
    'ls -la \\\n  ~/.local/bin/claude',
    'bash -c "make" && grep "foo|claude -p" x',
    "# Let's see\ngrep 'foo|claude -p' x",
  ]
  expect(works.filter(line => !startsClaude(line))).toEqual([])
  expect(asks.filter(startsClaude)).toEqual([])
  // none of its patterns runs away on a long line
  const long = ['timeout 1=2 '.repeat(3000), 'A=1 '.repeat(3000), '\n'.repeat(5000), '"'.repeat(5001)]
  const from = Date.now()
  for (const line of long) startsClaude(`${line}x`)
  expect(Date.now() - from).toBeLessThan(1500)
})

const PANE = {
  plugin: 'flow',
  surface: 'terminal',
  component: 'Pane',
  requestId: 'war',
  viewport: { columns: 100, rows: 30, isFullscreen: true },
  props: {
    title: 'War council',
    isFocused: true,
    bodyColumns: 100,
    placement: 'full',
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

/** What a war needs of the engine to march and be fought, and what the engine was asked. */
function camp(on: On, stored?: unknown) {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { HOME: '/home/me' })
  on('session.id', () => ({ value: 's' }) as never)
  // what this window tells the others of its war, as it stands in the store they share
  const posts: unknown[] = []
  const store = new Map<string, unknown>(stored === undefined ? [] : [['war', stored]])
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    if (e.key === 'at-war/s') posts.push(e.value)
    return { value: undefined } as never
  })
  on('store.delete', (_, e) => {
    store.delete(e.key)
    if (e.key === 'at-war/s') posts.push(null)
    return { value: undefined } as never
  })
  // the war's place in the state is kept here, so that a test can leave one in it
  const place = { war: null as unknown, version: 0 }
  const keep = (war: unknown) => {
    place.war = war
    place.version += 1
    return place.version
  }
  on(
    'state.get',
    { plugin: 'flow', key: 'campaign' },
    () => ({ value: { value: place.war, version: place.version } }) as never,
  )
  on(
    'state.set',
    { plugin: 'flow', key: 'campaign' },
    (_, e) => ({ value: { isSet: true, version: keep(e.value) } }) as never,
  )
  const left = (stage: string, plan: object) => keep({ stage, plan, aids: [] })
  const now = () => place.war as { stage: string; plan: { mode: string; count: number } } | null
  const known: { name: string; model?: string; effort?: string | number }[] = [],
    sent: unknown[][] = [],
    spawned: (string | undefined)[] = [],
    stated: (string | undefined)[] = [],
    beside: (readonly string[] | undefined)[] = [],
    words: string[] = [],
    toasts: string[] = [],
    sights: unknown[] = []
  on('state.set', { plugin: 'flow', key: 'warSight' }, (_, e, next) => {
    sights.push(e.value)
    return next(e)
  })
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('ui.toast', (_, e) => {
    toasts.push(String(e.text))
    return { value: undefined } as never
  })
  on('ui.status', (_, e) => {
    stated.push(e.text)
    return { value: undefined } as never
  })
  on('agent.register', (_, e) => {
    known.push(e as never)
    return { value: { agent: `flow:${e.name}` } } as never
  })
  on('agent.list', () => ({ value: [] }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__flow__reinforce' } }) as never)
  on(
    'state.get',
    { plugin: 'engine', key: 'focus' },
    () => ({ value: { value: 'focused', version: 1 } }) as never,
  )
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.submit', (_, e) => {
    beside.push(e.context)
    words.push(e.text)
    return { text: e.text }
  })
  on('agent.spawn', (_, e) => {
    spawned.push(e.model)
    return { model: e.model ?? '', agentId: `b${spawned.length}` }
  })
  on('turn.step', async function* (_, e) {
    sent.push([e.model, e.effort])
    const { turnId, index } = e
    return { turnId, index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))
  return { clock, left, now, known, sent, spawned, stated, beside, words, toasts, sights, posts }
}

/** One request of a model, made as `own` at `low`: what it went out as. */
async function step($: Engine, sent: unknown[][], agentId?: string) {
  const stream = $.turn.step({
    turnId: 't',
    index: 0,
    model: 'own',
    effort: 'low',
    messageCount: 1,
    ...(agentId === undefined ? {} : { agentId }),
  })
  for await (const _ of stream) {
    // nothing comes down it here
  }
  return sent.at(-1)
}
const write = ($: Engine, words: string) =>
  $.prompt.submit({ text: words, origin: { kind: 'composer' }, wait: false } as never)
const send = ($: Engine, role: string) =>
  $.agent.spawn({ prompt: 'x', subagentType: `flow:${role}` } as never)

const command = ($: Engine, args: string) =>
  $.command.run({
    command: 'dojo',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 100 },
  } as never)
/** Opens the table, presses keys at it, and gives what stood on it at first. */
async function sit($: Engine, ...keys: string[]) {
  await command($, 'war')
  const ui = await $.ui.mount(PANE)
  const seen = text(await ui.drawn({ in: 'council' }))
  for (const key of keys) await ui.key({ key, in: 'council' })
  await ui.unmount()
  return seen
}
/** Opens the table and marches by the plan as it was stored. */
const march = ($: Engine) => sit($, 'return')

test('a changed plan is told by what is other in it', () => {
  expect(changeOrders(FIRST, FIRST)).toBe('')
  expect(changeOrders(FIRST, { ...FIRST, soldier: 'fable' })).toBe('') // a ready plan stands
  const one = changeOrders(FIRST, { ...FIRST, count: 7 })
  expect(one).toContain('at most 7 at once')
  expect(one).not.toContain('run on')
  const all = changeOrders(FIRST, { ...FIRST, mode: 'max', isApart: true })
  expect(all).toContain('run on opus, xhigh effort')
  expect(all).toContain('worktree')
  expect(all).toContain('it runs on opus, max effort')
  const none = { ...FIRST, mode: 'advanced' as const, reviewer: '' }
  expect(changeOrders(FIRST, none)).toContain('look the whole result over yourself')
})

test('a war at rest is changed at its table, and the general hears of it', async ($, on) => {
  const army = camp(on, { ...FIRST, mode: 'eco' })
  await sit($, 'return')
  // before the task is written: the same table, and no word but the orders
  expect(await sit($, 'right', 'return')).toContain('waits for a task')
  expect(army.now()).toMatchObject({ stage: 'armed', plan: { mode: 'medium' } })
  await write($, 'Fix it')
  expect(army.beside.at(-1)?.join('')).toContain('(they run on sonnet, medium effort)')

  // while the general works the table stays shut
  await $.turn.start({ turnId: 't', text: 'Fix it' } as never)
  await command($, 'war')
  expect(army.toasts.at(-1)).toContain('at work')

  // stopped, it can be changed, as often as one likes
  await $.turn.complete({ turnId: 't', reason: 'aborted', durationMs: 5, answer: '' } as never)
  army.known.length = 0
  const seen = await sit($, 'right', 'down', 'left', 'left', 'return')
  expect(seen).toContain('the general rests')
  expect(seen).toContain('Apply')
  expect(seen).not.toContain('March')
  expect(army.known.map(k => [k.name, k.model, k.effort])).toEqual([
    ['soldier', 'opus', 'xhigh'],
    ['metsuke', 'opus', 'max'],
  ])
  await sit($, 'down', 'left', 'return')
  expect(army.known.length).toBe(2) // another number raises nobody anew
  expect(army.now()).toMatchObject({ stage: 'fighting', plan: { mode: 'max', count: 1 } })
  expect(army.words).toEqual(['Fix it']) // nothing is sent on its own

  // it is told once, whole, beside what the person writes next
  await write($, 'go on')
  expect(army.beside.at(-1)?.join('')).toContain('at most 1 at once')
  expect(army.beside.at(-1)?.join('')).toContain('run on opus, xhigh effort')
  expect(await step($, army.sent)).toEqual(['opus', 'max'])
  await send($, 'soldier')
  expect(JSON.stringify(await send($, 'soldier'))).toContain('All 1 are out')
  expect(army.stated.at(-1)).toContain('Oni · General Opus max · Soldiers 1/1 Opus xhigh · Metsuke Opus max')
  const shown = army.toasts.length
  await command($, 'war') // a soldier is out: the general waits, and does not rest
  expect(army.toasts.length).toBe(shown + 1)
  await write($, 'more')
  expect(army.beside.at(-1) ?? []).toEqual([])
})

test('the war is shown as it goes, and taken down however it ends', async ($, on) => {
  on('session.end', (_, e) => ({ sessionId: e.sessionId }) as never)
  const army = camp(on)
  await march($)
  const armed = { stage: 'armed', mode: 'medium', out: 0, hasMetsuke: true }
  expect(army.sights.at(-1)).toMatchObject(armed)
  await write($, 'Fix it')
  await Promise.all([send($, 'soldier'), send($, 'soldier')])
  await army.clock.advance(0)
  expect(army.sights.at(-1)).toMatchObject({ stage: 'fighting', out: 2, isReviewed: false })
  expect(army.sights.at(-1)).toMatchObject({ general: { model: 'opus', effort: 'medium' } })
  // and the other windows are told who is out, one word for each change
  expect(army.posts[0]).toEqual({ stage: 'armed', parts: [] })
  const parts = [['b1', 'soldier'], ['b2', 'soldier']]
  expect(army.posts.at(-1)).toEqual({ stage: 'fighting', parts })
  // called off with two still out
  await command($, 'war off')
  expect([army.sights.at(-1), army.posts.at(-1)]).toEqual([null, null])
  // the talk is cleared, and what was shown of the war with it
  await march($)
  expect(army.sights.at(-1)).toMatchObject(armed)
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  expect([army.sights.at(-1), army.posts.at(-1), army.stated.at(-1)]).toEqual([null, null, undefined])
  // in the new talk it is there again, idle, and knows nothing of the old one
  await army.clock.advance(1000)
  expect(army.sights.at(-1)).toMatchObject(armed)
  expect(army.now()).toMatchObject({ stage: 'armed', aids: [] })
  // to go to another talk is to leave it
  await $.session.end({ reason: 'resume', sessionId: 's' } as never)
  await army.clock.advance(1000)
  expect([army.now(), army.posts.at(-1)]).toEqual([null, null])
})

test('a retreat is asked for twice, and ends the war', async ($, on) => {
  const army = camp(on)
  await march($)
  await write($, 'Fix it')
  await sit($, 'x', 'down', 'x') // looking elsewhere takes it back
  expect(army.now()?.stage).toBe('fighting')
  await sit($, 'x', 'x')
  expect(army.now()).toBe(null)
  expect(await sit($, 'x', 'x')).toContain('March') // and there is nothing to retreat from
})

// who leads, who fights, who looks it over
const SENDS = {
  eco: [
    ['sonnet', 'medium'],
    ['haiku', 'medium'],
    ['sonnet', 'medium'],
  ],
  medium: [
    ['opus', 'medium'],
    ['sonnet', 'medium'],
    ['opus', 'medium'],
  ],
  max: [
    ['opus', 'max'],
    ['opus', 'xhigh'],
    ['opus', 'max'],
  ],
} as const

for (const mode of ['eco', 'medium', 'max'] as const)
  test(`the ${mode} plan sends its own models and efforts`, async ($, on) => {
    // what was once picked by hand is kept beside it, and not used
    const army = camp(on, { ...FIRST, mode, general: 'fable', soldier: 'fable' })
    const [general, soldier, reviewer] = SENDS[mode]
    await march($)
    expect(army.known.map(k => [k.name, k.model, k.effort])).toEqual([
      ['soldier', ...soldier],
      ['metsuke', ...reviewer],
    ])
    await write($, 'go')
    expect(await step($, army.sent)).toEqual([...general])
    expect(await step($, army.sent, 'a9')).toEqual(['own', 'low']) // only the general's own
    await send($, 'soldier')
    await send($, 'metsuke')
    expect(army.spawned).toEqual([soldier[0], reviewer[0]])
    const called = CALLED[mode]
    expect(army.stated.join('\n')).toContain(`戦 War · ${called} · General `)
  })

test('in advanced what is left to this window is not sent', async ($, on) => {
  const army = camp(on, { ...FIRST, mode: 'advanced' })
  await march($)
  expect(army.known.map(k => [k.name, k.model, 'effort' in k])).toEqual([
    ['soldier', 'sonnet', false],
    ['metsuke', 'opus', false],
  ])
  await write($, 'go')
  expect(await step($, army.sent)).toEqual(['own', 'low'])
  expect(army.stated.at(-1)).toContain('戦 War · Soldiers 0/4 Sonnet')
})

test('in advanced each role has the model and effort that were picked', async ($, on) => {
  const army = camp(on, {
    ...FIRST,
    mode: 'advanced',
    general: 'opus',
    generalEffort: 'max',
    soldier: 'haiku',
    soldierEffort: 'high',
    reviewer: 'fable',
    reviewerEffort: 'low',
  })
  await march($)
  expect(army.known.map(k => [k.name, k.model, k.effort])).toEqual([
    ['soldier', 'haiku', 'high'],
    ['metsuke', 'fable', 'low'],
  ])
  await write($, 'go')
  expect(await step($, army.sent)).toEqual(['opus', 'max'])
  expect(army.stated.at(-1)).toContain('戦 War · General Opus max · Soldiers 0/4 Haiku')
  // the general's model and effort go each on its own
  army.left('fighting', { ...FIRST, mode: 'advanced', generalEffort: 'high' })
  expect(await step($, army.sent)).toEqual(['own', 'high'])
  army.left('fighting', { ...FIRST, mode: 'advanced', general: 'fable' })
  expect(await step($, army.sent)).toEqual(['fable', 'low'])
})

test('a war begun before there were modes goes on as it was picked', async ($, on) => {
  const army = camp(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dojo' } }))
  const old = { general: '', soldier: 'sonnet', count: 2, reviewer: 'opus', isApart: false }
  army.left('armed', old)
  // the mod loaded anew makes the troop known again
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: false })
  await army.clock.advance(1)
  expect(army.known.map(k => [k.name, k.model, 'effort' in k])).toEqual([
    ['soldier', 'sonnet', false],
    ['metsuke', 'opus', false],
  ])
  await write($, 'go')
  const orders = army.beside.at(-1)?.join('')
  expect(orders).toContain('At most 2 soldiers')
  expect(orders).toContain('(they run on sonnet)')
  expect(orders).toContain('(it runs on opus, and changes nothing)')
  expect(await step($, army.sent)).toEqual(['own', 'low'])
  await send($, 'soldier')
  await send($, 'metsuke')
  expect(army.spawned).toEqual(['sonnet', 'opus'])
  expect(army.stated.join('\n')).toContain('戦 War · Soldiers 1/2 Sonnet')
  army.left('fighting', { ...old, general: 'fable' })
  expect(await step($, army.sent)).toEqual(['fable', 'low'])
})

test('a war keeps its limits, asks before another Claude, ends with the report', async ($, on) => {
  const clock = mock.clock(on, { now: NOON })
  mock.env(on, { HOME: '/home/me' })
  mock.store(on, {})
  const own = JSON.stringify({
    pid: 11,
    sessionId: 'own',
    cwd: '/home/me/shop',
    startedAt: 1,
    status: 'busy',
  })
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ID: 'own' } }))
  on(
    'fs.list',
    (_, e) =>
      ({ value: plain(e.path).endsWith('/sessions') ? [{ name: '1.json', kind: 'file' }] : [] }) as never,
  )
  on('fs.exists', () => ({ value: true }))
  on(
    'fs.stat',
    (_, e) =>
      (plain(e.path).endsWith('1.json')
        ? { value: { size: own.length, mtimeMs: 1 } }
        : { deny: 'no such file' }) as never,
  )
  on('fs.read', () => ({ value: own }))
  const ran: string[][] = [],
    known: Record<string, unknown>[] = [],
    stated: (string | undefined)[] = [],
    told: string[] = [],
    submitted: string[] = []
  on('process.run', (_, e) => {
    ran.push([...(e.argv as string[])])
    return {
      value: {
        exitCode: 0,
        stdout: e.argv[2]?.includes('rev-list')
          ? caughtUp
          : e.argv[0] === 'git'
            ? 'abc\n'
            : 'claude attach ab12cd\n',
        stderr: '',
      },
    } as never
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('ui.toast', (_, e) => {
    told.push(String(e.text))
    return { value: undefined } as never
  })
  on('ui.status', (_, e) => {
    stated.push(e.text)
    return { value: undefined } as never
  })
  on('agent.register', (_, e) => {
    known.push(e as never)
    return { value: { agent: `flow:${e.name}` } } as never
  })
  on('tool.register', () => ({ value: { tool: 'mcp__flow__reinforce' } }) as never)
  on(
    'state.get',
    { plugin: 'engine', key: 'focus' },
    () => ({ value: { value: 'focused', version: 1 } }) as never,
  )
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  let caughtUp = ''
  on('vcs.isolate', () => ({ path: '/w/copy', vcs: 'git', revision: 'old' }) as never)
  const filled: string[] = []
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  const beside: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => {
    beside.push(e.context)
    submitted.push(e.text)
    return { text: e.text }
  })
  let spawned = 0
  const models: (string | undefined)[] = []
  on('agent.spawn', (_, e) => {
    models.push(e.model)
    return { model: e.model ?? '', agentId: `a${(spawned += 1)}` }
  })
  on('session.state', (_, e) => ({ status: e.status }))
  on('turn.complete', () => ({ text: '' }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('tool.call', { tool: 'Bash' }, () => ({ result: 'ran' }) as never)
  let answer = 'No, use the soldiers'
  const asked: string[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    const { questions } = e as never as { questions: { question: string }[] }
    const question = questions[0]?.question ?? ''
    asked.push(question)
    return { result: { answers: { [question]: answer } } } as never
  })
  const typed = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } }
  const command = (args: string) => $.command.run({ command: 'dojo', args, ...typed } as never)
  const send = (subagentType: string) =>
    $.agent.spawn({ prompt: 'x', subagentType, model: 'haiku' } as never) as Promise<{
      deny?: string
      agentId?: string
    }>
  const over = (agentId?: string, reason = 'answer') =>
    ($ as never as { turn: { complete: (e: unknown) => Promise<unknown> } }).turn.complete({
      turnId: 't',
      reason,
      durationMs: 5,
      answer: 'done',
      ...(agentId ? { agentId } : {}),
    })

  await command('war Fix @src/Till.ts')
  const ui = await $.ui.mount(PANE)
  const seen = async () => text(await ui.drawn({ in: 'council' }))
  expect(await seen()).toContain('Sonnet')
  // from the plan, one down is how many: in a ready plan the roles are not set by hand
  for (const key of ['down', 'left', 'left', 'up']) await ui.key({ key, in: 'council' })
  await ui.key({ key: 'return', in: 'council' })
  expect(known.map(k => [k.name, k.model, k.effort])).toEqual([
    ['soldier', 'sonnet', 'medium'],
    ['metsuke', 'opus', 'medium'],
  ])
  expect(filled).toEqual(['Fix @src/Till.ts']) // its letters as they were written
  await ui.unmount()

  // armed: only what the person writes begins it
  await $.prompt.submit({ text: 'Fix it', origin: { kind: 'composer' }, wait: false } as never)
  expect(beside.at(-1)?.join('')).toContain('At most 2 soldiers')
  await $.prompt.submit({ text: 'and be quick', origin: { kind: 'composer' }, wait: false } as never)
  expect(beside.at(-1) ?? []).toEqual([])

  const all = await Promise.all([send('flow:soldier'), send('flow:soldier'), send('flow:soldier')])
  expect(all.filter(one => one.deny === undefined).length).toBe(2)
  expect(models).toEqual(['sonnet', 'sonnet']) // as picked, whatever the general asks for
  expect((await send('general-purpose')).deny).toContain('flow:soldier')
  expect(stated.at(-1)).toContain('戦 War · Samurai · General Opus medium · Soldiers 2/2 Sonnet medium · Metsuke Opus medium')
  await over('a1')
  expect((await send('flow:soldier')).deny).toBeUndefined()

  // a copy starts where this folder stands, not at what was last pushed
  caughtUp = 'new\n'
  expect(
    await $.vcs.isolate({
      name: 'agent-a1',
      from: '/home/me/shop',
      for: 'agent',
      base: 'fresh',
    } as never),
  ).toMatchObject({ path: '/w/copy', revision: 'new' })
  expect(ran.at(-1)?.slice(3)).toEqual(['sh', '/home/me/shop', '/w/copy'])

  const bash = async (line: string) =>
    JSON.stringify(await $.tool.call({ tool: 'Bash', command: line } as never))
  for (const line of ['claude --bg "x"', 'cd a && claude -p hi', 'timeout 60 claude -p hi'])
    expect(await bash(line)).toContain('asks the person first')
  for (const line of ['claude --version', 'grep claude README.md', 'echo claude'])
    expect(await bash(line)).not.toContain('asks the person first')

  const reinforce = async () =>
    JSON.stringify(
      await $.tool.call({
        tool: 'mcp__flow__reinforce',
        name: 'tower',
        task: 'build',
        why: 'big.',
      } as never),
    )
  const begun = () => ran.filter(argv => argv[2]?.includes('claude --bg')).length
  expect(await reinforce()).toContain('manage with the soldiers')
  expect(begun()).toBe(0)
  answer = 'Send it'
  expect(await reinforce()).toContain('is at work')
  expect(begun()).toBe(1)
  // the other Claude is the general's equal, and the person is told what that is
  const call = ran.find(argv => argv[2]?.includes('claude --bg'))
  expect(call?.slice(4, 8)).toEqual(['/home/me/shop', 'tower', 'opus', 'medium'])
  expect(asked.at(-1)).toContain('in the background on Opus medium and')

  // quiet, but the other Claude has not reported: it goes on
  await over('a2')
  await over('a3')
  await over()
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'idle' })
  await clock.advance(2500)
  expect(told.join()).not.toContain('task is done')
  await clock.advance(20_000) // that Claude is gone from the machine without a word
  expect(submitted.at(-1)).toContain('ended without a report')
  // a turn that was broken off does not end it either
  await over(undefined, 'aborted')
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'idle' })
  await clock.advance(2500)
  expect(told.join()).not.toContain('task is done')
  await over()
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'idle' })
  await clock.advance(2500)
  // the task is done, and the war stays: the troop is home and the general waits for the next task
  expect(told.at(-1)).toBe('The task is done. The general waits for the next one.')
  expect(stated.at(-1)).toContain('idle · write the next task')
  expect(ran.at(-1)?.slice(3)).toEqual(['sh', '/home/me/shop', '/w/copy'])
  expect(ran.at(-1)?.[2]).toContain('worktree remove')
  expect((await send('general-purpose')).deny).toBeUndefined() // a window like any other
  expect((await command('war off')).text).toBe('The war is called off.')
  expect(stated.at(-1)).toBeUndefined()
  expect((await command('war off')).text).toBe('There is no war.')
})

/** The general's turn ends with its answer, and all is quiet for a while. */
async function rest($: Engine, army: ReturnType<typeof camp>) {
  await $.turn.complete({ turnId: 't', reason: 'answer', durationMs: 5, answer: 'x' } as never)
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'idle' })
  await army.clock.advance(2500)
}

test('a war goes from task to task, and only the person ends it', async ($, on) => {
  on('session.state', (_, e) => ({ status: e.status }))
  const army = camp(on)
  await march($)
  await write($, 'Fix it')
  expect(army.beside.at(-1)?.join('')).toContain('you are the general')
  await send($, 'soldier')
  await army.clock.advance(0)
  await rest($, army)
  expect(army.now()?.stage).toBe('fighting') // a soldier is still out
  await $.turn.complete({ turnId: 'b', agentId: 'b1', reason: 'answer', durationMs: 5, answer: 'x' } as never)
  await rest($, army)
  expect(army.now()).toMatchObject({ stage: 'armed', isIdle: true })
  expect(army.sights.at(-1)).toMatchObject({ stage: 'armed', out: 0 })
  expect(army.posts.at(-1)).toMatchObject({ stage: 'armed' })
  expect(army.toasts.at(-1)).toContain('task is done')

  // idle, it is changed at its table; then the next prompt is the next task, with all its orders
  expect(await sit($, 'right', 'return')).toContain('Retreat')
  await write($, 'And now the docs')
  expect(army.beside.at(-1)?.join('')).toContain('its next task')
  expect(army.beside.at(-1)?.join('')).toContain('(they run on opus, xhigh effort)')
  expect(army.now()).toMatchObject({ stage: 'fighting', plan: { mode: 'max' } })
  // nobody was sent out for this one: it goes by without a word
  const shown = army.toasts.length
  await rest($, army)
  expect(army.now()?.stage).toBe('armed')
  expect(army.toasts.length).toBe(shown)

  // woken by somebody else, the general is at a task as soon as it sends a soldier
  await send($, 'soldier')
  expect(army.now()?.stage).toBe('fighting')
  await command($, 'war')
  expect(army.toasts.at(-1)).toContain('at work') // and the table stays shut
  await command($, 'war off')
  expect(army.now()).toBe(null)
})
