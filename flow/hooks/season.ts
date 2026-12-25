// The four seasons: which one it is, and what drifts through the window while Claude works.
import type { OutfitName, SeasonName } from '../types'

export type { SeasonName }
export const SEASONS: Record<SeasonName, { name: string; kanji: string; months: string; swatch: string; inks: readonly string[]; glyphs: readonly string[]; outfit: OutfitName }> = {
  sakura: { name: 'Cherry blossom', kanji: '桜', months: 'Mar to May', swatch: '#ffb7d5', inks: ['#ffb7d5', '#ff9ac4', '#ffd9e8'], glyphs: ['•', '◦', '·', '•'], outfit: 'sakura' },
  fireflies: { name: 'Fireflies', kanji: '蛍', months: 'Jun to Aug', swatch: '#d6f26b', inks: ['#e9ff8a', '#b7d94c', '#7f9a34', '#4b5a26'], glyphs: ['•', '•', '·', '·'], outfit: 'bamboo' },
  maple: { name: 'Maple leaves', kanji: '紅葉', months: 'Sep to Nov', swatch: '#ff8a4c', inks: ['#ff8a4c', '#e8504f', '#ffc05c'], glyphs: ['◆', '•', '✶', '•'], outfit: 'wave' },
  snow: { name: 'Snow', kanji: '雪', months: 'Dec to Feb', swatch: '#dfe9ff', inks: ['#eef3ff', '#b9c6e6', '#8895ba'], glyphs: ['*', '•', '·', '·'], outfit: 'snow' },
}
export const SEASON_NAMES = Object.keys(SEASONS) as SeasonName[]

/** The season of a month, 0 for January. */
export const seasonOf = (month: number): SeasonName => (month >= 2 && month <= 4 ? 'sakura' : month >= 5 && month <= 7 ? 'fireflies' : month >= 8 && month <= 10 ? 'maple' : 'snow')
