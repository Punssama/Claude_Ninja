// What a window waits for the person with, told to the other windows through the store they all share: the
// permission or the question itself, whole, so that it can be judged and answered from there. Pure.
import type { Ask } from '../../types'

const PREFIX = 'needs/', ANSWER = 'answer/'
export const asksOf = (session: string): string => `${PREFIX}${session}`
export const answerTo = (ask: string): string => `${ANSWER}${ask}`
/** Whose post or answer this is; null where the key is of something else. */
export const askerOf = (key: string): string | null => {
  const from = [PREFIX, ANSWER].find(start => key.startsWith(start))
  return from === undefined ? null : key.slice(from.length).split('/')[0] ?? null
}

/** An ask as its own window writes it down; who that is, the others know themselves. */
export type Posted = Omit<Ask, 'number' | 'name' | 'place'>
export type Answer = { say: 'allow' } | { say: 'deny' } | { say: 'choose'; label: string }

const MOST = 30_000 // characters: what is longer cannot be judged from afar

/**
 * Words that Claude wrote, for the person to judge by: whatever would not be seen, or would turn the
 * others around, is spelled out, so that nothing hides in them.
 */
export const plain = (text: string): string => text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(
  // controls but the line's end, soft hyphens, zero widths, directions, separators, fillers, tags
  /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff0-\ufffb]|[\u{e0000}-\u{e0fff}]/gu,
  ch => `\\u{${(ch.codePointAt(0) ?? 0).toString(16)}}`,
)

const isText = (value: unknown): value is string => typeof value === 'string'
const signed = (sign: string, text: string): string =>
  text.split('\n').map(line => `${sign} ${line}`).join('\n')

/** All that a tool is to be used with, as it would be read out. */
function told(tool: string, input: Readonly<Record<string, unknown>>): string {
  const { command, description, file_path: file, content, old_string: old, new_string: now } = input
  const known = (keys: readonly string[]) => Object.keys(input).every(key => keys.includes(key))
  // only where every field is told in these words; anything else that is set is said by its name
  if (isText(command) && known(['command', 'description']))
    return `$ ${command}${isText(description) ? `\n\n${description}` : ''}`
  if (tool === 'Write' && isText(file) && isText(content) && known(['file_path', 'content']))
    return `${file}\n\n${content}`
  if (tool === 'Edit' && isText(file) && isText(old) && isText(now)
    && known(['file_path', 'old_string', 'new_string', 'replace_all']))
    return `${file}${input.replace_all === true ? '  (everywhere in it)' : ''}\n\n`
      + `${signed('-', old)}\n${signed('+', now)}`
  return Object.entries(input)
    .map(([key, value]) => `${key}: ${isText(value) ? value : JSON.stringify(value, null, 1)}`).join('\n')
}

/** What a permission is asked for. A plan has more answers than yes and no: those are given over there. */
export function permission(tool: string, input: Readonly<Record<string, unknown>>):
Pick<Posted, 'kind' | 'tool' | 'text' | 'options'> {
  const text = plain(tool === 'ExitPlanMode' && isText(input.plan) ? input.plan : told(tool, input))
  const isLong = text.length > MOST
  return {
    kind: isLong || tool === 'ExitPlanMode' ? 'other' : 'permission', options: [],
    tool: tool === 'ExitPlanMode' ? 'Plan' : plain(tool),
    text: isLong ? `${text.slice(0, MOST)}\n… and more than can be shown here` : text,
  }
}

type Question = {
  question: string; multiSelect?: boolean; options?: readonly { label: string; description?: string }[]
}
/** What a question asks. More than one, or one with several answers, is answered over there. */
export function question(questions: readonly Question[]): Pick<Posted, 'kind' | 'tool' | 'text' | 'options'> {
  const [one] = questions, options = one?.options ?? []
  const isPlain = questions.length === 1 && one?.multiSelect !== true && options.length > 1
  const listed = (q: Question) => [
    q.question, ...(q.options ?? []).map(o => `· ${o.label}${o.description ? `: ${o.description}` : ''}`),
  ].join('\n')
  return {
    kind: isPlain ? 'question' : 'other', tool: 'Question',
    text: plain(isPlain ? one?.question ?? '' : questions.map(listed).join('\n\n')).slice(0, MOST),
    options: isPlain
      ? options.map(o => ({ label: o.label, description: plain(o.description ?? '') })) : [],
  }
}

/** The asks of a window as they were found: another version may have written them, or somebody else. */
export function heededAsks(found: unknown, session: string): Posted[] {
  return (Array.isArray(found) ? found : []).flatMap((one): Posted[] => {
    const found = (one ?? {}) as Record<string, unknown>
    const { id, kind, tool, helper, agent, text, options, since } = found
    if (!isText(id) || !id.startsWith(`${session}/`) || !isText(text)) return []
    const said = (value: unknown) => (isText(value) ? plain(value) : '')
    const choices = (Array.isArray(options) ? options : []).filter(o => isText(o?.label))
      .map(o => ({ label: o.label as string, description: said(o.description) }))
    return [{
      id, text: said(text), options: choices, tool: said(tool), helper: said(helper),
      kind: kind === 'permission' || (kind === 'question' && choices.length > 1) ? kind : 'other',
      since: Number(since) || 0, ...(isText(agent) && agent !== '' ? { agent } : {}),
    }]
  })
}

/** An answer as it was found; null where it is none to this ask. */
export function answerIn(found: unknown, { kind, options }: Pick<Posted, 'kind' | 'options'>): Answer | null {
  const { say, label } = (found ?? {}) as { say?: unknown; label?: unknown }
  if (kind === 'permission' && (say === 'allow' || say === 'deny')) return { say }
  if (kind === 'question' && say === 'choose' && options.some(o => o.label === label))
    return { say, label: label as string }
  return null
}

const ordered = (value: unknown): unknown => (Array.isArray(value) ? value.map(ordered)
  : typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, inner]) => [key, ordered(inner)]))
    : value)
/** Whether two tools' inputs say the same, in whatever order. */
export const isSame = (a: unknown, b: unknown): boolean =>
  JSON.stringify(ordered(a)) === JSON.stringify(ordered(b))
