import type { ClientModule } from 'claude-code'

import { FIELD, filled, put, sheet } from './mascot/field'
import type { Shape } from './mascot/field'
import * as ninjas from './mascot/life'
import type { Ninja, Told } from './mascot/life'
import { dyeOf } from './mascot/outfits'
import * as parties from './mascot/party'
import type { Guests, Item, Party } from './mascot/party'
import { PET } from './mascot/pets'
import { scribe, SCRIBE, STAGE } from './mascot/scribe'
import { apart, painted, runs } from './mascot/sprite'
import { LEAVE, look, veil, watch } from './mascot/veil'
import type { Veil } from './mascot/veil'
import { puff } from './mascot/work'
import { ticker } from './ticker'
import type { Ticker } from './ticker'

const TICK_MS = 110, AWAY_MS = 1000
const NINJA = 'ninja'

/** `guests`: everyone around the ninja, where the window is wide enough for them. `isBack`: the chat is scrolled up, and they are to leave it be. */
export type Props = Told & { guests: Guests | null; isCovered: boolean; isBack?: boolean }

type Mind = { ninja: Ninja; party: Party | null; drawn: Item[]; lift: number; shown: string; isAwake: boolean; clock: Ticker; isBack: boolean; veil: Veil }
const minds = new WeakMap<object, Mind>()

/**
 * A session with a name, as each one of `claude agents` has, carries it on the prompt's border, right where
 * everyone stands. Then they stand on the name: their world is taken to lie `lift` rows higher than the sheet,
 * with the name below it.
 */
function footed(beneath: readonly Shape[], { columns, rows }: { columns: number; rows: number }): { under: readonly Shape[]; lift: number } {
  const sill = rows - 1
  if (!beneath.some(b => b.kind === 'interface' && b.y <= sill && b.y + b.rows > sill)) return { under: beneath, lift: 0 }
  const under = beneath.filter(b => b.y < sill).map(b => ({ ...b, y: b.y + 1 })) // without the name itself
  // the top row of their world is over the sheet's edge: nobody is to stand or speak there
  return { under: [{ x: 0, y: 0, columns, rows: 1, kind: 'conversation' }, ...under], lift: 1 }
}

/** What is beneath as the ninja sees it, from the place it stands in at the lower right. */
const seen = (beneath: readonly Shape[], { columns, rows }: { columns: number; rows: number }) =>
  beneath.filter(b => b.x + b.columns > columns - STAGE.columns).map(b => ({ y: b.y - (rows - STAGE.rows), rows: b.rows, kind: b.kind }))

/**
 * What lies beneath for them. While the chat is scrolled back they keep to the places they have at its foot:
 * if they show at all then, they are not to climb about on the lines being read.
 */
const lying = ({ isBack }: Mind, beneath: readonly Shape[]) => (isBack ? beneath.filter(b => b.kind === 'interface') : beneath)

/** Everybody, from back to front. */
function scene({ ninja, party }: Mind, beneath: readonly Shape[], sealed: number | null): Item[] {
  const size = party === null ? STAGE : FIELD
  const { under, lift } = footed(beneath, size)
  const { floor, rows } = ninjas.stand(ninja, seen(under, size), lift)
  const top = size.rows - STAGE.rows + floor - rows
  const pose = sealed === null ? ninjas.sceneOf(ninja) : { kind: 'seal' as const, frame: sealed }
  const picture = rows < 2 ? [] : scribe(pose, ninja.told.down, rows, dyeOf(ninja.told.outfit)).map(apart)
  const self: Item = { key: JSON.stringify([pose, rows, ninja.told.outfit]), x: size.columns - SCRIBE.columns, y: top, picture, of: NINJA }
  if (party === null) return [self]
  const { back, front } = parties.items(party, { top, isStill: isStill(ninja), lift }, under)
  return [...back, self, ...front]
}
/** Whether somebody can sit on its head. */
const isStill = (ninja: Ninja) => { const { kind } = ninjas.sceneOf(ninja); return kind === 'rest' || kind === 'write' || kind === 'sleep' }
const sign = (list: readonly Item[]) => list.map(i => `${i.key}@${i.x},${i.y}`).join('|')

/** Whose picture is under the pointer: the frontmost that has a dot there. */
const at = (drawn: readonly Item[], x: number, y: number): string | null =>
  drawn.findLast(i => i.of !== undefined && (i.picture[y - i.y]?.[x - i.x]?.ch ?? ' ') !== ' ')?.of ?? null

/** The smoke in which one of them goes or comes: a cloud of a companion's size, two over the ninja and its scroll. */
function cloudOver({ x, y, picture, of }: Item, age: number, down: 2 | 3): Item {
  const wide = picture[0]?.length ?? 0
  const count = Math.max(1, Math.round(wide / PET.columns))
  const each = (wide * 2) / count // in dots
  const smoke = painted(`smoke${age}`, wide, picture.length, down, c => {
    for (let k = 0; k < count; k++) c.wear({ dx: Math.round(k * each) }, () => puff(c, age, each))
  })
  return { key: `cloud${age}@${of}`, x, y, picture: smoke }
}

/** Everybody as they are to be seen now, and the clouds over them. */
function sight(mind: Mind, beneath: readonly Shape[]): { items: Item[]; clouds: Item[] } {
  const { isThere, isSealing, cloud } = look(mind.veil, mind.ninja.tick)
  if (!isThere && cloud === null) return { items: [], clouds: [] }
  const all = scene(mind, lying(mind, beneath), isSealing ? mind.ninja.tick - mind.veil.since : null)
  const clouds = cloud === null ? [] : all.filter(i => i.of !== undefined && i.picture.length > 0).map(i => cloudOver(i, cloud, mind.ninja.told.down))
  return { items: isThere ? all : [], clouds }
}
const signed = (mind: Mind, beneath: readonly Shape[], { items, clouds }: { items: Item[]; clouds: Item[] }) =>
  `${footed(lying(mind, beneath), mind.party === null ? STAGE : FIELD).lift} ${sign(items)} ${sign(clouds)}`

/** Time to go, or to come? */
function turn(mind: Mind, beneath: readonly Shape[], isStill: boolean): void {
  const { ninja, party } = mind
  if (!watch(mind.veil, ninja.tick, mind.isBack, Math.max(ninja.typedAt, ninja.sentAt), isStill)) return
  ninja.rows = SCRIBE.rows // whatever it had ducked from, it starts from full height
  if (mind.veil.isGone || party === null) return
  const { under, lift } = footed(lying(mind, beneath), FIELD)
  parties.settled(party, under, lift) // everyone in their place, to be found there as the smoke clears
}

function pass(mind: Mind, beneath: readonly Shape[]): void {
  const { ninja, party } = mind
  const size = party === null ? STAGE : FIELD
  const { under, lift } = footed(lying(mind, beneath), size)
  const own = seen(under, size)
  ninjas.live(ninja, own, lift)
  if (party === null) return
  const { floor, rows } = ninjas.stand(ninja, own, lift)
  parties.pass(party, { top: size.rows - STAGE.rows + floor - rows, isStill: isStill(ninja), lift }, under, Math.random)
}

// The small ninja on the prompt's border, with its companions and its shadow clones, on one
// transparent sheet. Nobody stands in front of words, but for the moment of a jutsu, and while the person
// types with the chat scrolled up.
const Stage: ClientModule<Props, number> = (props, surface) => {
  const { guests, isCovered, isBack = false, ...told } = props
  let mind = minds.get(surface)
  if (mind === undefined) {
    const made: Mind = { ninja: ninjas.born(told), party: null, drawn: [], lift: 0, shown: '', isAwake: true, isBack, veil: veil(isBack), clock: ticker(surface, () => {
      const isAwake = surface.isWindowFocused && !surface.isMotionReduced
      if (isAwake !== made.isAwake) { made.isAwake = isAwake; surface.post({ kind: 'awake', isAwake }) } // the dashboard rests along
      if (!isAwake) return
      pass(made, surface.beneath)
      turn(made, surface.beneath, false)
      if (signed(made, surface.beneath, sight(made, surface.beneath)) !== made.shown) surface.setState(made.ninja.tick)
    }) }
    mind = made
    minds.set(surface, made)
    surface.onPointer(event => {
      const { ninja, party } = made
      const y = event.y + made.lift // as they see it
      const under = at(made.drawn, event.x, y)
      if (event.type === 'down') {
        if (party !== null && under !== null && parties.grab(party, under, event.x, y)) return
        ninjas.poke(ninja, Math.random)
      } else if (event.type === 'up') {
        if (party === null || party.grabbed === null) return
        const petted = parties.release(party)
        if (petted !== null) surface.post({ kind: 'pet', name: petted })
      } else if (event.type === 'move' && party !== null && party.grabbed !== null) {
        if (!parties.carry(party, event.x, y)) return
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
  ninjas.hear(mind.ninja, told)
  mind.isBack = isBack
  if (guests === null) mind.party = null
  else {
    mind.party ??= parties.gathered(guests, told.isWorking, told.down)
    parties.hear(mind.party, guests, told.isWorking, told.down)
    if (surface.isMotionReduced) {
      const { under, lift } = footed(lying(mind, surface.beneath), FIELD)
      parties.settled(mind.party, under, lift)
    }
  }
  const isMoving = surface.isWindowFocused && !surface.isMotionReduced
  turn(mind, surface.beneath, !isMoving)
  // It stands still behind the dojo, and in another window it only listens for the way back; so too once it
  // has left a chat that is being read.
  const isAway = mind.isBack && mind.veil.isGone && mind.ninja.tick - mind.veil.since >= LEAVE
  mind.clock.pace(isCovered ? null : isMoving && !isAway ? TICK_MS : AWAY_MS)

  const { Box, Text } = surface.elements
  const size = guests === null ? STAGE : FIELD
  const under = lying(mind, surface.beneath)
  const seeing = sight(mind, surface.beneath)
  mind.lift = footed(under, size).lift
  mind.drawn = seeing.items
  mind.shown = signed(mind, surface.beneath, seeing)
  const page = sheet(size.columns, size.rows)
  for (const { picture, x, y } of seeing.items) put(page, picture, x, y - mind.lift, under)
  for (const { picture, x, y } of seeing.clouds) put(page, picture, x, y - mind.lift) // smoke is seen wherever it rises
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
