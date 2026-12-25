import type { EngineInterface } from 'claude-code'

/** These terminals draw sextants themselves; elsewhere the font may lack them, so use half blocks. */
const DRAWS_SEXTANTS = /kitty|ghostty|wezterm|alacritty|foot/i
export async function dotsDown($: EngineInterface): Promise<2 | 3> {
  if ((await $.env.get('WT_SESSION')) !== undefined || (await $.env.get('KITTY_WINDOW_ID')) !== undefined) return 3
  return DRAWS_SEXTANTS.test(`${(await $.env.get('TERM')) ?? ''} ${(await $.env.get('TERM_PROGRAM')) ?? ''}`) ? 3 : 2
}
