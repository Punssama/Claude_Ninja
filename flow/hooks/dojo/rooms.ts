// The rooms of the dojo beside the training hall: who walks along, what the ninja wears, what drifts through
// the window, and the scrolls it has earned. Each draws itself on a page and says what can be chosen.
import type { Choices, Feature, Hearts, OutfitName, PetName, Room, SeasonName } from '../../types'
import { HEART, HOLLOW, MOST_HEARTS, ROSE } from '../bond'
import { picture as actPicture } from '../mascot/acts'
import type { Moment } from '../mascot/acts'
import type { Canvas, Dye } from '../mascot/canvas'
import { SIZES } from '../mascot/canvas'
import { looked } from '../mascot/drift'
import type { Mote } from '../mascot/drift'
import { arrival, figure, pictured } from '../mascot/field'
import { OUTFIT_NAMES, OUTFITS } from '../mascot/outfits'
import { PET, PET_NAMES, PETS } from '../mascot/pets'
import { apart, painted } from '../mascot/sprite'
import { C, gradient } from '../paint'
import { SEASON_NAMES, SEASONS } from '../season'
import { isEarned, SCROLLS } from '../tally'
import type { Tally } from '../tally'
import { FEATURES, has, isAllOff, isAllOn } from '../taste'
import type { Change } from '../taste'
import { bar, draw, fleck, frame, shade, widthOf, write } from './page'
import type { Page } from './page'

export const ROOMS: readonly { room: Room; kanji: string; name: string }[] = [
  { room: 'companions', kanji: '仲間', name: 'Companions' },
  { room: 'outfit', kanji: '装束', name: 'Outfit' },
  { room: 'season', kanji: '季節', name: 'Season' },
  { room: 'scrolls', kanji: '巻物', name: 'Scrolls' },
  { room: 'hall', kanji: '道場', name: 'Dojo' },
  { room: 'settings', kanji: '設定', name: 'Settings' },
  { room: 'needs', kanji: '用件', name: 'Needs' },
]
const LIT = '#2b3048' // behind what the pointer or the arrow keys are on
const STAGE = SIZES.small

export type Sight = {
  tick: number
  down: 2 | 3
  /** The place the pointer or the arrow keys are on. */
  focus: string | null
  choices: Choices
  /** The season outside. */
  now: SeasonName
  tally: Tally
  hearts: Hearts
  motes: readonly Mote[]
  /** What the ninja in the dressing room is doing. */
  moment: Moment
  /** Whether the Samurai colors are on. */
  isThemed?: boolean
}

/** The doors, the open one lit. Two rows. `waiting`: how many ask for the person behind theirs. */
export function doors(on: Page, open: Room, focus: string | null, waiting = 0): void {
  const { columns } = on
  // in full, by name alone, or with only the open one by name
  const labels = [
    ROOMS.map(({ kanji, name }) => `${kanji} ${name}`), ROOMS.map(({ name }) => name), ROOMS.map(({ room, kanji, name }) => (room === open ? name : kanji)),
  ].map(all => all.map((label, i) => (ROOMS[i]?.room === 'needs' && waiting > 0 ? `${label} ${waiting}` : label)))
  const fits = labels.find(all => all.reduce((n, label) => n + widthOf(label) + 5, 0) <= columns) ?? labels[2]!
  let x = 0
  write(on, 0, 1, '─'.repeat(columns), { color: C.line })
  ROOMS.forEach(({ room }, i) => {
    const isOpen = room === open, id = `room/${room}`
    const label = fits[i] ?? ''
    const from = x
    x = write(on, x + 1, 0, `${i + 1} `, { color: isOpen ? C.gold : C.line })
    x = write(on, x, 0, label, isOpen ? { color: C.text, bold: true }
      : { color: focus === id ? C.text : room === 'needs' && waiting > 0 ? C.sakura : C.faint })
    on.spots.push({ id, x: from, y: 0, columns: x - from + 1, rows: 2 })
    if (isOpen) for (let c = from; c <= x; c++) write(on, c, 1, '━', { color: gradient((c - from) / Math.max(1, x - from)) })
    x += 2
  })
}

/** Who walks along: a card for each, one for the ninja's small talk, one for the dashboard. Gives the rows left under them. */
export function companions(on: Page, { tick, down, focus, choices, hearts }: Sight, top: number): number {
  const { columns, rows } = on
  const across = columns >= 80 ? 3 : columns >= 52 ? 2 : 1
  const linesFor = (cards: number) => Math.ceil(cards / across)
  // the last card is left out where the window has no rows for it
  const hasPanel = rows - top - 1 >= linesFor(PET_NAMES.length + 2) * 3
  const lines = linesFor(PET_NAMES.length + (hasPanel ? 2 : 1))
  const hasFrames = rows - top - 1 >= lines * 5
  const high = hasFrames ? 5 : 3
  const wide = Math.min(30, Math.floor((columns - 2) / across))
  const left = Math.max(1, Math.floor((columns - wide * across) / 2))
  const inset = hasFrames ? 1 : 0
  const card = (i: number, id: string, isChosen: boolean, swatch: string) => {
    const x = left + (i % across) * wide, y = top + Math.floor(i / across) * high
    on.spots.push({ id, x, y, columns: wide - 1, rows: high })
    if (hasFrames) frame(on, x, y, wide - 1, high, isChosen ? swatch : focus === id ? C.faint : C.empty)
    return { x: x + inset + 1, y: y + inset, most: wide - 2 - inset * 2 - PET.columns - 2 }
  }
  PET_NAMES.forEach((name, i) => {
    const pet = PETS[name]
    const at = choices.pets.indexOf(name), isChosen = at >= 0, id = `pet/${name}`
    const { x, y, most } = card(i, id, isChosen, pet.swatch)
    const mood = focus === id ? 'joy' : isChosen ? (Math.floor(tick / 40 + i) % 3 === 0 ? 'walk' : 'stand') : 'sit'
    const shape = figure({ ...arrival(name, 0), isHidden: false, mood, since: focus === id ? tick - (tick % 14) : 0 }, tick + i * 11)
    draw(on, pictured(name, shape, down).map(row => row.slice(0, PET.columns)), x, y)
    if (hasFrames) {
      const right = x + wide - 5 - MOST_HEARTS
      const after = write(on, right - 1, y - 1, ` ${HEART.repeat(hearts[name])}`, { color: ROSE })
      write(on, after, y - 1, `${HOLLOW.repeat(MOST_HEARTS - hearts[name])} `, { color: C.line })
    }
    const to = x + PET.columns + 1
    write(on, to, y, `${pet.kanji} ${pet.name}`, { color: isChosen || focus === id ? C.text : C.soft, bold: true }, most)
    write(on, to, y + 1, pet.kind, { color: C.faint }, most)
    write(on, to, y + 2, isChosen ? '● with you' : '○ at home', { color: isChosen ? pet.swatch : C.line }, most)
  })
  const { x, y, most } = card(PET_NAMES.length, 'speech', choices.isChatty, C.sakura)
  const bubble = focus === 'speech' ? C.text : C.soft
  write(on, x + 1, y, '╭─────╮', { color: bubble }); write(on, x + 1, y + 1, choices.isChatty ? '│ ··· │' : '│     │', { color: bubble }); write(on, x + 1, y + 2, '╰─╲───╯', { color: bubble })
  const to = x + PET.columns + 1
  write(on, to, y, '話 Talk', { color: C.text, bold: true }, most)
  write(on, to, y + 1, 'a few words', { color: C.faint }, most)
  write(on, to, y + 2, choices.isChatty ? '● speaks' : '○ keeps quiet', { color: choices.isChatty ? C.sakura : C.line }, most)
  if (hasPanel) {
    const isOn = choices.isLively
    const { x, y, most } = card(PET_NAMES.length + 1, 'panel', isOn, C.gold)
    const edge = focus === 'panel' ? C.text : C.soft
    const star = isOn ? Math.floor(tick / 4) % 7 : -1
    write(on, x + 1, y, '╭─────╮', { color: edge }); write(on, x + 1, y + 1, '│ ━●─ │', { color: edge }); write(on, x + 1, y + 2, '╰─────╯', { color: edge })
    if (star > 0 && star < 6) write(on, x + 1 + star, y, '━', { color: C.gold })
    const to = x + PET.columns + 1
    write(on, to, y, '盤 Panel', { color: C.text, bold: true }, most)
    write(on, to, y + 1, 'the meters', { color: C.faint }, most)
    write(on, to, y + 2, isOn ? '● moves' : '○ holds still', { color: isOn ? C.gold : C.line }, most)
  }
  const lit = on.spots.find(s => s.id === focus)
  if (lit) shade(on, lit.x + inset, lit.y + inset, lit.columns - inset * 2, lit.rows - inset * 2, LIT)
  return rows - 1 - top - lines * high
}

type Option = { id: string; swatch: string; name: string; note: string; isChosen: boolean }
/** A list to pick one from, two rows to each where there is room. */
function options(on: Page, list: readonly Option[], focus: string | null, x: number, top: number): void {
  const step = on.rows - top - 1 >= list.length * 2 ? 2 : 1
  const wide = Math.min(40, on.columns - x - 1)
  list.forEach(({ id, swatch, name, note, isChosen }, i) => {
    const y = top + i * step
    on.spots.push({ id, x, y, columns: wide, rows: step })
    write(on, x + 1, y, isChosen ? '●' : '○', { color: isChosen ? C.gold : C.line })
    write(on, x + 3, y, '██', { color: swatch })
    const after = write(on, x + 6, y, name, { color: isChosen || focus === id ? C.text : C.soft, ...(isChosen ? { bold: true as const } : {}) }, wide - 7)
    if (after + 3 + widthOf(note) <= x + wide) write(on, after + 2, y, note, { color: C.faint })
    if (focus === id) shade(on, x, y, wide, 1, LIT)
  })
}
/** Where a list goes, and the stage beside it where there is room for one: in the middle of the page, both. */
const besides = ({ columns, rows }: Page, top: number, many: number): { stage: { x: number; y: number } | null; x: number; y: number } => {
  const free = rows - top - 1
  const y = top + Math.max(1, Math.floor((free - (free >= many * 2 ? many * 2 - 1 : many)) / 2))
  if (columns < STAGE.columns + 30 || free < STAGE.rows) return { stage: null, x: 1, y }
  const left = Math.max(0, Math.floor((columns - STAGE.columns - 43) / 2))
  return { stage: { x: left, y: top + Math.floor((free - STAGE.rows) / 2) }, x: left + STAGE.columns + 3, y }
}

/** The outfit that shows: the one the pointer is on, else the one it wears. */
export const tried = ({ focus, choices, now }: Pick<Sight, 'focus' | 'choices' | 'now'>): OutfitName => {
  const on = focus?.startsWith('outfit/') ? focus.slice(7) as Choices['outfit'] : choices.outfit
  return on === 'auto' ? SEASONS[now].outfit : on
}
/** The dressing room. */
export function outfits(on: Page, sight: Sight, top: number): void {
  const { down, focus, choices, now, moment } = sight
  const { stage, x, y } = besides(on, top, OUTFIT_NAMES.length + 1)
  if (stage) draw(on, actPicture(moment, { ...STAGE, down }, tried(sight)).map(apart), stage.x, stage.y)
  const auto = OUTFITS[SEASONS[now].outfit]
  options(on, [
    { id: 'outfit/auto', swatch: auto.swatch, name: '季 With the season', note: `now ${auto.name}`, isChosen: choices.outfit === 'auto' },
    ...OUTFIT_NAMES.map(name => ({ id: `outfit/${name}`, swatch: OUTFITS[name].swatch, name: `${OUTFITS[name].kanji} ${OUTFITS[name].name}`, note: '', isChosen: choices.outfit === name })),
  ], focus, x, y)
}

const NIGHTS: Record<SeasonName, { hill: string; far: string }> = {
  sakura: { hill: '#4a3350', far: '#35304d' }, fireflies: { hill: '#1f3a34', far: '#24304a' }, maple: { hill: '#4d2f2c', far: '#382c44' }, snow: { hill: '#aebbd8', far: '#4a5576' },
}
/** A gate on a hill by moonlight; the season gives the hills their color. */
function garden(c: Canvas): void {
  c.oval(66, 9, 8, 6.6, 'plateMid'); c.oval(65.4, 8.5, 7.2, 5.9, 'plate')
  c.fill(0, 16, 88, 45, 'ironDark', (x, y) => y > 30 - Math.sin(x * 0.07) * 6 - Math.sin(x * 0.19 + 1) * 2)
  c.fill(0, 28, 88, 45, 'iron', (x, y) => y > 39 - Math.sin(x * 0.045 + 0.4) * 4)
  // the gate: two posts, a tie beam, and a lintel that turns up at its ends
  c.rect(22, 18, 24, 38, 'red'); c.rect(40, 18, 42, 38, 'red'); c.rect(18, 21, 46, 23, 'redDark')
  c.rect(16, 15, 48, 18, 'red'); c.rect(14, 14, 18, 16, 'red'); c.rect(46, 14, 50, 16, 'red'); c.rect(30, 18, 34, 21, 'redDark')
}
/** What drifts through the window. */
export function season(on: Page, sight: Sight, top: number): void {
  const { down, focus, choices, now, motes } = sight
  const { stage, x, y } = besides(on, top, SEASON_NAMES.length + 2)
  const shown = seasonShown(sight)
  if (stage) {
    const { hill, far } = NIGHTS[shown ?? now]
    const dye: Dye = { iron: hill, ironDark: far }
    draw(on, painted(`garden/${shown ?? now}`, STAGE.columns, STAGE.rows, down, garden, dye), stage.x, stage.y)
    if (shown !== null) for (const mote of motes) { const spot = looked(mote, shown, 1); if (spot !== null && spot.x < STAGE.columns && spot.y < STAGE.rows) fleck(on, stage.x + spot.x, stage.y + spot.y, spot.ch, spot.color) }
  }
  const marked = (kanji: string, name: string) => `${kanji}${' '.repeat(Math.max(0, 4 - widthOf(kanji)))} ${name}` // one kanji or two, the names line up
  options(on, [
    { id: 'season/auto', swatch: SEASONS[now].swatch, name: marked('暦', 'By the calendar'), note: `now ${SEASONS[now].name.toLowerCase()}`, isChosen: choices.season === 'auto' },
    ...SEASON_NAMES.map(name => ({ id: `season/${name}`, swatch: SEASONS[name].swatch, name: marked(SEASONS[name].kanji, SEASONS[name].name), note: SEASONS[name].months, isChosen: choices.season === name })),
    { id: 'season/off', swatch: C.empty, name: marked('静', 'Clear sky'), note: 'nothing drifts by', isChosen: choices.season === 'off' },
  ], focus, x, y)
}
/** The season to show in the garden; none for a clear sky. */
export const seasonShown = ({ focus, choices, now }: Pick<Sight, 'focus' | 'choices' | 'now'>): SeasonName | null => {
  const on = focus?.startsWith('season/') ? focus.slice(7) as Choices['season'] : choices.season
  return on === 'auto' ? now : on === 'off' ? null : on
}

/** What it has earned, and how far it is with the rest. */
export function scrolls(on: Page, { tally }: Sight, top: number): void {
  const { columns, rows } = on
  const isWide = columns >= 56
  const lines = isWide ? SCROLLS.length / 2 : SCROLLS.length
  const step = rows - top - 2 >= lines * 2 ? 2 : 1
  const wide = isWide ? Math.floor((columns - 4) / 2) : columns - 2
  const indent = wide >= 32 ? 9 : 0 // the kanji and the bar under it, where there is room for them
  const earned = SCROLLS.filter(s => isEarned(s, tally)).length
  write(on, 2, top, `${earned} of ${SCROLLS.length} scrolls earned`, { color: C.gold })
  SCROLLS.forEach((scroll, i) => {
    const x = 2 + (isWide ? Math.floor(i / lines) * (wide + 1) : 0), y = top + 2 + (i % lines) * step
    if (y >= rows - 1) return
    const isDone = isEarned(scroll, tally), have = Math.min(scroll.need, Math.floor(tally[scroll.of]))
    const count = isDone ? '印' : `${have.toLocaleString('en-US')}/${scroll.need.toLocaleString('en-US')}`
    const end = x + wide - 2
    if (indent > 0) write(on, x, y, scroll.kanji, { color: isDone ? C.gold : C.line, bold: true })
    write(on, x + indent, y, scroll.name, { color: isDone ? C.text : C.soft, ...(isDone ? { bold: true as const } : {}) }, end - x - indent - widthOf(count) - 1)
    write(on, end - widthOf(count), y, count, { color: isDone ? C.torii : C.faint })
    if (step === 1) return
    if (indent > 0) bar(on, x, y + 1, indent - 1, have / scroll.need, isDone ? C.gold : C.torii, C.empty)
    write(on, x + indent, y + 1, scroll.how, { color: C.faint }, end - x - indent)
  })
}

/** The switches, in the order they are listed: what each is called and what it adds. */
const SWITCHES: readonly { id: Feature | 'talk' | 'motion' | 'theme'; name: string; note: string }[] = [
  { id: 'welcome', name: 'Welcome ninja', note: 'or Claude\'s own' },
  { id: 'ninja', name: 'Small ninja', note: 'by the prompt' },
  { id: 'pets', name: 'Companions', note: 'beside it' },
  { id: 'hide', name: 'Hide to read', note: 'on scroll up' },
  { id: 'send', name: 'Drag to stop', note: 'in the dojo' },
  { id: 'alert', name: 'Call me', note: 'when you are away' },
  { id: 'needs', name: 'Needs you', note: 'answer in /dojo needs' },
  { id: 'talk', name: 'Talk', note: 'speech bubbles' },
  { id: 'toasts', name: 'Toasts', note: 'ranks, scrolls' },
  { id: 'weather', name: 'Weather', note: 'petals, snow…' },
  { id: 'dashboard', name: 'Dashboard', note: 'the status line' },
  { id: 'motion', name: 'Dashboard motion', note: 'it moves' },
  { id: 'words', name: 'Spinner words', note: 'themed words' },
  { id: 'hints', name: 'Example prompts', note: 'themed hints' },
  { id: 'edge', name: 'Prompt edge', note: 'red bar on yours' },
  { id: 'code', name: 'Code headers', note: 'language on top' },
  { id: 'war', name: 'War look', note: 'camp, dashboard' },
  { id: 'theme', name: 'Samurai colors', note: 'opens /theme' },
]
const isSwitchedOn = (id: (typeof SWITCHES)[number]['id'], { choices, isThemed }: Sight): boolean =>
  id === 'talk' ? choices.isChatty : id === 'motion' ? choices.isLively : id === 'theme' ? isThemed === true : has(choices, id)

/** Whether all of it is on, the colors too. Then the switch for all turns it off, else on. */
export const isWhole = ({ choices, isThemed }: Pick<Sight, 'choices' | 'isThemed'>): boolean => isAllOn(choices) && isThemed !== false

/** Everything this mod adds to Claude Code, each with its switch. */
export function settings(on: Page, sight: Sight, top: number): void {
  const { columns, rows } = on
  const { focus, choices } = sight
  // side by side in a wide window, and in one that is too short to list them all
  const isShort = rows - 1 - (top + 1) < SWITCHES.length
  const across = columns >= 84 || (columns >= 44 && isShort) ? 2 : 1
  const each = Math.ceil(SWITCHES.length / across)
  const step = rows - top - 3 >= each * 2 ? 2 : 1
  const wide = Math.min(40, Math.floor((columns - 1) / across))
  const left = Math.max(0, Math.floor((columns - wide * across) / 2))
  const item = (x: number, y: number, id: string, mark: string, color: string, name: string, note: string, isOn: boolean) => {
    if (y >= rows - 1) return
    on.spots.push({ id, x, y, columns: wide - 1, rows: 1 })
    write(on, x + 1, y, mark, { color })
    const after = write(on, x + 3, y, name, { color: isOn || focus === id ? C.text : C.faint, ...(isOn ? { bold: true as const } : {}) }, wide - 5)
    if (after + 2 + widthOf(note) <= x + wide - 1) write(on, after + 2, y, note, { color: C.faint })
    if (focus === id) shade(on, x, y, wide - 1, 1, LIT)
  }
  const isFull = isWhole(sight)
  const isPlain = isAllOff(choices) && sight.isThemed !== true
  item(left, top, 'set/all', isFull ? '●' : isPlain ? '○' : '◐', isPlain ? C.line : C.gold, '全 Everything', isPlain ? 'this is plain Claude' : 'all of it at once', !isPlain)
  // a short window leaves out the blank row under the switch for all
  const first = top + (rows - top - 3 >= each ? 2 : 1)
  SWITCHES.forEach(({ id, name, note }, i) => {
    const isOn = isSwitchedOn(id, sight)
    item(left + Math.floor(i / each) * wide, first + (i % each) * step, `set/${id}`, isOn ? '●' : '○', isOn ? C.gold : C.line, name, note, isOn)
  })
}

/** What choosing a place does to the choices. */
export function chosen(id: string, isFull = false): Change | null {
  const [what, name = ''] = id.split('/')
  if (what === 'set') {
    if (name === 'all') return { everything: !isFull }
    if (name === 'talk') return { speech: true }
    if (name === 'motion') return { panel: true }
    if (name === 'theme') return { theme: true }
    return FEATURES.includes(name as Feature) ? { flip: name as Feature } : null
  }
  if (what === 'pet') return { pet: name as PetName }
  if (what === 'outfit') return { outfit: name as Choices['outfit'] }
  if (what === 'season') return { season: name as Choices['season'] }
  return what === 'speech' ? { speech: true } : what === 'panel' ? { panel: true } : null
}
