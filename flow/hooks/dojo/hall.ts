// What the training hall says in characters: how the work goes, the plates and the board over the picture,
// and the whole of it where the terminal shows no pictures.
import type { Hall, OutfitName, Tone, WorkName } from '../../types'
import { dyeOf } from '../mascot/outfits'
import { painted } from '../mascot/sprite'
import { lengthOf, work } from '../mascot/work'
import { C } from '../paint'
import { draw, frame, widthOf, write } from './page'
import type { Page } from './page'

const TONES: Record<Tone, string> = { gold: '#ffd98a', blue: '#9adcf7', violet: '#cbb8ff', green: '#a6e3a1', amber: '#ffb35c', red: '#ff8f9b', faint: '#b3a79a' }
const PLATE = '#1c1216', SLATE = '#2a1a16' // behind the plates, and as the board is painted

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const span = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` }
/** The line under the hall. */
export function standing({ claude, needs, used, startedAt, endedAt, helpers, guests }: Pick<Hall, 'claude' | 'needs' | 'used' | 'startedAt' | 'endedAt' | 'helpers' | 'guests'>, now: number, isEven: boolean): { text: string; color: string } {
  const around = [...(helpers > 0 ? [count(helpers, 'clone')] : []), ...(guests > 0 ? [count(guests, 'guest')] : [])]
  if (needs !== null) return { text: `? Claude needs you: ${needs}`, color: TONES.amber }
  if (claude === 'working') return { text: [`${isEven ? '✶' : '⋆'} Claude is working`, span(now - startedAt), count(used, 'tool'), ...around].join(' · '), color: TONES.gold }
  if (helpers > 0) return { text: [`✶ ${count(helpers, 'clone')} still at work`, ...around.slice(1)].join(' · '), color: TONES.violet }
  if (claude === 'done' && startedAt > 0) return { text: [`✓ Claude is done`, span(endedAt - startedAt), count(used, 'tool'), ...around].join(' · '), color: TONES.green }
  return { text: ['Claude rests, and its ninja trains by itself', ...around].join(' · '), color: C.faint }
}
export const HINT = 'Point at somebody to read more · t changes the light'
export const ASIDE = 'ctrl+x tab: full page' // where the hall stands beside the chat

export type Plate = { x: number; y: number; columns: number; text: string; color: string; backgroundColor: string; isBold: boolean }
/** What stands before the board has anything to tell. */
const EMPTY = [{ text: '道場 Dojo', tone: 'gold' as const }, ...['Give Claude a task,', 'then come and watch', 'it train here.'].map(text => ({ text, tone: 'faint' as const }))]
/** All words over the picture, each with its place in the hall. */
export function plates({ labels, pointed, board, lines }: Hall, columns: number): Plate[] {
  const out: Plate[] = []
  if (board !== null) (lines.length > 0 ? lines : EMPTY).slice(0, board.height).forEach(({ text, tone }, i) => { const wide = widthOf(text); if (wide <= board.width) out.push({ x: board.x, y: board.y + i, columns: wide, text, color: TONES[tone], backgroundColor: SLATE, isBold: false }) })
  for (const { id, x, y, text, tone, columns: wide } of labels) if (id !== pointed) out.push({ x, y, columns: wide, text, color: TONES[tone], backgroundColor: PLATE, isBold: false })
  const on = labels.find(l => l.id === pointed)
  if (on) { const wide = widthOf(on.more); out.push({ x: Math.max(0, Math.min(columns - wide, on.x + Math.round((on.columns - wide) / 2))), y: on.y, columns: wide, text: on.more, color: TONES[on.tone], backgroundColor: PLATE, isBold: true }) }
  return out
}

const SCENES: Record<string, WorkName> = {
  read: 'read', search: 'search', scout: 'search', cut: 'cut', seal: 'seal', crane: 'crane', stamp: 'stamp', fan: 'fan', roll: 'roll', target: 'target', tumble: 'tumble', cheer: 'cheer', wait: 'wave', hello: 'wave', kata: 'fan', dummy: 'cut', tea: 'tea', sleep: 'tea', think: 'tea', ponder: 'tea',
}
const CARD = { columns: 26, rows: 7 }
/** Everybody on a card of their own, as the small ninja on the prompt acts it out. */
export function cards(on: Page, { crew, lines }: Hall, tick: number, down: 2 | 3, outfit: OutfitName, top: number): void {
  const across = Math.max(1, Math.floor((on.columns + 1) / (CARD.columns + 1))), most = across * Math.floor((on.rows - top - 1) / CARD.rows)
  crew.slice(0, most).forEach(({ id, act, text, tone }, i) => {
    const x = (i % across) * (CARD.columns + 1), y = top + Math.floor(i / across) * CARD.rows, name = SCENES[act] ?? 'fan', at = tick % lengthOf(name)
    frame(on, x, y, CARD.columns, CARD.rows, C.line)
    draw(on, painted(`${name}/${at}/${outfit}`, 22, 4, down, c => work(c, name, at), dyeOf(outfit)), x + 2, y + 1)
    write(on, x + 2, y + CARD.rows - 2, text || id, { color: TONES[tone] }, CARD.columns - 4)
  })
  const from = top + Math.ceil(Math.min(crew.length, most) / across) * CARD.rows
  lines.slice(-Math.max(0, on.rows - from - 2)).forEach((line, i) => write(on, 2, from + 1 + i, line.text, { color: TONES[line.tone] }, on.columns - 4))
}
