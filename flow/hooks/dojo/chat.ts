// The prompt tab of the dojo, worked out: where the hall and the small window go, and the last of the
// conversation as lines that fit it.
import { about, called } from '../hall/deeds'
import { C } from '../paint'
import { widthOf } from './page'

export type Said = {
  role: 'user' | 'assistant'
  text: string
  toolUses: readonly { tool: string; input: Readonly<Record<string, unknown>>; isError?: true; text?: string; result?: unknown }[]
}
export type Line = { text: string; color: string; isBold?: true }
export type Box = { x: number; y: number; columns: number; rows: number }
/** The hall and the line under it, where the pane has room for them, and the window beside or below. */
export type Split = { hall: Box | null; foot: Box | null; chat: Box }

const WIDE = 118 // columns from which the two stand side by side
const LEAST_HALL = 10 // rows a hall needs to look like one

export function split(columns: number, rows: number, top: number, hasPictures: boolean): Split {
  const under = rows - top
  const whole = { hall: null, foot: null, chat: { x: 0, y: top, columns, rows: under } }
  if (!hasPictures) return whole
  if (columns >= WIDE) {
    const wide = Math.floor(columns * 0.56)
    if (under - 1 < LEAST_HALL) return whole
    return {
      hall: { x: 0, y: top, columns: wide, rows: under - 1 }, foot: { x: 0, y: rows - 1, columns: wide, rows: 1 },
      chat: { x: wide + 2, y: top, columns: columns - wide - 2, rows: under },
    }
  }
  const chat = Math.max(9, Math.round(under * 0.48)), hall = under - 1 - chat
  if (hall < LEAST_HALL) return whole
  return {
    hall: { x: 0, y: top, columns, rows: hall }, foot: { x: 0, y: top + hall, columns, rows: 1 },
    chat: { x: 0, y: top + hall + 1, columns, rows: chat },
  }
}

/** A text as lines of at most `width` cells, broken at spaces where it can be. */
export function wrap(text: string, width: number): string[] {
  const out: string[] = []
  for (const raw of text.replace(/\r/g, '').replace(/\t/g, '  ').split('\n')) {
    let line = ''
    for (const word of raw.split(/(?<= )/)) {
      if (widthOf(line + word.trimEnd()) <= width) { line += word; continue }
      if (line.trim() !== '') out.push(line.trimEnd())
      line = ''
      let rest = word
      while (widthOf(rest.trimEnd()) > width) {
        let cut = ''
        for (const ch of rest) { if (widthOf(cut + ch) > width) break; cut += ch }
        out.push(cut)
        rest = rest.slice(cut.length)
      }
      line = rest
    }
    out.push(line.trimEnd())
  }
  return out
}

/** What the person wrote, without what was put beside it for the model alone. Null where nothing of theirs is left. */
export function typed(text: string): string | null {
  const own = text.replace(/<([a-z][\w-]*)>[\s\S]*?<\/\1>/g, '').trim()
  return own === '' || own.startsWith('<') || own.startsWith('Caveat:') ? null : own
}
/** Markdown read as plain words. */
const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`\n]+)`/g, '$1').replace(/^#{1,6}\s+/gm, '').replace(/^```.*$/gm, '').replace(/\n{3,}/g, '\n\n').trim()

function said(mark: string, text: string, width: number, ink: Omit<Line, 'text'>): Line[] {
  return wrap(text, Math.max(8, width - 2)).map((line, i) => ({ text: `${i === 0 ? mark : ' '} ${line}`, ...ink }))
}

/** The last `rows` lines of the talk: what was asked, what was answered, what was done on the way. */
export function talk(messages: readonly Said[], streaming: string, waiting: readonly string[], width: number, rows: number): Line[] {
  const out: Line[] = []
  const gap = () => { if (out.length > 0) out.push({ text: '', color: C.faint }) }
  for (const message of messages) {
    if (message.role === 'user') {
      const own = typed(message.text)
      if (own === null) continue
      gap()
      if (own.startsWith('[Request interrupted')) out.push({ text: '⎿ Interrupted', color: C.faint })
      else out.push(...said('❯', own, width, { color: C.torii, isBold: true }))
      continue
    }
    const text = plain(message.text)
    if (text !== '') { gap(); out.push(...said('●', text, width, { color: C.text })) }
    for (const use of message.toolUses) {
      const state = use.isError === true ? '✕' : use.text === undefined && use.result === undefined ? '▸' : '✓'
      const what = `${called(use.tool)} ${about(use.tool, use.input)}`.trim()
      out.push({ text: wrap(`  ${state} ${what}`, width)[0] ?? '', color: state === '✕' ? '#f38ba8' : state === '▸' ? C.gold : C.faint })
    }
  }
  if (streaming.trim() !== '') { gap(); out.push(...said('●', `${plain(streaming)}▌`, width, { color: C.text })) }
  for (const text of waiting) { gap(); out.push(...said('❯', `${text}  (queued)`, width, { color: C.faint })) }
  return out.slice(-rows)
}
