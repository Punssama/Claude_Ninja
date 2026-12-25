import type { ClientModule } from 'claude-code'

import type { Hall } from '../types'

/** Where somebody can be pointed at, and what for. */
export type Props = { columns: number; rows: number; spots: Pick<Hall['labels'][number], 'id' | 'x' | 'y' | 'columns' | 'spot'>[] }
const known = new WeakMap<object, { props: Props; on: string | null }>()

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
    const mind = { props, on: null as string | null }
    known.set(surface, mind)
    surface.onPointer(({ type, x, y }) => {
      if (type === 'down') { surface.post({ kind: 'touch', x, y }); return }
      const on = type === 'leave' ? null : under(mind.props, x, y)
      if (type === 'up' || on === mind.on) return
      mind.on = on
      surface.post({ kind: 'point', id: on })
    })
  }
  const { Box } = surface.elements
  return <Box width={props.columns} height={props.rows} />
}

export default Touch
