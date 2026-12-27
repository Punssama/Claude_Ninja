// The room where everybody who waits for the person stands in line: who it is, all that is asked, and the
// answers that can be given from here. One stray key must never allow anything: an answer is confirmed by
// another key and in another place, what is long has to be read to its end, and when an ask is gone no other
// takes its place by itself.
import type { Ask, Needs } from '../../types'
import { cells } from '../cells'
import { answerIn, plain } from '../hall/asks'
import type { Answer } from '../hall/asks'
import { C } from '../paint'
import { beyond, frame, shade, widthOf, write } from './page'
import type { Page, Spot, Way } from './page'

const LIT = '#2b3048', GREEN = '#a6e3a1', RED = '#f38ba8'
const ARMED_MS = 15_000 // so long an answer may be confirmed
const TAKEN_MS = 6000 // so long a window may need to take an answer

/** What the person is about here. */
export type Desk = {
  /** The ask that is open; null before one was chosen, and when that one is gone. */
  ask: string | null
  /** Whether one was ever chosen: until then the first in line is opened by itself. */
  hasChosen: boolean
  /** What was pressed and is still to be confirmed. */
  armed: { answer: Answer; at: number } | null
  /** Which part of a long ask is shown. */
  part: number
  /** The asks that were read to their end. */
  read: Set<string>
  /** What was answered, and when. */
  sent: Map<string, number>
}
export const desk = (): Desk =>
  ({ ask: null, hasChosen: false, armed: null, part: 0, read: new Set(), sent: new Map() })

export function open(on: Desk, id: string): void {
  if (on.ask !== id) Object.assign(on, { part: 0 })
  Object.assign(on, { ask: id, hasChosen: true, armed: null })
}
/** Takes in who waits now. Gives whether what was open is gone. */
export function follow(on: Desk, asks: readonly Ask[]): boolean {
  for (const id of [...on.read, ...on.sent.keys()]) {
    if (asks.some(a => a.id === id)) continue
    on.read.delete(id)
    on.sent.delete(id)
  }
  if (on.ask !== null && !asks.some(a => a.id === on.ask)) {
    Object.assign(on, { ask: null, armed: null, part: 0 })
    return true
  }
  if (on.ask === null && !on.hasChosen && asks[0] !== undefined) open(on, asks[0].id)
  return false
}

const age = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  return minutes < 1 ? '<1m' : minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
/** Lines that fit a width, cut where they have to be, for a command is read letter by letter. */
export function folded(text: string, width: number): string[] {
  const out: string[] = []
  for (const line of text.split('\n')) {
    let part = '', used = 0
    for (const { ch } of cells(line).filter(cell => cell.ch !== '')) {
      const wide = widthOf(ch)
      if (used + wide > width) { out.push(part); part = ''; used = 0 }
      part += ch
      used += wide
    }
    out.push(part)
  }
  return out
}

/** What a row says somebody asks: a plan by its heading, a helper by what it was sent out for. */
function gist({ helper, tool, text }: Ask): string {
  const line = (tool === 'Plan' ? text.replace(/^[\s#]+/, '') : text).split('\n')[0] ?? ''
  return `${helper ? `${helper} · ` : ''}${line}`
}

export type Sight = { needs: Needs; desk: Desk; focus: string | null; time: number }

export function needs(on: Page, { needs: all, desk: now, focus, time }: Sight, top: number): void {
  const { columns, rows } = on, { asks } = all
  const last = rows - 2 // the hint has the row below
  if (asks.length === 0) {
    const words = all.isOff ? ['Needs you is switched off in Settings.']
      : ['静 All quiet.', 'Whoever waits for you, in any window, stands in line here.']
    words.forEach((line, i) => write(on, Math.max(1, Math.floor((columns - widthOf(line)) / 2)),
      top + 1 + i, line, { color: i === 0 ? C.gold : C.faint }))
    if (all.note !== '') write(on, 2, last, all.note, { color: C.gold })
    return
  }
  const said = `${asks.length} ${asks.length === 1 ? 'waits' : 'wait'} for you`

  // the line of who waits takes a third of the room at most, for the ask itself has to be read
  const tall = Math.max(1, Math.min(asks.length, Math.floor((last - top) / 3)))
  const at = Math.max(0, asks.findIndex(a => a.id === now.ask))
  const first = Math.max(0, Math.min(asks.length - tall, at - tall + 1))
  const nameWide = columns >= 80 ? 24 : columns >= 50 ? 16 : 10, toolWide = columns >= 60 ? 12 : 0
  let whole = '' // of the row the pointer is on, where that has no room for its words
  asks.slice(first, first + tall).forEach((ask, i) => {
    const y = top + 1 + i, id = `need/${ask.id}`, isOpen = ask.id === now.ask
    on.spots.push({ id, x: 0, y, columns, rows: 1 })
    if (isOpen) write(on, 0, y, '▸', { color: C.torii })
    const x = write(on, 2, y, `${ask.number} `, { color: C.gold })
    write(on, x, y, ask.name, { color: isOpen ? C.text : C.soft, bold: true }, nameWide - (x - 2) - 1)
    if (toolWide > 0) write(on, 2 + nameWide, y, ask.tool || 'waits', { color: C.faint }, toolWide - 1)
    const long = age(all.now - ask.since), end = columns - 2 - widthOf(long)
    const from = 2 + nameWide + toolWide
    const what = gist(ask), room = Math.max(0, end - from - 2)
    write(on, from, y, what, { color: C.soft }, room)
    // the one that is open is whole in its frame below
    if (focus === id && !isOpen && (widthOf(what) > room || widthOf(ask.name) > nameWide - (x - 2) - 1)) {
      whole = `${ask.number} ${ask.name} · ${what}`
    }
    write(on, end, y, long, { color: all.now - ask.since > 5 * 60_000 ? C.torii : C.faint })
    if (focus === id) shade(on, 0, y, columns, 1, LIT)
  })
  const more = asks.length - tall
  if (whole !== '' && all.note === '') write(on, 2, top, whole, { color: C.text }, columns - 4)
  else {
    const after = write(on, 2, top, said, { color: C.sakura, bold: true })
    write(on, after + 3, top, all.note, { color: C.gold }, columns - after - 5)
    if (more > 0) write(on, columns - 12, top, `${more} more ↕`, { color: C.faint })
  }

  const ask = asks.find(a => a.id === now.ask), y0 = top + 1 + tall
  if (ask === undefined) {
    write(on, 2, y0 + 1, 'None is open: ↓ or a click opens the next.', { color: C.faint })
    return
  }
  const isQuestion = ask.kind === 'question', button = isQuestion ? ask.options.length + 1 : 1
  const most = last - y0 - 1 - button // rows there are for the words
  if (most < 1) {
    write(on, 2, y0, 'Make the window taller to read and answer it.', { color: C.faint })
    return
  }
  const words = ask.kind === 'other' && ask.tool === '' ? `It waits for: ${ask.text}` : ask.text
  const lines = folded(words, columns - 4)
  // a blank row before the answers, where there is one to spare
  const size = Math.min(most, lines.length + (lines.length < most ? 1 : 0))
  frame(on, 0, y0, columns, size + button + 2, C.line)
  const title = ` ${ask.number} ${ask.name}${ask.tool ? ` · ${ask.tool}` : ''}`
    + `${ask.helper ? ` · ${ask.helper}` : ''} · ${ask.place} `
  write(on, 2, y0, title, { color: C.gold }, columns - 6)

  const parts = Math.max(1, Math.ceil(lines.length / size))
  const part = Math.min(now.part, parts - 1), isEnd = part === parts - 1
  if (isEnd) now.read.add(ask.id)
  lines.slice(part * size, (part + 1) * size).forEach((line, i) => {
    const color = ask.tool !== 'Edit' ? C.text
      : line.startsWith('+ ') ? GREEN : line.startsWith('- ') ? RED : C.text
    write(on, 2, y0 + 1 + i, line, { color })
  })

  let x = 2, y = y0 + 1 + size
  const press = (id: string, label: string, color: string) => {
    const from = x
    on.spots.push({ id, x: from, y, columns: widthOf(label) + 4, rows: 1 })
    x = write(on, x, y, `[ ${label} ]`, { color, ...(focus === id ? { bold: true as const } : {}) })
    if (focus === id) shade(on, from, y, x - from, 1, LIT)
    x += 2
  }
  const sentAt = now.sent.get(ask.id)
  if (sentAt !== undefined && time - sentAt < TAKEN_MS) {
    write(on, x, y, 'Sent. Its window takes it in a moment.', { color: C.gold })
    return
  }
  if (now.armed !== null && time - now.armed.at < ARMED_MS) {
    const { answer } = now.armed
    if (answer.say === 'choose') {
      // a row below the choices, so that a second click on one of them never hits it
      write(on, x, y, `Answer “${plain(answer.label)}”?`, { color: C.gold, bold: true }, columns - x - 2)
      y += ask.options.length
      press('say/no', 'No', C.text)
      press('say/yes', 'Yes (y)', GREEN)
      return
    }
    const { say } = answer
    x = write(on, x, y, say === 'allow' ? 'Allow this?' : 'Deny this?', { color: C.gold, bold: true }) + 2
    // what the finger is still on, or a second click hits, is the one that does nothing
    press('say/no', 'No', C.text)
    press('say/yes', `Yes, ${say} it (y)`, say === 'allow' ? GREEN : RED)
    return
  }
  if (isQuestion) ask.options.forEach(({ label, description }, i) => {
    press(`say/${i}`, plain(label), C.text)
    write(on, x, y, description, { color: C.faint }, columns - x - 2)
    x = 2
    y += 1
  })
  if (parts > 1) press('say/more', isEnd ? 'From the start' : `Read on ${part + 1}/${parts}`, C.gold)
  if (ask.kind === 'permission') {
    if (now.read.has(ask.id)) press('say/allow', 'Allow', GREEN)
    else x = write(on, x, y, 'read to the end to allow', { color: C.faint }) + 2
    press('say/deny', 'Deny', RED)
  }
  press('say/go', 'Go there', C.soft)
  if (ask.kind === 'other' && x + 24 < columns)
    write(on, x, y, 'it is answered in its window', { color: C.faint }, columns - x - 2)
}

/** Where an arrow key leads: along the line, into the answers of the one that is open, and back. */
export function step(spots: readonly Spot[], focus: string | null, way: Way, ask: string | null):
string | null {
  const says = spots.filter(s => s.id.startsWith('say/')), rest = spots.filter(s => !s.id.startsWith('say/'))
  if (focus?.startsWith('say/')) {
    const next = beyond(says, focus, way)
    return next === focus && way === 'up' && ask !== null ? `need/${ask}` : next
  }
  if (focus?.startsWith('need/')) {
    if (way === 'right') return says[0]?.id ?? focus
    if (way === 'left') return focus
    const next = beyond(rest, focus, way)
    return next === focus && way === 'down' ? says[0]?.id ?? focus : next
  }
  return beyond(rest, focus ?? 'room/needs', way)
}

/**
 * One of the answers is pressed. Gives what is to be sent, if anything: each is confirmed by another key,
 * for one that is held down comes again and again and cannot be told from two presses.
 */
export function press(on: Desk, asks: readonly Ask[], what: string, time: number): Answer | null {
  const ask = asks.find(a => a.id === on.ask), { armed } = on
  on.armed = null
  if (ask === undefined) return null
  if (what === 'more') { on.part = on.read.has(ask.id) ? 0 : on.part + 1; return null }
  if (what === 'yes') {
    const answer = armed === null || time - armed.at >= ARMED_MS ? null : answerIn(armed.answer, ask)
    if (answer !== null) on.sent.set(ask.id, time)
    return answer
  }
  if (what !== 'allow' && what !== 'deny') {
    const choice = ask.kind === 'question' && /^\d$/.test(what) ? ask.options[Number(what)] : undefined
    if (choice !== undefined) on.armed = { answer: { say: 'choose', label: choice.label }, at: time }
    return null
  }
  if (ask.kind === 'permission' && (what === 'deny' || on.read.has(ask.id)))
    on.armed = { answer: { say: what }, at: time }
  return null
}
