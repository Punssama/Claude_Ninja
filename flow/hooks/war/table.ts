// The war council, drawn: the choices, and the troop they make.
import type { Campaign, WarMode, WarPlan } from '../../types'
import { frame, page, draw, shade, widthOf, write } from '../dojo/page'
import type { Page } from '../dojo/page'
import { dyeOf } from '../mascot/outfits'
import type { OutfitName } from '../mascot/outfits'
import { painted } from '../mascot/sprite'
import { CLONE, clone } from '../mascot/work'
import type { Busy } from '../../types'
import { C } from '../paint'
import { CALLED, forces, isOpen, MOST, named } from './plan'
import type { Field, Role } from './plan'

const PICKED = '#2a2e45'
type Line = { kanji: string; label: string; fields: readonly Field[] }
/** The lines of the table; a role has its model and, beside it, its effort. */
const LINES: readonly Line[] = [
  { kanji: '策', label: 'Plan', fields: ['mode'] },
  { kanji: '将', label: 'General', fields: ['general', 'generalEffort'] },
  { kanji: '目', label: 'Metsuke', fields: ['reviewer', 'reviewerEffort'] },
  { kanji: '兵', label: 'Soldiers', fields: ['soldier', 'soldierEffort'] },
  { kanji: '数', label: 'How many', fields: ['count'] },
  { kanji: '陣', label: 'Ground', fields: ['isApart'] },
]
type Box = { x: number; columns: number }
/** Where the one field of a line stands, and where the two of a role do. */
const WHOLE: readonly Box[] = [{ x: 18, columns: 31 }]
// the model is one column narrower than the gap asks, so that the arrows of the two answer apart
const PAIR: readonly Box[] = [
  { x: 18, columns: 17 },
  { x: 37, columns: 12 },
]
const NOTE = 51 // the column the notes begin at
const MODES: Record<WarMode, [name: string, note: string]> = {
  eco: [`忍 ${CALLED.eco}`, 'eco, easy on your limits'],
  medium: [`侍 ${CALLED.medium}`, 'balanced, for most tasks'],
  max: [`鬼 ${CALLED.max}`, 'max effort, slow, costly'],
  advanced: [CALLED.advanced, 'you set every role'],
}

/** What a field shows: in a ready plan what the plan picks, not what the person once did. */
function said(plan: WarPlan, field: Field): string {
  if (field === 'mode') return MODES[plan.mode][0]
  if (field === 'count') return String(plan.count)
  if (field === 'isApart') return plan.isApart ? 'A git copy each' : 'One shared folder'
  const role = field.replace('Effort', '') as Role
  const { model, effort } = forces(plan)[role]
  if (field === role)
    return model === '' ? (role === 'general' ? 'This window' : 'None') : named(model)
  // with no reviewer there is nothing to think hard
  if (role === 'reviewer' && model === '') return ''
  return effort === '' ? 'as window' : effort
}

/** The few words after a line; no more than 27 columns are there in a window of 80. */
function noted(plan: WarPlan, first: Field, isGit: boolean, isDirty: boolean): string {
  if (first === 'mode') return MODES[plan.mode][1]
  if (first === 'general') return 'leads here, reports to you'
  if (first === 'soldier') return 'subagents, gone when done'
  if (first === 'count') return 'at most, at the same time'
  if (first === 'reviewer')
    return forces(plan).reviewer.model === ''
      ? 'the general reviews alone'
      : 'reviews, changes nothing'
  if (!plan.isApart) return isGit ? 'no two on the same file' : 'copies need a git repo'
  return isDirty ? 'without uncommitted changes' : 'the general joins them'
}

/**
 * The page, and on it the places that can be pressed: a field, its arrows, and the march. While there
 * is a war the march gives way to what can be done with it: apply what was changed, or retreat.
 */
export function council({
  plan,
  isGit,
  isDirty,
  stage = null,
  isSure = false,
  focus,
  columns,
  rows,
  down,
}: {
  plan: WarPlan
  isGit: boolean
  isDirty: boolean
  /** How far a war is that is on, or null. */
  stage?: Campaign['stage'] | null
  /** Whether the retreat was asked for once, and happens the second time. */
  isSure?: boolean
  focus: Field
  columns: number
  rows: number
  down: 2 | 3
}): Page {
  const on = page(columns, rows)
  write(on, 1, 0, '軍議', { color: C.torii, bold: true })
  const motto =
    stage === null
      ? 'one general, many hands, task after task'
      : stage === 'armed'
        ? 'the troop stands ready and waits for a task'
        : 'the general rests: changes count from your next prompt'
  write(on, 6, 0, motto, { color: C.faint })
  // each only where all that stands above it, and the march below, still fit
  const hasTroop = rows >= 17
  const step = rows >= 22 ? 2 : 1
  const wide = Math.min(columns - 2, 92)
  let y = rows >= 9 ? 2 : 1
  for (const { kanji, label, fields } of LINES) {
    const boxes = fields.length === 1 ? WHOLE : PAIR
    const isHere = fields.includes(focus)
    write(on, 1, y, isHere ? '▸' : ' ', { color: C.gold })
    write(on, 3, y, kanji, { color: C.torii })
    write(on, 6, y, label, { color: C.text, ...(isHere ? { bold: true } : {}) })
    fields.forEach((field, i) => {
      const { x, columns: width } = boxes[i] as Box
      const value = said(plan, field),
        isPicked = field === focus,
        isFree = isOpen(plan, field, isGit)
      if (isFree) {
        write(on, x, y, '‹', { color: isPicked ? C.gold : C.line })
        write(on, x + width - 1, y, '›', { color: isPicked ? C.gold : C.line })
      }
      write(on, x + Math.floor((width - widthOf(value)) / 2), y, value, {
        color: isFree ? C.gold : C.faint,
        ...(isPicked ? { bold: true } : {}),
      })
      if (isPicked) shade(on, x, y, width, 1, PICKED)
    })
    const [first] = fields as [Field]
    if (wide > NOTE)
      write(on, NOTE, y, noted(plan, first, isGit, isDirty), { color: C.faint }, wide - NOTE)
    // the arrows come after the fields' own places, and so win where they lie on them
    fields.forEach((field, i) => {
      const from = i === 0 ? 1 : (boxes[i] as Box).x,
        to = i === fields.length - 1 ? wide + 1 : (boxes[i + 1] as Box).x
      on.spots.push({ id: `row/${field}`, x: from, y, columns: Math.max(0, to - from), rows: 1 })
    })
    fields.forEach((field, i) => {
      if (!isOpen(plan, field, isGit)) return
      const { x, columns: width } = boxes[i] as Box
      on.spots.push({ id: `less/${field}`, x: x - 1, y, columns: 4, rows: 1 })
      on.spots.push({ id: `more/${field}`, x: x + width - 3, y, columns: 4, rows: 1 })
    })
    y += step
  }
  if (hasTroop) {
    // the troop as it will stand: the general in gold, its soldiers, and the reviewer in white at the
    // end
    const each = CLONE.columns + 2
    const one = (x: number, busy: Busy, outfit: OutfitName, frameAt: number) =>
      draw(
        on,
        painted(
          `war/${outfit}/${busy}${frameAt}`,
          CLONE.columns,
          CLONE.rows,
          down,
          c => clone(c, busy, frameAt),
          dyeOf(outfit),
        ),
        x,
        y,
      )
    y += step === 1 ? 1 : 0
    one(3, 'fan', 'gold', 6)
    const isChecked = forces(plan).reviewer.model !== ''
    const room = Math.max(
      1,
      Math.min(MOST, Math.floor((columns - 16 - (isChecked ? each + 2 : 0)) / each)),
    )
    const shown = Math.min(plan.count, room),
      jobs: readonly Busy[] = ['cut', 'read', 'seal', 'search']
    for (let i = 0; i < shown; i++) one(12 + i * each, jobs[i % jobs.length] ?? 'cut', 'shadow', 2)
    let x = 12 + shown * each
    if (shown < plan.count) x = write(on, x, y + 1, `+${plan.count - shown}`, { color: C.faint }) + 2
    if (isChecked) one(x + 2, 'read', 'snow', 2)
    y += CLONE.rows + 1
  } else y += rows >= 13 ? 1 : 0
  if (y + 2 < rows - 1) {
    frame(on, 3, y, 16, 3, C.torii)
    write(on, 6, y + 1, stage === null ? '出陣 March' : '改令 Apply', { color: C.gold, bold: true })
    on.spots.push({ id: 'march', x: 3, y, columns: 16, rows: 3 })
    if (stage === null)
      write(on, 21, y + 1, 'then write the task as your next prompt', { color: C.faint })
    else if (columns >= 40) {
      const color = isSure ? C.torii : C.line
      frame(on, 21, y, 18, 3, color)
      write(on, 24, y + 1, isSure ? '撤退 Sure?' : '撤退 Retreat', { color, bold: true })
      on.spots.push({ id: 'retreat', x: 21, y, columns: 18, rows: 3 })
      write(on, 41, y + 1, isSure ? 'once more ends the war' : 'ends the war', { color: C.faint })
    }
  }
  const keys =
    stage === null
      ? '↑↓ choose · ←→ change · Enter march · Esc close'
      : '↑↓ choose · ←→ change · Enter apply · x twice retreats · Esc close'
  write(on, 1, rows - 1, keys, { color: C.line })
  return on
}
