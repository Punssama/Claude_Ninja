// The way into the dojo: /dojo opens it on a full page, and what is picked there is kept.
import { atom, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Hall, Room } from '../types'
import { arrived, chatNow, PAGE, refresh, send } from './chat'
import { choose, picks, recall } from './choices'
import { split } from './dojo/chat'
import { ASIDE, HINT, plates } from './dojo/hall'
import { ROOMS } from './dojo/rooms'
import { calmHall, enterHall, hallNow, leaveHall, PANE as DOJO, pointHall, touchHall, turnLight } from './hall'
import { news } from './hall/deeds'
import { claudeNow, heartsNow, note, pet, tallied } from './mascots'
import { C } from './paint'
import { stir } from './pulse'
import { roomNow, seated, seatOf, STRIP } from './seat'
import type { Change } from './taste'
import { dotsDown } from './terminal'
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
  [/^(?:dojo|hall|watch|train|work|run|v[oõ]|武|道)/, 'hall'], [/^(?:prompt|chat|ask|h[oỏ]i|nh[aậ]p|問)/, 'prompt'], [/^(?:comp|pet|friend)/, 'companions'], [/^(?:out|dress|wear)/, 'outfit'], [/^(?:sea|weather)/, 'season'], [/^(?:scr|ach)/, 'scrolls'], [/^(?:sett|conf|opt|toggle|c[aà]i|設)/, 'settings'],
]
const ABOVE = 2, BELOW = 1 // rows of the dojo's doors, and of what stands under the hall
const FIELD_ROWS = 4 // the prompt field with its border
/** The rooms where the hall is alive. */
const isLive = (open: Room) => open === 'hall' || open === 'prompt'

// The words on the picture are new in every drawing. One that stayed as it was would not be written again
// where the picture under it is, and vanish.
let drawings = 0

/** What the line under the hall is made of. */
const stateOf = ({ claude, needs, used, startedAt, endedAt, helpers, guests }: Hall) => ({ claude, needs, used, startedAt, endedAt, helpers, guests })

export function gate(on: On): void {
  on('command.run', { command: DOJO }, async ($, e) => {
    const asked = DOORS.find(([word]) => word.test(e.args.trim().normalize('NFC').toLowerCase()))?.[1]
    // while Claude or a helper of its works, that is what there is to see
    const now = await roomNow($), isBusy = (await claudeNow($)) === 'working' || news.helpers.size > 0
    const to = asked ?? (isBusy && now !== 'prompt' ? 'hall' : now)
    await update($, room, () => to)
    await arrived($)
    if (isLive(to)) await enterHall($)
    await refresh($)
    const { isPlaced } = await $.ui.open(PAGE)
    if (isPlaced) return {}
    leaveHall()
    return { text: 'The dojo needs a window to open in.', isTextDisplayOnly: true }
  })
  on('ui.close', async ($, e, next) => {
    const closed = await next(e)
    if (e.id === DOJO) seated($, 'none')
    return closed
  })

  on('ui.render', { component: 'Pane', requestId: DOJO }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>The ninja and its companions live in the terminal. Open the dojo there.</Text>
    }
    const { Box, Button, Client, Image, Input, Text } = $.ui.resolve(e)
    const choices = (await picks($)) ?? await recall($)
    const { bodyColumns: columns, scroll: { bodyRows: rows }, placement } = e.props
    const open = await roomNow($)
    const seat = seatOf(placement, rows)
    seated($, seat)
    if (seat === 'strip') {
      const { kanji, name } = ROOMS.find(r => r.room === open) ?? { kanji: '道場', name: 'Dojo' }, isWorking = (await claudeNow($)) === 'working'
      return (
        <Button key="back" label="Back into the dojo" plain onPress={async () => { await $.ui.open(PAGE) }}>
          <Box flexDirection="column" width={columns - 1} height={STRIP}>
            <Text wrap="truncate"><Text bold color={C.torii}>{kanji} {name}</Text><Text color={isWorking ? C.gold : C.faint}>{isWorking ? ' · Claude is back at work' : ' · Claude rests'}</Text></Text>
            <Text wrap="truncate" bold color={C.text}>▸ Click here to go back in</Text>
            <Text wrap="truncate" color={C.faint}>{isWorking ? 'or press ctrl+x tab · it goes away when Claude is done' : 'or press ctrl+x tab · × closes it'}</Text>
          </Box>
        </Button>
      )
    }
    drawings += 1
    // the hall fills its own tab; in the prompt tab it shares the pane with a small window
    const wished = open === 'prompt' ? split(columns, rows, ABOVE, true) : null
    const area = wished === null ? { x: 0, y: ABOVE, columns, rows: rows - ABOVE - BELOW } : wished.hall
    const { show: picture, words } = isLive(open) && area !== null ? await hallNow($, area.columns, area.rows) : { show: null, words: null }
    const parts = wished !== null && picture === null ? split(columns, rows, ABOVE, false) : wished
    const under = parts === null ? (picture === null ? null : { x: 0, y: rows - BELOW, columns, rows: BELOW }) : picture === null ? null : parts.foot
    const claude = await claudeNow($)
    const props = {
      columns, rows, down: await dotsDown($), room: open, choices, now: await seasonNow($), outfit: await outfitNow($, choices), tally: await tallied($), hearts: await heartsNow($), claude,
      hall: open === 'hall' && picture === null ? words : null, hasPicture: picture !== null,
      ...(open === 'settings' ? { isThemed: await isThemedNow($) } : {}),
    }
    const doors = parts === null && picture === null ? rows : ABOVE
    const status = under === null ? 1 : 0
    const lines = parts === null ? [] : await chatNow($, parts.chat.columns - 1, parts.chat.rows - FIELD_ROWS - status, news.needs)
    // The hall is a wall of small pictures with words on them. No client that draws by itself may lie over
    // it, for the region of one is wiped before each drawing: so the doors above and the line below are two
    // of their own, and what hears the pointer between them never draws.
    return (
      <Box width={columns} height={rows}>
        <Box position="absolute" top={0} left={0} width={columns} height={doors}>
          <Client key="dojo" {...(open === 'prompt' ? {} : { autoFocus: true as const })} module="./dojo.tsx" props={props} width={columns} height={doors} />
        </Box>
        {picture === null || words === null || area === null ? null : (
          <Box position="absolute" top={area.y} left={area.x} width={area.columns} height={area.rows} flexDirection="column">
            {picture.grid.map(line => <Box>{line.map(tile => <Image key={tile.key} columns={tile.columns} rows={tile.rows} alt=" " source={{ png: tile.png }} />)}</Box>)}
            {plates(words, area.columns).map(({ x, y, columns: wide, text, isBold, ...look }, i) => (
              <Box key={`${drawings}/${i}`} position="absolute" top={y} left={x} width={wide} height={1}><Text {...look} bold={isBold}>{text}</Text></Box>
            ))}
            <Box position="absolute" top={0} left={0} width={area.columns} height={area.rows}>
              <Client key="touch" module="./touch.tsx" props={{ columns: area.columns, rows: area.rows, spots: words.labels.map(({ id, x, y, columns: wide, spot }) => ({ id, x, y, columns: wide, spot })) }} width={area.columns} height={area.rows} />
            </Box>
          </Box>
        )}
        {under === null || words === null ? null : (
          <Box position="absolute" top={under.y} left={under.x} width={under.columns} height={under.rows}>
            <Client key="foot" module="./foot.tsx" props={{ columns: under.columns, hall: stateOf(words), hint: seat !== 'page' ? ASIDE : parts === null ? HINT : 'Esc: back to Claude' }} width={under.columns} height={under.rows} />
          </Box>
        )}
        {parts === null ? null : (
          <Box position="absolute" top={parts.chat.y} left={parts.chat.x} width={parts.chat.columns} height={parts.chat.rows} flexDirection="column">
            <Box flexDirection="column" justifyContent="flex-end" height={parts.chat.rows - FIELD_ROWS - status}>
              {lines.length === 0
                ? <Text wrap="truncate" color={C.faint}>Ask Claude something below: the ninja acts it out.</Text>
                : lines.map(line => <Text wrap="truncate" color={line.color} bold={line.isBold === true}>{line.text === '' ? ' ' : line.text}</Text>)}
            </Box>
            {status === 0 ? null : <Text wrap="truncate" color={claude === 'working' ? C.gold : C.faint}>{claude === 'working' ? '✶ Claude is working' : claude === 'done' ? '✓ Claude is done' : 'Claude rests'}</Text>}
            <Box borderStyle="round" borderColor={claude === 'working' ? C.gold : C.torii} width={parts.chat.columns} height={FIELD_ROWS} flexDirection="column">
              <Input key="say" label="❯ " rows={FIELD_ROWS - 2} autoFocus value="" submitLabel="send" placeholder={news.needs !== null ? 'Press Esc to answer Claude first' : claude === 'working' ? 'Say more while Claude works…' : 'Give Claude a task, or a /command…'} onSubmit={async value => { await send($, value) }} />
            </Box>
          </Box>
        )}
      </Box>
    )
  })

  on('ui.message', { element: ['dojo', 'touch', 'foot'] }, async ($, e, next) => {
    const data = e.data as { kind: 'room'; room: Room } | { kind: 'choose'; change: Change } | { kind: 'touch'; x: number; y: number } | { kind: 'point'; id: string | null } | { kind: 'light' } | { kind: 'watched' } | { kind: 'calm'; is: boolean }
    if (data.kind === 'room') {
      if (isLive(data.room)) await enterHall($); else leaveHall()
      await update($, room, () => data.room)
      if (data.room === 'prompt') { await refresh($); $.ui.focus({ requestId: DOJO, key: 'say' }).catch(() => {}) }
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
    else if (data.kind === 'touch') { const name = touchHall(data.x, data.y); if (name !== null) await pet($, name) }
    else if (data.kind === 'point') await pointHall($, data.id)
    else if (data.kind === 'light') turnLight($)
    else if (data.kind === 'watched') note('watched')
    else if (data.kind === 'calm') calmHall(data.is)
    return next(e)
  })
}
