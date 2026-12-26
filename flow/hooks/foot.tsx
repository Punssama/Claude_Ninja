import type { ClientModule } from 'claude-code'

import type { Hall } from '../types'
import { standing } from './dojo/hall'
import { widthOf } from './dojo/page'
import { C } from './paint'
import { ticker } from './ticker'
import type { Ticker } from './ticker'

export type Props = { columns: number; hall: Pick<Hall, 'claude' | 'needs' | 'used' | 'startedAt' | 'endedAt' | 'helpers' | 'windows' | 'working' | 'area' | 'outside' | 'war'>; hint: string }
const known = new WeakMap<object, { props: Props; isEven: boolean; seconds: number; isCalm: boolean; clock: Ticker }>()

// The line under the training hall. It counts the seconds by itself, so that nothing else has to be drawn for them.
const Foot: ClientModule<Props, number> = (props, surface) => {
  let mind = known.get(surface)
  if (mind) mind.props = props
  else {
    const made = { props, isEven: true, seconds: 0, isCalm: false, clock: ticker(surface, () => {
      made.seconds += 1
      if (made.seconds % 60 === 0) surface.post({ kind: 'watched' })
      if (!surface.isWindowFocused) return
      made.isEven = !made.isEven
      surface.setState(made.seconds)
    }) }
    mind = made
    known.set(surface, made)
  }
  // whether the person asked for less motion is only told to what is drawn: it passes it on to the hall
  if (mind.isCalm !== surface.isMotionReduced) { mind.isCalm = surface.isMotionReduced; surface.post({ kind: 'calm', is: mind.isCalm }) }
  mind.clock.pace(props.hall.claude === 'working' ? 1000 : null)
  const { Box, Text } = surface.elements
  const { text, color } = standing(props.hall, Date.now(), mind.isEven)
  const free = props.columns - 2 - widthOf(text)
  return (
    <Box width={props.columns} height={1} paddingLeft={1}>
      <Text color={color} wrap="truncate">{text}</Text>
      {props.hall.needs === null && free > widthOf(props.hint) + 3 ? <Box paddingLeft={free - widthOf(props.hint)}><Text color={C.line}>{props.hint}</Text></Box> : null}
    </Box>
  )
}

export default Foot
