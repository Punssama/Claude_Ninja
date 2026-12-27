// `/dojo war`: Claude in this window is a general, who splits each task among soldiers, its
// subagents, has a reviewer look it over, and alone reports. The person picks a plan and the number
// at a table first. When a task is done the war is idle and waits for the next one: only the person
// ends it. The limits are kept here, whatever the general takes from its orders.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Timer } from 'claude-code'

import type { Aid, Campaign, WarSight, WarTable, WarPlan } from '../types'
import { news as doings } from './hall/deeds'
import { openNow, reportOf } from './hall/guests'
import { postOf, sessionOf, written } from './hall/posts'
import { stir } from './pulse'
import { dotsDown } from './terminal'
import { jobIn, startsClaude, summoning } from './war/aid'
import {
  changeOrders,
  generalOrders,
  REINFORCE,
  REVIEWER,
  REVIEWER_ORDERS,
  SOLDIER,
  soldierOrders,
} from './war/orders'
import { CALLED, FIRST, forces, shapedPlan, spelled } from './war/plan'
import type { Force } from './war/plan'

const PANE = 'war'
const PAGE = {
  id: PANE,
  title: 'War council',
  placement: 'full',
  focus: true,
  closeOnEscape: true,
  rows: 20,
} as const
const CAMPAIGN = { plugin: 'flow', key: 'campaign' } as const
const campaign = atom(CAMPAIGN, null as Campaign | null)
const TABLE = { plugin: 'flow', key: 'table' } as const
const table = atom(TABLE, { plan: FIRST, isGit: false, isDirty: false } as WarTable)

const SIGHT = { plugin: 'flow', key: 'warSight' } as const
const sight = atom(SIGHT, null as WarSight | null)

const SHOWN_MS = 4000 // the dashboard moves so long after the war has changed
const CALM_MS = 2000 // between two pieces of work a session may be idle for a moment
const LOOK_MS = 4000 // between two looks at another Claude that was called
const OFF = /^(?:off|end|stop|cancel|h[uủ]y|t[aắ]t|d[uừ]ng)$/i
const TOOL = `mcp__flow__${REINFORCE}` as const
// $1 this folder, $2 the copy. One that holds anything of its own, a change or a commit, is left as
// it is.
const CATCH_UP = [
  'head=$(git -C "$1" rev-parse HEAD) && cd "$2" || exit 1',
  '[ -z "$(git status --porcelain)" ] || exit 1',
  '[ -z "$(git rev-list -n 1 HEAD --not --remotes "$head")" ] || exit 1',
  'git reset -q --hard "$head" && echo "$head"',
].join('\n')
// Takes away the copies in which nothing is left that is not here too. $1 this folder, the rest the
// copies.
const TIDY = [
  'cd "$1" && head=$(git rev-parse HEAD) || exit 1; shift',
  'for copy in "$@"; do',
  '  [ -d "$copy" ] && [ -z "$(git -C "$copy" status --porcelain)" ] || continue',
  '  [ -z "$(git -C "$copy" rev-list -n 1 HEAD --not --remotes "$head")" ] || continue',
  '  branch=$(git -C "$copy" branch --show-current)',
  '  git worktree remove "$copy" && case "$branch" in worktree-agent-*) git branch -q -D '
    + '"$branch" ;; esac',
  'done',
].join('\n')
const SEND = 'Send it',
  KEEP = 'No, use the soldiers'

// The agents that are out, by role. A place is held from the asking on, so that several sent in one
// breath do not all pass for the last.
const out = { [SOLDIER]: new Set<string>(), [REVIEWER]: new Set<string>() }
const held = { [SOLDIER]: 0, [REVIEWER]: 0 }
const roles = new Map<string, keyof typeof out>()
let kit: (() => Promise<void>)[] = []
let copies: { from: string; paths: string[] } = { from: '', paths: [] }
let status = 'idle'
let ending = 'answer' // how the general's last turn ended
let isTurnOn = false // whether the general is in one
let hasSent = false // whether anybody was sent out for the task that is on
let looking: Timer | undefined

const isOn = (now: Campaign | null): now is Campaign => now?.stage === 'fighting'

/**
 * The war as it stands. One may have been begun by the version before this one, so its plan is made
 * whole before it is used.
 */
async function theWar($: EngineInterface): Promise<Campaign | null> {
  const now = await read($, campaign)
  return now === null ? null : { ...now, plan: shapedPlan(now.plan) }
}

/** The war for whoever draws it: null where there is none. */
export async function warNow($: EngineInterface): Promise<WarSight | null> {
  return read($, sight)
}
/** Carries the war as it stands to the dojo and to the dashboard. */
async function showWar($: EngineInterface, now: Campaign | null): Promise<void> {
  doings.war = now === null ? null : { stage: now.stage, parts: roles }
  const next: WarSight | null =
    now === null
      ? null
      : {
          stage: now.stage,
          mode: now.plan.mode,
          out: out[SOLDIER].size,
          most: now.plan.count,
          hasMetsuke: forces(now.plan).reviewer.model !== '',
          isReviewed: out[REVIEWER].size > 0,
          aids: now.aids.length,
          general: forces(now.plan).general,
        }
  if (JSON.stringify(await read($, sight)) === JSON.stringify(next)) return
  await update($, sight, () => next)
  await stir($, SHOWN_MS)
}

let posting: Promise<void> = Promise.resolve()
let posted = { session: '', text: '' }
/**
 * Tells the other windows, and the dojo in a terminal of its own, how the war stands. One after
 * the other, each with what is true by then, so that no older word is the last.
 */
function tellOthers($: EngineInterface): Promise<void> {
  posting = posting.then(async () => {
    const now = await theWar($)
    const session = await $.session.id()
    const post = now === null ? null : written({ stage: now.stage, parts: roles })
    const text = post === null ? '' : JSON.stringify(post)
    if (posted.session === session && posted.text === text) return
    // the talk may go on under another name: what was said under the old one is taken back
    for (const id of new Set([posted.session, session])) {
      if (id === '' || (post !== null && id === session)) continue
      if ((await $.store.keys()).includes(postOf(id))) await $.store.delete(postOf(id))
    }
    if (post !== null) await $.store.set(postOf(session), post)
    posted = { session, text }
  }).catch(() => {})
  return posting
}
/** Takes away what windows left there that were closed in mid-war. */
async function sweep($: EngineInterface): Promise<void> {
  const left = (await $.store.keys()).filter(key => sessionOf(key) !== null)
  if (left.length === 0) return
  const { sessions } = await openNow($)
  for (const key of left)
    if (!sessions.some(s => s.id === sessionOf(key))) await $.store.delete(key)
}

function tellWar($: EngineInterface, now: Campaign | null): void {
  if (now === null) {
    $.ui.status(undefined)
    return
  }
  const aids = now.aids.length === 0 ? '' : ` · ${now.aids.length} more Claude`
  const { mode, count } = now.plan
  const { general, soldier, reviewer } = forces(now.plan)
  // who fights with what, each by its name: the dashboard has room for the general's alone
  const who = [
    mode === 'advanced' ? '' : CALLED[mode],
    spelled(general) === '' ? '' : `General ${spelled(general)}`,
    `Soldiers ${out[SOLDIER].size}/${count} ${spelled(soldier)}`,
    reviewer.model === '' ? ''
      : `Metsuke ${spelled(reviewer)}${out[REVIEWER].size > 0 ? ', at work' : ''}`,
  ].filter(word => word !== '').join(' · ')
  $.ui.status(
    now.stage === 'armed'
      ? `戦 War · ${now.isIdle ? 'idle · write the next task' : 'write the task'}`
        + ' · /dojo war changes or ends it'
      : `戦 War · ${who}${aids}`,
  )
}
/** What there is to know of the war, to all who show it. */
async function tellStatus($: EngineInterface): Promise<void> {
  const now = await theWar($)
  tellWar($, now)
  await showWar($, now).catch(() => {})
  await tellOthers($)
}

/** Makes the troop known to Claude: from its next turn on it can be sent out. */
async function equip($: EngineInterface, plan: WarPlan): Promise<void> {
  await disband()
  const fighters = forces(plan)
  // an effort that is not said is left to this window
  const as = ({ model, effort }: Force) => ({ model, ...(effort === '' ? {} : { effort }) })
  const soldier = await $.agent.register({
    name: SOLDIER,
    ...as(fighters.soldier),
    prompt: soldierOrders(plan.isApart),
    disallowedTools: ['Agent', 'Workflow', TOOL],
    description:
      'Does one piece of the task of a war the person has begun with /dojo war. Only for that.',
    ...(plan.isApart ? { isolation: 'worktree' as const } : {}),
  })
  kit.push(soldier.dispose)
  if (fighters.reviewer.model !== '') {
    const reviewer = await $.agent.register({
      name: REVIEWER,
      ...as(fighters.reviewer),
      prompt: REVIEWER_ORDERS,
      tools: ['Read', 'Grep', 'Glob', 'Bash'],
      description:
        'Looks over the joined work of a war the person has begun with /dojo war. Only for that.',
    })
    kit.push(reviewer.dispose)
  }
  const reinforce = await $.tool.register({
    name: REINFORCE,
    isDeferred: false,
    title: 'Call another Claude',
    description:
      'In a war begun with /dojo war: starts another Claude process in the background, in this '
        + 'folder, for a piece of work too large for a soldier. The person is asked first and may '
        + 'say no. It returns at once; the report comes to you as a message when that Claude is '
        + 'done, so do not end the task before it.',
    inputSchema: {
      type: 'object',
      required: ['name', 'task', 'why'],
      additionalProperties: false,
      properties: {
        name: { type: 'string', description: 'What to call it: two to four words' },
        task: {
          type: 'string',
          description: 'The whole order. It sees nothing of this conversation.',
        },
        why: {
          type: 'string',
          description:
            'For the person, in their language: one short sentence on why a soldier is not enough',
        },
      },
    },
  })
  kit.push(reinforce.dispose)
}
async function disband(): Promise<void> {
  const old = kit
  kit = []
  await Promise.all(old.map(dispose => dispose().catch(() => {})))
}

/** Nothing is left of the war, here or for whoever shows it. */
async function forget($: EngineInterface): Promise<void> {
  if (out[SOLDIER].size > 0) copies.paths = [] // somebody is still in there
  await update($, campaign, () => null)
  looking?.cancel()
  looking = undefined
  for (const role of [SOLDIER, REVIEWER] as const) {
    out[role].clear()
    held[role] = 0
  }
  roles.clear()
  await tellStatus($)
  await disband()
}

/** Takes away the copies the soldiers worked in, once nobody is in there. */
async function tidyUp($: EngineInterface): Promise<void> {
  const { from, paths } = copies
  copies = { from: '', paths: [] }
  if (paths.length > 0)
    await $.process
      .run(['sh', '-c', TIDY, 'sh', from, ...paths], { timeoutMs: 30_000 })
      .catch(() => {})
}

async function callOff($: EngineInterface): Promise<string> {
  const now = await theWar($)
  if (now === null) return 'There is no war.'
  const left = out[SOLDIER].size + out[REVIEWER].size
  const words = [
    'The war is called off.',
    left > 0 ? 'Those already out finish their piece; Esc or /tasks stops them.' : '',
    now.aids.length > 0
      ? `Still running: ${now.aids.map(a => a.name).join(', ')}. /plist stops them.`
      : '',
  ]
    .filter(Boolean)
    .join(' ')
  await forget($) // before the copies are tidied up, which may take a while
  await tidyUp($)
  $.ui.toast(words)
  return words
}

/** `/dojo war`, and what was written after it. */
export async function openWar(
  $: EngineInterface,
  rest: string,
): Promise<{ text?: string; isTextDisplayOnly?: true }> {
  const say = (text: string) => ({ text, isTextDisplayOnly: true as const })
  const now = await theWar($)
  if (OFF.test(rest)) return say(await callOff($))
  // the session's own state is no help here: it is busy with this very command
  const isAtWork = isTurnOn || out[SOLDIER].size + out[REVIEWER].size > 0
  if (isOn(now) && (isAtWork || now.aids.length > 0)) {
    // an answer in the talk would be seen only when the general is done
    $.ui.toast('The general is at work: change the war when it rests, or end it with /dojo war off.')
    return {}
  }
  const git = (...args: string[]) =>
    $.process.run(['git', ...args], { timeoutMs: 5000 }).then(
      done => (done.exitCode === 0 ? done.stdout.trim() : null),
      () => null,
    )
  const [head, changes] = await Promise.all([
    git('rev-parse', '--verify', 'HEAD'),
    git('status', '--porcelain'),
  ])
  // while there is a war its own plan is on the table, to be changed
  const plan = now?.plan ?? shapedPlan(await $.store.get('war').catch(() => undefined))
  const isGit = head !== null // a copy is made from a commit, so there must be one
  await update($, table, () => ({
    plan: { ...plan, isApart: plan.isApart && isGit },
    isGit,
    isDirty: (changes ?? '') !== '',
    mission: rest, // kept there, as a reload while the table is open forgets what is only in here
  }))
  const { isPlaced } = await $.ui.open(PAGE)
  return isPlaced ? {} : say('The war council needs a window to open in.')
}

/**
 * Another talk begins in this window, and what was known of the war goes with the old one: only this
 * tells of it. Gives what takes the war up in the new one, where the talk was only cleared.
 */
export async function leaveTalk(
  $: EngineInterface,
  reason: string,
): Promise<(() => Promise<void>) | null> {
  const now = reason === 'clear' || reason === 'resume' ? await theWar($) : null
  if (now === null) return null
  await forget($)
  return reason === 'clear' ? () => takeUp($, now.plan) : null
}
/** The war goes on in a new talk, which knows nothing of the old one. */
async function takeUp($: EngineInterface, plan: WarPlan): Promise<void> {
  if ((await theWar($)) !== null) return
  await equip($, plan)
  await update($, campaign, () => ({ stage: 'armed' as const, plan, aids: [] }))
  await tellStatus($)
}

async function march($: EngineInterface, plan: WarPlan): Promise<void> {
  try {
    await equip($, plan)
  } catch (error) {
    await disband()
    $.ui.toast(`The troop could not be raised: ${String(error)}`)
    return
  }
  await update($, campaign, () => ({ stage: 'armed' as const, plan, aids: [] }))
  await tellStatus($)
  await handOver($)
}
/** Puts the task that was written behind the command where the person writes. */
async function handOver($: EngineInterface): Promise<void> {
  const { mission = '' } = await read($, table)
  if (mission !== '' && (await $.prompt.read()).text === '')
    await $.prompt.fill({ text: mission, mode: 'replace' })
  $.ui.toast(
    mission === ''
      ? 'The general is ready: write the task.'
      : 'The general is ready: Enter sends the task.',
  )
}

/** Changes a war that is at rest: before its task is written, or after the general was stopped. */
async function change($: EngineInterface, now: Campaign, plan: WarPlan): Promise<void> {
  // what Claude knows the troop by: the number and the general are looked up as they are needed
  const known = (of: WarPlan) => {
    const { soldier, reviewer } = forces(of)
    return JSON.stringify([soldier, reviewer, of.isApart])
  }
  if (known(now.plan) !== known(plan)) {
    try {
      await equip($, plan)
    } catch (error) {
      $.ui.toast(`The war could not be changed: ${String(error)}`)
      await equip($, now.plan).catch(() => {})
      return
    }
  }
  // a general who has its orders hears of it beside the next thing the person writes
  const told = isOn(now) ? { told: now.told ?? now.plan } : {}
  await update($, campaign, was => (was === null ? null : { ...was, ...told, plan }))
  await tellStatus($)
  await handOver($)
}

/** What was settled at the table: a march, a change of the war that is on, or its end. */
async function decide($: EngineInterface, kind: string, plan: WarPlan): Promise<void> {
  await $.ui.close({ id: PANE })
  if (kind === 'retreat') {
    await callOff($)
    return
  }
  await $.store.set('war', plan)
  const now = await theWar($)
  if (now !== null) await change($, now, plan)
  else if (kind === 'march') await march($, plan)
  else $.ui.toast('The war was over already. The plan is kept for the next one.')
}

/** After a reload what was made known is gone, while the war may go on. */
export async function rejoin($: EngineInterface): Promise<void> {
  const now = await theWar($)
  sweep($).catch(() => {})
  if (now === null) {
    await tellStatus($) // one that ended just as the reload came is not to be seen any more
    return
  }
  await equip($, now.plan)
  for (const { id, type, status: is } of await $.agent.list()) {
    const role = type === `flow:${SOLDIER}` ? SOLDIER : type === `flow:${REVIEWER}` ? REVIEWER : null
    if (role !== null && (is === 'running' || is === 'pending' || is === 'waiting')) {
      out[role].add(id)
      roles.set(id, role)
    }
  }
  if (now.aids.length > 0) keepWatch($)
  await tellStatus($)
}

/**
 * The session is at something else. A task is done when all is quiet after the general's own
 * answer.
 */
export function settled($: EngineInterface, now: string): void {
  status = now
  if (now !== 'idle') return
  $.clock.after(CALM_MS, () => {
    conclude($).catch(() => {})
  })
}
async function conclude($: EngineInterface): Promise<void> {
  const now = await theWar($)
  if (
    status !== 'idle' ||
    !isOn(now) ||
    now.aids.length > 0 ||
    out[SOLDIER].size + out[REVIEWER].size > 0
  )
    return
  if (ending !== 'answer') return
  // the troop goes home and the war stays: what the person writes next is its next task
  await update($, campaign, was =>
    isOn(was) && !isTurnOn // else the next task has just come
      ? { stage: 'armed' as const, plan: was.plan, aids: [], isIdle: true }
      : was,
  )
  if (isOn(await theWar($))) return
  await tellStatus($)
  if (hasSent) $.ui.toast('The task is done. The general waits for the next one.')
  await tidyUp($)
}
/** The general's turn has ended, or an agent's. */
export async function turnEnded(
  $: EngineInterface,
  agentId: string | undefined,
  reason: string,
): Promise<void> {
  if (agentId === undefined) {
    ending = reason
    isTurnOn = false
    return
  }
  const role = roles.get(agentId)
  if (role === undefined) return
  out[role].delete(agentId)
  await tellStatus($)
}
/** The general is at it, or one that was done is spoken to again: it is out once more. */
export async function turnBegun($: EngineInterface, agentId: string | undefined): Promise<void> {
  if (agentId === undefined) {
    isTurnOn = true
    return
  }
  const role = roles.get(agentId)
  if (role === undefined || out[role].has(agentId)) return
  out[role].add(agentId)
  await tellStatus($)
}

function keepWatch($: EngineInterface): void {
  looking ??= $.clock.every(LOOK_MS, () => {
    lookAfter($).catch(() => {})
  })
}
let isLooking = false
/** Carries the report of a Claude that is done to the general, and puts that Claude to rest. */
async function lookAfter($: EngineInterface): Promise<void> {
  if (isLooking) return
  isLooking = true
  try {
    for (const aid of (await theWar($))?.aids ?? []) {
      const { isRunning, isIdle, text } = await reportOf($, aid.job)
      if (isRunning && !(isIdle && text !== '')) {
        aidless.delete(aid.job)
        continue
      }
      // it takes a moment to be there at first, and to be gone for good
      const misses = (aidless.get(aid.job) ?? 0) + 1
      aidless.set(aid.job, misses)
      if (misses < (isRunning ? 2 : 4)) continue
      aidless.delete(aid.job)
      await $.prompt.submit({
        wait: false,
        text: isRunning
          ? `The other Claude you called, "${aid.name}", is done. Its report:\n\n${text}`
          : `The other Claude you called, "${aid.name}", has ended without a report. Look at `
            + `what it left in the folder.`,
      })
      await update($, campaign, now =>
        now === null ? null : { ...now, aids: now.aids.filter(a => a.job !== aid.job) },
      )
      if (isRunning)
        await $.process.run(['claude', 'stop', aid.job], { timeoutMs: 20_000 }).catch(() => {})
      await tellStatus($)
    }
  } finally {
    isLooking = false
  }
  if (((await theWar($))?.aids.length ?? 0) === 0) {
    looking?.cancel()
    looking = undefined
  }
}
const aidless = new Map<string, number>()

/** Asks the person, and only then starts another Claude. */
async function reinforce($: EngineInterface, input: Record<string, unknown>): Promise<string> {
  const now = await theWar($)
  if (!isOn(now)) return 'There is no war: do it here, or with the Agent tool.'
  const word = (key: string) => (typeof input[key] === 'string' ? (input[key] as string).trim() : '')
  const name = word('name').replace(/\s+/g, ' ').replace(/^-+/, '').slice(0, 40),
    task = word('task')
  if (name === '' || task === '') return 'It needs a name and a task.'
  const { general } = forces(now.plan)
  const by =
    general.model !== ''
      ? spelled(general)
      : `your default model${general.effort === '' ? '' : `, ${general.effort} effort`}`
  const answer = await $.ui
    .ask(
      `The general wants another Claude for “${name}”. ${word('why')} It runs in the `
        + `background on ${by} and uses your limits as well. Send it?`,
      [SEND, KEEP],
    )
    .catch(() => KEEP)
  if (answer !== SEND)
    return answer === KEEP
      ? 'The person said no: manage with the soldiers.'
      : `The person did not agree, and said: ${answer}`
  const { own, sessions } = await openNow($)
  const cwd = sessions.find(s => s.id === own)?.cwd
  if (cwd === undefined) return 'It could not be started: this session does not know its folder.'
  const done = await $.process.run(summoning(cwd, name, general, task), { timeoutMs: 30_000 })
  const job = done.exitCode === 0 ? jobIn(done.stdout + done.stderr) : null
  if (job === null)
    return `It could not be started: ${(done.stderr || done.stdout).trim().slice(0, 400)}`
  const aid: Aid = { job, name }
  await update($, campaign, was => (was === null ? null : { ...was, aids: [...was.aids, aid] }))
  keepWatch($)
  await tellStatus($)
  return `“${name}” is at work. Its report will come to you`
    + ` as a message: go on with the rest, and do `
    + `not report to the person before it is in.`
}

/** A task is on. */
async function engage($: EngineInterface): Promise<void> {
  ending = 'begun'
  hasSent = false
  await update($, campaign, was =>
    was === null ? null : { stage: 'fighting' as const, plan: was.plan, aids: was.aids },
  )
  await tellStatus($)
}

/** The next thing the person writes is the task: what goes beside it, where only Claude reads it. */
export async function ordersFor(
  $: EngineInterface,
  prompt: { text: string; command?: unknown; origin?: { kind: string } },
): Promise<string[]> {
  if (
    prompt.origin?.kind !== 'composer' ||
    prompt.command !== undefined ||
    prompt.text.trim() === ''
  )
    return []
  const now = await theWar($)
  if (isOn(now) && now.told !== undefined) {
    const news = changeOrders(shapedPlan(now.told), now.plan)
    await update($, campaign, was => {
      if (was === null) return null
      const { told: _, ...rest } = was
      return rest
    })
    return news === '' ? [] : [news]
  }
  if (now?.stage !== 'armed') return []
  await engage($)
  return [generalOrders(now.plan, now.isIdle)]
}

export function war(on: On): void {
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>The war council is drawn in the terminal.</Text>
    }
    const { Client } = $.ui.resolve(e)
    const {
      bodyColumns: columns,
      scroll: { bodyRows: rows },
    } = e.props
    const { plan, isGit, isDirty } = await read($, table)
    const stage = (await read($, campaign))?.stage ?? null
    const down = await dotsDown($)
    return (
      <Client
        key="council"
        autoFocus
        module="./council.tsx"
        props={{ plan: shapedPlan(plan), isGit, isDirty, stage, columns, rows, down }}
        width={columns}
        height={rows}
      />
    )
  })
  on('ui.message', { element: 'council' }, async ($, e, next) => {
    const { kind, plan } = e.data as { kind: string; plan: unknown }
    await decide($, kind, shapedPlan(plan))
    return next(e)
  })

  // the general thinks with the model and as hard as the plan says, for as long as the war goes on
  // and no longer
  on('turn.step', async function* ($, e, next) {
    const now = e.agentId === undefined ? await theWar($) : null
    if (!isOn(now)) return yield* next(e)
    const { model, effort } = forces(now.plan).general
    return yield* next({
      ...e,
      ...(model === '' ? {} : { model }),
      ...(effort === '' ? {} : { effort: effort as NonNullable<typeof e.effort> }),
    })
  })

  on('agent.spawn', async ($, e, next) => {
    const now = await theWar($)
    if (now === null || e.parentAgentId !== undefined) return next(e)
    const fighters = forces(now.plan)
    const role =
      e.subagentType === `flow:${SOLDIER}`
        ? SOLDIER
        : e.subagentType === `flow:${REVIEWER}`
          ? REVIEWER
          : null
    if (role === null && !isOn(now)) return next(e) // idle, this is a window like any other
    if (role === null)
      return {
        deny:
          `This is a war: send "flow:${SOLDIER}"`
          + (fighters.reviewer.model === ''
            ? '.'
            : `, or "flow:${REVIEWER}" to look the work over.`),
      }
    const most = role === SOLDIER ? now.plan.count : 1
    if (out[role].size + held[role] >= most) {
      return {
        deny:
          role === SOLDIER
            ? `All ${most} are out, as many as the person allows at once. Wait until one is done.`
            : 'A review is under way. Wait for it.',
      }
    }
    held[role] += 1
    try {
      // sent without a word from the person, as when another window wrote to the general
      if (!isOn(now)) await engage($)
      hasSent = true
      const spawned = await next({
        ...e,
        model: fighters[role === SOLDIER ? 'soldier' : 'reviewer'].model,
      })
      if (spawned.agentId !== undefined) {
        out[role].add(spawned.agentId)
        roles.set(spawned.agentId, role)
      }
      return spawned
    } finally {
      held[role] = Math.max(0, held[role] - 1)
      tellStatus($).catch(() => {})
    }
  })

  // A copy is made from what was last pushed, and commits since then would be missing from it: it is
  // brought to where this folder stands before anybody goes in.
  on('vcs.isolate', async ($, e, next) => {
    const made = await next(e)
    if (
      made.path === undefined ||
      made.vcs !== 'git' ||
      e.for !== 'agent' ||
      !isOn(await theWar($))
    )
      return made
    copies = { from: e.from, paths: [...copies.paths, made.path] }
    const done = await $.process
      .run(['sh', '-c', CATCH_UP, 'sh', e.from, made.path], { timeoutMs: 30_000 })
      .catch(() => null)
    const revision = done?.exitCode === 0 ? done.stdout.trim() : ''
    return revision === '' ? made : { ...made, revision }
  })

  on('tool.call', { tool: TOOL }, async ($, e) => ({
    result:
      e.agentId === undefined
        ? await reinforce($, e as unknown as Record<string, unknown>)
        : 'Only the general may call for this.',
  }))
  // another process is only started by way of the person
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    if (!startsClaude(e.command) || !isOn(await theWar($))) return next(e)
    return {
      deny: `In this war another Claude is only called with ${TOOL}, which asks the person first.`,
    }
  })
}
