import type { ClientModule } from 'claude-code'

import type { Plate } from './dojo/hall'
import { read } from './hall/mosaic'
import type { Run } from './mascot/canvas'

/**
 * `sheet`: rows of the hall as `mosaic` writes them, `down` dots to a character. `plates`: the words
 * over them.
 */
export type Props = {
  columns: number
  rows: number
  down: 2 | 3
  sheet: readonly string[]
  plates: readonly Plate[]
}
const known = new WeakMap<object, Map<string, Run[]>>()

// A few rows of the training hall in characters, where the terminal shows no pictures inside Claude
// Code. The whole hall would be more than one client may draw.
const Ink: ClientModule<Props> = (props, surface) => {
  // most rows are as they were at the last drawing, and need not be read again
  const before = known.get(surface), now = new Map<string, Run[]>()
  for (const row of props.sheet) now.set(row, before?.get(row) ?? read(row, props.down))
  known.set(surface, now)
  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column" width={props.columns} height={props.rows}>
      {props.sheet.map(row => (
        <Text wrap="truncate">
          {(now.get(row) ?? []).map(({ text, ...look }) => <Text {...look}>{text}</Text>)}
        </Text>
      ))}
      {props.plates.map(({ x, y, columns, text, isBold, ...look }) => (
        <Box position="absolute" top={y} left={x} width={columns} height={1}>
          <Text {...look} bold={isBold} wrap="truncate">{text}</Text>
        </Box>
      ))}
    </Box>
  )
}

export default Ink
