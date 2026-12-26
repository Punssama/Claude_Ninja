// What the training hall says in characters: how the work goes, the plates and the board over the picture,
// and the whole of it where the terminal shows no pictures.
import type { Hall, OutfitName, Tone, WorkName } from '../../types'
import { dyeOf } from '../mascot/outfits'
import { painted } from '../mascot/sprite'
import { lengthOf, work } from '../mascot/work'
import { C } from '../paint'
import { draw, frame, widthOf, write } from './page'
import type { Page } from './page'

export const TONES: Record<Tone, string> = { gold: '#ffd98a', blue: '#9adcf7', violet: '#cbb8ff', green: '#a6e3a1', amber: '#ffb35c', red: '#ff8f9b', faint: '#b3a79a' }
const SLATE = '#2a1a16' // as the board is painted, so that its words sit on it

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const span = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` }
/** The line under the hall. */
export function standing({ claude, needs, used, startedAt, endedAt, helpers, windows = 1, working = 0, area = 0, outside = 0, war }: Pick<Hall, 'claude' | 'needs' | 'used' | 'startedAt' | 'endedAt' | 'helpers'> & Partial<Pick<Hall, 'windows' | 'working' | 'area' | 'outside' | 'war'>>, now: number, isEven: boolean): { text: string; color: string } {
  const many = windows > 1
  const where = area > 0 ? ['you are in the yard'] : outside > 0 ? [`${outside} in the yard`] : []
  const around = [...(helpers > 0 ? [count(helpers, 'clone')] : []), ...(many ? [count(windows, 'window')] : []), ...where]
  if (war) {
    const others = helpers - war.soldiers - war.metsuke
    const told = (color: string, ...said: string[]) => ({ text: said.join(' · '), color })
    const force = [
      ...(war.soldiers > 0 ? [`${count(war.soldiers, 'soldier')} out`] : []),
      ...(war.metsuke > 0 ? ['metsuke at work'] : []),
      ...(others > 0 ? [count(others, 'clone')] : []),
    ]
    if (needs !== null) return told(TONES.amber, many ? `? ${needs}` : `? The general needs you: ${needs}`)
    if (claude === 'working') {
      const busy = many ? [`${working} of ${windows} windows working`] : []
      const head = `${isEven ? '✶' : '⋆'} At war`
      const work = [span(now - startedAt), count(used, 'tool')]
      return told(TONES.gold, head, ...busy, ...force, ...work, ...where)
    }
    const ready = war.isArmed ? 'the general waits for the task' : 'the general stands ready'
    const rest = [...(force.length > 0 ? force : [ready]), ...(many ? [count(windows, 'window')] : [])]
    return told(TONES.gold, '✶ At war', ...rest, ...where)
  }
  if (needs !== null) return { text: many ? `? ${needs}` : `? Claude needs you: ${needs}`, color: TONES.amber }
  if (claude === 'working') return { text: [`${isEven ? '✶' : '⋆'} ${many ? `${working} of ${windows} windows working` : 'Claude is working'}`, span(now - startedAt), count(used, 'tool'), ...around.filter(a => !many || !a.endsWith('windows'))].join(' · '), color: TONES.gold }
  if (helpers > 0) return { text: [`✶ ${count(helpers, 'clone')} still at work`, ...around.slice(1)].join(' · '), color: TONES.violet }
  if (claude === 'done' && startedAt > 0) return { text: [`✓ Claude is done`, span(endedAt - startedAt), count(used, 'tool'), ...around].join(' · '), color: TONES.green }
  return { text: (many ? [`${count(windows, 'window')} at rest, their ninjas train by themselves`, ...where] : ['Claude rests, and its ninja trains by itself', ...around]).join(' · '), color: C.faint }
}
export const HINT = 'Drag a ninja out the door to stop it · y yard · t light'
/** The same, where dragging is switched off. */
export const PLAIN_HINT = 'Point to read more · y dojo/yard · t light'
export const ASIDE = 'ctrl+x tab: full page' // where the hall stands beside the chat

export type Plate = { x: number; y: number; columns: number; text: string; color: string; backgroundColor: string; isBold: boolean }
/** What stands before the board has anything to tell. */
const EMPTY = [{ text: '道場 Dojo', tone: 'gold' as const }, ...['Give Claude a task,', 'then come and watch', 'it train here.'].map(text => ({ text, tone: 'faint' as const }))]
/** The words on the board, each with its place in the hall. The names at the ninjas' feet are in the picture. */
export function plates({ board, lines }: Hall): Plate[] {
  if (board === null) return []
  return (lines.length > 0 ? lines : EMPTY).slice(0, board.height).flatMap(({ text, tone }, i) => {
    const wide = widthOf(text)
    return wide <= board.width ? [{ x: board.x, y: board.y + i, columns: wide, text, color: TONES[tone], backgroundColor: SLATE, isBold: false }] : []
  })
}

const SCENES: Record<string, WorkName> = {
  read: 'read', search: 'search', scout: 'search', cut: 'cut', seal: 'seal', crane: 'crane', stamp: 'stamp', fan: 'fan', roll: 'roll', target: 'target', tumble: 'tumble', cheer: 'cheer', wait: 'wave', hello: 'wave', kata: 'fan', dummy: 'cut', tea: 'tea', sleep: 'tea', think: 'tea', ponder: 'tea',
  muster: 'cheer', guard: 'cut',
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
