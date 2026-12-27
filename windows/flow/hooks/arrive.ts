// How the dojo is opened, and the way in for `claude --dojo`.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Room } from '../types'
import { standBeside } from './beside'
import { enterHall, PANE, restEasel } from './hall'

const ARRIVAL = { plugin: 'flow', key: 'arrival' } as const
const arrival = atom(ARRIVAL, 'none' as 'none' | 'waiting' | 'done')
const ROOM = { plugin: 'flow', key: 'room' } as const
const room = atom(ROOM, 'companions' as Room)

/** The dojo as it is opened on a full page. */
export const PAGE = { id: PANE, title: '道場 Dojo', placement: 'full', focus: true, closeOnEscape: true, rows: 3 } as const
/** The hall beside or above the chat, without the keyboard: the prompt box stays theirs, with all it can do. */
export const DOCK = { id: PANE, title: '道場 Dojo', rows: 19, columns: 100 } as const // above the chat, tall enough for the whole room

/** `claude --dojo` marks the session it starts. */
export async function arrive($: EngineInterface): Promise<void> {
  if ((await $.env.get('FLOW_DOJO')) !== '1') return
  await $.env.set('FLOW_DOJO', undefined) // it is not for what Claude starts
  await update($, arrival, () => 'waiting')
}
/** The dojo is open: nothing is left to do for whoever came in that way. */
export async function arrived($: EngineInterface): Promise<void> {
  if ((await read($, arrival)) === 'waiting') await update($, arrival, () => 'done')
}
/** `claude --dojo "…"`: their own prompt is the first thing they do, and the dojo opens with it. */
export async function welcome($: EngineInterface): Promise<void> {
  if ((await read($, arrival)) !== 'waiting') return
  await update($, arrival, () => 'done')
  if (await standBeside($)) {
    await restEasel($) // it was only called to ask about the terminal
    return
  }
  await update($, room, () => 'prompt')
  await enterHall($)
  await $.ui.open(DOCK)
}
