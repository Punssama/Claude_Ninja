// The line on which one goes from one dojo to another, for the mod and for the dojo in its own terminal.
import type { Tab } from '../../types'
import { C } from '../paint'
import { widthOf } from './page'

export type Placed = {
  id: string
  x: number
  columns: number
  text: string
  color: string
  backgroundColor?: string
  isBold: boolean
}
const ASKING = '#ffb35c'
const HERE = { war: '#5a1626', shared: '#33304a' } as const
/** Columns of a name, from what is best to the least; at 0 its number alone is left. */
const NAMES = [28, 18, 12, 7, 0]

function cut(name: string, most: number): string {
  if (widthOf(name) <= most) return name
  if (most === 0) return name.split(' ')[0] ?? ''
  let kept = ''
  for (const ch of name) {
    if (widthOf(kept + ch) >= most) break
    kept += ch
  }
  return `${kept.trimEnd()}…`
}
const labelOf = ({ name, isWar, isAsking }: Tab, most: number): string =>
  ` ${isWar ? '戦' : '道'} ${isWar ? cut(name, most) : name}${isAsking ? ' ?' : ''} `

/** The tabs in this many columns. Where not all fit, those around the one that is open. */
export function placed(tabs: readonly Tab[], columns: number): Placed[] {
  const wide = (labels: readonly string[]) => labels.reduce((n, l) => n + widthOf(l) + 1, -1)
  const all = NAMES.map(most => tabs.map(tab => labelOf(tab, most)))
  const labels = all.find(some => wide(some) <= columns) ?? all.at(-1) ?? []
  const here = Math.max(0, tabs.findIndex(t => t.isHere))
  let from = 0
  while (from < here && wide(labels.slice(from, here + 1)) > columns) from += 1
  const out: Placed[] = []
  let x = 0
  for (let i = from; i < tabs.length; i++) {
    const tab = tabs[i]!, text = labels[i]!, long = widthOf(text)
    if (x + long > columns) break
    out.push({
      id: tab.id, x, columns: long, text,
      color: tab.isAsking ? ASKING : tab.isHere ? C.text : C.faint,
      ...(tab.isHere ? { backgroundColor: tab.isWar ? HERE.war : HERE.shared } : {}),
      isBold: tab.isHere,
    })
    x += long + 1
  }
  return out
}
export const tabAt = (all: readonly Placed[], x: number): string | null =>
  all.find(t => x >= t.x && x < t.x + t.columns)?.id ?? null
