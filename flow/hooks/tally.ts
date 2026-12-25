// What the ninja has been through with this person, counted, and the scrolls earned for it. Counts only:
// no file name, command or word is kept.
import type { Busy } from './mascot/work'

/** Sums, which grow. */
const SUMS = ['edits', 'commands', 'reads', 'letters', 'commits', 'passes', 'pets', 'nights', 'watched'] as const
/** Records, of which the highest stays. */
const RECORDS = ['prompts', 'streak', 'crowd', 'falls', 'march'] as const
export type Count = (typeof SUMS)[number] | (typeof RECORDS)[number]
export type Tally = Record<Count, number>

const NONE = Object.fromEntries([...SUMS, ...RECORDS].map(k => [k, 0])) as Tally
export const nothing = (): Tally => ({ ...NONE })

/** Stored counts made whole. */
export function counted(value: unknown): Tally {
  const given = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<Count, unknown>>
  const number = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)
  return Object.fromEntries((Object.keys(NONE) as Count[]).map(k => [k, number(given[k])])) as Tally
}

/** Two counts as one. */
export function joined(a: Tally, b: Tally): Tally {
  const out = nothing()
  for (const k of SUMS) out[k] = a[k] + b[k]
  for (const k of RECORDS) out[k] = Math.max(a[k], b[k])
  return out
}

export const COUNTED: Partial<Record<Busy, Count>> = { cut: 'edits', seal: 'commands', read: 'reads', search: 'reads', crane: 'letters', stamp: 'commits' }

export type Scroll = { id: string; kanji: string; name: string; how: string; of: Count; need: number }
export const SCROLLS: readonly Scroll[] = [
  { id: 'first', kanji: '一歩', name: 'First step', how: 'Send a prompt', of: 'prompts', need: 1 },
  { id: 'week', kanji: '継続', name: 'Seven suns', how: 'Come seven days in a row', of: 'streak', need: 7 },
  { id: 'month', kanji: '月日', name: 'Full moon', how: 'Come thirty days in a row', of: 'streak', need: 30 },
  { id: 'bamboo', kanji: '竹林', name: 'Bamboo cutter', how: '100 edits', of: 'edits', need: 100 },
  { id: 'thousand', kanji: '千本', name: 'A thousand cuts', how: '1,000 edits', of: 'edits', need: 1000 },
  { id: 'thunder', kanji: '雷鳴', name: 'Thunder', how: '250 commands', of: 'commands', need: 250 },
  { id: 'reader', kanji: '読書', name: 'Old library', how: '300 files read or searched', of: 'reads', need: 300 },
  { id: 'letters', kanji: '千羽鶴', name: 'Paper cranes', how: '50 letters to the web', of: 'letters', need: 50 },
  { id: 'seal', kanji: '印', name: 'Master of seals', how: '25 commits or pushes', of: 'commits', need: 25 },
  { id: 'target', kanji: '的中', name: 'Bullseye', how: '25 test runs that pass', of: 'passes', need: 25 },
  { id: 'clones', kanji: '影分身', name: 'Shadow clones', how: 'Four helpers at once', of: 'crowd', need: 4 },
  { id: 'falls', kanji: '七転八起', name: 'Seven falls', how: 'Finish after 7 failed tools', of: 'falls', need: 7 },
  { id: 'march', kanji: '長征', name: 'Long march', how: 'A single turn of 15 minutes', of: 'march', need: 15 },
  { id: 'hawk', kanji: '夜鷹', name: 'Night hawk', how: 'Five nights past midnight', of: 'nights', need: 5 },
  { id: 'friend', kanji: '仲間', name: 'Good friends', how: 'Pet your companions 50 times', of: 'pets', need: 50 },
  { id: 'watcher', kanji: '見稽古', name: 'Learning by eye', how: 'Watch 30 minutes of training in the hall', of: 'watched', need: 30 },
]
export const isEarned = (scroll: Scroll, tally: Tally): boolean => tally[scroll.of] >= scroll.need
/** Scrolls the second count has and the first did not. */
export const freshly = (before: Tally, after: Tally): Scroll[] => SCROLLS.filter(s => isEarned(s, after) && !isEarned(s, before))
