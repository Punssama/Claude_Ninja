import type { ClientModule } from 'claude-code'

import { FIELD, filled, put, sheet } from './mascot/field'
import type { Shape } from './mascot/field'
import * as ninjas from './mascot/life'
import type { Ninja, Told } from './mascot/life'
import { dyeOf } from './mascot/outfits'
import * as parties from './mascot/party'
import type { Guests, Item, Party } from './mascot/party'
import { scribe, SCRIBE, STAGE } from './mascot/scribe'
import { apart, runs } from './mascot/sprite'
import { ticker } from './ticker'
import type { Ticker } from './ticker'

const TICK_MS = 110, AWAY_MS = 1000
const NINJA = 'ninja'

/** `guests`: everyone around the ninja, where the window is wide enough for them. */
export type Props = Told & { guests: Guests | null; isCovered: boolean }

type Mind = { ninja: Ninja; party: Party | null; drawn: Item[]; shown: string; isAwake: boolean; clock: Ticker }
const minds = new WeakMap<object, Mind>()

/** What is beneath as the ninja sees it, from the place it stands in at the lower right. */
const seen = (beneath: readonly Shape[], { columns, rows }: { columns: number; rows: number }) =>
  beneath.filter(b => b.x + b.columns > columns - STAGE.columns).map(b => ({ y: b.y - (rows - STAGE.rows), rows: b.rows, kind: b.kind }))

/** Everybody, from back to front. */
function scene({ ninja, party }: Mind, beneath: readonly Shape[]): Item[] {
  const size = party === null ? STAGE : FIELD
  const { floor, rows } = ninjas.stand(ninja, seen(beneath, size))
  const top = size.rows - STAGE.rows + floor - rows
  const pose = ninjas.sceneOf(ninja)
  const picture = rows < 2 ? [] : scribe(pose, ninja.told.down, rows, dyeOf(ninja.told.outfit)).map(apart)
  const self: Item = { key: JSON.stringify([pose, rows, ninja.told.outfit]), x: size.columns - SCRIBE.columns, y: top, picture, of: NINJA }
  if (party === null) return [self]
  const { back, front } = parties.items(party, { top, isStill: isStill(ninja) }, beneath)
  return [...back, self, ...front]
}
/** Whether somebody can sit on its head. */
const isStill = (ninja: Ninja) => { const { kind } = ninjas.sceneOf(ninja); return kind === 'rest' || kind === 'write' || kind === 'sleep' }
const sign = (list: readonly Item[]) => list.map(i => `${i.key}@${i.x},${i.y}`).join('|')

/** Whose picture is under the pointer: the frontmost that has a dot there. */
const at = (drawn: readonly Item[], x: number, y: number): string | null =>
  drawn.findLast(i => i.of !== undefined && (i.picture[y - i.y]?.[x - i.x]?.ch ?? ' ') !== ' ')?.of ?? null

function pass({ ninja, party }: Mind, beneath: readonly Shape[]): void {
  const size = party === null ? STAGE : FIELD
  const under = seen(beneath, size)
  ninjas.live(ninja, under)
  if (party === null) return
  const { floor, rows } = ninjas.stand(ninja, under)
  parties.pass(party, { top: size.rows - STAGE.rows + floor - rows, isStill: isStill(ninja) }, beneath, Math.random)
}

// The small ninja on the prompt's border, with its companions and its shadow clones, on one
// transparent sheet. Nobody ever stands in front of words.
const Stage: ClientModule<Props, number> = (props, surface) => {
  const { guests, isCovered, ...told } = props
  let mind = minds.get(surface)
  if (mind === undefined) {
    const made: Mind = { ninja: ninjas.born(told), party: null, drawn: [], shown: '', isAwake: true, clock: ticker(surface, () => {
      const isAwake = surface.isWindowFocused && !surface.isMotionReduced
      if (isAwake !== made.isAwake) { made.isAwake = isAwake; surface.post({ kind: 'awake', isAwake }) } // the dashboard rests along
      if (!isAwake) return
      pass(made, surface.beneath)
      if (sign(scene(made, surface.beneath)) !== made.shown) surface.setState(made.ninja.tick)
    }) }
    mind = made
    minds.set(surface, made)
    surface.onPointer(event => {
      const { ninja, party } = made
      const under = at(made.drawn, event.x, event.y)
      if (event.type === 'down') {
        if (party !== null && under !== null && parties.grab(party, under, event.x, event.y)) return
        ninjas.poke(ninja, Math.random)
      } else if (event.type === 'up') {
        if (party === null || party.grabbed === null) return
        const petted = parties.release(party)
        if (petted !== null) surface.post({ kind: 'pet', name: petted })
      } else if (event.type === 'move' && party !== null && party.grabbed !== null) {
        if (!parties.carry(party, event.x, event.y)) return
      } else if (event.type === 'move' || event.type === 'leave') {
        const next = event.type === 'leave' ? null : under ?? NINJA
        const isSame = ninja.isHovered === (next === NINJA) && (party === null || party.hovered === next)
        if (isSame) return
        ninja.isHovered = next === NINJA
        if (party !== null) party.hovered = next
      } else return
      surface.setState(ninja.tick)
    })
  }
  // it stands still behind the dojo, and in another window it only listens for the way back
  mind.clock.pace(isCovered ? null : surface.isWindowFocused && !surface.isMotionReduced ? TICK_MS : AWAY_MS)
  ninjas.hear(mind.ninja, told)
  if (guests === null) mind.party = null
  else {
    mind.party ??= parties.gathered(guests, told.isWorking, told.down)
    parties.hear(mind.party, guests, told.isWorking, told.down)
    if (surface.isMotionReduced) parties.settled(mind.party, surface.beneath)
  }

  const { Box, Text } = surface.elements
  const size = guests === null ? STAGE : FIELD
  mind.drawn = scene(mind, surface.beneath)
  mind.shown = sign(mind.drawn)
  const page = sheet(size.columns, size.rows)
  for (const { picture, x, y } of mind.drawn) put(page, picture, x, y, surface.beneath)
  return (
    <Box flexDirection="column" height={size.rows}>
      {page.map(row => (row.every(cell => cell === null) ? <Text> </Text> : (
        <Text wrap="truncate">
          {runs(filled(row)).map(({ text, ...colors }) => <Text {...colors}>{text}</Text>)}
        </Text>
      )))}
    </Box>
  )
}

export default Stage
