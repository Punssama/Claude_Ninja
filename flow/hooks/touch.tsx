import type { ClientModule } from 'claude-code'

import type { Hall } from '../types'

/** Where somebody can be pointed at, and what for. */
export type Props = { columns: number; rows: number; spots: Pick<Hall['labels'][number], 'id' | 'x' | 'y' | 'columns' | 'spot'>[] }
type Cell = { x: number; y: number }
/** One press of the pointer, from where it went down to where it is, and whether it has been let go. */
export type Hand = { n: number; from: Cell; at: Cell; isMoved: boolean; isUp: boolean }
const known = new WeakMap<object, { props: Props; on: string | null; hand: Hand | null }>()

/** Whose plate, or whose place above it, this is. */
export function under({ spots }: Props, x: number, y: number): string | null {
  const isIn = (at: { x: number; y: number; columns: number; rows: number }) => x >= at.x && x < at.x + at.columns && y >= at.y && y < at.y + at.rows
  return (spots.find(s => isIn({ x: s.x, y: s.y, columns: s.columns, rows: 1 })) ?? spots.find(s => isIn(s.spot)))?.id ?? null
}

// The hand in the training hall: it hears the pointer over the picture and shows nothing. It must not draw
// by itself either, for then its whole region is painted over, and with it the picture behind.
const Touch: ClientModule<Props> = (props, surface) => {
  const made = known.get(surface)
  if (made) made.props = props
  else {
    const mind = { props, on: null as string | null, hand: null as Hand | null }
    known.set(surface, mind)
    // Only one message a frame arrives, a later one in place of an earlier: so each says all there is to know.
    const tell = () => surface.post({ kind: 'hand', hand: mind.hand, on: mind.on })
    surface.onPointer(({ type, x, y, button }) => {
      const hand = mind.hand
      if (type === 'down') {
        if (button !== undefined && button !== 'left') return
        mind.hand = { n: Date.now(), from: { x, y }, at: { x, y }, isMoved: false, isUp: false }
        tell()
        return
      }
      // while it is down the pointer is ours, past the edges too, and may be carrying somebody
      if (hand !== null && !hand.isUp) {
        if (type === 'enter' || type === 'leave') return
        if (type === 'move' && x === hand.at.x && y === hand.at.y) return
        mind.hand = { ...hand, at: { x, y }, isMoved: hand.isMoved || x !== hand.from.x || y !== hand.from.y, isUp: type === 'up' }
        tell()
        return
      }
      const on = type === 'leave' ? null : under(mind.props, x, y)
      if (type === 'up' || on === mind.on) return
      mind.on = on
      tell()
    })
  }
  const { Box } = surface.elements
  return <Box width={props.columns} height={props.rows} />
}

export default Touch
