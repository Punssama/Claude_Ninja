// The way into the dojo: /dojo opens it on a full page, and what is picked there is kept.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Hall, Room } from '../types'
import { arrived, DOCK, PAGE } from './arrive'
import { choose, picks, recall } from './choices'
import { ASIDE, HINT, PLAIN_HINT, plates } from './dojo/hall'
import { ROOMS } from './dojo/rooms'
import {
  blankNow, calmHall, cancelHall, dragHall, dropHall, enterHall, goHome, hallNow, holdHall, inkNow,
  keepHall, leaveHall, noteHall, PANE as DOJO, pointHall, restEasel, showArea, showVenue, tabsNow, touchHall, turnLight,
} from './hall'
import type { Answer } from './hall/asks'
import { nameOf } from './hall/clans'
import { leaveBeside, standBeside } from './beside'
import { openNow } from './hall/guests'
import { askingNow, goTo } from './alert'
import { stopping } from './hall/stop'
import type { Hand } from './touch'
import { news } from './hall/deeds'
import type { Show } from './hall/show'
import { claudeNow, heartsNow, note, pet, tallied } from './mascots'
import { answerNeed, goToNeed, lookNeeds, needsNow } from './needs'
import { C } from './paint'
import { stir } from './pulse'
import { roomNow, seated, seatOf, STRIP } from './seat'
import { has } from './taste'
import type { Change } from './taste'
import { dotsDown } from './terminal'
import { openWar } from './war'
import { outfitNow, seasonNow } from './today'

const ROOM = { plugin: 'flow', key: 'room' } as const
const room = atom(ROOM, 'companions' as Room)
const SAMURAI = 'custom:samurai'
const STOCK = 'dark' // the colors Claude Code starts with
const PICKER_MS = 300 // for the dojo to be gone before the picker takes its place

/** Whether the Samurai colors are on. */
async function isThemedNow($: EngineInterface): Promise<boolean> {
  const rows = await $.config.list().catch(() => [])
  return rows.find(row => row.key === 'theme')?.value === SAMURAI
}
/** Claude Code's own colors again, where ours were on. */
async function undye($: EngineInterface): Promise<void> {
  if (await isThemedNow($)) await $.config.set({ key: 'theme', value: STOCK })
}
/** A custom theme cannot be set from here: Claude Code's own picker is opened for it. */
async function dye($: EngineInterface): Promise<void> {
  await $.ui.close({ id: DOJO })
  leaveHall()
  seated($, 'none')
  $.ui.toast('Choose "Samurai" in this list to put its colors back on.')
  $.clock.after(PICKER_MS, () => { $.command.run({ command: 'theme' }).catch(() => {}) })
}

/** What may follow the command, by its first letters. */
const DOORS: readonly [RegExp, Room][] = [
  [/^(?:dojo|hall|watch|train|work|run|v[oõ]|武|道)/, 'hall'], [/^(?:prompt|chat|ask|h[oỏ]i|nh[aậ]p|問|dock|side|gh[eé]p)/, 'prompt'], [/^(?:comp|pet|friend)/, 'companions'], [/^(?:out|dress|wear)/, 'outfit'], [/^(?:sea|weather)/, 'season'], [/^(?:scr|ach)/, 'scrolls'], [/^(?:sett|conf|opt|toggle|c[aà]i|設)/, 'settings'],
  [/^(?:need|wait|noti|duy[eệ]t|ch[oờ]|用)/, 'needs'],
]
const ABOVE = 2, BELOW = 1 // rows of the dojo's doors, and of what stands under the hall
const DOCK_BELOW = 2 // docked, how the work goes and how to ask another window
const CLOSING = /^(?:close|hide|off|quit|[dđ][oó]ng)\b/
const OUTSIDE = /^(?:yard|garden|outdoor|s[aâ]n|v[uư][oờ]n|庭)/ // the hall, seen from the yard
/** The rooms where the hall is alive. */
/**
 * Clearing the talk forgets which room was open, while the dojo still stands beside the prompt. Gives
 * what opens it again in the new talk.
 */
export async function keepRoom($: EngineInterface): Promise<() => Promise<void>> {
  const open = await read($, room)
  return () => update($, room, () => open).then(() => {})
}
const isLive = (open: Room) => open === 'hall' || open === 'prompt'

// The words on the picture are new in every drawing. One that stayed as it was would not be written again
// where the picture under it is, and vanish.
let drawings = 0

/** What the line under the hall is told: the state of things, without the names in the picture. */
export const stateOf = ({ claude, needs, used, startedAt, endedAt, helpers, windows, working, area, outside, war }: Hall) =>
  ({ claude, needs, used, startedAt, endedAt, helpers, windows, working, area, outside, ...(war ? { war } : {}) })

/** A click on somebody or something in the hall. */
async function clicked($: EngineInterface, column: number, row: number): Promise<void> {
  const hit = touchHall(column, row)
  if (hit === null) return
  if ('door' in hit) showArea($)
  else if ('pet' in hit) await pet($, hit.pet)
  // another window's ninja was clicked: one that needs the person takes them there; for the others the words
  // for it are begun in the prompt box, where nothing stands yet
  else if (await answered($, hit.window)) return
  else if ((await $.prompt.read()).text === '') {
    await $.prompt.fill({ text: `/tell ${hit.window} `, mode: 'replace' })
    if ((await roomNow($)) !== 'prompt') $.ui.toast(`/tell ${hit.window} stands in your prompt: press Esc to write it.`)
  }
}

/** Goes to that window if it is waiting for the person, and says whether it went. */
async function answered($: EngineInterface, window: number): Promise<boolean> {
  if (!has(await recall($), 'alert')) return false
  const { sessions, numbers } = await openNow($)
  const session = sessions.find(s => numbers.get(s.id) === window)
  return session?.status === 'waiting' && goTo($, session)
}

/** Ends the session whose ninja was put out of the door. */
async function sendOut($: EngineInterface, id: string): Promise<void> {
  const { own, sessions, numbers, isWindows } = await openNow($)
  const session = sessions.find(s => s.id === id && s.id !== own)
  if (session === undefined) return
  const argv = stopping(session, isWindows), name = `${numbers.get(id) ?? ''} ${nameOf(session)}`.trim()
  const isDone = argv !== null && await $.process.run(argv, { timeoutMs: 15_000 })
    .then(done => done.exitCode === 0, () => false)
  if (!isDone) keepHall(id)
  // the toast is for the dock; on a full page it is the line in the hall that is seen
  noteHall(isDone ? `Stopped ${name} · claude --resume keeps its talk` : `Could not stop ${name}`, !isDone)
  $.ui.toast(isDone ? `Stopped ${name}. Its talk is kept: claude --resume` : `Could not stop ${name}.`)
}

// the pointer's messages are worked through one after another, each against what the last one left
let pointing: Promise<unknown> = Promise.resolve()
let pressed = { n: 0, isDone: true }
let pointedAt: string | null = null

/** What the pointer has done since the last message, however many were lost between. */
async function handled($: EngineInterface, hand: Hand | null, over: string | null): Promise<void> {
  if (hand !== null && hand.n !== pressed.n) {
    if (!pressed.isDone) await cancelHall($)
    pressed = { n: hand.n, isDone: false }
    // on a window's ninja it may yet become a carrying; anything else answers at once
    if (!(await holdHall($, hand.from.x, hand.from.y))) {
      pressed.isDone = true
      await clicked($, hand.from.x, hand.from.y)
    }
  }
  if (hand !== null && !pressed.isDone) {
    if (hand.isMoved && (await dragHall($, hand.at.x, hand.at.y)) === 'own') {
      noteHall('That is the window you are in: /exit closes it', true)
      $.ui.toast('This is the window you are in: /exit closes it.')
    }
    if (hand.isUp) {
      pressed.isDone = true
      const dropped = await dropHall($)
      if (dropped === 'click') await clicked($, hand.at.x, hand.at.y)
      else if (dropped !== null) await sendOut($, dropped.stop)
    }
  }
  if (over !== pointedAt) {
    pointedAt = over
    await pointHall($, over)
  }
}

// how often the dojo was closed: a drawing that began before that says nothing of where it stands now
let closings = 0

/** Opens the dojo, as what stands behind its command says. */
async function enter($: EngineInterface, typed: string): Promise<{ text?: string; isTextDisplayOnly?: true }> {
  const args = typed.trim().normalize('NFC').toLowerCase()
  const war = /^(?:war|chi[eế]n|戦|軍)(?:\s+([\s\S]*))?$/i.exec(typed.trim().normalize('NFC'))
  if (war !== null) return openWar($, war[1] ?? '')
  if (CLOSING.test(args)) {
    await leaveBeside($)
    await $.ui.close({ id: DOJO })
    leaveHall()
    seated($, 'none')
    return {}
  }
  const isOut = OUTSIDE.test(args)
  const asked = isOut ? 'hall' : DOORS.find(([word]) => word.test(args))?.[1]
  // while Claude or a helper of its works, that is what there is to see; and from the dock, the hall
  const now = await roomNow($), isBusy = (await claudeNow($)) === 'working' || news.helpers.size > 0
  const to = asked ?? (isBusy || now === 'prompt' ? 'hall' : now)
  if (to === 'prompt' && await standBeside($)) {
    // it has a pane of the terminal's own: the one in here is not needed
    await arrived($)
    await $.ui.close({ id: DOJO })
    leaveHall()
    seated($, 'none')
    await restEasel($)
    return {}
  }
  if (to === 'needs') await lookNeeds($, '')
  await update($, room, () => to)
  await arrived($)
  goHome() // where a war is on here, that is what is seen first
  showArea($, isOut ? 1 : 0)
  if (isLive(to)) await enterHall($)
  const { isPlaced } = await $.ui.open(to === 'prompt' ? DOCK : PAGE)
  if (isPlaced) return {}
  leaveHall()
  return { text: 'The dojo needs a window to open in.', isTextDisplayOnly: true }
}

export function gate(on: On): void {
  on('command.run', { command: DOJO }, ($, e) => enter($, e.args))
  on('command.run', { command: 'needs' }, $ => enter($, 'needs'))
  on('ui.close', async ($, e, next) => {
    if (e.id === DOJO) closings += 1
    const closed = await next(e)
    if (e.id === DOJO) { closings += 1; seated($, 'none') }
    return closed
  })

  on('ui.render', { component: 'Pane', requestId: DOJO }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>The ninja and its companions live in the terminal. Open the dojo there.</Text>
    }
    const { Box, Button, Client, Image, Text } = $.ui.resolve(e), before = closings
    const choices = (await picks($)) ?? await recall($)
    const { bodyColumns: columns, scroll: { bodyRows: rows }, placement } = e.props
    const open = await roomNow($), isDock = open === 'prompt'
    const seat = seatOf(placement, rows)
    if (before === closings) seated($, seat)
    if (seat === 'strip') {
      const { kanji, name } = ROOMS.find(r => r.room === open) ?? { kanji: '道場', name: 'Dojo' }, isWorking = (await claudeNow($)) === 'working'
      return (
        <Button key="back" label="Back into the dojo" plain onPress={async () => { await $.ui.open(isDock ? DOCK : PAGE) }}>
          <Box flexDirection="column" width={columns - 1} height={STRIP}>
            <Text wrap="truncate"><Text bold color={C.torii}>{kanji} {name}</Text><Text color={isWorking ? C.gold : C.faint}>{isWorking ? ' · Claude is back at work' : ' · Claude rests'}</Text></Text>
            <Text wrap="truncate" bold color={C.text}>▸ Click here to go back in</Text>
            <Text wrap="truncate" color={C.faint}>{isWorking ? 'or press ctrl+x tab · it goes away when Claude is done' : 'or press ctrl+x tab · × closes it'}</Text>
          </Box>
        </Button>
      )
    }
    drawings += 1
    // the dock is nothing but the hall and the line under it; the page has its doors above
    const tabs = isLive(open) ? tabsNow() : [], over = tabs.length > 0 ? 1 : 0
    const area = isDock
      ? { x: 0, y: 0, columns, rows: rows - DOCK_BELOW }
      : { x: 0, y: ABOVE + over, columns, rows: rows - ABOVE - over - BELOW }
    const { show: picture, words } = isLive(open) ? await hallNow($, area.columns, area.rows, isDock) : { show: null as Show | null, words: null }
    // The hall is a wall of small pictures with words on them. No client that draws by itself may lie over
    // it, for the region of one is wiped before each drawing: so the doors above and the line below are two
    // of their own, and what hears the pointer between them never draws.
    // the picture keeps its shape, so a margin may be left around it; docked, it stands at the top
    const frame = picture === null ? null : { x: area.x + picture.left, y: area.y + (isDock ? 0 : picture.top), columns: picture.size.columns, rows: picture.size.rows }
    const ink = words === null ? null : inkNow(words)
    const spots = (words?.labels ?? [])
      .map(({ id, x, y, columns: wide, spot }) => ({ id, x, y, columns: wide, spot }))
    const blank = blankNow()
    const touch = frame === null ? null : (
      <Box position="absolute" top={0} left={0} width={frame.columns} height={frame.rows}>
        <Client
          key="touch" module="./touch.tsx" props={{ columns: frame.columns, rows: frame.rows, spots }}
          width={frame.columns} height={frame.rows}
        />
      </Box>
    )
    const hall = picture === null || words === null || frame === null ? null : blank !== null ? (
      <Box
        position="absolute" top={frame.y} left={frame.x} width={frame.columns} height={frame.rows}
        flexDirection="column"
      >
        {Array.from({ length: frame.rows }, () => (
          <Text wrap="truncate" color={blank.color}>{blank.row}</Text>
        ))}
        {touch}
      </Box>
    ) : ink !== null ? (
      <Box position="absolute" top={frame.y} left={frame.x} width={frame.columns} height={frame.rows}>
        {ink.map(({ y, ...band }, i) => (
          <Box position="absolute" top={y} left={0} width={frame.columns} height={band.rows}>
            <Client
              key={`ink${i}`} module="./ink.tsx" props={{ columns: frame.columns, ...band }}
              width={frame.columns} height={band.rows}
            />
          </Box>
        ))}
        {touch}
      </Box>
    ) : (
      <Box position="absolute" top={frame.y} left={frame.x} width={frame.columns} height={frame.rows} flexDirection="column">
        {picture.grid.map(line => <Box>{line.map(tile => <Image key={tile.key} columns={tile.columns} rows={tile.rows} alt=" " source={{ png: tile.png }} />)}</Box>)}
        {plates(words).map(({ x, y, columns: wide, text, isBold, ...look }, i) => (
          <Box key={`${drawings}/${i}`} position="absolute" top={y} left={x} width={wide} height={1}><Text {...look} bold={isBold}>{text}</Text></Box>
        ))}
        <Box position="absolute" top={0} left={0} width={frame.columns} height={frame.rows}>
          <Client key="touch" module="./touch.tsx" props={{ columns: frame.columns, rows: frame.rows, spots }} width={frame.columns} height={frame.rows} />
        </Box>
      </Box>
    )
    const foot = (top: number, hint: string) => (words === null ? null : (
      <Box position="absolute" top={top} left={0} width={columns} height={BELOW}>
        <Client key="foot" module="./foot.tsx" props={{ columns, hall: stateOf(words), hint }} width={columns} height={BELOW} />
      </Box>
    ))
    // where there is more than one dojo: docked in place of the hint, on the page over the hall
    const ways = (top: number, hint: string) => (
      <Box position="absolute" top={top} left={1} width={columns - 1} height={1}>
        <Client
          key="venues" module="./venues.tsx" props={{ columns: columns - 1, tabs, hint }}
          width={columns - 1} height={1}
        />
      </Box>
    )
    if (isDock) {
      const below = (frame?.rows ?? area.rows) + BELOW
      return (
        <Box width={columns} height={rows} flexDirection="column">
          {hall ?? (
            <Box flexDirection="column" height={area.rows}>
              {(words?.crew ?? []).slice(0, area.rows).map(one => <Text wrap="truncate">{one.text}</Text>)}
            </Box>
          )}
          {foot(frame?.rows ?? area.rows, '')}
          {tabs.length > 0 ? ways(below, 'click: another dojo') : <Box
            position="absolute" top={below} left={1} width={columns - 1} height={1}
          >
            <Text wrap="truncate" color={C.faint}>{(words?.windows ?? 1) <= 1 ? '/dojo: every room · /dojo close: put the hall away' : picture === null ? '/tell <n> <message> asks another window · /plist stops one' : has(choices, 'send') ? 'drag a ninja out of the door to stop it · /tell <n> <message>' : '/tell <number> <message> asks another window · or click its ninja'}</Text>
          </Box>}
        </Box>
      )
    }
    const claude = await claudeNow($)
    // without a picture everything is drawn by one client, which nothing may lie on: the tabs go
    // under it
    const inside = picture === null ? rows - over : ABOVE
    const props = {
      columns, rows: picture === null ? inside : rows, down: await dotsDown($), room: open, choices, now: await seasonNow($), outfit: await outfitNow($, choices), tally: await tallied($), hearts: await heartsNow($), claude,
      hall: open === 'hall' && picture === null ? words : null, hasPicture: picture !== null,
      ...(open === 'settings' ? { isThemed: await isThemedNow($) } : {}),
      ...(open === 'needs' ? { needs: await needsNow($) } : { waiting: await askingNow($) }),
    }
    return (
      <Box width={columns} height={rows}>
        <Box position="absolute" top={0} left={0} width={columns} height={inside}>
          <Client
            key="dojo" autoFocus module="./dojo.tsx" props={props} width={columns} height={inside}
          />
        </Box>
        {tabs.length > 0 ? ways(picture === null ? inside : ABOVE, 'd: next dojo') : null}
        {hall}
        {picture === null ? null : foot(rows - BELOW, seat !== 'page' ? ASIDE : has(choices, 'send') ? HINT : PLAIN_HINT)}
      </Box>
    )
  })

  on('ui.message', { element: ['dojo', 'touch', 'foot', 'venues'] }, async ($, e, next) => {
    const data = e.data as { kind: 'room'; room: Room } | { kind: 'choose'; change: Change }
      | { kind: 'venue'; id?: string }
      | { kind: 'hand'; hand: Hand | null; on: string | null } | { kind: 'light' } | { kind: 'yard' } | { kind: 'watched' } | { kind: 'calm'; is: boolean }
      | { kind: 'look' } | { kind: 'goto'; id: string } | { kind: 'answer'; id: string; answer: Answer }
    if (data.kind === 'room') {
      if (isLive(data.room)) await enterHall($); else leaveHall()
      if (data.room === 'needs') await lookNeeds($, '')
      await update($, room, () => data.room)
    } else if (data.kind === 'choose') {
      if ('theme' in data.change) { if (await isThemedNow($)) await undye($); else await dye($) }
      else {
        await choose($, data.change)
        if ('everything' in data.change) {
          if (!data.change.everything) await undye($)
          else if (!(await isThemedNow($))) $.ui.toast('For the Samurai colors too, pick "Samurai" in /theme.')
        }
      }
      $.ui.invalidate('ui.render') // a switch changes what Claude Code draws, too
      await stir($, 3000)
    }
    else if (data.kind === 'hand') await (pointing = pointing.then(() => handled($, data.hand, data.on)).catch(() => {}))
    else if (data.kind === 'venue') showVenue($, data.id)
    else if (data.kind === 'look') await lookNeeds($)
    else if (data.kind === 'goto') await goToNeed($, data.id)
    else if (data.kind === 'answer') await answerNeed($, data.id, data.answer)
    else if (data.kind === 'light') turnLight($)
    else if (data.kind === 'yard') showArea($)
    else if (data.kind === 'watched') note('watched')
    else if (data.kind === 'calm') calmHall(data.is)
    return next(e)
  })
}
