// The person's choices, kept across sessions and read with care: an older or newer version of this mod
// may have written them.
import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'

import type { Choices } from '../types'
import { changed, shaped } from './taste'
import type { Change } from './taste'

const CHOICES = { plugin: 'flow', key: 'choices' } as const
const choices = atom(CHOICES, null as Choices | null)
/** The choices as they stand, null until they are read at the start of the session. What draws with them is drawn again when they change. */
export async function picks($: EngineInterface): Promise<Choices | null> {
  return read($, choices)
}

/** The choices for a drawing that may come before they are read: a drawing changes nothing, so it asks the store itself. */
export async function looks($: EngineInterface): Promise<Choices> {
  return (await read($, choices)) ?? shaped(await $.store.get('choices').catch(() => undefined))
}

/** Reads the stored choices into the session; another session may have changed them since. */
export async function recall($: EngineInterface): Promise<Choices> {
  const found = shaped(await $.store.get('choices').catch(() => undefined))
  if (JSON.stringify(await read($, choices)) !== JSON.stringify(found)) await update($, choices, () => found)
  return found
}

/** Changes a choice here and for the sessions to come. */
export async function choose($: EngineInterface, change: Change): Promise<void> {
  const made = changed((await read($, choices)) ?? await recall($), change)
  await update($, choices, () => made)
  await $.store.set('choices', made)
}
