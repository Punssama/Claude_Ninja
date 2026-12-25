import type { ClientModule } from 'claude-code'

import type { OutfitName, PetName } from '../types'
import { choose, lengthOf, picture, START } from './mascot/acts'
import type { ActName, Gaze, Moment } from './mascot/acts'
import type { Size } from './mascot/canvas'
import { ticker } from './ticker'
import type { Ticker } from './ticker'

const FRAME_MS = 110
const FACE = 18 / 44 // how far across its stage the ninja's face is

/** `hasBegun`: whether the talk has, for then the welcome soon scrolls out of sight, where moving on is wasted. */
export type Props = { size: Size; outfit: OutfitName; friends: PetName[]; isCovered: boolean; hasBegun: boolean }
type Life = { clock: Ticker; /** When somebody last came near. */ wokenAt: number }
const lives = new WeakMap<object, Life>()
const AWAKE_MS = 180_000, GLANCE_MS = 9_000 // how long it moves after that, before the talk and later on

// The moving mascot. It stands for a few seconds, does something it did not just do, and stands
// again; its eyes follow the pointer. A click makes it act at once. It holds still while the window is
// in the background, when nobody has come near for a while, and for whoever asked for less motion.
const Ninja: ClientModule<Props, Moment> = ({ size, outfit, friends, isCovered, hasBegun }, surface) => {
  if (surface.state === undefined) {
    let now = START
    let last: ActName = 'rest'
    let pause = 27 // frames until the first act
    let gaze: Gaze = 0
    const show = (next: Moment) => {
      now = next
      surface.setState(now.act === 'rest' ? { ...now, gaze } : now)
    }
    const act = () => {
      show(choose(last, Math.random, friends))
      last = now.act
    }
    surface.setState(now)
    const life: Life = { wokenAt: Date.now(), clock: ticker(surface, () => {
      const frame = now.frame + 1
      if (now.act === 'rest' && frame >= pause) act()
      else if (frame >= lengthOf(now.act)) {
        pause = 27 + 9 * Math.floor(Math.random() * 5) // 3 to 7 seconds, in whole waves of the headband
        show(START)
      } else if (now.act === 'rest' && frame % 2 === 1) now = { ...now, frame } // half as often at rest
      else show({ ...now, frame })
    }) }
    lives.set(surface, life)
    surface.onPointer(event => {
      const isAsleep = Date.now() - life.wokenAt > GLANCE_MS
      life.wokenAt = Date.now()
      if (isAsleep) show(now)
      if (event.type === 'down') { act(); return }
      const away = event.x - size.columns * FACE
      const next: Gaze = event.type === 'leave' || Math.abs(away) < size.columns / 9 ? 0 : away < 0 ? -1 : 1
      if (next === gaze) return
      gaze = next
      if (now.act === 'rest') show(now)
    })
  }
  const life = lives.get(surface)
  const isAsleep = (surface.state?.act ?? 'rest') === 'rest' && Date.now() - (life?.wokenAt ?? 0) > (hasBegun ? GLANCE_MS : AWAKE_MS)
  life?.clock.pace(isAsleep || isCovered || !surface.isWindowFocused || surface.isMotionReduced ? null : FRAME_MS)
  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column">
      {picture(surface.isMotionReduced ? START : surface.state ?? START, size, outfit).map(row => (
        <Text wrap="truncate">
          {row.map(({ text, ...colors }) => <Text {...colors}>{text}</Text>)}
        </Text>
      ))}
    </Box>
  )
}

export default Ninja
