import type { ClientModule } from 'claude-code'

import type { Tab } from '../types'
import { widthOf } from './dojo/page'
import { placed, tabAt } from './dojo/tabs'
import { C } from './paint'

export type Props = { columns: number; tabs: readonly Tab[]; hint: string }
type Mind = { props: Props; over: string | null; seen: number }
const known = new WeakMap<object, Mind>()

// The tabs of the dojos: the shared one, and one for each war. It takes the pointer only, so that the
// keyboard stays with the prompt box, or with the page.
const Venues: ClientModule<Props, number> = (props, surface) => {
  let mind = known.get(surface)
  if (mind) mind.props = props
  else {
    const made: Mind = { props, over: null, seen: 0 }
    mind = made
    known.set(surface, made)
    surface.onPointer(({ type, x, button }) => {
      const on = type === 'leave' ? null : tabAt(placed(made.props.tabs, made.props.columns), x)
      if (type === 'down') {
        if (on !== null && (button === undefined || button === 'left')) surface.post({ kind: 'venue', id: on })
        return
      }
      if (on === made.over) return
      made.over = on
      surface.setState((made.seen += 1))
    })
  }
  const { over } = mind
  const { Box, Text } = surface.elements
  const all = placed(props.tabs, props.columns), last = all.at(-1)
  const free = props.columns - (last === undefined ? 0 : last.x + last.columns)
  const gap = free - widthOf(props.hint) - 1
  return (
    <Box width={props.columns} height={1}>
      {all.map(({ id, text, color, backgroundColor, isBold }, i) => (
        <Text key={id}>
          {i > 0 ? ' ' : ''}
          <Text
            color={id === over && !isBold ? C.text : color}
            bold={isBold}
            {...(backgroundColor === undefined ? {} : { backgroundColor })}
          >
            {text}
          </Text>
        </Text>
      ))}
      {gap > 2 ? <Text color={C.line}>{' '.repeat(gap)}{props.hint}</Text> : null}
    </Box>
  )
}

export default Venues
