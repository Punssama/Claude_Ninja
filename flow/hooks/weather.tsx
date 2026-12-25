import type { ClientModule } from 'claude-code'

import type { SeasonName } from '../types'
import { born, crowd, drift, looked } from './mascot/drift'
import type { Mote, Spot } from './mascot/drift'
import { ticker } from './ticker'
import type { Ticker } from './ticker'

const TICK_MS = 180
const FADE = 14 // ticks in which it comes and goes

export type Props = { season: SeasonName; columns: number; rows: number; isWorking: boolean; isCovered: boolean }
type Mind = { props: Props; motes: Mote[]; tick: number; fade: number; clock: Ticker }
const minds = new WeakMap<object, Mind>()

// The season, behind everything: it drifts through the blank parts of the window while Claude works, and
// clears when it is the person's turn.
const Weather: ClientModule<Props, number> = (props, surface) => {
  let mind = minds.get(surface)
  if (mind === undefined) {
    const made: Mind = { props, motes: [], tick: 0, fade: 0, clock: ticker(surface, () => {
      const { season, columns, rows, isWorking } = made.props
      made.tick += 1
      made.fade = Math.max(0, Math.min(1, made.fade + (isWorking ? 1 : -1) / FADE))
      made.motes = made.motes.filter(mote => drift(mote, season, columns, rows, Math.random))
      const wanted = made.fade === 0 ? 0 : crowd(columns, rows)
      while (made.motes.length < wanted) made.motes.push(born(season, columns, rows, Math.random, made.motes.length < wanted - 2))
      if (made.fade === 0) made.motes = []
      surface.setState(made.tick)
    }) }
    mind = made
    minds.set(surface, made)
  }
  if (mind.props.season !== props.season) mind.motes = []
  mind.props = props
  // under a clear sky, behind the dojo and in another window nothing falls
  const isStill = props.isCovered || surface.isMotionReduced || !surface.isWindowFocused || (!props.isWorking && mind.fade === 0)
  mind.clock.pace(isStill ? null : TICK_MS)
  const { Box, Text } = surface.elements
  const { motes, fade } = mind
  // a part of them stays behind while it clears up
  const spots = motes.map((mote, i) => (i / motes.length < fade ? looked(mote, props.season, fade) : null)).filter((spot): spot is Spot => spot !== null)
  const lines = new Map<number, Spot[]>()
  for (const spot of spots) if (spot.y < props.rows && spot.x < props.columns) lines.set(spot.y, [...(lines.get(spot.y) ?? []), spot])
  return (
    <Box width={props.columns} height={props.rows}>
      {[...lines].map(([y, row]) => {
        let at = 0
        return (
          <Box position="absolute" top={y} left={0} width={props.columns} height={1}>
            <Text wrap="truncate">
              {row.sort((a, b) => a.x - b.x).filter((spot, i, all) => i === 0 || spot.x > (all[i - 1]?.x ?? -1)).map(({ x, ch, color }) => {
                const gap = ' '.repeat(x - at)
                at = x + 1
                return <Text color={color}>{gap + ch}</Text>
              })}
            </Text>
          </Box>
        )
      })}
    </Box>
  )
}

export default Weather
