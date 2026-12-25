// Where the dojo stands: on a page of its own, beside the chat, or as a strip above the prompt. What lives
// follows from it. Whenever Claude asks something the page gives way, and only the person can go back in.
import { atom, read } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Room } from '../types'
import { ROOMS } from './dojo/rooms'
import { enterHall, leaveHall, PANE } from './hall'
import { cover } from './pulse'

const ROOM = { plugin: 'flow', key: 'room' } as const
const room = atom(ROOM, 'companions' as Room)
/** The room that is open. A session from before may still stand in one that has made way for the hall. */
export async function roomNow($: EngineInterface): Promise<Room> {
  const now = await read($, room)
  return now === 'prompt' || ROOMS.some(r => r.room === now) ? now : 'hall' // the prompt's room is the dock, which has no door
}

export const STRIP = 3 // rows of the strip, the fewest a pane gets
type Seat = 'page' | 'beside' | 'strip' | 'none'
let seat: Seat = 'none'
let isSettling = false
const SOON_MS = 40, MOST_TRIES = 50

export const seatOf = (placement: string, rows: number): Seat => (placement === 'full' ? 'page' : rows <= STRIP ? 'strip' : 'beside')

/** Takes in where the dojo was just drawn, or that it is gone. */
export function seated($: EngineInterface, now: Seat): void {
  if (seat === now) return
  seat = now
  if (!isSettling) settleSoon($, 0)
}
/** What follows from it has to wait until the drawing is over, for a drawing may change nothing. */
function settleSoon($: EngineInterface, tries: number): void {
  isSettling = true
  $.clock.after(SOON_MS, () => {
    const now = seat
    settle($, now).then(() => seat === now, () => tries >= MOST_TRIES).then(isDone => { if (isDone) isSettling = false; else settleSoon($, tries + 1) }).catch(() => {})
  })
}
async function settle($: EngineInterface, now: Seat): Promise<void> {
  await cover($, now === 'page')
  const open = await roomNow($)
  if ((now === 'page' || now === 'beside') && (open === 'hall' || open === 'prompt')) await enterHall($)
  else leaveHall()
}

/** The strip is there for the way back while Claude works, and goes when that is over. */
export async function tidy($: EngineInterface): Promise<void> {
  if (seat === 'strip') await $.ui.close({ id: PANE })
}
