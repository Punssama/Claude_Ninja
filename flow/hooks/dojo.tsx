import type { ClientModule } from 'claude-code'

import type { Choices, Hall, Hearts, Needs, OutfitName, Room, SeasonName } from '../types'
import { cards, HINT, standing } from './dojo/hall'
import { desk, follow, needs, open as openAsk, press, step } from './dojo/needs'
import type { Desk } from './dojo/needs'
import { beyond, page, spotAt, write } from './dojo/page'
import type { Page, Way } from './dojo/page'
import { chosen, companions, doors, isWhole, outfits, ROOMS, scrolls, season, seasonShown, settings } from './dojo/rooms'
import { parade, PARADE_ROWS } from './dojo/parade'
import { lengthOf, START } from './mascot/acts'
import type { Moment } from './mascot/acts'
import { SIZES } from './mascot/canvas'
import { born, drift } from './mascot/drift'
import type { Mote } from './mascot/drift'
import { filled } from './mascot/field'
import { runs } from './mascot/sprite'
import { C } from './paint'
import type { Tally } from './tally'
import { ticker } from './ticker'
import type { Ticker } from './ticker'
import { changed } from './taste'

const TICK_MS = 110 // the pace of the rest of the interface
const TOP = 2 // rows of the doors
const SECOND = 9, MINUTE = 545 // ticks
const LOOK = 13 // ticks between two looks who waits
const QUIET_MS = 660 // in which a pick has made its way there and back
const HINTS: Record<Room, string> = {
  companions: 'Up to three walk along · arrows and Enter, or a click',
  outfit: 'Arrows try it on · Enter wears it',
  season: 'It drifts by while Claude works · Enter picks it',
  scrolls: 'Counted as you work with Claude',
  hall: HINT,
  prompt: '',
  settings: 'Enter or a click switches it · kept for every session',
  needs: '↑↓ and Enter · a to allow, d to deny, then y · g goes there',
}

export type Props = {
  columns: number
  rows: number
  down: 2 | 3
  room: Room
  choices: Choices
  /** The season outside, and what to wear in it. */
  now: SeasonName
  outfit: OutfitName
  tally: Tally
  hearts: Hearts
  /** Whether Claude is at work, or has just finished, for who waits here. */
  claude: 'idle' | 'working' | 'done'
  /** What there is to tell of the training hall where the terminal shows no picture of it. */
  hall: Hall | null
  hasPicture: boolean
  /** Whether the Samurai colors are on; told in the settings. */
  isThemed?: boolean
  /** Who waits for the person, in their room; elsewhere only how many. */
  needs?: Needs
  waiting?: number
}
type Mind = {
  props: Props
  room: Room
  choices: Choices
  focus: string | null
  tick: number
  motes: Mote[]
  moment: Moment
  /** Ticks of its clock. */
  beats: number
  /** When something was last done here. */
  touchedAt: number
  desk: Desk
  page: Page
  clock: Ticker
}
const minds = new WeakMap<object, Mind>()
/** Right after an update of the mod it is still given what the version before had, maybe a room that is gone. */
const roomOf = ({ room }: Props): Room => (ROOMS.some(r => r.room === room) ? room : 'hall')

/** Where the arrow keys start in a room: at what is chosen. */
const first = (room: Room, { pets, outfit, season: sky }: Choices): string | null =>
  room === 'companions' ? `pet/${pets[0] ?? 'fox'}` : room === 'outfit' ? `outfit/${outfit}` : room === 'season' ? `season/${sky}` : room === 'settings' ? 'set/all' : null

const QUIET: Needs = { asks: [], now: 0, note: '', isOff: false }
/** The room as it looks now. */
function drawn(mind: Mind): Page {
  const { props, room, tick, focus, choices, motes, moment } = mind
  const on = page(props.columns, props.rows)
  const sight = { tick, down: props.down, focus, choices, now: props.now, tally: props.tally, hearts: props.hearts, motes, moment, ...(props.isThemed === undefined ? {} : { isThemed: props.isThemed }) }
  if (room === 'hall') { if (props.hall) cards(on, props.hall, tick, props.down, props.outfit, TOP) }
  else if (room === 'companions') {
    const free = companions(on, sight, TOP + 1)
    if (free >= PARADE_ROWS) parade(on, { tick, down: props.down, outfit: props.outfit, pets: choices.pets })
  } else if (room === 'settings') settings(on, sight, TOP + 1)
  else if (room === 'outfit') outfits(on, sight, TOP)
  else if (room === 'season') season(on, sight, TOP)
  else if (room === 'needs') {
    const all = props.needs ?? QUIET
    needs(on, { needs: all, desk: mind.desk, focus, time: Date.now() }, TOP)
    if (all.asks.length === 0 && props.rows - TOP - 4 >= PARADE_ROWS)
      parade(on, { tick, down: props.down, outfit: props.outfit, pets: choices.pets })
  }
  else scrolls(on, sight, TOP + 1)
  doors(on, room, focus, room === 'needs' ? props.needs?.asks.length : props.waiting)
  const foot = props.rows - 1
  if (room === 'hall') {
    if (props.hall) { const { text, color } = standing(props.hall, Date.now(), Math.floor(mind.beats / SECOND) % 2 === 0); write(on, 1, foot, text, { color }) }
    return on
  }
  const state = props.claude === 'working' ? { text: `${Math.floor(tick / 4) % 2 === 0 ? '✶' : '⋆'} Claude is working`, color: C.torii } : props.claude === 'done' ? { text: '✓ Claude is done', color: '#a6e3a1' } : { text: '', color: C.faint }
  write(on, 2, foot, HINTS[room], { color: C.line }, props.columns - 4 - [...state.text].length)
  write(on, props.columns - 1 - [...state.text].length, foot, state.text, { color: state.color })
  return on
}

// The dojo: one full page with its rooms. All of it is drawn here, so everybody in it can move; but for
// the picture of the training hall, which lies behind.
const Dojo: ClientModule<Props, number> = (props, surface) => {
  let mind = minds.get(surface)
  if (mind === undefined) {
    const made: Mind = { props, room: roomOf(props), choices: props.choices, focus: first(roomOf(props), props.choices), tick: 0, motes: [], moment: START, beats: 0, touchedAt: 0, desk: desk(), page: page(1, 1), clock: ticker(surface, () => pass()) }
    mind = made
    minds.set(surface, made)
    const redraw = () => surface.setState(made.tick)

    const enter = (room: Room) => {
      if (made.room === room) return
      made.room = room
      made.motes = []
      made.moment = START
      made.focus = first(room, made.choices)
      made.desk = desk()
      made.touchedAt = Date.now()
      surface.post({ kind: 'room', room })
      redraw()
    }
    const pick = (id: string | null) => {
      if (id === null) return
      const door = ROOMS.find(({ room }) => id === `room/${room}`)
      if (door) { enter(door.room); return }
      if (made.room === 'needs') { answer(id); return }
      const { isThemed } = made.props
      const change = chosen(id, isWhole({ choices: made.choices, ...(isThemed === undefined ? {} : { isThemed }) }))
      if (change === null) return
      made.choices = changed(made.choices, change)
      made.touchedAt = Date.now()
      if ('outfit' in change) made.moment = { act: 'cut', foe: 'bug', frame: 0 } // it shows off what it wears
      surface.post({ kind: 'choose', change })
      redraw()
    }

    const asks = () => made.props.needs?.asks ?? []
    /** The arrow keys or a click are on somebody in line: what they ask is opened. */
    const turnTo = (id: string | null) => {
      made.focus = id
      if (id?.startsWith('need/')) openAsk(made.desk, id.slice(5))
    }
    const answer = (id: string) => {
      const what = id.startsWith('say/') ? id.slice(4) : null
      if (what === null) {
        // chosen already, the next press leads to its answers
        const isOpen = made.desk.ask !== null && id === `need/${made.desk.ask}`
        turnTo(isOpen ? made.page.spots.find(s => s.id.startsWith('say/'))?.id ?? id : id)
      } else if (made.page.spots.some(s => s.id === id)) { // only what is there to be pressed
        const ask = made.desk.ask, said = press(made.desk, asks(), what, Date.now())
        // where it asks whether that is meant, Enter alone says no
        made.focus = made.desk.armed !== null ? 'say/no' : /^(?:yes|no)$/.test(what) ? `need/${ask}` : id
        made.touchedAt = Date.now()
        if (what === 'go') surface.post({ kind: 'goto', id: ask })
        else if (said !== null) surface.post({ kind: 'answer', id: ask, answer: said })
      }
      redraw()
    }

    const pass = () => {
      made.beats += 1
      if (made.room === 'needs') {
        // of two messages in one frame only the later arrives: an answer must not be the one that is lost
        if (made.beats % LOOK === 0 && Date.now() - made.touchedAt > QUIET_MS) surface.post({ kind: 'look' })
        if (asks().length > 0) { if (made.beats % SECOND === 0) redraw(); return }
      }
      if (made.room === 'hall') { // where there is a picture of it, only the doors are drawn here, and they stand still
        if (made.props.hall === null) return
        if (made.props.hall.claude === 'working' && made.beats % MINUTE === 0) surface.post({ kind: 'watched' })
        if (surface.isWindowFocused && made.beats % (surface.isMotionReduced ? SECOND : 2) === 0) { if (!surface.isMotionReduced) made.tick += 1; redraw() }
        return
      }
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      made.tick += 1
      const at = made.moment.frame + 1
      made.moment = at >= lengthOf(made.moment.act) ? START : { ...made.moment, frame: at }
      const falling = seasonShown({ focus: made.focus, choices: made.choices, now: made.props.now })
      if (made.room === 'season' && falling !== null) {
        made.motes = made.motes.filter(mote => drift(mote, falling, SIZES.small.columns, SIZES.small.rows, Math.random))
        while (made.motes.length < 14) made.motes.push(born(falling, SIZES.small.columns, SIZES.small.rows, Math.random, true))
      } else made.motes = []
      redraw()
    }

    surface.onKey(({ key }) => {
      const digit = ROOMS[Number(key) - 1]
      if (digit) { enter(digit.room); return }
      const isGo = key === 'return' || key === ' ' || key === 'space'
      if (made.room === 'hall') {
        if (key === 't') surface.post({ kind: 'light' })
        else if (key === 'y') surface.post({ kind: 'yard' })
        else if (key === 'd' || key === 'tab') surface.post({ kind: 'venue' })
        else if (key === 'left' || key === 'h') enter('scrolls')
        else if (key === 'right' || key === 'l') enter('settings')
        return
      }
      if (isGo) { pick(made.focus); return }
      if (made.room === 'needs') {
        const said = ({
          a: 'say/allow', d: 'say/deny', g: 'say/go', y: 'say/yes', n: 'say/no',
        } as Record<string, string>)[key]
        if (said !== undefined) { answer(said); return }
      }
      const way = ({ h: 'left', j: 'down', k: 'up', l: 'right' } as Record<string, Way>)[key] ?? (key as Way)
      if (!['up', 'down', 'left', 'right'].includes(way)) return
      const { spots } = made.page
      if (made.room === 'needs' && !made.focus?.startsWith('room/')) {
        turnTo(step(spots, made.focus, way, made.desk.ask))
        redraw()
        return
      }
      const isDoor = made.focus === null || made.focus.startsWith('room/')
      const here = isDoor ? `room/${made.room}` : made.focus
      const next = beyond(spots, here, way)
      // along the doors the arrows open them
      if (next?.startsWith('room/') && here?.startsWith('room/')) { const open = ROOMS.find(({ room }) => next === `room/${room}`); if (open) { enter(open.room); made.focus = `room/${open.room}` } }
      else if (made.room === 'needs') turnTo(next)
      else made.focus = next
      redraw()
    })

    surface.onPointer(event => {
      const under = event.type === 'leave' ? null : spotAt(made.page.spots, event.x, event.y)
      if (event.type === 'down') { if (under !== null) pick(under); return }
      if (event.type !== 'move' || under === null || under === made.focus) return
      made.focus = under
      redraw()
    })
  }
  // what comes back of a pick made here is older than the next one; anything else is news
  const isNews = Date.now() - mind.touchedAt > QUIET_MS
  if (isNews && JSON.stringify(props.choices) !== JSON.stringify(mind.props.choices)) mind.choices = props.choices
  if (isNews && props.room !== mind.props.room && roomOf(props) !== mind.room) Object.assign(mind, { room: roomOf(props), focus: first(roomOf(props), mind.choices), motes: [] })
  mind.props = props
  if (mind.room === 'needs') {
    const isGone = follow(mind.desk, props.needs?.asks ?? [])
    if (isGone && !mind.focus?.startsWith('room/')) mind.focus = null
    else if (mind.focus === null && mind.desk.ask !== null) mind.focus = `need/${mind.desk.ask}`
  }
  mind.page = drawn(mind)
  // beside a picture of the hall there is nothing here that moves
  mind.clock.pace(mind.room === 'hall' && props.hasPicture ? null : TICK_MS)

  const { Box, Text } = surface.elements
  const { sheet } = mind.page, rows = mind.room === 'hall' && props.hasPicture ? sheet.slice(0, TOP) : sheet
  return (
    <Box flexDirection="column" width={props.columns} height={rows.length}>
      {rows.map(row => (row.every(cell => cell === null) ? <Text> </Text> : (
        <Text wrap="truncate">
          {runs(filled(row)).map(({ text, ...look }) => <Text {...look}>{text}</Text>)}
        </Text>
      )))}
    </Box>
  )
}

export default Dojo
