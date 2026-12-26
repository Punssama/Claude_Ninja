// The table of `/plist`: it is moved through by keys or the pointer, and tells what was chosen.
import type { ClientModule } from 'claude-code'

import type { Listing } from '../types'
import { laid } from './procs'
import type { Line, View } from './procs'

export type Props = Listing & { columns: number; rows: number }
const known = new WeakMap<object, { props: Props; view: View; lines: Line[] }>()

const List: ClientModule<Props, number> = (props, surface) => {
  let mind = known.get(surface)
  if (mind === undefined) {
    const first = props.procs.find(p => !p.isOwn) ?? props.procs[0]
    const made = {
      props, view: { selected: first?.id ?? null, asking: null, top: 0 } as View, lines: [] as Line[],
    }
    mind = made
    known.set(surface, made)
    let drawn = 0
    const again = () => surface.setState((drawn += 1))
    const choose = (id: string | null) => {
      if (id === null || (id === made.view.selected && made.view.asking === null)) return
      made.view = { ...made.view, selected: id, asking: null }
      again()
    }
    // a stop is asked for twice, so that one stray key ends nothing
    const act = (what: 'open' | 'stop') => {
      const proc = made.props.procs.find(p => p.id === made.view.selected)
      if (proc === undefined || proc.isOwn) {
        if (proc) surface.post({ kind: 'own', what })
        return
      }
      if (what === 'stop' && made.view.asking !== proc.id) made.view = { ...made.view, asking: proc.id }
      else {
        made.view = { ...made.view, asking: null }
        surface.post({ kind: what, id: proc.id })
      }
      again()
    }
    surface.onKey(({ key }) => {
      const { procs } = made.props
      const at = procs.findIndex(p => p.id === made.view.selected)
      if (key === 'up' || key === 'down') {
        const to = Math.max(0, Math.min(procs.length - 1, at + (key === 'up' ? -1 : 1)))
        choose(procs[to]?.id ?? null)
      } else if (key === 'return') act('open')
      else if (key === 'k' || key === 'x') act('stop')
      else if (key === 'r') surface.post({ kind: 'refresh' })
      else if (made.view.asking !== null) {
        made.view = { ...made.view, asking: null }
        again()
      }
    })
    surface.onPointer(({ type, x, y }) => {
      if (type !== 'down') return
      const line = made.lines[y]
      if (line === undefined) return
      let from = 0
      for (const segment of line.segments) {
        const to = from + [...segment.text].length
        if (segment.does !== undefined && x >= from && x < to) { act(segment.does); return }
        from = to
      }
      choose(line.id)
    })
  }
  mind.props = props
  const { procs } = props
  // the one that was chosen is gone: the next in its place
  if (!procs.some(p => p.id === mind.view.selected)) {
    mind.view = { ...mind.view, selected: procs.find(p => !p.isOwn)?.id ?? null, asking: null }
  }
  const { lines, top } = laid(props, mind.view, props.columns, props.rows)
  mind.lines = lines
  mind.view.top = top

  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column" width={props.columns} height={props.rows}>
      {lines.map(line => (line.segments.length === 0 ? <Text> </Text> : (
        <Text wrap="truncate">
          {line.segments.map(({ text, color, isBold, backgroundColor }) => (
            <Text color={color} bold={isBold} {...(backgroundColor ? { backgroundColor } : {})}>
              {text}
            </Text>
          ))}
        </Text>
      )))}
    </Box>
  )
}

export default List
