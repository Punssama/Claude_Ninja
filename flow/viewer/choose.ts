// The page on which one chooses a dojo, before the hall is entered: a card for the one that windows share
// and for each that is at war, with a ninja that does what is going on there.
import type { OutfitName } from '../types'
import { standing } from '../hooks/dojo/hall'
import { draw, frame, page, widthOf, write } from '../hooks/dojo/page'
import type { Page } from '../hooks/dojo/page'
import { outfitOf } from '../hooks/hall/clans'
import { SHARED } from '../hooks/hall/venues'
import type { Venue } from '../hooks/hall/venues'
import { gist } from '../hooks/hall/words'
import { dyeOf } from '../hooks/mascot/outfits'
import { painted } from '../hooks/mascot/sprite'
import { lengthOf, work } from '../hooks/mascot/work'
import type { WorkName } from '../hooks/mascot/work'
import { C } from '../hooks/paint'

const CARD = { rows: 6, most: 78 }
const NINJA = { columns: 22, rows: 4 }
const LEAST_WITH_NINJA = 56 // columns of a card
const HEAD = 3, BOTTOM = 1
const CRIMSON = '#c8324a'

export type Look = { columns: number; rows: number; focus: string | null; tick: number; now: number; outfit: OutfitName }

/** What the ninja of a card is seen at. */
function sceneOf({ id, clans }: Venue, { claude, needs }: ReturnType<typeof gist>): WorkName {
  if (needs !== null) return 'wave'
  if (id !== SHARED) return claude === 'working' ? 'cut' : 'fan'
  return claude === 'working' ? 'read' : clans.length > 0 ? 'tea' : 'fan'
}

/** The cards from this one on are shown, so that the chosen one is among them. */
const firstOf = (chosen: number, count: number, fits: number): number =>
  Math.max(0, Math.min(chosen - fits + 1, count - fits))

export function chooser(all: readonly Venue[], { columns, rows, focus, tick, now, outfit }: Look): Page {
  const on = page(columns, rows)
  const wide = Math.min(CARD.most, columns - 2), left = Math.floor((columns - wide) / 2)
  const wars = all.filter(v => v.id !== SHARED).length
  const fits = Math.max(1, Math.floor((rows - HEAD - BOTTOM) / CARD.rows))
  // a little over the middle, where the window is higher than what is on it
  const free = rows - HEAD - BOTTOM - Math.min(fits, all.length) * CARD.rows, top = Math.max(0, Math.floor(free / 3))
  write(on, left, top, '道場 ', { color: C.torii, bold: true })
  write(on, left + 5, top, 'Which dojo?', { color: C.text, bold: true }, wide - 5)
  const told = `${wars} ${wars === 1 ? 'war is' : 'wars are'} on`
  write(on, left, top + 1, told, { color: C.faint }, wide)

  const chosen = Math.max(0, all.findIndex(v => v.id === focus)), from = firstOf(chosen, all.length, fits)
  all.slice(from, from + fits).forEach((venue, i) => {
    const { id, clans } = venue, isWar = id !== SHARED, isChosen = from + i === chosen
    const y = top + HEAD + i * CARD.rows, sum = gist(clans)
    frame(on, left, y, wide, CARD.rows, isChosen ? (isWar ? CRIMSON : C.gold) : C.line)
    const hasNinja = wide >= LEAST_WITH_NINJA
    if (hasNinja) {
      const name = sceneOf(venue, sum), at = tick % lengthOf(name)
      const worn = isWar ? outfitOf(clans[0]?.number ?? 1, outfit) : outfit
      const { columns: across, rows: down } = NINJA
      draw(on, painted(`${name}/${at}/${worn}`, across, down, 3, c => work(c, name, at), dyeOf(worn)), left + 2, y + 1)
    }
    const x = left + (hasNinja ? NINJA.columns + 4 : 2), most = left + wide - 2 - x
    const title = isWar ? `戦 ${clans[0]?.name ?? ''}` : '道 The shared dojo'
    write(on, x, y + 1, `${from + i + 1}`, { color: isChosen ? C.gold : C.line })
    write(on, x + 2, y + 1, title, isChosen ? { color: C.text, bold: true } : { color: C.faint }, most - 2)
    const window = isWar ? `window ${clans[0]?.number ?? ''}` : ''
    if (2 + widthOf(title) + 2 + widthOf(window) <= most) write(on, x + most - widthOf(window), y + 1, window, { color: C.line })
    const { text, color } = standing(sum, now, Math.floor(now / 1000) % 2 === 0)
    write(on, x, y + 2, text, { color }, most)
    const names = clans.map(c => `${c.number} ${c.name}`).join(' · ')
    const more = isWar ? sum.last && `Last: ${sum.last}` : names
    write(on, x, y + 3, more, { color: C.faint }, most)
    on.spots.push({ id, x: left, y, columns: wide, rows: CARD.rows })
  })
  const hidden = all.length - Math.min(fits, all.length)
  const hint = `${hidden > 0 ? `${hidden} more · ` : ''}arrows and Enter, a number, or a click · q quit`
  write(on, Math.max(0, left + wide - widthOf(hint)), rows - 1, hint, { color: C.line })
  return on
}
