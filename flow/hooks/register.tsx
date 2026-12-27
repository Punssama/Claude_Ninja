import type { EngineInterface, Register } from 'claude-code'

import { alert, askingNow } from './alert'
import { welcome } from './arrive'
import { C, gradient, mix } from './paint'
import { count, dayOf, promptTimes } from './stats'
import type { Stats } from './stats'
import { standing } from './rank'
import { dashboard, drawnFor, rowsOf } from './dashboard'
import { fold } from './fold'
import { gate, keepRoom } from './gate'
import { needs } from './needs'
import { plist } from './plist'
import { tell } from './tell'
import { leaveTalk, ordersFor, war, warNow } from './war'
import { fresh, live } from './live'
import { coveredNow, pulseNow } from './pulse'
import { looks } from './choices'
import { begunNow, busyNow, eventsNow, mascots, note, SEATED_FROM, sending, viewport } from './mascots'
import { picture, START } from './mascot/acts'
import { SIZES } from './mascot/canvas'
import { SCRIBE, STAGE } from './mascot/scribe'
import { dotsDown } from './terminal'
import { has } from './taste'
import { outfitNow } from './today'
import { example, finished, proverb, working } from './words'

const MILESTONES = [10, 25, 50, 100, 200]
const HISTORY_BYTES = 4 * 1024 * 1024
const FIRE = '\uf06d'
const PEN = '\uf040'
const CODE = '\uf121'
const SLIDER = 28
const SEAT = SCRIBE.columns + 3 // the small ninja, the two columns it keeps from the edge, and a gap
const RECAP = '※ recap: ' // what the engine draws before a recap's first line; the others are two columns in
/** Columns for text that must end before the small ninja's place; 0 where there is no ninja or no room to spare. */
const roomBeside = (viewport: { columns: number; isFullscreen?: boolean } | undefined) =>
  viewport?.isFullscreen === true && viewport.columns >= SEATED_FROM ? viewport.columns - STAGE.columns - 4 : 0
const BRIEF_BELOW = 108 // here a long word would push the status line into the seat
// "Claude" in kanji: read kurodo with a long o, as Claude is said in Japanese; once a court title.
const TITLE = '蔵人'

async function readStats($: EngineInterface): Promise<Stats> {
  const now = await $.clock.now()
  const offset = new Date(now).getTimezoneOffset()
  try {
    const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
    const file = `${(await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`}/history.jsonl`
    const { size } = await $.fs.stat(file)
    const history = await $.fs.read(file, { offset: Math.max(0, size - HISTORY_BYTES), length: HISTORY_BYTES })
    return count(promptTimes(history), now, offset)
  } catch {
    return count([], now, offset) // no history yet: the welcome leaves the numbers out
  }
}

/** Has statusline.cjs draw its last data for another window width; null when it cannot. */
async function redraw($: EngineInterface, width: number): Promise<string | null> {
  try {
    const statusLine = (await $.settings.read({ key: 'statusLine' })) as { command?: string } | undefined
    const script = /"([^"]*statusline\.cjs)"|(\S*statusline\.cjs)/.exec(statusLine?.command ?? '')
    const { CLAUDE_CODE_SESSION_ID: session } = await $.process.hookEnv()
    const file = script?.[1] ?? script?.[2]
    if (file === undefined || session === undefined) return null
    const { exitCode, stdout } = await $.process.run(['node', file, '--redraw', session], { env: { COLUMNS: String(width) }, timeoutMs: 3000 })
    return exitCode === 0 && drawnFor(stdout) === width ? stdout.trimEnd() : null
  } catch {
    return null
  }
}

const ANEW_MS = 600 // until the talk that follows a cleared one is there

export const register: Register = on => {
  tell(on)
  mascots(on)
  gate(on)
  plist(on)
  needs(on)
  alert(on)
  war(on)

  // The welcome: the ninja, the way to your next rank, the last two weeks, and a proverb for the day.
  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    const picked = await looks($)
    if (e.surface !== 'terminal' || !has(picked, 'welcome')) return next(e)
    const { Box, Client, Text } = $.ui.resolve(e)
    const now = new Date(await $.clock.now())
    const stats = await readStats($)
    const columns = e.viewport?.columns ?? 100
    const down = await dotsDown($)
    const size = { ...(columns >= 136 && (e.viewport?.rows ?? 0) >= 38 ? SIZES.large : SIZES.small), down } as const
    const hasRoom = columns >= size.columns + 42
    // Outside fullscreen a moving header would make the terminal reprint the chat, so it holds still.
    const isMoving = e.viewport?.isFullscreen === true
    const { next: above, left, progress } = standing(stats.total)
    const [japanese, english] = proverb(dayOf(now.getTime(), now.getTimezoneOffset()))
    const most = Math.max(1, ...stats.days)
    const knob = Math.round(progress * (SLIDER - 1))
    const { version, plan } = e.props
    const outfit = await outfitNow($, picked)
    const friends = has(picked, 'pets') ? picked.pets : []

    return (
      <Box flexDirection="row" alignItems="center" columnGap={4} paddingLeft={2} paddingTop={1} paddingBottom={1}>
        {hasRoom && isMoving ? <Client key="hero" module="./ninja.tsx" props={{ size, outfit, friends, isCovered: await coveredNow($), hasBegun: await begunNow($) }} width={size.columns} height={size.rows} /> : null}
        {hasRoom && !isMoving ? (
          <Box flexDirection="column" width={size.columns} flexShrink={0}>
            {picture(START, size, outfit).map(row => (
              <Text wrap="truncate">
                {row.map(({ text, ...colors }) => <Text {...colors}>{text}</Text>)}
              </Text>
            ))}
          </Box>
        ) : null}
        <Box flexDirection="column" flexShrink={1} justifyContent="center">
          {stats.total > 0 ? (
            <Box flexDirection="column" marginBottom={1}>
              <Text bold color={C.torii}>{TITLE}</Text>
              <Text wrap="truncate">
                {Array.from({ length: SLIDER }, (_, i) => (
                  <Text color={i > knob ? C.line : gradient(i / (SLIDER - 1))}>{i < knob ? '━' : i === knob ? '●' : '─'}</Text>
                ))}
              </Text>
              <Text wrap="truncate" color={C.faint}>
                {above ? `${left} ${left === 1 ? 'prompt' : 'prompts'} to ${above.kanji} ${above.name}` : `${stats.total} prompts sent`}
              </Text>
              <Box marginTop={1}>
                <Text wrap="truncate">
                  <Text color={C.torii}>{FIRE} </Text>
                  <Text bold color={C.text}>{stats.streak}</Text>
                  <Text color={C.soft}>{stats.streak === 1 ? ' day streak' : ' days in a row'}</Text>
                  <Text color={C.gold}>{'   ' + PEN} </Text>
                  <Text bold color={C.text}>{stats.today}</Text>
                  <Text color={C.soft}> today</Text>
                </Text>
              </Box>
              <Text wrap="truncate">
                {stats.days.map(n => (
                  <Text color={n === 0 ? C.empty : gradient(Math.sqrt(n / most))}>■ </Text>
                ))}
              </Text>
            </Box>
          ) : null}
          <Text color={C.gold}>{japanese}</Text>
          <Text italic color={C.soft}>{english}</Text>
          <Box marginTop={1}>
            <Text color={C.faint} wrap="truncate">
              {[`Claude Code ${version}`, plan].filter(Boolean).join(' · ')}
            </Text>
          </Box>
          <Text wrap="truncate">
            <Text color={C.torii}>/dojo</Text>
            <Text color={C.faint}> · watch Claude train, companions, settings</Text>
          </Text>
        </Box>
      </Box>
    )
  })

  // The dashboard follows the window at once: its boxes stretch in the first picture after a resize,
  // and statusline.cjs is asked for the exact drawing without waiting for its next turn.
  let side: Parameters<typeof dashboard>[3] = null
  // it is drawn again at every tick of its clock, so nothing is asked for or read twice
  let asked: { key: string; answer: ReturnType<typeof redraw> } | null = null
  let read = { text: '', rows: rowsOf('') }
  const memory = fresh()
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { text, maxRows, columns, isManaged } = e.props
    const width = columns + 4 // the window's, as statusline.cjs is told it; less while a pane stands beside
    if (e.surface !== 'terminal' || text === null || isManaged) return next(e)
    const madeFor = drawnFor(text)
    if (madeFor === null) return next(e) // some other status line
    const picked = await looks($)
    if (!has(picked, 'dashboard')) { const { Box } = $.ui.resolve(e); return <Box /> } // Claude Code has none of its own
    if (maxRows < 5) return next(e)
    let exact = text
    if (madeFor !== width) {
      const key = `${width} ${text}`
      if (asked?.key !== key) asked = { key, answer: redraw($, width) }
      exact = (await asked.answer) ?? text
    }
    if (read.text !== exact) read = { text: exact, rows: rowsOf(exact) }
    const pulse = await pulseNow($)
    const sight = has(picked, 'war') ? await warNow($) : null
    const rows = live(read.rows, memory, { ...pulse, ...(await eventsNow($)), isWorking: e.props.isWorking, outfit: await outfitNow($, picked), war: sight,
      asking: has(picked, 'needs') ? await askingNow($) : 0 })
    const drawn = dashboard($.ui.resolve(e), rows, columns, side, pulse.isMoving)
    if (drawn === null) return next(e)
    side = drawn.side
    return drawn.tree
  })

  // A recap is the one notice that stands right above the prompt for long, and it runs to the window's
  // edge, into the small ninja's rows. It breaks its lines a little earlier; its words stay as they are.
  on('session.append', { door: 'notice' }, async ($, e, next) => {
    const beside = has(await looks($), 'ninja') ? roomBeside(viewport) : 0
    if (e.message.name !== 'away_summary' || beside === 0) return next(e)
    const content = e.message.content.map(block => (block.type === 'text' && typeof block.text === 'string' ? { ...block, text: fold(block.text, beside - RECAP.length, beside - 2) } : block))
    return next({ ...e, message: { ...e.message, content } })
  }).catch(($, e, next) => next(e))
  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    const room = e.surface === 'terminal' && e.props.command === 'recap' && !e.props.isErrored && has(await looks($), 'ninja') ? roomBeside(e.viewport) : 0
    return room === 0 ? next(e) : next({ ...e, props: { ...e.props, text: fold(e.props.text, room - 5, room - 5) } })
  })

  // Your own prompts carry a torii red edge, so they are easy to find when you scroll back. It is laid
  // over the prompt mark, below the blank row the engine's drawing starts with.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const drawn = await next(e)
    const isMine = e.props.origin.kind === 'composer' || e.props.origin.kind === 'bridge'
    if (e.surface !== 'terminal' || !isMine || !has(await looks($), 'edge')) return drawn
    const { Box } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {drawn}
        <Box position="absolute" top={1} bottom={0} left={0} width={1} backgroundColor={C.torii} />
      </Box>
    )
  })

  // A code block opens with its language and a line that fades out. No side borders: they would
  // end up in what you copy.
  on('ui.render', { component: 'CodeBlock' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !e.props.isClosed || e.props.language === '' || !has(await looks($), 'code')) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Text wrap="truncate">
          <Text color={C.gold}>{CODE}  {e.props.language} </Text>
          {Array.from({ length: 10 }, (_, i) => <Text color={mix(C.line, C.base, i / 10)}>───</Text>)}
        </Text>
        {await next(e)}
      </Box>
    )
  })

  // The status line and the tip under it wrap before they reach the small ninja, and the chat ends a
  // row above its head, so words never touch it, not even in the picture in which they appear.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const columns = e.viewport?.isFullscreen === true ? e.viewport.columns : 0 // elsewhere there is no small ninja
    const picked = await looks($)
    const word = has(picked, 'words') ? working(e.props.word, columns > 0 && columns < BRIEF_BELOW, await busyNow($)) : e.props.word
    const drawn = await next({ ...e, props: { ...e.props, word } })
    if (columns < SEATED_FROM || !has(picked, 'ninja')) return drawn
    const { Box } = $.ui.resolve(e)
    return <Box flexDirection="column" paddingTop={1} paddingRight={SEAT}>{drawn}</Box>
  })

  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) =>
    has(await looks($), 'words') ? next({ ...e, props: { ...e.props, word: finished(e.props.word) } }) : next(e))

  on('ui.render', { component: 'Placeholder' }, async ($, e, next) =>
    has(await looks($), 'hints') ? next({ ...e, props: { ...e.props, text: example(e.props.sessionId, e.props.file) } }) : next(e))

  // `/clear` and `/resume`: what is kept for the talk goes with it, and some of it is wanted on
  on('session.end', async ($, e, next) => {
    const again = [
      e.reason === 'clear' ? await keepRoom($).catch(() => null) : null,
      await leaveTalk($, e.reason).catch(() => null),
    ]
    const ended = await next(e)
    if (again.some(takeUp => takeUp !== null))
      $.clock.after(ANEW_MS, () => {
        for (const takeUp of again) takeUp?.().catch(() => {})
      })
    return ended
  })

  // A quiet word for a new rank, the first prompt of a day in a streak, and a few round numbers.
  on('prompt.submit', async ($, e, next) => {
    sending($)
    if (e.origin?.kind === 'composer') await welcome($).catch(() => {}) // `claude --dojo` with a prompt
    const orders = await ordersFor($, e).catch(() => [])
    const result = await next(orders.length === 0 ? e : { ...e, context: [...(e.context ?? []), ...orders] })
    if (e.origin?.kind !== 'composer' || e.command !== undefined) return result
    try {
      const { streak, today, total } = await readStats($)
      note('prompts', total)
      note('streak', streak)
      const now = await $.clock.now()
      const day = dayOf(now, new Date(now).getTimezoneOffset())
      const { level, rank } = standing(total)
      const held = (await $.store.get('level')) as number | undefined
      if (held !== level) await $.store.set('level', level)
      const isTold = has(await looks($), 'toasts')
      if (isTold && held !== undefined && level > held) $.ui.toast(`${rank.kanji} You have risen to ${rank.name}.`)
      const seen = (await $.store.get('cheered')) as { day: number; at: number } | undefined
      const last = seen?.day === day ? seen.at : 0
      const reached = MILESTONES.findLast(n => today >= n) ?? 1
      if (reached > last) {
        await $.store.set('cheered', { day, at: reached })
        if (isTold && reached > 1) $.ui.toast(`${today} prompts today. The blade is sharp.`)
        else if (isTold && reached <= 1 && streak > 1) $.ui.toast(`Day ${streak} on the path. Good to see you.`)
      }
    } catch {
      // a missed cheer never gets in the way of a prompt
    }
    return result
  })
}
