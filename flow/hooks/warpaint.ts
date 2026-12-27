// How the dashboard looks while a war is on: its frame is lacquered crimson with gold joints, a blade
// flies round it for every soldier that is out, and a badge beside the task says how the war stands.
// `live` lays it over the normal picture, so without a war nothing here is used.
import type { WarMode, WarSight } from '../types'
import type { Cell } from './cells'
import { C, mix } from './paint'
import { spelled } from './war/plan'

const LACQUER = '#a3303f', GILT = '#d6a24a' // dark, so that a jolt and a meter in need outshine it
const HOT = '#ff3d55', STEEL = '#f4f6ff', VIOLET = '#cba6f7'
const JOINTS = '╭╮╰╯┬┴├┤'
const SIGN: Record<WarMode, string> = { eco: '忍', medium: '侍', max: '鬼', advanced: '将' }
const MOST_BLADES = 4 // more would only blur

/** A failure's jolt: paler than in peace, for red on crimson is hard to see. */
export const JOLT = '#ffc2b3'
/** The color of one piece of the frame. */
export const lacquer = (ch: string): string => (JOINTS.includes(ch) ? GILT : LACQUER)

// ---------- the badge ----------
/** Words as cells: a wide character takes a second, empty one. */
const cut = (text: string, color: string): Cell[] =>
  [...text].flatMap((ch): Cell[] => {
    const cell: Cell = { ch, color, bold: true }
    return ch >= '\u2e80' ? [cell, { ...cell, ch: '' }] : [cell]
  })
/** Parts of a badge with a blank between them. */
const joined = (...parts: Cell[][]): Cell[] =>
  parts.flatMap((part, i) => (i === 0 ? part : [{ ch: ' ' }, ...part]))

/**
 * What fits into `room` cells of how the war stands, the fullest first; null when nothing does.
 * `isArmed`: with what the soldiers fight is said already, see `lead`.
 */
export function badge(war: WarSight, room: number, isArmed = false): Cell[] | null {
  const sign = cut('戦', C.torii), mode = cut(SIGN[war.mode], C.gold)
  const forms: Cell[][] = []
  if (war.stage === 'armed') forms.push(joined(sign, mode, cut('ready', C.soft)))
  else {
    const count = cut(`${war.out}/${war.most}`, war.out > 0 ? C.text : C.faint)
    const troop = joined(cut('兵', war.out > 0 ? C.torii : C.faint), count)
    const eye = cut('目', war.isReviewed ? C.gold : C.line)
    const aids = war.aids > 0 ? [cut(`+${war.aids}`, VIOLET)] : []
    const watch = war.hasMetsuke || war.isReviewed ? [eye] : []
    // with what they fight, where there is room: Claude Code tells the dashboard of this window alone
    const { soldier, reviewer } = war.forces ?? {}
    const arms = (who?: Force) => {
      const text = who === undefined ? '' : spelled(who)
      return text === '' ? [] : [cut(text, PEN)]
    }
    const armed = joined(sign, mode, troop, ...(isArmed ? [] : arms(soldier)))
    if (watch.length > 0) forms.push(joined(armed, eye, ...arms(reviewer), ...aids))
    forms.push(joined(armed, ...watch, ...aids))
    forms.push(joined(sign, mode, troop, ...watch, ...aids))
    // the metsuke's sign is given up last where it says something
    const seen = war.isReviewed ? [eye] : []
    forms.push(joined(sign, troop, ...seen, ...aids), joined(sign, count, ...seen))
  }
  forms.push(joined(sign, mode), sign)
  return forms.find(form => form.length <= room) ?? null
}

// ---------- who leads ----------
type Force = NonNullable<WarSight['forces']>['general']
// the signs and colors of statusline.cjs, which draws the same for this window
const PEN = '#bac2de'
const MODELS: Record<string, [string, string]> = {
  haiku: ['\uedf8 ', '#a6e3a1'], sonnet: ['\u{f0680}', '#89b4fa'],
  opus: ['\u{f0774}', VIOLET], fable: ['\ueeb6 ', '#f5c2e7'],
}
const EFFORTS: Record<string, [string, string]> = {
  low: ['\u{f09fc}', '#9399b2'], medium: ['\u{f1841}', '#74c7ec'], high: ['\u{f04e5}', '#89b4fa'],
  xhigh: ['\u{f0787}', VIOLET], max: ['\uf06d', '#f5c2e7'],
}
const GAP = 3 // blanks between the parts of that row, and the least before what follows
const inks = (text: string, color: string): Cell[] => [...text].map(ch => ({ ch, color }))
const marked = ([icon, color]: [string, string], word: string): Cell[] =>
  [...inks(icon, color), { ch: ' ' }, ...inks(word, PEN)]
const blank = (count: number): Cell[] => Array.from({ length: count }, () => ({ ch: ' ' }))
const textOf = (part: readonly Cell[]): string => part.map(c => c.ch).join('')

/** The words of a row from `from` up to a gap. */
function partAt(row: readonly Cell[], from: number): Cell[] {
  let to = from
  while (to < row.length - 2 && !row.slice(to, to + GAP).every(c => c.ch === ' ')) to++
  return row.slice(from, to)
}
/**
 * The model and the effort at the beginning of the row, made those the general really has: Claude Code
 * tells the dashboard what this window is set to, and nothing of what the war asks for instead. What
 * the soldiers have comes beside it where there is room; says whether it did.
 */
export function lead(row: Cell[], forces: WarSight['forces']): boolean {
  if (forces === undefined) return false
  const { general, soldier } = forces
  const from = 2, model = partAt(row, from) // past the frame and a blank
  const next = partAt(row, from + model.length + GAP)
  const effort = /^\S+ (?:low|medium|high|xhigh|max)$/.test(textOf(next)) ? next : []
  let until = from + model.length + (effort.length > 0 ? GAP + effort.length : 0)
  while (row[until]?.ch === ' ') until++
  const sign = MODELS[general.model], might = EFFORTS[general.effort]
  const short = sign === undefined ? model : marked(sign, spelled({ ...general, effort: '' }))
  // this window's own name for it says the version too
  const long = textOf(model).toLowerCase().includes(general.model) ? model : short
  const force = might === undefined ? effort : marked(might, general.effort)
  const forms = [long, short].map(name =>
    (force.length > 0 ? [...name, ...blank(GAP), ...force] : name))
  const arms = spelled(soldier)
  const troop = [...blank(GAP), ...cut('兵', C.torii), { ch: ' ' }, ...inks(arms, PEN)]
  const full = arms === '' ? [] : forms.map(form => [...form, ...troop])
  // where there is no room for both, nothing is better than what is not true
  const form = [...full, ...forms, force].find(cells => cells.length <= until - GAP - from) ?? []
  row.splice(from, until - from, ...form, ...blank(until - from - form.length))
  return full.includes(form)
}

// ---------- what changed ----------
/** `seen` is undefined before the first drawing, so that one plays nothing. */
export type WarMemory = {
  seen: WarSight | null | undefined
  wave: { from: number; color: string } | null
  glowsFrom: number
}
export const calm = (): WarMemory => ({ seen: undefined, wave: null, glowsFrom: -99 })

const isSame = (a: WarSight, b: WarSight): boolean =>
  a.stage === b.stage && a.out === b.out && a.isReviewed === b.isReviewed && a.aids === b.aids

/**
 * What changed in the war since the last drawing, taken in. The clock starts only after a change, so
 * the drawing of the change itself may be a still one: what it began waits for the next frame.
 */
export function hearWar(
  memory: WarMemory,
  war: WarSight | null,
  frame: number,
  isMoving: boolean,
): void {
  const { seen } = memory
  if (seen !== undefined && (seen === null) !== (war === null))
    memory.wave = { from: frame, color: war === null ? C.gold : HOT }
  else if (seen && war && !isSame(seen, war)) memory.glowsFrom = frame
  memory.seen = war
  if (isMoving) return
  if (memory.wave !== null && memory.wave.from !== frame) memory.wave = null
  if (memory.glowsFrom !== frame) memory.glowsFrom = -99
}

// ---------- the blades ----------
/** Where on a path of so many cells the blades start: evenly, one for each soldier that is out. */
export function blades(war: WarSight, cells: number): number[] {
  const count = Math.max(1, Math.min(MOST_BLADES, war.out))
  return Array.from({ length: count }, (_, i) => (i * cells) / count)
}

// a sword from its point back: the blade, the guard, the grip; behind it only its light
const POINT = 0, GUARD = 5, GRIP = 7
export const TRAIL = 14
const INKS = Array.from({ length: TRAIL + 1 }, (_, d) =>
  d < GUARD ? mix(STEEL, C.gold, d / GUARD / 2) : d === GUARD ? C.gold : HOT)
const SHARES = INKS.map((_, d) => (d <= GRIP ? 1 : 0.85 * (1 - (d - GRIP) / (TRAIL + 1 - GRIP))))

/** The color of the blade's light `d` cells behind its point, and how much it covers. */
export const inkAt = (d: number): string => INKS[d] ?? HOT
export const shareAt = (d: number): number => SHARES[d] ?? 0
/** The piece of a sword `d` cells behind its point, on a straight line of the frame; null past it. */
export function pieceAt(d: number, isTop: boolean): string | null {
  if (d === POINT) return isTop ? '╾' : '╼' // thin where it flies to: the lower line runs to the left
  return d === GUARD ? '┿' : d <= GRIP ? '━' : null
}
