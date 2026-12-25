// What the day decides where the person left it open: the season outside, and what to wear in it.
import type { EngineInterface } from 'claude-code'

import type { Choices, OutfitName, SeasonName } from '../types'
import { SEASONS, seasonOf } from './season'

/** The season outside, by the month. */
export async function seasonNow($: EngineInterface): Promise<SeasonName> {
  return seasonOf(new Date(await $.clock.now()).getMonth())
}
/** The outfit to wear today. */
export async function outfitNow($: EngineInterface, picked: Choices): Promise<OutfitName> {
  return picked.outfit === 'auto' ? SEASONS[await seasonNow($)].outfit : picked.outfit
}
