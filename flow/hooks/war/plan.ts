// What is settled before a war: by which plan, who leads, who looks it over, who fights, how many,
// and on whose ground.
import type { WarMode, WarPlan } from '../../types'

/** The models that may be called, by the names Claude Code takes. None is the one of this window. */
export const MODELS = ['', 'fable', 'opus', 'sonnet', 'haiku'] as const
/** How hard they think. None is as hard as this window does. */
export const EFFORTS = ['', 'low', 'medium', 'high', 'xhigh', 'max'] as const
export const MODES: readonly WarMode[] = ['eco', 'medium', 'max', 'advanced']
/** What the modes are called where the person sees them. */
export const CALLED: Record<WarMode, string> = {
  eco: 'Shinobi',
  medium: 'Samurai',
  max: 'Oni',
  advanced: 'Advanced',
}
export const MOST = 12
export const FIRST: WarPlan = {
  mode: 'medium',
  general: '',
  generalEffort: '',
  soldier: 'sonnet',
  soldierEffort: '',
  count: 4,
  reviewer: 'opus',
  reviewerEffort: '',
  isApart: false,
}

export const ROLES = ['general', 'soldier', 'reviewer'] as const
export type Role = (typeof ROLES)[number]
export type Force = { model: string; effort: string }
export type Forces = Record<Role, Force>

/** What a ready plan sends. Each effort is said, or a soldier would think as hard as this window. */
export const READY: Record<Exclude<WarMode, 'advanced'>, Forces> = {
  eco: {
    general: { model: 'sonnet', effort: 'medium' },
    soldier: { model: 'haiku', effort: 'medium' }, // at low it skips checks in long orders
    reviewer: { model: 'sonnet', effort: 'medium' },
  },
  medium: {
    general: { model: 'opus', effort: 'medium' },
    soldier: { model: 'sonnet', effort: 'medium' },
    reviewer: { model: 'opus', effort: 'medium' },
  },
  max: {
    general: { model: 'opus', effort: 'max' },
    soldier: { model: 'opus', effort: 'xhigh' },
    reviewer: { model: 'opus', effort: 'max' },
  },
}

/** Who really fights: what the ready plan says, or in `advanced` what the person picked. */
export function forces(plan: WarPlan): Forces {
  if (plan.mode !== 'advanced') return READY[plan.mode]
  return {
    general: { model: plan.general, effort: plan.generalEffort },
    soldier: { model: plan.soldier, effort: plan.soldierEffort },
    reviewer: { model: plan.reviewer, effort: plan.reviewerEffort },
  }
}

export const named = (word: string): string => word.slice(0, 1).toUpperCase() + word.slice(1)
/** A model with its effort, in words: `Opus max`. What is this window's own is left out. */
export const spelled = ({ model, effort }: Force): string =>
  [named(model), effort].filter(word => word !== '').join(' ')

/**
 * A stored plan made whole: what is missing or unknown is as at first. One from before there were
 * modes was picked by hand, and stays so.
 */
export function shapedPlan(value: unknown): WarPlan {
  const isGiven = typeof value === 'object' && value !== null
  const given = (isGiven ? value : {}) as Partial<Record<keyof WarPlan, unknown>>
  const one = <T extends string>(from: readonly T[], what: unknown, first: T): T =>
    from.find(each => each === what) ?? first
  const model = (what: unknown, first: string) => one<string>(MODELS, what, first)
  const count = Math.round(Number(given.count))
  const isOld = given.mode === undefined && typeof given.soldier === 'string'
  return {
    mode: one(MODES, given.mode, isOld ? 'advanced' : FIRST.mode),
    general: model(given.general, FIRST.general),
    generalEffort: one<string>(EFFORTS, given.generalEffort, ''),
    soldier: model(given.soldier, FIRST.soldier) || FIRST.soldier,
    soldierEffort: one<string>(EFFORTS, given.soldierEffort, ''),
    count: count >= 1 && count <= MOST ? count : FIRST.count,
    reviewer: model(given.reviewer, FIRST.reviewer),
    reviewerEffort: one<string>(EFFORTS, given.reviewerEffort, ''),
    isApart: given.isApart === true,
  }
}

/** What can be set at the table, in the order the keys go through it. */
export const FIELDS = [
  'mode',
  'general',
  'generalEffort',
  'reviewer',
  'reviewerEffort',
  'soldier',
  'soldierEffort',
  'count',
  'isApart',
] as const satisfies readonly (keyof WarPlan)[]
export type Field = (typeof FIELDS)[number]

/** Whether a field can be changed as things stand: the roles are the person's in `advanced` alone. */
export function isOpen(plan: WarPlan, field: Field, isGit: boolean): boolean {
  if (field === 'mode' || field === 'count') return true
  if (field === 'isApart') return isGit
  if (plan.mode !== 'advanced') return false
  return field !== 'reviewerEffort' || plan.reviewer !== ''
}

/** The next field that can be changed, down or up; the same one at the end. */
export function beside(plan: WarPlan, field: Field, by: 1 | -1, isGit: boolean): Field {
  for (let at = FIELDS.indexOf(field) + by; at >= 0 && at < FIELDS.length; at += by) {
    const next = FIELDS[at]
    if (next !== undefined && isOpen(plan, next, isGit)) return next
  }
  return field
}

/** The plan after one step on a field, to the right or to the left. A closed one stays as it is. */
export function stepped(plan: WarPlan, field: Field, by: 1 | -1, isGit: boolean): WarPlan {
  if (!isOpen(plan, field, isGit)) return plan
  const next = <T extends string>(now: T, all: readonly T[]): T =>
    all[(all.indexOf(now) + by + all.length) % all.length] ?? now
  if (field === 'mode') return { ...plan, mode: next(plan.mode, MODES) }
  if (field === 'count') return { ...plan, count: Math.max(1, Math.min(MOST, plan.count + by)) }
  if (field === 'isApart') return { ...plan, isApart: !plan.isApart }
  const models: readonly string[] = field === 'soldier' ? MODELS.slice(1) : MODELS
  const isModel = field === 'general' || field === 'soldier' || field === 'reviewer'
  return { ...plan, [field]: next<string>(plan[field], isModel ? models : EFFORTS) }
}
